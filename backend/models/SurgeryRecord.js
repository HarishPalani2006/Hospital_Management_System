const mongoose = require('mongoose');

const surgeryTeamSchema = new mongoose.Schema({
  role: { type: String, enum: ['surgeon', 'assistant', 'nurse', 'anesthetist', 'tech'], required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
});

const surgeryRecordSchema = new mongoose.Schema({
  encounterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encounter', required: true },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },

  procedureName: { type: String, required: true },
  indication: { type: String },
  scheduledAt: { type: Date },
  startedAt: { type: Date },
  endedAt: { type: Date },

  status: { type: String, enum: ['planned', 'in_progress', 'completed', 'cancelled'], default: 'planned' },
  findings: { type: String },
  complications: { type: String },
  postOpPlan: { type: String },

  team: { type: [surgeryTeamSchema], default: [] },
  notes: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('SurgeryRecord', surgeryRecordSchema);
