const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  medication: { type: String, required: true },
  dosage: { type: String, required: true },
  frequency: { type: String, required: true },
  route: { type: String },
  duration: { type: String },
  notes: { type: String },
}, { _id: false });

const prescriptionSchema = new mongoose.Schema({
  encounterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encounter', required: true },
  prescriberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  items: { type: [itemSchema], validate: v => Array.isArray(v) && v.length > 0 },
  status: { type: String, enum: ['draft','approved','dispensed','cancelled'], default: 'approved' },
}, { timestamps: true });

const Prescription = mongoose.model('Prescription', prescriptionSchema);

module.exports = Prescription;
