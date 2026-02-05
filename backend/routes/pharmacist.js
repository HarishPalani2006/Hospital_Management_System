const express = require('express');
const jwt = require('jsonwebtoken');
const Prescription = require('../models/Prescription');
const Encounter = require('../models/Encounter');
const User = require('../models/User');

const router = express.Router();

const auth = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).send({ error: 'No token provided' });
  try {
    const secret = process.env.JWT_SECRET || 'your_jwt_secret';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    if (req.user.role !== 'pharmacist' && req.user.role !== 'admin') {
      return res.status(403).send({ error: 'Not authorized' });
    }
    next();
  } catch (e) {
    return res.status(401).send({ error: 'Invalid token' });
  }
};

// List prescriptions to dispense
router.get('/prescriptions', auth, async (req, res) => {
  try {
    const { status } = req.query;
    const query = {};
    if (status) query.status = status;
    else query.status = 'approved';

    const list = await Prescription.find(query)
      .populate({ path: 'encounterId', select: 'patientId departmentId', populate: { path: 'patientId', select: 'firstName lastName email' } })
      .populate('prescriberId', 'firstName lastName email');
    res.json(list);
  } catch (error) {
    console.error('Error fetching prescriptions:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Get a single prescription
router.get('/prescriptions/:id', auth, async (req, res) => {
  try {
    const rx = await Prescription.findById(req.params.id)
      .populate({ path: 'encounterId', select: 'patientId departmentId', populate: { path: 'patientId', select: 'firstName lastName email' } })
      .populate('prescriberId', 'firstName lastName email');
    if (!rx) return res.status(404).send({ error: 'Not found' });
    res.json(rx);
  } catch (error) {
    console.error('Error fetching prescription:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Mark prescription dispensed
router.post('/prescriptions/:id/dispense', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const rx = await Prescription.findById(id);
    if (!rx) return res.status(404).send({ error: 'Prescription not found' });
    if (rx.status === 'dispensed') return res.status(400).send({ error: 'Already dispensed' });

    rx.status = 'dispensed';
    await rx.save();
    res.json({ message: 'Prescription marked as dispensed', prescription: rx });
  } catch (error) {
    console.error('Error dispensing prescription:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
