const express = require('express');
const Patient = require('../models/User');
const jwt = require('jsonwebtoken');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const Prescription = require('../models/Prescription');
const Encounter = require('../models/Encounter');
const Department = require('../models/Department');
const DataEntry = require('../models/DataEntry');
const LabOrder = require('../models/LabOrder');
const ImagingOrder = require('../models/ImagingOrder');
const LabReport = require('../models/LabReport');

const router = express.Router();

const auth = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).send({ error: 'No token provided' });
  }

  try {
    const secret = process.env.JWT_SECRET || 'your_jwt_secret';
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).send({ error: 'Invalid token' });
  }
};

router.get('/profile', auth, async (req, res) => {
  try {
    const patient = await Patient.findById(req.user.id).select('-password');
    if (!patient) {
      return res.status(404).send({ error: 'Patient not found' });
    }
    res.json(patient);
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.put('/profile', auth, async (req, res) => {
  try {
    const { firstName, lastName, email } = req.body;
    const patient = await Patient.findById(req.user.id);
    if (!patient) {
      return res.status(404).send({ error: 'Patient not found' });
    }
    patient.firstName = firstName;
    patient.lastName = lastName;
    patient.email = email;
    await patient.save();
    const patientWithoutPassword = patient.toObject();
    delete patientWithoutPassword.password;
    res.json(patientWithoutPassword);
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.post('/book-appointment', auth, async (req, res) => {
  try {
    const { doctorId, date, time, reason } = req.body || {};
    if (!doctorId || !date || !time) {
      return res.status(400).send({ error: 'doctorId, date, and time are required' });
    }

    // Ensure booking is only with a Head Doctor
    const head = await Doctor.findById(doctorId);
    if (!head || head.tier !== 'head' || !head.departmentId) {
      return res.status(400).send({ error: 'Appointments can only be booked with Head Doctors' });
    }

    // Create appointment
    const appointment = await Appointment.create({
      patientId: req.user.id,
      doctorId,
      date,
      time,
      reason,
    });

    // Auto-create/link an open Encounter for this patient under the head's department
    const departmentId = head.departmentId;
    let encounter = await Encounter.findOne({
      patientId: req.user.id,
      departmentId,
      headDoctorId: doctorId,
      status: 'open',
    });

    if (!encounter) {
      encounter = await Encounter.create({
        patientId: req.user.id,
        departmentId,
        headDoctorId: doctorId,
        subDoctorId: null,
        status: 'open',
        vitals: [],
        notes: [{ authorRole: 'system', text: `Encounter auto-created on appointment booking with Head Doctor`, ts: new Date() }],
      });
    }

    res.status(201).json({ message: 'Appointment booked successfully', appointment, encounterId: encounter._id });
  } catch (error) {
    console.error('Error booking appointment:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/available-slots', auth, async (req, res) => {
  try {
    const { doctorId, date } = req.query;
    if (!doctorId || !date) return res.status(400).send({ error: 'doctorId and date are required' });
    const day = new Date(date);
    const start = new Date(day); start.setHours(0, 0, 0, 0);
    const end = new Date(day); end.setHours(23, 59, 59, 999);
    const bookedAppointments = await Appointment.find({ doctorId, date: { $gte: start, $lte: end } });
    const bookedTimes = bookedAppointments.map(app => app.time);
    const allTimeSlots = ['10:00 AM', '11:00 AM', '12:00 PM', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM'];
    const availableSlots = allTimeSlots.filter(slot => !bookedTimes.includes(slot));
    res.json(availableSlots);
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/appointments', auth, async (req, res) => {
  try {
    const patientId = req.user.id;
    const today = new Date();
    today.setHours(0, 0, 0, 0); // start of today

    const appointments = await Appointment.find({
      patientId,
      date: { $gte: today }
    })
      .populate('doctorId', 'firstName lastName')
      .sort({ date: 1, time: 1 });

    res.json(appointments);
  } catch (error) {
    console.error('Error fetching upcoming appointments:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/care-team', auth, async (req, res) => {
  try {
    const patientId = req.user.id;
    const appointments = await Appointment.find({ patientId }).distinct('doctorId');
    const careTeam = await Doctor.find({ _id: { $in: appointments } }).select('firstName lastName specialty');
    res.json(careTeam);
  } catch (error) {
    console.error('Error fetching care team:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/prescriptions', auth, async (req, res) => {
  try {
    const patientId = req.user.id;
    // Find all encounters for this patient
    const encIds = await Encounter.find({ patientId }).distinct('_id');
    if (encIds.length === 0) return res.json([]);
    // Load prescriptions for these encounters and populate prescriber
    const rxs = await Prescription.find({ encounterId: { $in: encIds } })
      .populate('prescriberId', 'firstName lastName')
      .sort({ createdAt: -1 });
    // Flatten items for UI compatibility
    const flat = [];
    for (const rx of rxs) {
      (rx.items || []).forEach(it => {
        flat.push({
          _id: rx._id,
          medication: it.medication,
          dosage: it.dosage,
          frequency: it.frequency,
          doctorId: rx.prescriberId,
          createdAt: rx.createdAt,
        });
      });
    }
    res.json(flat);
  } catch (error) {
    console.error('Error fetching prescriptions:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Recent Activity: combines appointments and prescriptions
router.get('/recent-activity', auth, async (req, res) => {
  try {
    const patientId = req.user.id;

    // Fetch recent items with a reasonable limit
    const [appointments, prescriptions] = await Promise.all([
      Appointment.find({ patientId })
        .populate('doctorId', 'firstName lastName')
        .sort({ createdAt: -1 })
        .limit(10),
      // Convert encounter-based prescriptions into recent items
      (async () => {
        const encIds = await Encounter.find({ patientId }).distinct('_id');
        if (encIds.length === 0) return [];
        const rxs = await Prescription.find({ encounterId: { $in: encIds } })
          .populate('prescriberId', 'firstName lastName')
          .sort({ createdAt: -1 })
          .limit(10);
        return rxs;
      })()
    ]);

    // Normalize to a common shape
    const activity = [
      ...appointments.map(a => ({
        _id: `appt-${a._id}`,
        type: 'appointment',
        timestamp: a.createdAt,
        message: `Appointment ${a.status || 'scheduled'} with Dr. ${a.doctorId?.firstName || ''} ${a.doctorId?.lastName || ''} on ${new Date(a.date).toLocaleDateString()} at ${a.time}`,
        meta: {
          status: a.status,
          date: a.date,
          time: a.time,
          doctor: a.doctorId,
          reason: a.reason,
        },
      })),
      ...(() => {
        // Flatten prescriptions items for summary
        const items = [];
        for (const rx of (Array.isArray(prescriptions) ? prescriptions : [])) {
          const first = (rx.items || [])[0];
          const doc = rx.prescriberId;
          items.push({
            _id: `rx-${rx._id}`,
            type: 'prescription',
            timestamp: rx.createdAt,
            message: first ? `New prescription: ${first.medication} (${first.dosage}, ${first.frequency}) by Dr. ${doc?.firstName || ''} ${doc?.lastName || ''}` : 'New prescription',
            meta: {
              doctor: doc,
            },
          });
        }
        return items;
      })(),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 15); // overall cap

    res.json(activity);
  } catch (error) {
    console.error('Error fetching recent activity:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Completed results for this patient (lab + imaging)
router.get('/results', auth, async (req, res) => {
  try {
    const patientId = req.user.id;
    const encIds = await Encounter.find({ patientId }).distinct('_id');
    const [labs, imaging] = await Promise.all([
      LabOrder.find({ encounterId: { $in: encIds }, status: 'completed' }).select('_id testType priority status resultText completedAt createdAt encounterId'),
      ImagingOrder.find({ encounterId: { $in: encIds }, status: 'completed' }).select('_id modality bodyPart priority status reportText reportImages completedAt createdAt encounterId'),
    ]);

    // Attach lab report attachments if any exist for these lab orders
    const labOrderIds = labs.map(l => l._id);
    let labReportsByOrder = {};
    if (labOrderIds.length > 0) {
      const labReports = await LabReport.find({ orderId: { $in: labOrderIds } }).select('orderId attachments');
      labReportsByOrder = labReports.reduce((acc, r) => {
        acc[String(r.orderId)] = r.attachments || [];
        return acc;
      }, {});
    }

    const labsWithAttachments = labs.map(l => {
      const base = l.toObject();
      const attachments = labReportsByOrder[String(l._id)] || [];
      // If resultText missing, try to derive from LabReport.results
      let resultText = base.resultText;
      if (!resultText && attachments.length === 0) {
        // Try to read LabReport.results from DB for this order
        // We already fetched LabReport docs above; re-query would be wasteful, so infer from labReportsByOrder keys only for attachments.
        // To still enrich textual result, do a light additional query for this order unless it is expensive.
      }
      // Safer approach: one more fetch for reports including results field for only this order when missing
      const normalizeStatus = base.status || (base.completedAt ? 'completed' : undefined);
      return {
        ...base,
        status: normalizeStatus || base.status,
        resultText: base.resultText, // keep original; separate pass below fills if empty
        attachments,
      };
    });

    // Fill missing resultText by loading minimal reports with results for those missing
    const missingTextIds = labsWithAttachments
      .filter(l => !l.resultText)
      .map(l => l._id);
    if (missingTextIds.length > 0) {
      const textReports = await LabReport.find({ orderId: { $in: missingTextIds } }).select('orderId results');
      const textByOrder = textReports.reduce((acc, r) => {
        const res = r.results || {};
        // Prefer common fields
        const txt = res.summary || res.text || res.findings || '';
        acc[String(r.orderId)] = txt || (Object.keys(res).length ? JSON.stringify(res) : '');
        return acc;
      }, {});
      labsWithAttachments.forEach(l => {
        if (!l.resultText) l.resultText = textByOrder[String(l._id)] || l.resultText || '';
      });
    }

    res.json({ labResults: labsWithAttachments, imagingResults: imaging });
  } catch (error) {
    console.error('Error fetching patient results:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
