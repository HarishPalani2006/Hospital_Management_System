const express = require('express');
const jwt = require('jsonwebtoken');
const ImagingOrder = require('../models/ImagingOrder');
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
    if (req.user.role !== 'radiologist' && req.user.role !== 'admin') {
      return res.status(403).send({ error: 'Not authorized' });
    }
    next();
  } catch (e) {
    return res.status(401).send({ error: 'Invalid token' });
  }
};

// List imaging orders (pending by default)
router.get('/orders', auth, async (req, res) => {
  try {
    const { status = 'pending' } = req.query;
    const list = await ImagingOrder.find({ status })
      .populate({ path: 'encounterId', select: 'patientId departmentId', populate: { path: 'patientId', select: 'firstName lastName email' } })
      .populate('orderedBy', 'firstName lastName');
    res.json(list);
  } catch (error) {
    console.error('Error fetching imaging orders:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Upload/complete imaging report
router.post('/orders/:id/complete', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { reportText, reportImages } = req.body || {};
    const order = await ImagingOrder.findById(id);
    if (!order) return res.status(404).send({ error: 'Imaging order not found' });

    order.status = 'completed';
    order.reportText = reportText || '';
    if (Array.isArray(reportImages)) {
      order.reportImages = reportImages.filter(Boolean);
    }
    order.completedAt = new Date();
    await order.save();
    // Notify patient and ordering doctor (if present)
    try {
      const enc = await Encounter.findById(order.encounterId).select('patientId');
      if (enc?.patientId) {
        await Notification.create({
          userId: enc.patientId,
          title: 'Imaging Report Available',
          message: `${order.modality || 'Imaging'} report is available`,
          type: 'imaging_report',
          refType: 'ImagingOrder',
          refId: order._id,
        });
      }
      if (order.orderedBy) {
        await Notification.create({
          userId: order.orderedBy,
          title: 'Imaging Report Completed',
          message: `${order.modality || 'Imaging'} completed for your patient`,
          type: 'imaging_report',
          refType: 'ImagingOrder',
          refId: order._id,
        });
      }
    } catch (e) { /* best-effort */ }

    res.json({ message: 'Imaging order completed', order });
  } catch (error) {
    console.error('Error completing imaging order:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
