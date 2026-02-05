const mongoose = require('mongoose');

const dischargeSummarySchema = new mongoose.Schema({
  encounterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encounter', required: true },
  preparedByDataEntryId: { type: mongoose.Schema.Types.ObjectId, ref: 'DataEntry' },
  reviewedBySubDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
  signedByHeadDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
  summary: { type: String },
  dischargeMedications: [{
    medication: String,
    dosage: String,
    frequency: String,
    duration: String,
    notes: String,
  }],
  followUps: [{ date: Date, departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' }, notes: String }],
}, { timestamps: true });

module.exports = mongoose.model('DischargeSummary', dischargeSummarySchema);
