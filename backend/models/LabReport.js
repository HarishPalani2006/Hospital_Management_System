const mongoose = require('mongoose');

const labReportSchema = new mongoose.Schema({
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'LabOrder', required: true },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LabTechnician', required: true },
  results: { type: Object, default: {} },
  attachments: [{ url: String, name: String }],
}, { timestamps: true });

module.exports = mongoose.model('LabReport', labReportSchema);
