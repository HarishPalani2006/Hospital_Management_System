const mongoose = require('mongoose');

const labOrderSchema = new mongoose.Schema({
  encounterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encounter', required: true },
  orderedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  testType: { type: String, required: true },
  priority: { type: String, enum: ['routine', 'urgent'], default: 'routine' },
  status: { type: String, enum: ['pending', 'completed', 'cancelled'], default: 'pending' },
  resultText: { type: String },
  completedAt: { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('LabOrder', labOrderSchema);
