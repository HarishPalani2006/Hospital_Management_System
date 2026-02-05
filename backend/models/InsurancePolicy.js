const mongoose = require('mongoose');

const insurancePolicySchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  provider: { type: String, required: true },
  policyNumber: { type: String, required: true },
  planName: { type: String },
  coveragePercent: { type: Number, default: 0, min: 0, max: 100 },
  validFrom: { type: Date },
  validTo: { type: Date },
  active: { type: Boolean, default: true },
  notes: { type: String },
}, { timestamps: true });

insurancePolicySchema.index({ patientId: 1, policyNumber: 1 }, { unique: true });

module.exports = mongoose.model('InsurancePolicy', insurancePolicySchema);
