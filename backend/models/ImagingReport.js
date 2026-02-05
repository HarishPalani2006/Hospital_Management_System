const mongoose = require('mongoose');

const imagingReportSchema = new mongoose.Schema({
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'ImagingOrder', required: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Radiologist', required: true },
  findings: String,
  impression: String,
  images: [{ url: String, name: String }],
}, { timestamps: true });

module.exports = mongoose.model('ImagingReport', imagingReportSchema);
