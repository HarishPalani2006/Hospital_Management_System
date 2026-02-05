const mongoose = require('mongoose');

const vitalSchema = new mongoose.Schema({
  ts: { type: Date, default: Date.now },
  bp: String,
  hr: Number,
  spo2: Number,
  temp: Number,
  rr: Number,
  nurseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Nurse' },
  status: { type: String, enum: ['pending', 'completed'], default: 'completed' },
});

const noteSchema = new mongoose.Schema({
  ts: { type: Date, default: Date.now },
  authorRole: String,
  authorId: { type: mongoose.Schema.Types.ObjectId },
  text: String,
}, { _id: false });

const encounterSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
  headDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
  subDoctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
  dataEntryId: { type: mongoose.Schema.Types.ObjectId, ref: 'DataEntry' },
  status: { type: String, enum: ['open', 'discharged', 'cancelled'], default: 'open' },
  vitals: [vitalSchema],
  notes: [noteSchema],
  orders: {
    labs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'LabOrder' }],
    imaging: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ImagingOrder' }],
  },
  prescriptions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Prescription' }],
  dischargeSummaryId: { type: mongoose.Schema.Types.ObjectId, ref: 'DischargeSummary' },
}, { timestamps: true });

module.exports = mongoose.model('Encounter', encounterSchema);
