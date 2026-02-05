const mongoose = require('mongoose');

const jobApplicationSchema = new mongoose.Schema({
  offerId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobOffer', required: true },
  name: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String },
  resumeUrl: { type: String },
  message: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('JobApplication', jobApplicationSchema);
