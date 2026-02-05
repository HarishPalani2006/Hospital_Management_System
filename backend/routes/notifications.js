const express = require('express');
const jwt = require('jsonwebtoken');
const Notification = require('../models/Notification');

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

// List my notifications (optionally unread only)
router.get('/my', auth, async (req, res) => {
  try {
    const { unread } = req.query;
    const filter = { userId: req.user.id };
    if (unread === '1') filter.read = false;
    const list = await Notification.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json(list);
  } catch (error) {
    console.error('Error listing notifications:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Mark a notification as read
router.post('/:id/read', auth, async (req, res) => {
  try {
    const n = await Notification.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, { read: true }, { new: true });
    if (!n) return res.status(404).send({ error: 'Notification not found' });
    res.json({ message: 'Marked as read', notification: n });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Mark all my notifications read
router.post('/read-all', auth, async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.user.id, read: false }, { $set: { read: true } });
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
