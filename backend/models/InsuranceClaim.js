const mongoose = require('mongoose');

const insuranceClaimSchema = new mongoose.Schema({
  encounterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encounter', required: true },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  policyId: { type: mongoose.Schema.Types.ObjectId, ref: 'InsurancePolicy', required: true },
  invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'BillingInvoice' },
  claimNumber: { type: String },
  amountClaimed: { type: Number, default: 0, min: 0 },
  amountApproved: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['draft', 'submitted', 'approved', 'rejected', 'settled', 'cancelled'], default: 'draft' },
  submittedAt: { type: Date },
  decidedAt: { type: Date },
  notes: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('InsuranceClaim', insuranceClaimSchema);
