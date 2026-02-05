const express = require('express');
const jwt = require('jsonwebtoken');
const BillingInvoice = require('../models/BillingInvoice');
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

function computeTotals(items = []) {
  let subtotal = 0;
  let taxTotal = 0;
  const normalized = (items || []).map(it => {
    const qty = Number(it.quantity || 0);
    const unit = Number(it.unitPrice || 0);
    const taxP = Number(it.taxPercent || 0);
    const amount = Math.max(0, qty * unit);
    subtotal += amount;
    taxTotal += (amount * taxP) / 100;
    return {
      description: it.description,
      code: it.code || '',
      quantity: qty,
      unitPrice: unit,
      taxPercent: taxP,
      amount,
    };
  });
  const total = subtotal + taxTotal;
  return { items: normalized, subtotal, taxTotal, total };
}

// Create a draft invoice for an encounter
router.post('/invoices', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const { encounterId, currency = 'INR', notes = '' } = req.body || {};
    if (!encounterId) return res.status(400).send({ error: 'encounterId is required' });
    const enc = await Encounter.findById(encounterId).populate('patientId departmentId');
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });

    const invoice = await BillingInvoice.create({
      encounterId,
      patientId: enc.patientId?._id,
      departmentId: enc.departmentId || undefined,
      createdBy: req.user.id,
      createdByRole: req.user.role === 'receptionist' ? 'Receptionist' : req.user.role === 'data_entry' ? 'DataEntry' : 'Admin',
      currency,
      status: 'draft',
      items: [],
      subtotal: 0,
      taxTotal: 0,
      total: 0,
      notes,
    });
    res.status(201).json({ message: 'Invoice created', invoice });
  } catch (error) {
    console.error('Error creating invoice:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Get invoices for an encounter
router.get('/encounters/:encounterId/invoices', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const { encounterId } = req.params;
    const list = await BillingInvoice.find({ encounterId }).sort({ createdAt: -1 });
    res.json(list);
  } catch (error) {
    console.error('Error fetching encounter invoices:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Get a single invoice
router.get('/invoices/:id', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const inv = await BillingInvoice.findById(req.params.id);
    if (!inv) return res.status(404).send({ error: 'Invoice not found' });
    res.json(inv);
  } catch (error) {
    console.error('Error fetching invoice:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Set or replace items on an invoice (draft only)
router.put('/invoices/:id/items', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const { items } = req.body || {};
    if (!Array.isArray(items)) return res.status(400).send({ error: 'items must be an array' });
    const inv = await BillingInvoice.findById(req.params.id);
    if (!inv) return res.status(404).send({ error: 'Invoice not found' });
    if (inv.status !== 'draft') return res.status(400).send({ error: 'Only draft invoices can be edited' });
    const totals = computeTotals(items);
    inv.items = totals.items;
    inv.subtotal = totals.subtotal;
    inv.taxTotal = totals.taxTotal;
    inv.total = totals.total;
    await inv.save();
    res.json({ message: 'Items updated', invoice: inv });
  } catch (error) {
    console.error('Error updating items:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Issue an invoice (lock items)
router.post('/invoices/:id/issue', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const inv = await BillingInvoice.findById(req.params.id);
    if (!inv) return res.status(404).send({ error: 'Invoice not found' });
    if (inv.status !== 'draft') return res.status(400).send({ error: 'Only draft invoices can be issued' });
    if ((inv.items || []).length === 0) return res.status(400).send({ error: 'Add at least one item before issuing' });
    inv.status = 'issued';
    await inv.save();
    res.json({ message: 'Invoice issued', invoice: inv });
  } catch (error) {
    console.error('Error issuing invoice:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Add a payment to an invoice
router.post('/invoices/:id/payments', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const { amount, method, reference } = req.body || {};
    if (typeof amount !== 'number' || amount <= 0) return res.status(400).send({ error: 'amount must be > 0' });
    const inv = await BillingInvoice.findById(req.params.id);
    if (!inv) return res.status(404).send({ error: 'Invoice not found' });
    if (inv.status === 'cancelled') return res.status(400).send({ error: 'Cannot add payment to cancelled invoice' });

    inv.payments.push({ amount, method: method || 'cash', reference: reference || '' });

    const paid = (inv.payments || []).reduce((s, p) => s + Number(p.amount || 0), 0);
    if (paid >= inv.total) inv.status = 'paid';
    else if (inv.status === 'draft') inv.status = 'issued';

    await inv.save();
    res.json({ message: 'Payment recorded', invoice: inv });
  } catch (error) {
    console.error('Error adding payment:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Cancel an invoice
router.post('/invoices/:id/cancel', auth, allowRoles('receptionist', 'data_entry', 'admin'), async (req, res) => {
  try {
    const inv = await BillingInvoice.findById(req.params.id);
    if (!inv) return res.status(404).send({ error: 'Invoice not found' });
    if (inv.status === 'paid') return res.status(400).send({ error: 'Cannot cancel a paid invoice' });
    inv.status = 'cancelled';
    await inv.save();
    res.json({ message: 'Invoice cancelled', invoice: inv });
  } catch (error) {
    console.error('Error cancelling invoice:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
