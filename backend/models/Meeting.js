const mongoose = require('mongoose');

const meetingSchema = new mongoose.Schema({
  title: { type: String, required: true }, // short meeting title
  info: { type: String, required: true }, // details/agenda
  doctorIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true }], // one or more doctors
  date: { type: Date, required: true },
  time: { type: String, required: true },
  status: { type: String, enum: ['upcoming', 'completed', 'cancelled'], default: 'upcoming' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
}, { timestamps: true });

module.exports = mongoose.model('Meeting', meetingSchema);
