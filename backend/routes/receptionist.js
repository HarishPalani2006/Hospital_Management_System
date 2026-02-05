const express = require('express');
const jwt = require('jsonwebtoken');
const Encounter = require('../models/Encounter');
const Department = require('../models/Department');
const Doctor = require('../models/Doctor');
const DataEntry = require('../models/DataEntry');
const User = require('../models/User');

const router = express.Router();

const auth = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).send({ error: 'No token provided' });
  try {
    const secret = process.env.JWT_SECRET || 'your_jwt_secret';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    if (req.user.role !== 'receptionist' && req.user.role !== 'admin') {
      return res.status(403).send({ error: 'Not authorized' });
    }
    next();
  } catch (e) {
    return res.status(401).send({ error: 'Invalid token' });
  }
};

// Create/start an Encounter
// body: { patientId, departmentId, headDoctorId, subDoctorId, dataEntryId }
router.post('/encounters', auth, async (req, res) => {
  try {
    const { patientId, departmentId, headDoctorId, subDoctorId, dataEntryId } = req.body || {};
    if (!patientId || !departmentId || (!headDoctorId && !subDoctorId)) {
      return res.status(400).send({ error: 'patientId, departmentId and at least one of headDoctorId or subDoctorId are required' });
    }

    // Validate patient
    const patient = await User.findOne({ _id: patientId, role: 'patient' }).select('_id');
    if (!patient) return res.status(400).send({ error: 'Invalid patientId' });

    // Validate department
    const dept = await Department.findById(departmentId).select('_id');
    if (!dept) return res.status(400).send({ error: 'Invalid departmentId' });

    // Validate doctors
    let head = null, sub = null;
    if (headDoctorId) {
      head = await Doctor.findById(headDoctorId);
      if (!head || head.tier !== 'head' || String(head.departmentId) !== String(departmentId)) {
        return res.status(400).send({ error: 'headDoctorId must be a head doctor in the department' });
      }
    }
    if (subDoctorId) {
      sub = await Doctor.findById(subDoctorId);
      if (!sub || sub.tier !== 'sub' || String(sub.departmentId) !== String(departmentId)) {
        return res.status(400).send({ error: 'subDoctorId must be a sub-doctor in the department' });
      }
    }

    // Validate dataEntry if provided
    let de = null;
    if (dataEntryId) {
      de = await DataEntry.findById(dataEntryId);
      if (!de || (de.departmentId && String(de.departmentId) !== String(departmentId))) {
        return res.status(400).send({ error: 'dataEntryId must belong to the department' });
      }
    }

    const encounter = await Encounter.create({
      patientId,
      departmentId,
      headDoctorId: head ? head._id : null,
      subDoctorId: sub ? sub._id : null,
      dataEntryId: de ? de._id : null,
      status: 'open',
      vitals: [],
      notes: [],
    });

    res.status(201).json({ message: 'Encounter started', encounter });
  } catch (error) {
    console.error('Error creating encounter:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// List encounters (optionally filter by status, patientId)
router.get('/encounters', auth, async (req, res) => {
  try {
    const { status, patientId } = req.query;
    const query = {};
    if (status) query.status = status;
    if (patientId) query.patientId = patientId;

    const encounters = await Encounter.find(query)
      .populate('patientId', 'firstName lastName email')
      .populate('headDoctorId', 'firstName lastName email')
      .populate('subDoctorId', 'firstName lastName email')
      .populate('dataEntryId', 'firstName lastName email')
      .populate('departmentId', 'name code');
    res.json(encounters);
  } catch (error) {
    console.error('Error listing encounters:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;

// LOOKUPS
router.get('/lookup/departments', auth, async (req, res) => {
  try {
    const items = await Department.find().select('_id name code');
    res.json(items);
  } catch (e) {
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/lookup/doctors', auth, async (req, res) => {
  try {
    const { departmentId, tier } = req.query;
    const query = {};
    if (departmentId) query.departmentId = departmentId;
    if (tier) query.tier = tier;
    const items = await Doctor.find(query).select('_id firstName lastName email tier departmentId');
    res.json(items);
  } catch (e) {
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/lookup/data-entries', auth, async (req, res) => {
  try {
    const { departmentId } = req.query;
    const query = {};
    if (departmentId) query.departmentId = departmentId;
    const items = await DataEntry.find(query).select('_id firstName lastName email departmentId');
    res.json(items);
  } catch (e) {
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/lookup/patients', auth, async (req, res) => {
  try {
    const { q } = req.query;
    const cond = { role: 'patient' };
    if (q) {
      const re = new RegExp(q, 'i');
      cond.$or = [{ firstName: re }, { lastName: re }, { email: re }];
    }
    const items = await User.find(cond).limit(50).select('_id firstName lastName email');
    res.json(items);
  } catch (e) {
    res.status(500).send({ error: 'Server error' });
  }
});
