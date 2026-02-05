const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  code: { type: String, required: true, unique: true },
  description: { type: String },
  specialties: { type: [String], default: [] },
  headDoctors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' }], // multiple head doctors supported
  dataEntryPersons: [{ type: mongoose.Schema.Types.ObjectId, ref: 'DataEntry' }],
}, { timestamps: true });

const Department = mongoose.model('Department', departmentSchema);
module.exports = Department;
