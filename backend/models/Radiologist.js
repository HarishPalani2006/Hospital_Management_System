const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const radiologistSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phoneNumber: { type: String },
  modality: { type: String, enum: ['xray', 'ct', 'mri', 'ultrasound', 'nuclear', 'interventional'], default: 'xray' },
  role: { type: String, default: 'radiologist' }
}, { timestamps: true });

radiologistSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

module.exports = mongoose.model('Radiologist', radiologistSchema);
