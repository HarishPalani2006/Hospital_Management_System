const express = require('express');
const jwt = require('jsonwebtoken');
const Nurse = require('../models/Nurse');
const User = require('../models/User');
const Encounter = require('../models/Encounter');
const Prescription = require('../models/Prescription');
const MedicationAdministration = require('../models/MedicationAdministration');
const LabOrder = require('../models/LabOrder');
const ImagingOrder = require('../models/ImagingOrder');

const router = express.Router();

const auth = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).send({ error: 'No token provided' });
  try {
    const secret = process.env.JWT_SECRET || 'your_jwt_secret';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    if (req.user.role !== 'nurse' && req.user.role !== 'admin') {
      return res.status(403).send({ error: 'Not authorized' });
    }
    next();
  } catch (e) {
    return res.status(401).send({ error: 'Invalid token' });
  }
};

// Get encounters for a patient within the nurse's department, with doctors populated
router.get('/patients/:patientId/encounters', auth, async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.user.id).select('_id departmentId');
    if (!nurse) return res.status(404).send({ error: 'Nurse not found' });
    const { patientId } = req.params;
    const encs = await Encounter.find({ patientId, departmentId: nurse.departmentId })
      .populate('headDoctorId', 'firstName lastName email tier')
      .populate('subDoctorId', 'firstName lastName email tier')
      .sort({ updatedAt: -1 });
    res.json(encs);
  } catch (error) {
    console.error('Error fetching patient encounters for nurse:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Get assigned patients for this nurse
router.get('/assigned-patients', auth, async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.user.id);
    if (!nurse) return res.status(404).send({ error: 'Nurse not found' });

    const patients = await User.find({ _id: { $in: nurse.patients || [] }, role: 'patient' })
      .select('_id firstName lastName email');

    // also fetch open encounters per patient in nurse's department
    const encounters = await Encounter.find({
      patientId: { $in: patients.map(p => p._id) },
      departmentId: nurse.departmentId,
      status: 'open',
    }).select('_id patientId departmentId headDoctorId subDoctorId status updatedAt createdAt');

    res.json({ patients, encounters });
  } catch (error) {
    console.error('Error fetching assigned patients:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// List all patients with open encounters in nurse's department
router.get('/department/patients', auth, async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.user.id).select('_id departmentId');
    if (!nurse) return res.status(404).send({ error: 'Nurse not found' });

    const encs = await Encounter.find({ departmentId: nurse.departmentId, status: 'open' })
      .select('patientId')
      .populate('patientId', 'firstName lastName email');

    const patients = [];
    const seen = new Set();
    for (const e of encs) {
      const pid = String(e.patientId?._id || '');
      if (pid && !seen.has(pid)) { seen.add(pid); patients.push(e.patientId); }
    }
    res.json(patients);
  } catch (error) {
    console.error('Error fetching department patients:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Completed lab and imaging results for an encounter
router.get('/encounters/:encounterId/results', auth, async (req, res) => {
  try {
    const { encounterId } = req.params;
    const [labs, imaging] = await Promise.all([
      LabOrder.find({ encounterId, status: 'completed' }).select('_id testType priority resultText completedAt createdAt'),
      ImagingOrder.find({ encounterId, status: 'completed' }).select('_id modality bodyPart priority reportText completedAt createdAt'),
    ]);
    res.json({ labResults: labs, imagingResults: imaging });
  } catch (error) {
    console.error('Error fetching results for encounter:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Add a vital entry to an encounter
router.post('/encounters/:encounterId/vitals', auth, async (req, res) => {
  try {
    const { encounterId } = req.params;
    const { bp, hr, spo2, temp, rr, status } = req.body || {};
    const [enc, nurse] = await Promise.all([
      Encounter.findById(encounterId),
      Nurse.findById(req.user.id).select('_id departmentId'),
    ]);
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });
    if (!nurse) return res.status(404).send({ error: 'Nurse not found' });
    if (String(enc.departmentId) !== String(nurse.departmentId)) {
      return res.status(403).send({ error: 'Not authorized for this encounter' });
    }

    enc.vitals.push({ ts: new Date(), bp, hr, spo2, temp, rr, nurseId: nurse._id, status: status === 'pending' ? 'pending' : 'completed' });
    await enc.save();
    res.json({ message: 'Vitals recorded', encounterId: enc._id });
  } catch (error) {
    console.error('Error adding vitals:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Update a specific vitals entry
router.put('/encounters/:encounterId/vitals/:vitalId', auth, async (req, res) => {
  try {
    const { encounterId, vitalId } = req.params;
    const { bp, hr, spo2, temp, rr, status } = req.body || {};
    const nurse = await Nurse.findById(req.user.id).select('_id departmentId');
    if (!nurse) return res.status(404).send({ error: 'Nurse not found' });

    const enc = await Encounter.findById(encounterId);
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });
    if (String(enc.departmentId) !== String(nurse.departmentId)) {
      return res.status(403).send({ error: 'Not authorized for this encounter' });
    }

    const v = enc.vitals.id(vitalId);
    if (!v) return res.status(404).send({ error: 'Vitals entry not found' });
    if (typeof bp !== 'undefined') v.bp = bp;
    if (typeof hr !== 'undefined') v.hr = hr;
    if (typeof spo2 !== 'undefined') v.spo2 = spo2;
    if (typeof temp !== 'undefined') v.temp = temp;
    if (typeof rr !== 'undefined') v.rr = rr;
    if (status === 'pending' || status === 'completed') v.status = status;
    await enc.save();
    res.json({ message: 'Vitals updated', vital: v });
  } catch (error) {
    console.error('Error updating vitals:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Delete a specific vitals entry
router.delete('/encounters/:encounterId/vitals/:vitalId', auth, async (req, res) => {
  try {
    const { encounterId, vitalId } = req.params;
    const nurse = await Nurse.findById(req.user.id).select('_id departmentId');
    if (!nurse) return res.status(404).send({ error: 'Nurse not found' });

    const enc = await Encounter.findById(encounterId);
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });
    if (String(enc.departmentId) !== String(nurse.departmentId)) {
      return res.status(403).send({ error: 'Not authorized for this encounter' });
    }

    const v = enc.vitals.id(vitalId);
    if (!v) return res.status(404).send({ error: 'Vitals entry not found' });
    v.deleteOne();
    await enc.save();
    res.json({ message: 'Vitals deleted' });
  } catch (error) {
    console.error('Error deleting vitals:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Add a nursing note to an encounter
router.post('/encounters/:encounterId/notes', auth, async (req, res) => {
  try {
    const { encounterId } = req.params;
    const { text } = req.body || {};
    if (!text) return res.status(400).send({ error: 'text is required' });

    const [enc, nurse] = await Promise.all([
      Encounter.findById(encounterId),
      Nurse.findById(req.user.id).select('_id departmentId'),
    ]);
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });
    if (!nurse) return res.status(404).send({ error: 'Nurse not found' });
    if (String(enc.departmentId) !== String(nurse.departmentId)) {
      return res.status(403).send({ error: 'Not authorized for this encounter' });
    }

    enc.notes.push({ ts: new Date(), authorRole: 'nurse', authorId: req.user.id, text });
    await enc.save();
    res.json({ message: 'Note added', encounterId: enc._id });
  } catch (error) {
    console.error('Error adding note:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Simple today tasks placeholder
router.get('/today-tasks', auth, async (req, res) => {
  try {
    const nurse = await Nurse.findById(req.user.id);
    if (!nurse) return res.status(404).send({ error: 'Nurse not found' });

    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(); end.setHours(23, 59, 59, 999);

    const openEncounters = await Encounter.find({ departmentId: nurse.departmentId, status: 'open' })
      .populate('patientId', 'firstName lastName');

    // Hide encounters where there is already a completed vitals entry today
    const tasks = [];
    for (const e of openEncounters) {
      const hasCompletedToday = (e.vitals || []).some(v => v.status === 'completed' && v.ts >= start && v.ts <= end);
      if (!hasCompletedToday) {
        tasks.push({
          encounterId: e._id,
          patient: `${e.patientId?.firstName || ''} ${e.patientId?.lastName || ''}`.trim(),
          type: 'vitals_check',
          due: new Date(),
          note: 'Routine vitals check',
        });
      }
    }

    res.json(tasks);
  } catch (error) {
    console.error('Error fetching tasks:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;

// List prescriptions for an encounter (for MAR)
router.get('/encounters/:encounterId/prescriptions', auth, async (req, res) => {
  try {
    const { encounterId } = req.params;
    const rx = await Prescription.find({ encounterId }).select('_id items status prescriberId createdAt');
    res.json(rx);
  } catch (error) {
    console.error('Error fetching prescriptions for encounter:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Record a medication administration for a prescription item
router.post('/encounters/:encounterId/administer', auth, async (req, res) => {
  try {
    const { encounterId } = req.params;
    const { prescriptionId, itemIndex, status, note } = req.body || {};
    if (!prescriptionId || typeof itemIndex !== 'number') {
      return res.status(400).send({ error: 'prescriptionId and itemIndex are required' });
    }

    const enc = await Encounter.findById(encounterId);
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });

    const rx = await Prescription.findOne({ _id: prescriptionId, encounterId });
    if (!rx) return res.status(404).send({ error: 'Prescription not found for this encounter' });
    if (!rx.items || itemIndex < 0 || itemIndex >= rx.items.length) {
      return res.status(400).send({ error: 'Invalid itemIndex' });
    }

    const entry = await MedicationAdministration.create({
      prescriptionId,
      itemIndex,
      encounterId,
      nurseId: req.user.id,
      status: status || 'given',
      note: note || '',
    });

    res.status(201).json({ message: 'Medication administration recorded', administration: entry });
  } catch (error) {
    console.error('Error recording medication administration:', error);
    res.status(500).send({ error: 'Server error' });
  }
});
