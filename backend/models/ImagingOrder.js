const mongoose = require('mongoose');

const imagingOrderSchema = new mongoose.Schema({
  encounterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encounter', required: true },
  orderedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  modality: { type: String, enum: ['xray', 'ct', 'mri', 'ultrasound', 'nuclear', 'interventional'], required: true },
  bodyPart: { type: String },
  priority: { type: String, enum: ['routine', 'urgent'], default: 'routine' },
  status: { type: String, enum: ['pending', 'completed', 'cancelled'], default: 'pending' },
  reportText: { type: String },
  // Simple storage for images as base64 Data URLs; for production, use a file store (S3, Cloudinary) and save URLs
  reportImages: { type: [String], default: [] },
  completedAt: { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('ImagingOrder', imagingOrderSchema);
