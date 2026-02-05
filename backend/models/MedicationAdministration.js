const mongoose = require('mongoose');

const medicationAdministrationSchema = new mongoose.Schema({
  prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', required: true },
  itemIndex: { type: Number, required: true },
  encounterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encounter', required: true },
  nurseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Nurse', required: true },
  status: { type: String, enum: ['given', 'held', 'refused'], default: 'given' },
  note: { type: String },
  ts: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model('MedicationAdministration', medicationAdministrationSchema);
