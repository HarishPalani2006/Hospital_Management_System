const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['lab_result', 'imaging_report', 'prescription', 'appointment', 'system'], default: 'system' },
  refType: { type: String }, // e.g., LabOrder, ImagingOrder, Prescription
  refId: { type: mongoose.Schema.Types.ObjectId },
  read: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('Notification', notificationSchema);
