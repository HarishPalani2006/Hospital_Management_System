const express = require('express');
const jwt = require('jsonwebtoken');
const SurgeryRecord = require('../models/SurgeryRecord');
const Encounter = require('../models/Encounter');

const router = express.Router();

const auth = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).send({ error: 'No token provided' });
  try {
    const secret = process.env.JWT_SECRET || 'your_jwt_secret';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (e) {
    return res.status(401).send({ error: 'Invalid token' });
  }
};

const allowRoles = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role) && req.user.role !== 'admin') {
    return res.status(403).send({ error: 'Not authorized' });
  }
  next();
};

// Create a surgery record (planned)
router.post('/records', auth, allowRoles('doctor', 'data_entry', 'admin'), async (req, res) => {
  try {
    const { encounterId, procedureName, indication, scheduledAt, team = [], notes = '' } = req.body || {};
    if (!encounterId || !procedureName) return res.status(400).send({ error: 'encounterId and procedureName are required' });
    const enc = await Encounter.findById(encounterId).populate('patientId departmentId');
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });

    const rec = await SurgeryRecord.create({
      encounterId,
      patientId: enc.patientId?._id,
      departmentId: enc.departmentId || undefined,
      procedureName,
      indication: indication || '',
      scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
      status: 'planned',
      team,
      notes,
    });
    res.status(201).json({ message: 'Surgery record created', record: rec });
  } catch (error) {
    console.error('Error creating surgery record:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// List surgery records (by encounter/patient/status)
router.get('/records', auth, allowRoles('doctor', 'nurse', 'data_entry', 'admin'), async (req, res) => {
  try {
    const { encounterId, patientId, status } = req.query;
    const q = {};
    if (encounterId) q.encounterId = encounterId;
    if (patientId) q.patientId = patientId;
    if (status) q.status = status;
    const list = await SurgeryRecord.find(q).sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    console.error('Error listing surgery records:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Get one
router.get('/records/:id', auth, allowRoles('doctor', 'nurse', 'data_entry', 'admin'), async (req, res) => {
  try {
    const rec = await SurgeryRecord.findById(req.params.id);
    if (!rec) return res.status(404).send({ error: 'Record not found' });
    res.json(rec);
  } catch (error) {
    console.error('Error fetching record:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Update fields
router.put('/records/:id', auth, allowRoles('doctor', 'data_entry', 'admin'), async (req, res) => {
  try {
    const rec = await SurgeryRecord.findByIdAndUpdate(req.params.id, req.body || {}, { new: true });
    if (!rec) return res.status(404).send({ error: 'Record not found' });
    res.json({ message: 'Record updated', record: rec });
  } catch (error) {
    console.error('Error updating record:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Start a surgery
router.post('/records/:id/start', auth, allowRoles('doctor', 'admin'), async (req, res) => {
  try {
    const rec = await SurgeryRecord.findById(req.params.id);
    if (!rec) return res.status(404).send({ error: 'Record not found' });
    if (!['planned'].includes(rec.status)) return res.status(400).send({ error: 'Only planned surgeries can be started' });
    rec.status = 'in_progress';
    rec.startedAt = new Date();
    await rec.save();
    res.json({ message: 'Surgery started', record: rec });
  } catch (error) {
    console.error('Error starting surgery:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Complete a surgery
router.post('/records/:id/complete', auth, allowRoles('doctor', 'admin'), async (req, res) => {
  try {
    const { findings, complications, postOpPlan } = req.body || {};
    const rec = await SurgeryRecord.findById(req.params.id);
    if (!rec) return res.status(404).send({ error: 'Record not found' });
    if (!['in_progress', 'planned'].includes(rec.status)) return res.status(400).send({ error: 'Only in-progress or planned surgeries can be completed' });
    if (!rec.startedAt) rec.startedAt = new Date();
    rec.status = 'completed';
    rec.endedAt = new Date();
    rec.findings = findings || rec.findings;
    rec.complications = complications || rec.complications;
    rec.postOpPlan = postOpPlan || rec.postOpPlan;
    await rec.save();
    res.json({ message: 'Surgery completed', record: rec });
  } catch (error) {
    console.error('Error completing surgery:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Cancel a surgery
router.post('/records/:id/cancel', auth, allowRoles('doctor', 'admin'), async (req, res) => {
  try {
    const rec = await SurgeryRecord.findById(req.params.id);
    if (!rec) return res.status(404).send({ error: 'Record not found' });
    if (rec.status === 'completed') return res.status(400).send({ error: 'Cannot cancel a completed surgery' });
    rec.status = 'cancelled';
    await rec.save();
    res.json({ message: 'Surgery cancelled', record: rec });
  } catch (error) {
    console.error('Error cancelling surgery:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
