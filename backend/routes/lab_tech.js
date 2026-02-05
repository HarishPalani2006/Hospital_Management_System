const express = require('express');
const jwt = require('jsonwebtoken');
const LabOrder = require('../models/LabOrder');
const Encounter = require('../models/Encounter');
const Notification = require('../models/Notification');

const router = express.Router();

const auth = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).send({ error: 'No token provided' });
  try {
    const secret = process.env.JWT_SECRET || 'your_jwt_secret';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    if (req.user.role !== 'lab_technician' && req.user.role !== 'admin') {
      return res.status(403).send({ error: 'Not authorized' });
    }
    next();
  } catch (e) {
    return res.status(401).send({ error: 'Invalid token' });
  }
};

// List lab orders (pending by default)
router.get('/orders', auth, async (req, res) => {
  try {
    const { status = 'pending' } = req.query;
    const list = await LabOrder.find({ status })
      .populate({ path: 'encounterId', select: 'patientId departmentId', populate: { path: 'patientId', select: 'firstName lastName email' } })
      .populate('orderedBy', 'firstName lastName');
    res.json(list);
  } catch (error) {
    console.error('Error fetching lab orders:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Upload/complete lab result
router.post('/orders/:id/complete', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { resultText } = req.body || {};
    const order = await LabOrder.findById(id);
    if (!order) return res.status(404).send({ error: 'Lab order not found' });

    order.status = 'completed';
    order.resultText = resultText || '';
    order.completedAt = new Date();
    await order.save();
    // Notify patient and ordering doctor (if present)
    try {
      const enc = await Encounter.findById(order.encounterId).select('patientId');
      if (enc?.patientId) {
        await Notification.create({
          userId: enc.patientId,
          title: 'Lab Result Available',
          message: `${order.testType || 'Lab test'} result is available`,
          type: 'lab_result',
          refType: 'LabOrder',
          refId: order._id,
        });
      }
      if (order.orderedBy) {
        await Notification.create({
          userId: order.orderedBy,
          title: 'Lab Result Completed',
          message: `${order.testType || 'Lab test'} completed for your patient`,
          type: 'lab_result',
          refType: 'LabOrder',
          refId: order._id,
        });
      }
    } catch (e) { /* best-effort */ }

    res.json({ message: 'Lab order completed', order });
  } catch (error) {
    console.error('Error completing lab order:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
