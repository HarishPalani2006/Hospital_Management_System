const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const dataEntrySchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: 'data_entry' },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  headDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
}, { timestamps: true });

dataEntrySchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

module.exports = mongoose.model('DataEntry', dataEntrySchema);
