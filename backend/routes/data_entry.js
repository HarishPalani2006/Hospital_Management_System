const express = require('express');
const jwt = require('jsonwebtoken');
const DataEntry = require('../models/DataEntry');
const Encounter = require('../models/Encounter');

const router = express.Router();

const auth = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).send({ error: 'No token provided' });
  try {
    const secret = process.env.JWT_SECRET || 'your_jwt_secret';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    if (req.user.role !== 'data_entry' && req.user.role !== 'admin') {
      return res.status(403).send({ error: 'Not authorized' });
    }
    next();
  } catch (e) {
    return res.status(401).send({ error: 'Invalid token' });
  }
};

// List encounters in this data entry's department (open by default)
router.get('/encounters', auth, async (req, res) => {
  try {
    const user = await DataEntry.findById(req.user.id);
    if (!user) return res.status(404).send({ error: 'Data Entry not found' });

    const { status = 'open' } = req.query;
    const q = { departmentId: user.departmentId };
    if (status) q.status = status;

    const list = await Encounter.find(q)
      .sort({ updatedAt: -1 })
      .populate('patientId', 'firstName lastName email')
      .populate('headDoctorId', 'firstName lastName')
      .populate('subDoctorId', 'firstName lastName');

    res.json(list);
  } catch (error) {
    console.error('Error listing encounters:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Add a data entry note to an encounter (e.g., discharge draft placeholder)
router.post('/encounters/:encounterId/notes', auth, async (req, res) => {
  try {
    const { encounterId } = req.params;
    const { text } = req.body || {};
    if (!text) return res.status(400).send({ error: 'text is required' });

    const enc = await Encounter.findById(encounterId);
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });

    enc.notes.push({ ts: new Date(), authorRole: 'data_entry', authorId: req.user.id, text });
    await enc.save();
    res.json({ message: 'Note added', encounterId: enc._id });
  } catch (error) {
    console.error('Error adding data entry note:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
