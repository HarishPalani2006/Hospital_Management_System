const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const labTechnicianSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phoneNumber: { type: String },
  specialty: { type: String, default: 'pathology' },
  role: { type: String, default: 'lab_technician' }
}, { timestamps: true });

labTechnicianSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

module.exports = mongoose.model('LabTechnician', labTechnicianSchema);
