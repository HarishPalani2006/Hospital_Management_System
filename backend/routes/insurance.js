const express = require('express');
const jwt = require('jsonwebtoken');
const InsurancePolicy = require('../models/InsurancePolicy');
const InsuranceClaim = require('../models/InsuranceClaim');
const Encounter = require('../models/Encounter');
const BillingInvoice = require('../models/BillingInvoice');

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

// Policies CRUD
router.post('/policies', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const policy = await InsurancePolicy.create(req.body || {});
    res.status(201).json({ message: 'Policy created', policy });
  } catch (error) {
    console.error('Error creating policy:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/policies', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const { patientId } = req.query;
    const q = patientId ? { patientId } : {};
    const list = await InsurancePolicy.find(q).sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    console.error('Error listing policies:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/policies/:id', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const policy = await InsurancePolicy.findById(req.params.id);
    if (!policy) return res.status(404).send({ error: 'Policy not found' });
    res.json(policy);
  } catch (error) {
    console.error('Error fetching policy:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.put('/policies/:id', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const policy = await InsurancePolicy.findByIdAndUpdate(req.params.id, req.body || {}, { new: true });
    if (!policy) return res.status(404).send({ error: 'Policy not found' });
    res.json({ message: 'Policy updated', policy });
  } catch (error) {
    console.error('Error updating policy:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.delete('/policies/:id', auth, allowRoles('admin'), async (req, res) => {
  try {
    const policy = await InsurancePolicy.findByIdAndDelete(req.params.id);
    if (!policy) return res.status(404).send({ error: 'Policy not found' });
    res.json({ message: 'Policy deleted' });
  } catch (error) {
    console.error('Error deleting policy:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Claims
router.post('/claims', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const { encounterId, policyId, invoiceId, claimNumber, notes } = req.body || {};
    if (!encounterId || !policyId) return res.status(400).send({ error: 'encounterId and policyId are required' });
    const enc = await Encounter.findById(encounterId).populate('patientId');
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });

    let amountClaimed = 0;
    if (invoiceId) {
      const inv = await BillingInvoice.findById(invoiceId);
      if (!inv) return res.status(404).send({ error: 'Invoice not found' });
      amountClaimed = inv.total;
    }

    const claim = await InsuranceClaim.create({
      encounterId,
      patientId: enc.patientId?._id,
      policyId,
      invoiceId: invoiceId || undefined,
      claimNumber: claimNumber || '',
      amountClaimed,
      status: 'draft',
      notes: notes || '',
    });
    res.status(201).json({ message: 'Claim created', claim });
  } catch (error) {
    console.error('Error creating claim:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/claims', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const { encounterId, patientId, status } = req.query;
    const q = {};
    if (encounterId) q.encounterId = encounterId;
    if (patientId) q.patientId = patientId;
    if (status) q.status = status;
    const list = await InsuranceClaim.find(q).sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    console.error('Error listing claims:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/claims/:id', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const claim = await InsuranceClaim.findById(req.params.id);
    if (!claim) return res.status(404).send({ error: 'Claim not found' });
    res.json(claim);
  } catch (error) {
    console.error('Error fetching claim:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.put('/claims/:id', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const claim = await InsuranceClaim.findByIdAndUpdate(req.params.id, req.body || {}, { new: true });
    if (!claim) return res.status(404).send({ error: 'Claim not found' });
    res.json({ message: 'Claim updated', claim });
  } catch (error) {
    console.error('Error updating claim:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Claim state transitions
router.post('/claims/:id/submit', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const claim = await InsuranceClaim.findById(req.params.id);
    if (!claim) return res.status(404).send({ error: 'Claim not found' });
    if (claim.status !== 'draft') return res.status(400).send({ error: 'Only draft claims can be submitted' });
    claim.status = 'submitted';
    claim.submittedAt = new Date();
    await claim.save();
    res.json({ message: 'Claim submitted', claim });
  } catch (error) {
    console.error('Error submitting claim:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.post('/claims/:id/approve', auth, allowRoles('admin'), async (req, res) => {
  try {
    const { amountApproved } = req.body || {};
    const claim = await InsuranceClaim.findById(req.params.id);
    if (!claim) return res.status(404).send({ error: 'Claim not found' });
    if (claim.status !== 'submitted') return res.status(400).send({ error: 'Only submitted claims can be approved' });
    claim.status = 'approved';
    claim.amountApproved = typeof amountApproved === 'number' ? amountApproved : claim.amountClaimed;
    claim.decidedAt = new Date();
    await claim.save();
    res.json({ message: 'Claim approved', claim });
  } catch (error) {
    console.error('Error approving claim:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.post('/claims/:id/reject', auth, allowRoles('admin'), async (req, res) => {
  try {
    const { notes } = req.body || {};
    const claim = await InsuranceClaim.findById(req.params.id);
    if (!claim) return res.status(404).send({ error: 'Claim not found' });
    if (claim.status !== 'submitted') return res.status(400).send({ error: 'Only submitted claims can be rejected' });
    claim.status = 'rejected';
    claim.decidedAt = new Date();
    claim.notes = notes || claim.notes;
    await claim.save();
    res.json({ message: 'Claim rejected', claim });
  } catch (error) {
    console.error('Error rejecting claim:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.post('/claims/:id/settle', auth, allowRoles('admin'), async (req, res) => {
  try {
    const claim = await InsuranceClaim.findById(req.params.id);
    if (!claim) return res.status(404).send({ error: 'Claim not found' });
    if (!['approved'].includes(claim.status)) return res.status(400).send({ error: 'Only approved claims can be settled' });
    claim.status = 'settled';
    await claim.save();
    res.json({ message: 'Claim settled', claim });
  } catch (error) {
    console.error('Error settling claim:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
