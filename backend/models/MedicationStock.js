const mongoose = require('mongoose');

const medicationStockSchema = new mongoose.Schema({
  name: { type: String, required: true },
  strength: { type: String }, // e.g., 500 mg
  form: { type: String, enum: ['tablet', 'capsule', 'syrup', 'injection', 'ointment', 'other'], default: 'tablet' },
  pricePerUnit: { type: Number, default: 0, min: 0 },

  currentStock: { type: Number, default: 0, min: 0 },
  reorderLevel: { type: Number, default: 0, min: 0 },

  batchNumber: { type: String },
  expiryDate: { type: Date },

  notes: { type: String },
}, { timestamps: true });

medicationStockSchema.index({ name: 1, strength: 1, form: 1, batchNumber: 1 }, { unique: false });

module.exports = mongoose.model('MedicationStock', medicationStockSchema);
