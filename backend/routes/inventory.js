const express = require('express');
const jwt = require('jsonwebtoken');
const MedicationStock = require('../models/MedicationStock');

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

// List medications (with optional search and low-stock filter)
router.get('/medications', auth, async (req, res) => {
  try {
    const { q, low } = req.query;
    const filter = {};
    if (q) {
      filter.$or = [
        { name: new RegExp(q, 'i') },
        { strength: new RegExp(q, 'i') },
        { form: new RegExp(q, 'i') },
        { batchNumber: new RegExp(q, 'i') },
      ];
    }
    if (low === '1') {
      filter.$expr = { $lte: ['$currentStock', '$reorderLevel'] };
    }
    const list = await MedicationStock.find(filter).sort({ name: 1, strength: 1 });
    res.json(list);
  } catch (error) {
    console.error('Error listing medications:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Create a medication stock item
router.post('/medications', auth, async (req, res) => {
  try {
    const med = await MedicationStock.create(req.body || {});
    res.status(201).json({ message: 'Medication created', medication: med });
  } catch (error) {
    console.error('Error creating medication:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Update a medication stock item
router.put('/medications/:id', auth, async (req, res) => {
  try {
    const med = await MedicationStock.findByIdAndUpdate(req.params.id, req.body || {}, { new: true });
    if (!med) return res.status(404).send({ error: 'Medication not found' });
    res.json({ message: 'Medication updated', medication: med });
  } catch (error) {
    console.error('Error updating medication:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Adjust stock count (increment or decrement)
router.post('/medications/:id/adjust', auth, async (req, res) => {
  try {
    const { delta } = req.body || {};
    if (typeof delta !== 'number' || !Number.isFinite(delta)) return res.status(400).send({ error: 'delta must be a number' });
    const med = await MedicationStock.findById(req.params.id);
    if (!med) return res.status(404).send({ error: 'Medication not found' });
    med.currentStock = Math.max(0, Number(med.currentStock || 0) + delta);
    await med.save();
    res.json({ message: 'Stock adjusted', medication: med });
  } catch (error) {
    console.error('Error adjusting stock:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Delete a medication entry
router.delete('/medications/:id', auth, async (req, res) => {
  try {
    const med = await MedicationStock.findByIdAndDelete(req.params.id);
    if (!med) return res.status(404).send({ error: 'Medication not found' });
    res.json({ message: 'Medication deleted' });
  } catch (error) {
    console.error('Error deleting medication:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
