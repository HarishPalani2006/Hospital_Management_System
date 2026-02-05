const express = require('express');
const Doctor = require('../models/Doctor');
const jwt = require('jsonwebtoken');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const Prescription = require('../models/Prescription');
const Meeting = require('../models/Meeting');
const Encounter = require('../models/Encounter');
const LabOrder = require('../models/LabOrder');
const ImagingOrder = require('../models/ImagingOrder');
const MedicationAdministration = require('../models/MedicationAdministration');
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
    const doctor = await Doctor.findById(req.user.id).select('-password');
    if (!doctor) {
      return res.status(404).send({ error: 'Doctor not found' });
    }
    res.json(doctor);
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Distinct patients under this doctor's care (based on encounters)
router.get('/my-patients', auth, async (req, res) => {
  try {
    const doctorId = req.user.id;
    // Load current doctor to infer team visibility
    const me = await Doctor.findById(doctorId).select('_id tier supervisorId departmentId');
    const or = [{ subDoctorId: doctorId }, { headDoctorId: doctorId }];
    // If sub doctor, also see encounters under their head doctor
    if (me && me.tier === 'sub' && me.supervisorId) {
      or.push({ headDoctorId: me.supervisorId });
    }
    // If head doctor, also include sub doctors under them
    if (me && me.tier === 'head') {
      const subs = await Doctor.find({ supervisorId: me._id }).select('_id');
      const subIds = subs.map(s => s._id);
      if (subIds.length) or.push({ subDoctorId: { $in: subIds } });
    }
    const encounters = await Encounter.find({ $or: or }).select('patientId updatedAt createdAt');

    const uniqueIds = Array.from(new Set(encounters.map(e => String(e.patientId))));
    if (uniqueIds.length === 0) return res.json([]);
    const patients = await User.find({ _id: { $in: uniqueIds }, role: 'patient' })
      .select('firstName lastName email phoneNumber');
    res.json(patients);
  } catch (error) {
    console.error('Error fetching my patients:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Open (or reuse) an encounter for a patient for this doctor
router.post('/encounters/open', auth, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { patientId, departmentId } = req.body || {};
    if (!patientId) return res.status(400).send({ error: 'patientId is required' });

    // If there is already an open encounter for this doctor and patient, reuse it
    let enc = await Encounter.findOne({ patientId, status: 'open', $or: [{ subDoctorId: doctorId }, { headDoctorId: doctorId }] }).sort({ createdAt: -1 });
    if (!enc) {
      enc = await Encounter.create({ patientId, departmentId: departmentId || undefined, subDoctorId: doctorId, status: 'open' });
    }
    res.status(201).json({ message: 'Encounter open', encounter: enc });
  } catch (error) {
    console.error('Error opening encounter:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Close an encounter explicitly
router.post('/encounters/:encounterId/close', auth, async (req, res) => {
  try {
    const { encounterId } = req.params;
    const doctorId = req.user.id;
    const enc = await Encounter.findById(encounterId);
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });
    if (String(enc.subDoctorId) !== String(doctorId) && String(enc.headDoctorId) !== String(doctorId)) {
      return res.status(403).send({ error: 'Not authorized for this encounter' });
    }
    enc.status = 'discharged';
    await enc.save();
    res.json({ message: 'Encounter closed', encounter: enc });
  } catch (error) {
    console.error('Error closing encounter:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Upcoming meetings for this doctor
router.get('/meetings/upcoming', auth, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const meetings = await Meeting.find({
      doctorIds: doctorId,
      date: { $gte: startOfToday },
      status: { $ne: 'cancelled' }
    })
      .populate('doctorIds', 'firstName lastName')
      .sort({ date: 1, time: 1 });

    res.json(meetings);
  } catch (error) {
    console.error('Error fetching doctor upcoming meetings:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.put('/profile', auth, async (req, res) => {
  try {
    const { firstName, lastName, email, specialty, licenseNumber, phoneNumber } = req.body;
    const doctor = await Doctor.findById(req.user.id);
    if (!doctor) {
      return res.status(404).send({ error: 'Doctor not found' });
    }
    doctor.firstName = firstName;
    doctor.lastName = lastName;
    doctor.email = email;
    doctor.specialty = specialty;
    doctor.licenseNumber = licenseNumber;
    doctor.phoneNumber = phoneNumber;
    await doctor.save();
    const doctorWithoutPassword = doctor.toObject();
    delete doctorWithoutPassword.password;
    res.json(doctorWithoutPassword);
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/all', async (req, res) => {
  try {
    const doctors = await Doctor.find().select('firstName lastName specialty');
    res.json(doctors);
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/patients-with-appointments', auth, async (req, res) => {
  try {
    const me = await Doctor.findById(req.user.id).select('_id tier supervisorId');
    const effectiveDoctorId = me && me.tier === 'sub' && me.supervisorId ? me.supervisorId : req.user.id;
    const appointments = await Appointment.find({ doctorId: effectiveDoctorId }).sort({ date: 1 });
    const patientIds = [...new Set(appointments.map(app => app.patientId.toString()))];

    const patients = await User.find({ _id: { $in: patientIds }, role: 'patient' });

    const patientsWithAppointments = patients.map(patient => {
      const patientAppointments = appointments.filter(app => app.patientId.toString() === patient._id.toString());
      const lastVisit = patientAppointments.find(app => new Date(app.date) < new Date());
      const nextAppointment = patientAppointments.find(app => new Date(app.date) >= new Date());

      return {
        ...patient.toObject(),
        lastVisit: lastVisit ? lastVisit.date : null,
        nextAppointment: nextAppointment ? nextAppointment.date : null
      };
    });

    res.json(patientsWithAppointments);
  } catch (error) {
    console.error('Error fetching patients with appointments:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/available-slots', auth, async (req, res) => {
  try {
    const { patientId, date } = req.query;
    const me = await Doctor.findById(req.user.id).select('_id tier supervisorId');
    const doctorId = me && me.tier === 'sub' && me.supervisorId ? me.supervisorId : req.user.id; // use head doctor for slot lookup if sub
    if (!date) return res.status(400).send({ error: 'date is required' });
    const day = new Date(date);
    const start = new Date(day); start.setHours(0, 0, 0, 0);
    const end = new Date(day); end.setHours(23, 59, 59, 999);

    // Fetch booked appointments for the given doctor and date (day range)
    const bookedAppointments = await Appointment.find({ doctorId, date: { $gte: start, $lte: end } });
    const bookedTimes = bookedAppointments.map(app => app.time);

    // Define all possible time slots
    const allTimeSlots = ['10:00 AM', '11:00 AM', '12:00 PM', '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM'];

    // Filter out the booked time slots
    const availableSlots = allTimeSlots.filter(slot => !bookedTimes.includes(slot));

    res.json(availableSlots);
  } catch (error) {
    console.error('Error fetching available slots:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.post('/schedule-appointment', auth, async (req, res) => {
  try {
    const { patientId, date, time, reason } = req.body;
    const me = await Doctor.findById(req.user.id).select('_id tier supervisorId');
    const doctorId = me && me.tier === 'sub' && me.supervisorId ? me.supervisorId : req.user.id; // force assignment to head doctor if sub

    const appointment = new Appointment({
      patientId,
      doctorId,
      date,
      time,
      reason
    });

    await appointment.save();
    res.status(201).json({ message: 'Appointment scheduled successfully', appointment });
  } catch (error) {
    console.error('Error scheduling appointment:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Helper to resolve encounterId (back-compat):
// - prefer req.body.encounterId
// - else if patientId provided, try to find latest open encounter for this doctor
async function resolveEncounterId({ encounterId, patientId, autoCreate = false }, doctorId) {
  if (encounterId) return encounterId;
  if (!patientId) return null;
  // First try an open encounter
  let enc = await Encounter.findOne({
    patientId,
    status: 'open',
    $or: [{ subDoctorId: doctorId }, { headDoctorId: doctorId }],
  }).sort({ createdAt: -1 });
  if (enc) return String(enc._id);
  // Fallback to the most recent encounter (any status) for this doctor & patient
  enc = await Encounter.findOne({
    patientId,
    $or: [{ subDoctorId: doctorId }, { headDoctorId: doctorId }],
  }).sort({ createdAt: -1 });
  if (enc) return String(enc._id);
  if (autoCreate) {
    // Create a new open encounter linked to this doctor as subDoctor by default
    const created = await Encounter.create({
      patientId,
      subDoctorId: doctorId,
      status: 'open',
      vitals: [],
      notes: [{ authorRole: 'system', text: 'Encounter auto-created by clinical action', ts: new Date() }],
    });
    return String(created._id);
  }
  return null;
}

// Backward-compatible endpoint: will accept either a single item or an items[] array
router.post('/prescribe-medication', auth, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { encounterId, patientId, items, medication, dosage, frequency, route, duration, notes } = req.body || {};

    const resolvedEncounterId = await resolveEncounterId({ encounterId, patientId, autoCreate: true }, doctorId);
    if (!resolvedEncounterId) {
      return res.status(400).send({ error: 'patientId or encounterId is required' });
    }

    let finalItems = [];
    if (Array.isArray(items) && items.length > 0) {
      finalItems = items;
    } else if (medication && dosage && frequency) {
      finalItems = [{ medication, dosage, frequency, route, duration, notes }];
    } else {
      return res.status(400).send({ error: 'Provide items[] or medication/dosage/frequency' });
    }

    const prescription = await Prescription.create({
      encounterId: resolvedEncounterId,
      prescriberId: doctorId,
      items: finalItems,
    });

    res.status(201).json({ message: 'Prescription created successfully', prescription });
  } catch (error) {
    console.error('Error prescribing medication:', error);
    res.status(500).send({ error: 'Server error', details: error.message });
  }
});

// New canonical endpoint: create multi-item prescription for a specific encounter
router.post('/encounters/:encounterId/prescriptions', auth, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { encounterId } = req.params;
    const { items } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).send({ error: 'items must be a non-empty array' });
    }

    // Ensure doctor is part of the encounter
    const enc = await Encounter.findById(encounterId);
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });
    if (String(enc.subDoctorId) !== String(doctorId) && String(enc.headDoctorId) !== String(doctorId)) {
      return res.status(403).send({ error: 'Not authorized for this encounter' });
    }

    const prescription = await Prescription.create({
      encounterId,
      prescriberId: doctorId,
      items,
    });
    res.status(201).json({ message: 'Prescription created', prescription });
  } catch (error) {
    console.error('Error creating encounter prescription:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Get all prescriptions
router.get('/prescriptions', auth, async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ prescriberId: req.user.id });
    res.json(prescriptions);
  } catch (error) {
    console.error('Error fetching prescriptions:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Update a prescription
router.put('/prescriptions/:id', auth, async (req, res) => {
  try {
    const { items, status } = req.body || {};
    const update = {};
    if (Array.isArray(items) && items.length > 0) update.items = items;
    if (status) update.status = status;
    const prescription = await Prescription.findOneAndUpdate(
      { _id: req.params.id, prescriberId: req.user.id },
      update,
      { new: true }
    );
    if (!prescription) {
      return res.status(404).send({ error: 'Prescription not found' });
    }
    res.json(prescription);
  } catch (error) {
    console.error('Error updating prescription:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Delete a prescription
router.delete('/prescriptions/:id', auth, async (req, res) => {
  try {
    const prescription = await Prescription.findOneAndDelete({ _id: req.params.id, prescriberId: req.user.id });
    if (!prescription) {
      return res.status(404).send({ error: 'Prescription not found' });
    }
    res.json({ message: 'Prescription deleted successfully' });
  } catch (error) {
    console.error('Error deleting prescription:', error);
    res.status(500).send({ error: 'Server error', details: error.message });
  }
});

// Get all prescriptions by patient ID
router.get('/prescriptions/:patientId', auth, async (req, res) => {
  try {
    // find encounters for this patient where this doctor is involved
    const encounters = await Encounter.find({
      patientId: req.params.patientId,
      $or: [{ subDoctorId: req.user.id }, { headDoctorId: req.user.id }],
    }).select('_id');
    const encounterIds = encounters.map(e => e._id);
    const prescriptions = await Prescription.find({ prescriberId: req.user.id, encounterId: { $in: encounterIds } });
    res.json(prescriptions);
  } catch (error) {
    console.error('Error fetching prescriptions:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/appointments', auth, async (req, res) => {
  try {
    const me = await Doctor.findById(req.user.id).select('_id tier supervisorId');
    const doctorId = me && me.tier === 'sub' && me.supervisorId ? me.supervisorId : req.user.id; // show head doctor's appointments if sub
    const today = new Date();
    today.setHours(0, 0, 0, 0);  // Set to start of day

    const appointments = await Appointment.find({
      doctorId,
      date: {
        $gte: today,
        $lt: new Date(today.getTime() + 24 * 60 * 60 * 1000) // End of day
      }
    })
      .populate('patientId', 'firstName lastName')
      .sort({ time: 1 });

    res.json(appointments);
  } catch (error) {
    console.error('Error fetching appointments:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Appointments for a specific patient with this doctor (all-time)
router.get('/patient/:patientId/appointments', auth, async (req, res) => {
  try {
    const me = await Doctor.findById(req.user.id).select('_id tier supervisorId');
    const doctorId = me && me.tier === 'sub' && me.supervisorId ? me.supervisorId : req.user.id; // align with head doctor if sub
    const { patientId } = req.params;
    const appts = await Appointment.find({ doctorId, patientId })
      .sort({ date: -1, time: -1 });
    res.json(appts);
  } catch (error) {
    console.error('Error fetching patient appointments:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Create Lab Order (accepts encounterId or patientId to resolve current encounter)
router.post('/orders/lab', auth, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { encounterId, patientId, testType, priority } = req.body || {};
    if (!testType) return res.status(400).send({ error: 'testType is required' });

    const resolvedEncounterId = await resolveEncounterId({ encounterId, patientId, autoCreate: true }, doctorId);
    if (!resolvedEncounterId) return res.status(400).send({ error: 'encounterId or patientId with open encounter is required' });

    // Ensure doctor is part of the encounter
    const enc = await Encounter.findById(resolvedEncounterId);
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });
    if (String(enc.subDoctorId) !== String(doctorId) && String(enc.headDoctorId) !== String(doctorId)) {
      return res.status(403).send({ error: 'Not authorized for this encounter' });
    }

    const order = await LabOrder.create({
      encounterId: resolvedEncounterId,
      orderedBy: doctorId,
      testType,
      priority: priority || 'routine',
    });
    res.status(201).json({ message: 'Lab order created', order });
  } catch (error) {
    console.error('Error creating lab order:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Create Imaging Order
router.post('/orders/imaging', auth, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { encounterId, patientId, modality, bodyPart, priority } = req.body || {};
    if (!modality) return res.status(400).send({ error: 'modality is required' });

    const resolvedEncounterId = await resolveEncounterId({ encounterId, patientId, autoCreate: true }, doctorId);
    if (!resolvedEncounterId) return res.status(400).send({ error: 'encounterId or patientId with open encounter is required' });

    const enc = await Encounter.findById(resolvedEncounterId);
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });
    if (String(enc.subDoctorId) !== String(doctorId) && String(enc.headDoctorId) !== String(doctorId)) {
      return res.status(403).send({ error: 'Not authorized for this encounter' });
    }

    const order = await ImagingOrder.create({
      encounterId: resolvedEncounterId,
      orderedBy: doctorId,
      modality,
      bodyPart: bodyPart || '',
      priority: priority || 'routine',
    });
    res.status(201).json({ message: 'Imaging order created', order });
  } catch (error) {
    console.error('Error creating imaging order:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// List orders for an encounter
router.get('/encounters/:encounterId/orders', auth, async (req, res) => {
  try {
    const { encounterId } = req.params;
    const [labs, imaging] = await Promise.all([
      LabOrder.find({ encounterId }).sort({ createdAt: -1 }),
      ImagingOrder.find({ encounterId }).sort({ createdAt: -1 }),
    ]);
    // Attach lab report attachments
    const labOrderIds = labs.map(l => l._id);
    let attachmentsByOrder = {};
    if (labOrderIds.length) {
      const reports = await LabReport.find({ orderId: { $in: labOrderIds } }).select('orderId attachments');
      attachmentsByOrder = reports.reduce((acc, r) => { acc[String(r.orderId)] = r.attachments || []; return acc; }, {});
    }
    const labsWithAttachments = labs.map(l => ({ ...l.toObject(), attachments: attachmentsByOrder[String(l._id)] || [] }));
    res.json({ labOrders: labsWithAttachments, imagingOrders: imaging });
  } catch (error) {
    console.error('Error listing encounter orders:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Back-compat: get orders by patientId resolves to latest open encounter for this doctor
router.get('/orders', auth, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { patientId, encounterId } = req.query;
    const resolvedEncounterId = await resolveEncounterId({ encounterId, patientId }, doctorId);
    if (!resolvedEncounterId) {
      if (!patientId && !encounterId) {
        return res.status(400).send({ error: 'patientId or encounterId is required' });
      }
      // Return empty orders rather than error if none exists yet
      return res.json({ encounterId: null, labOrders: [], imagingOrders: [] });
    }
    const [labs, imaging] = await Promise.all([
      LabOrder.find({ encounterId: resolvedEncounterId }).sort({ createdAt: -1 }),
      ImagingOrder.find({ encounterId: resolvedEncounterId }).sort({ createdAt: -1 }),
    ]);
    const labOrderIds = labs.map(l => l._id);
    let attachmentsByOrder = {};
    if (labOrderIds.length) {
      const reports = await LabReport.find({ orderId: { $in: labOrderIds } }).select('orderId attachments');
      attachmentsByOrder = reports.reduce((acc, r) => { acc[String(r.orderId)] = r.attachments || []; return acc; }, {});
    }
    const labsWithAttachments = labs.map(l => ({ ...l.toObject(), attachments: attachmentsByOrder[String(l._id)] || [] }));
    res.json({ encounterId: resolvedEncounterId, labOrders: labsWithAttachments, imagingOrders: imaging });
  } catch (error) {
    console.error('Error resolving orders by patientId:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Encounter timeline (combined clinical stream)
router.get('/encounters/:encounterId/timeline', auth, async (req, res) => {
  try {
    const { encounterId } = req.params;
    const enc = await Encounter.findById(encounterId).lean();
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });

    const [rx, admins, labs, ims] = await Promise.all([
      Prescription.find({ encounterId }).lean(),
      MedicationAdministration.find({ encounterId }).lean(),
      LabOrder.find({ encounterId }).lean(),
      ImagingOrder.find({ encounterId }).lean(),
    ]);

    const timeline = [];
    (enc.vitals || []).forEach(v => timeline.push({ type: 'vital', ts: v.ts || enc.updatedAt || enc.createdAt, data: v }));
    (enc.notes || []).forEach(n => timeline.push({ type: 'note', ts: n.ts || enc.updatedAt || enc.createdAt, data: n }));
    rx.forEach(r => timeline.push({ type: 'prescription', ts: r.createdAt, data: r }));
    admins.forEach(a => timeline.push({ type: 'administration', ts: a.createdAt, data: a }));
    // Map lab attachments
    const labOrderIds = labs.map(l => l._id);
    let attachmentsByOrder = {};
    if (labOrderIds.length) {
      const reports = await LabReport.find({ orderId: { $in: labOrderIds } }).select('orderId attachments');
      attachmentsByOrder = reports.reduce((acc, r) => { acc[String(r.orderId)] = r.attachments || []; return acc; }, {});
    }
    labs.forEach(l => {
      const withAtt = { ...l, attachments: attachmentsByOrder[String(l._id)] || [] };
      timeline.push({ type: 'lab_order', ts: l.createdAt, data: withAtt });
    });
    ims.forEach(i => timeline.push({ type: 'imaging_order', ts: i.createdAt, data: i }));

    timeline.sort((a, b) => new Date(a.ts) - new Date(b.ts));
    res.json(timeline);
  } catch (error) {
    console.error('Error building encounter timeline:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Patient-wide timeline across all encounters with this doctor
router.get('/timeline/all', auth, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { patientId } = req.query;
    if (!patientId) return res.status(400).send({ error: 'patientId is required' });

    const encounters = await Encounter.find({
      patientId,
      $or: [{ subDoctorId: doctorId }, { headDoctorId: doctorId }],
    }).lean();

    if (!encounters || encounters.length === 0) return res.json([]);

    const encounterIds = encounters.map(e => String(e._id));
    const [rx, admins, labs, ims] = await Promise.all([
      Prescription.find({ encounterId: { $in: encounterIds } }).lean(),
      MedicationAdministration.find({ encounterId: { $in: encounterIds } }).lean(),
      LabOrder.find({ encounterId: { $in: encounterIds } }).lean(),
      ImagingOrder.find({ encounterId: { $in: encounterIds } }).lean(),
    ]);

    const timeline = [];
    encounters.forEach(enc => {
      (enc.vitals || []).forEach(v => timeline.push({ type: 'vital', ts: v.ts || enc.updatedAt || enc.createdAt, data: v }));
      (enc.notes || []).forEach(n => timeline.push({ type: 'note', ts: n.ts || enc.updatedAt || enc.createdAt, data: n }));
    });
    rx.forEach(r => timeline.push({ type: 'prescription', ts: r.createdAt, data: r }));
    admins.forEach(a => timeline.push({ type: 'administration', ts: a.createdAt, data: a }));
    // Attach lab report attachments
    const labOrderIds = labs.map(l => l._id);
    let attachmentsByOrder = {};
    if (labOrderIds.length) {
      const reports = await LabReport.find({ orderId: { $in: labOrderIds } }).select('orderId attachments');
      attachmentsByOrder = reports.reduce((acc, r) => { acc[String(r.orderId)] = r.attachments || []; return acc; }, {});
    }
    labs.forEach(l => {
      const withAtt = { ...l, attachments: attachmentsByOrder[String(l._id)] || [] };
      timeline.push({ type: 'lab_order', ts: l.createdAt, data: withAtt });
    });
    ims.forEach(i => timeline.push({ type: 'imaging_order', ts: i.createdAt, data: i }));

    timeline.sort((a, b) => new Date(a.ts) - new Date(b.ts));
    res.json(timeline);
  } catch (error) {
    console.error('Error building patient-wide timeline:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Back-compat: timeline by patientId resolves to latest open encounter for this doctor
router.get('/timeline', auth, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { patientId, encounterId } = req.query;
    const resolvedEncounterId = await resolveEncounterId({ encounterId, patientId }, doctorId);
    if (!resolvedEncounterId) return res.json([]);

    const enc = await Encounter.findById(resolvedEncounterId).lean();
    if (!enc) return res.status(404).send({ error: 'Encounter not found' });

    const [rx, admins, labs, ims] = await Promise.all([
      Prescription.find({ encounterId: resolvedEncounterId }).lean(),
      MedicationAdministration.find({ encounterId: resolvedEncounterId }).lean(),
      LabOrder.find({ encounterId: resolvedEncounterId }).lean(),
      ImagingOrder.find({ encounterId: resolvedEncounterId }).lean(),
    ]);

    const timeline = [];
    (enc.vitals || []).forEach(v => timeline.push({ type: 'vital', ts: v.ts || enc.updatedAt || enc.createdAt, data: v }));
    (enc.notes || []).forEach(n => timeline.push({ type: 'note', ts: n.ts || enc.updatedAt || enc.createdAt, data: n }));
    rx.forEach(r => timeline.push({ type: 'prescription', ts: r.createdAt, data: r }));
    admins.forEach(a => timeline.push({ type: 'administration', ts: a.createdAt, data: a }));
    const labOrderIds = labs.map(l => l._id);
    let attachmentsByOrder = {};
    if (labOrderIds.length) {
      const reports = await LabReport.find({ orderId: { $in: labOrderIds } }).select('orderId attachments');
      attachmentsByOrder = reports.reduce((acc, r) => { acc[String(r.orderId)] = r.attachments || []; return acc; }, {});
    }
    labs.forEach(l => {
      const withAtt = { ...l, attachments: attachmentsByOrder[String(l._id)] || [] };
      timeline.push({ type: 'lab_order', ts: l.createdAt, data: withAtt });
    });
    ims.forEach(i => timeline.push({ type: 'imaging_order', ts: i.createdAt, data: i }));

    timeline.sort((a, b) => new Date(a.ts) - new Date(b.ts));
    res.json(timeline);
  } catch (error) {
    console.error('Error resolving timeline:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;