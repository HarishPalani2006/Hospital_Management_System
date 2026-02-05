const mongoose = require('mongoose');

const lineItemSchema = new mongoose.Schema({
  ts: { type: Date, default: Date.now },
  description: String,
  amount: { type: Number, required: true },
  code: String,
}, { _id: false });

const paymentSchema = new mongoose.Schema({
  ts: { type: Date, default: Date.now },
  method: { type: String },
  amount: { type: Number, required: true },
  reference: String,
}, { _id: false });

const billingAccountSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  encounterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encounter' },
  insurance: {
    provider: String,
    policyNo: String,
    coverage: Number,
    validFrom: Date,
    validTo: Date,
    attachments: [{ url: String, name: String }],
  },
  lineItems: [lineItemSchema],
  payments: [paymentSchema],
  status: { type: String, enum: ['open','closed'], default: 'open' },
  total: { type: Number, default: 0 },
  balance: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('BillingAccount', billingAccountSchema);
