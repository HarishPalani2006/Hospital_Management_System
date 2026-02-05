const express = require('express');
const Doctor = require('../models/Doctor');
const Admin = require('../models/Admin');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Meeting = require('../models/Meeting');
const JobOffer = require('../models/JobOffer');
// New role models
const Nurse = require('../models/Nurse');
const Pharmacist = require('../models/Pharmacist');
const LabTechnician = require('../models/LabTechnician');
const Radiologist = require('../models/Radiologist');
const Receptionist = require('../models/Receptionist');
const Department = require('../models/Department');
const DataEntry = require('../models/DataEntry');

const router = express.Router();

const auth = async (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).send({ error: 'No token provided' });
  }

  try {
    const secret = process.env.JWT_SECRET || 'your_jwt_secret';
    const decoded = jwt.verify(token, secret);
    // If role missing in token (older tokens), infer from DB for admin users
    if (!decoded.role && decoded.id) {
      try {
        const admin = await Admin.findById(decoded.id).select('_id');
        if (admin) {
          decoded.role = 'admin';
        }
      } catch (e) {
        // ignore lookup errors, proceed with whatever decoded has
      }
    }
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).send({ error: 'Invalid token' });
  }
};

// Simple RBAC helper with admin fallback check
const requireRoles = (...allowed) => async (req, res, next) => {
  try {
    if (!req.user) return res.status(403).send({ error: 'Not authorized' });
    if (allowed.includes(req.user.role)) return next();

    // Fallback: if admin is allowed but token role isn't 'admin', verify the user is an Admin in DB
    if (allowed.includes('admin')) {
      try {
        const admin = await Admin.findById(req.user.id).select('_id');
        if (admin) return next();
      } catch (e) {
        // ignore
      }
    }
    return res.status(403).send({ error: 'Not authorized' });
  } catch (e) {
    return res.status(403).send({ error: 'Not authorized' });
  }
};

router.post('/add-doctor', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send({ error: 'Not authorized to add doctors' });
  }

  const { firstName, lastName, email, specialty, licenseNumber, phoneNumber, password, doctorRole, tier, departmentId, supervisorId } = req.body;
  const normEmail = (email || '').trim().toLowerCase();

  try {
    // Validate head doctor constraints
    let payload = { firstName, lastName, email: normEmail, specialty, licenseNumber, phoneNumber, password, doctorRole };
    if (tier === 'head') {
      // Department is optional. If provided, validate. If not provided, auto-assign based on specialty.
      payload.tier = 'head';
      payload.supervisorId = null;
      let targetDeptId = departmentId;
      if (!targetDeptId) {
        // Try to find a department whose specialties include the doctor's specialty, or whose name matches
        const spec = String(specialty || '').trim();
        const slug = spec.toLowerCase().replace(/\s+/g, '_');
        let dept = await Department.findOne({
          $or: [
            { specialties: spec },
            { name: new RegExp(`^${spec}$`, 'i') },
            { code: new RegExp(`^${slug}$`, 'i') },
          ]
        });
        if (!dept) {
          // Create a new department from specialty
          const name = spec || 'General';
          const code = slug || 'general';
          dept = await Department.create({ name, code, description: `${name} Department`, specialties: spec ? [spec] : [] });
        }
        targetDeptId = dept._id;
      }
      if (targetDeptId) {
        const currentHeads = await Doctor.countDocuments({ departmentId: targetDeptId, tier: 'head' });
        if (currentHeads >= 3) {
          return res.status(400).send({ error: 'This department already has 3 head doctors' });
        }
        payload.departmentId = targetDeptId;
      }
    } else if (tier === 'sub') {
      // allow creating sub doctor directly under department without assigning supervisor here
      payload.tier = 'sub';
      if (departmentId) payload.departmentId = departmentId;
    } else {
      // If supervisorId is provided (assign under a head), set as sub doctor under head's department
      if (supervisorId) {
        const head = await Doctor.findById(supervisorId).select('_id tier departmentId');
        if (!head || head.tier !== 'head') {
          return res.status(400).send({ error: 'supervisorId must reference a head doctor' });
        }
        payload.tier = 'sub';
        payload.supervisorId = head._id;
        payload.departmentId = head.departmentId || payload.departmentId;
      }
    }

    const doctor = new Doctor(payload);
    await doctor.save();
    res.status(201).send({ message: 'Doctor added successfully', id: doctor._id, tier: doctor.tier, departmentId: doctor.departmentId });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).send({ error: 'Email or license number already exists' });
    }
    res.status(400).send({ error: error.message });
  }
});

// List head doctors (optionally filter by specialty or department)
router.get('/head-doctors', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { specialty, departmentId } = req.query || {};
    const q = { tier: 'head' };
    if (specialty) q.specialty = specialty;
    if (departmentId) q.departmentId = departmentId;
    const heads = await Doctor.find(q).select('_id firstName lastName email specialty departmentId');
    res.json(heads);
  } catch (error) {
    console.error('Error listing head doctors:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Department management (admin only)
router.post('/departments', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { name, code, description, specialties } = req.body || {};
    if (!name || !code) return res.status(400).send({ error: 'name and code are required' });
    let specs = Array.isArray(specialties) ? specialties : [];
    // Also support comma-separated string
    if (!Array.isArray(specialties) && typeof specialties === 'string') {
      specs = specialties.split(',').map(s => s.trim()).filter(Boolean);
    }
    const dept = await Department.create({ name, code, description, specialties: specs, headDoctors: [], dataEntryPersons: [] });
    res.status(201).json(dept);
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(400).send({ error: 'Department name or code already exists' });
    }
    console.error('Error creating department:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/departments', auth, requireRoles('admin'), async (req, res) => {
  try {
    const depts = await Department.find()
      .populate('headDoctors', 'firstName lastName email')
      .populate('dataEntryPersons', 'firstName lastName email');
    res.json(depts);
  } catch (error) {
    console.error('Error listing departments:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Seed a standard set of departments (admin only)
router.post('/departments/seed-defaults', auth, requireRoles('admin'), async (req, res) => {
  try {
    const defaults = [
      { name: 'General Medicine (General Physician)', code: 'general_medicine' },
      { name: 'Family Medicine', code: 'family_medicine' },
      { name: 'Internal Medicine', code: 'internal_medicine' },
      { name: 'Pediatrics', code: 'pediatrics' },
      { name: 'Neonatology', code: 'neonatology' },
      { name: 'Geriatrics', code: 'geriatrics' },
      { name: 'General Surgery (GS)', code: 'general_surgery' },
      { name: 'Orthopedics', code: 'orthopedics' },
      { name: 'Burns & Plastic Surgery', code: 'burns_plastic' },
      { name: 'Urology', code: 'urology' },
      { name: 'Cardiology', code: 'cardiology' },
      { name: 'Cardiothoracic Surgery', code: 'cts' },
      { name: 'Neurology', code: 'neurology' },
      { name: 'Neurosurgery', code: 'neurosurgery' },
      { name: 'Obstetrics', code: 'obstetrics' },
      { name: 'Gynecology', code: 'gynecology' },
      { name: 'Dermatology', code: 'dermatology' },
      { name: 'ENT (Otolaryngology)', code: 'ent' },
      { name: 'Ophthalmology', code: 'ophthalmology' },
      { name: 'Psychiatry', code: 'psychiatry' },
      { name: 'Pulmonology', code: 'pulmonology' },
      { name: 'Gastroenterology', code: 'gastroenterology' },
      { name: 'Hepatology', code: 'hepatology' },
      { name: 'Nephrology', code: 'nephrology' },
      { name: 'Endocrinology', code: 'endocrinology' },
      { name: 'Rheumatology', code: 'rheumatology' },
      { name: 'Hematology', code: 'hematology' },
      { name: 'Immunology & Allergy', code: 'immunology' },
      { name: 'Infectious Diseases', code: 'infectious_diseases' },
      { name: 'Oncology (Medical)', code: 'oncology_medical' },
      { name: 'Oncology (Surgical)', code: 'oncology_surgical' },
      { name: 'Radiation Oncology', code: 'oncology_radiation' },
      { name: 'Emergency Medicine', code: 'emergency' },
      { name: 'Trauma', code: 'trauma' },
      { name: 'Anesthesiology', code: 'anesthesiology' },
      { name: 'ICU/Critical Care', code: 'icu' },
      { name: 'Physiotherapy', code: 'physiotherapy' },
      { name: 'Rehabilitation', code: 'rehabilitation' },
      { name: 'Palliative Care', code: 'palliative_care' },
      { name: 'Nutrition & Dietetics', code: 'nutrition_dietetics' },
      { name: 'Radiology', code: 'radiology' },
      { name: 'Laboratory', code: 'laboratory' },
      { name: 'Pharmacy', code: 'pharmacy' },
      { name: 'Dentistry', code: 'dentistry' },
    ];
    const created = [];
    for (const d of defaults) {
      let doc = await Department.findOne({ code: d.code });
      if (!doc) {
        doc = await Department.create({ ...d, description: `${d.name} Department`, specialties: [] });
        created.push(doc);
      }
    }
    const all = await Department.find();
    res.json({ message: 'Defaults ensured', created: created.map(x => x.code), total: all.length, departments: all });
  } catch (error) {
    console.error('Error seeding default departments:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.post('/departments/:id/assign-heads', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { doctorIds } = req.body || {};
    if (!Array.isArray(doctorIds) || doctorIds.length !== 3) {
      return res.status(400).send({ error: 'doctorIds must be an array of exactly 3 doctor IDs' });
    }

    const dept = await Department.findById(id);
    if (!dept) return res.status(404).send({ error: 'Department not found' });

    // Validate all doctors exist
    const doctors = await Doctor.find({ _id: { $in: doctorIds } });
    if (doctors.length !== 3) return res.status(400).send({ error: 'One or more doctorIds are invalid' });

    // Safeguard: prevent any of these doctors from being head in a different department
    const conflicting = doctors.find(d => d.tier === 'head' && d.departmentId && String(d.departmentId) !== String(id));
    if (conflicting) {
      return res.status(400).send({ error: 'One of the selected doctors is already a head of another department' });
    }

    // Clear previous heads for this department
    await Doctor.updateMany({ departmentId: id, tier: 'head' }, { $set: { tier: 'none' } });

    // Set new heads
    await Doctor.updateMany({ _id: { $in: doctorIds } }, { $set: { departmentId: id, tier: 'head', supervisorId: null } });

    // Cleanup: ensure other departments do not still reference these heads
    await Department.updateMany({ _id: { $ne: id }, headDoctors: { $in: doctorIds } }, { $pull: { headDoctors: { $in: doctorIds } } });

    dept.headDoctors = doctorIds;
    await dept.save();

    const populated = await Department.findById(id)
      .populate('headDoctors', 'firstName lastName email')
      .populate('dataEntryPersons', 'firstName lastName email');
    res.json({ message: 'Assigned 3 head doctors', department: populated });
  } catch (error) {
    console.error('Error assigning head doctors:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.post('/departments/:id/assign-data-entry', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { dataEntryIds, headDoctorId } = req.body || {};
    if (!Array.isArray(dataEntryIds) || dataEntryIds.length === 0) {
      return res.status(400).send({ error: 'dataEntryIds must be a non-empty array' });
    }

    const dept = await Department.findById(id);
    if (!dept) return res.status(404).send({ error: 'Department not found' });

    const entries = await DataEntry.find({ _id: { $in: dataEntryIds } });
    if (entries.length !== dataEntryIds.length) return res.status(400).send({ error: 'One or more dataEntryIds are invalid' });

    // Update DataEntry docs with department and optional headDoctorId
    const update = { departmentId: id };
    if (headDoctorId) update.headDoctorId = headDoctorId;
    await DataEntry.updateMany({ _id: { $in: dataEntryIds } }, { $set: update });

    // Merge into Department.dataEntryPersons (unique)
    const existing = new Set((dept.dataEntryPersons || []).map(x => String(x)));
    for (const deId of dataEntryIds) existing.add(String(deId));
    dept.dataEntryPersons = Array.from(existing);
    await dept.save();

    const populated = await Department.findById(id)
      .populate('headDoctors', 'firstName lastName email')
      .populate('dataEntryPersons', 'firstName lastName email');
    res.json({ message: 'Assigned data entry staff', department: populated });
  } catch (error) {
    console.error('Error assigning data entry:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Assign Sub-Doctors under a Head Doctor (min 3) in a department
router.post('/departments/:id/assign-sub-doctors', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params; // department id
    const { headDoctorId, subDoctorIds } = req.body || {};
    if (!headDoctorId || !Array.isArray(subDoctorIds) || subDoctorIds.length < 3) {
      return res.status(400).send({ error: 'headDoctorId is required and subDoctorIds must have at least 3 doctors' });
    }

    const dept = await Department.findById(id);
    if (!dept) return res.status(404).send({ error: 'Department not found' });

    // Validate head doctor belongs to this department and is tier=head
    const head = await Doctor.findById(headDoctorId);
    if (!head || String(head.departmentId) !== String(id) || head.tier !== 'head') {
      return res.status(400).send({ error: 'headDoctorId must reference a head doctor in this department' });
    }

    // Validate sub doctors
    const subs = await Doctor.find({ _id: { $in: subDoctorIds } });
    if (subs.length !== subDoctorIds.length) return res.status(400).send({ error: 'One or more subDoctorIds are invalid' });

    // Assign sub doctors under this head
    await Doctor.updateMany({ _id: { $in: subDoctorIds } }, { $set: { departmentId: id, tier: 'sub', supervisorId: headDoctorId } });

    const result = await Doctor.find({ _id: { $in: subDoctorIds } }).select('firstName lastName email departmentId tier supervisorId');
    res.json({ message: 'Assigned sub-doctors under head doctor', subDoctors: result });
  } catch (error) {
    console.error('Error assigning sub doctors:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Assign Nurses under a Sub-Doctor
router.post('/sub-doctors/:subDoctorId/assign-nurses', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { subDoctorId } = req.params;
    const { nurseIds } = req.body || {};
    if (!Array.isArray(nurseIds) || nurseIds.length === 0) {
      return res.status(400).send({ error: 'nurseIds must be a non-empty array' });
    }

    const sub = await Doctor.findById(subDoctorId);
    if (!sub || sub.tier !== 'sub') return res.status(400).send({ error: 'subDoctorId must reference a valid sub-doctor' });

    const nurses = await Nurse.find({ _id: { $in: nurseIds } });
    if (nurses.length !== nurseIds.length) return res.status(400).send({ error: 'One or more nurseIds are invalid' });

    await Nurse.updateMany({ _id: { $in: nurseIds } }, { $set: { assignedSubDoctorId: subDoctorId, departmentId: sub.departmentId } });

    const result = await Nurse.find({ _id: { $in: nurseIds } }).select('firstName lastName email assignedSubDoctorId departmentId');
    res.json({ message: 'Assigned nurses under sub-doctor', nurses: result });
  } catch (error) {
    console.error('Error assigning nurses:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Verify staff existence by role and email (admin only)
router.get('/staff/verify', auth, requireRoles('admin'), async (req, res) => {
  try {
    const role = String(req.query.role || '').trim().toLowerCase();
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!role || !email) return res.status(400).send({ error: 'role and email are required' });

    const roleMap = {
      nurse: Nurse,
      pharmacist: Pharmacist,
      lab_technician: LabTechnician,
      radiologist: Radiologist,
      receptionist: Receptionist,
      data_entry: DataEntry,
      doctor: Doctor,
      patient: User,
    };
    const Model = roleMap[role];
    if (!Model) return res.status(400).send({ error: 'Unsupported role' });

    const escaped = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const emailRegex = new RegExp(`^${escaped}$`, 'i');
    const query = role === 'patient' ? { email: emailRegex, role: 'patient' } : { email: emailRegex };
    const doc = await Model.findOne(query).select('_id firstName lastName email');
    if (!doc) return res.status(404).send({ exists: false });
    res.json({ exists: true, id: doc._id, name: `${doc.firstName} ${doc.lastName}`, email: doc.email });
  } catch (error) {
    console.error('Error verifying staff:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Reset staff password (admin only)
router.post('/staff/reset-password', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { role, email, newPassword } = req.body || {};
    if (!role || !email || !newPassword) {
      return res.status(400).send({ error: 'role, email, and newPassword are required' });
    }

    const roleMap = {
      nurse: Nurse,
      pharmacist: Pharmacist,
      lab_technician: LabTechnician,
      radiologist: Radiologist,
      receptionist: Receptionist,
      data_entry: DataEntry,
      doctor: Doctor,
      patient: User,
    };
    const Model = roleMap[String(role).trim().toLowerCase()];
    if (!Model) return res.status(400).send({ error: 'Unsupported role' });

    const escaped = String(email).trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const emailRegex = new RegExp(`^${escaped}$`, 'i');
    const query = role === 'patient' ? { email: emailRegex, role: 'patient' } : { email: emailRegex };
    const doc = await Model.findOne(query);
    if (!doc) return res.status(404).send({ error: 'User not found' });

    doc.password = newPassword; // will be hashed by pre('save') hook
    await doc.save();
    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Error resetting password:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.post('/add-admin', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send({ error: 'Not authorized to add admins' });
  }

  const { firstName, lastName, email, password } = req.body;
  const normEmail = (email || '').trim().toLowerCase();

  try {
    const admin = new Admin({ firstName, lastName, email: normEmail, password });
    await admin.save();
    res.status(201).send({ message: 'Admin added successfully' });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).send({ error: 'Email already exists' });
    }
    res.status(400).send({ error: error.message });
  }
});

router.get('/profile', auth, async (req, res) => {
  try {
    const admin = await Admin.findById(req.user.id).select('-password');
    if (!admin) {
      return res.status(404).send({ error: 'Admin not found' });
    }
    res.json(admin);
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.put('/profile', auth, async (req, res) => {
  try {
    const { firstName, lastName, email } = req.body;
    const admin = await Admin.findById(req.user.id);
    if (!admin) {
      return res.status(404).send({ error: 'Admin not found' });
    }
    admin.firstName = firstName;
    admin.lastName = lastName;
    admin.email = email;
    await admin.save();
    const adminWithoutPassword = admin.toObject();
    delete adminWithoutPassword.password;
    res.json({ message: 'Profile updated successfully', admin: adminWithoutPassword });
  } catch (error) {
    console.error(error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/total-doctors', auth, async (req, res) => {
  try {
    const totalDoctors = await Doctor.countDocuments();
    res.json({ totalDoctors });
  } catch (error) {
    console.error('Error fetching total doctors:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/total-patients', auth, async (req, res) => {
  try {
    const totalPatients = await User.countDocuments({ role: 'patient' });
    res.json({ totalPatients });
  } catch (error) {
    console.error('Error fetching total patients:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/doctor-overview', auth, async (req, res) => {
  try {
    const doctors = await Doctor.find().select('firstName lastName specialty');
    const doctorOverview = await Promise.all(doctors.map(async (doctor) => {
      const uniquePatients = await Appointment.distinct('patientId', { doctorId: doctor._id });
      return {
        name: `${doctor.firstName} ${doctor.lastName}`,
        specialty: doctor.specialty,
        patients: uniquePatients.length
      };
    }));
    res.json(doctorOverview);
  } catch (error) {
    console.error('Error fetching doctor overview:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.get('/patient-overview', auth, async (req, res) => {
  try {
    const patients = await User.find({ role: 'patient' }).select('firstName lastName');
    const patientOverview = await Promise.all(patients.map(async (patient) => {
      const appointmentCount = await Appointment.countDocuments({ patientId: patient._id });
      return {
        name: `${patient.firstName} ${patient.lastName}`,
        appointments: appointmentCount
      };
    }));
    res.json(patientOverview);
  } catch (error) {
    console.error('Error fetching patient overview:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Role summary: counts across key staff roles
router.get('/roles/summary', auth, requireRoles('admin'), async (req, res) => {
  try {
    const [
      totalDoctors,
      totalPatients,
      totalNurses,
      totalPharmacists,
      totalLabTechs,
      totalRadiologists,
      totalReceptionists,
      totalDataEntries,
      totalDepartments,
    ] = await Promise.all([
      Doctor.countDocuments(),
      User.countDocuments({ role: 'patient' }),
      Nurse.countDocuments(),
      Pharmacist.countDocuments(),
      LabTechnician.countDocuments(),
      Radiologist.countDocuments(),
      Receptionist.countDocuments(),
      DataEntry.countDocuments(),
      Department.countDocuments(),
    ]);

    res.json({
      doctors: totalDoctors,
      patients: totalPatients,
      nurses: totalNurses,
      pharmacists: totalPharmacists,
      lab_technicians: totalLabTechs,
      radiologists: totalRadiologists,
      receptionists: totalReceptionists,
      data_entries: totalDataEntries,
      departments: totalDepartments,
    });
  } catch (error) {
    console.error('Error fetching role summary:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Generic staff creation endpoint
router.post('/staff', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { role, firstName, lastName, email, password, phoneNumber, specialty, modality, departmentId } = req.body;
    if (!role || !firstName || !lastName || !email || !password) {
      return res.status(400).send({ error: 'Missing required fields (role, firstName, lastName, email, password)' });
    }

    const roleMap = {
      nurse: Nurse,
      pharmacist: Pharmacist,
      lab_technician: LabTechnician,
      radiologist: Radiologist,
      receptionist: Receptionist,
      data_entry: DataEntry,
    };

    const Model = roleMap[role];
    if (!Model) {
      return res.status(400).send({ error: 'Unsupported role' });
    }

    const payload = { firstName, lastName, email: (email || '').trim().toLowerCase(), password, role };
    if (phoneNumber) payload.phoneNumber = phoneNumber;
    if (specialty) payload.specialty = specialty;
    if (modality) payload.modality = modality;

    // Allow admin to set department for nurses on creation
    if (role === 'nurse' && departmentId) {
      try {
        const dept = await Department.findById(departmentId).select('_id');
        if (!dept) return res.status(400).send({ error: 'Invalid departmentId' });
        payload.departmentId = dept._id;
      } catch (e) {
        return res.status(400).send({ error: 'Invalid departmentId' });
      }
    }

    const entity = new Model(payload);
    await entity.save();
    return res.status(201).json({ message: 'Staff created', id: entity._id, role });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(400).send({ error: 'Email already exists' });
    }
    console.error('Error creating staff:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// List staff by role
router.get('/staff', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { role } = req.query;
    if (!role) return res.status(400).send({ error: 'role query param is required' });

    const roleMap = {
      nurse: Nurse,
      pharmacist: Pharmacist,
      lab_technician: LabTechnician,
      radiologist: Radiologist,
      receptionist: Receptionist,
      data_entry: DataEntry,
      doctor: Doctor,
      patient: User,
    };
    const Model = roleMap[role];
    if (!Model) return res.status(400).send({ error: 'Unsupported role' });

    // Choose projection fields by role to surface useful attributes in admin UI
    let projection = 'firstName lastName email';
    if (role === 'patient') {
      projection = 'firstName lastName email phoneNumber';
    } else if (role === 'doctor') {
      projection = 'firstName lastName email phoneNumber specialty doctorRole tier departmentId supervisorId';
    } else if (role === 'nurse') {
      projection = 'firstName lastName email phoneNumber departmentId assignedSubDoctorId';
    } else if (role === 'lab_technician') {
      projection = 'firstName lastName email phoneNumber specialty';
    } else if (role === 'radiologist') {
      projection = 'firstName lastName email phoneNumber modality';
    } else {
      projection = 'firstName lastName email phoneNumber';
    }

    const items = await Model.find(role === 'patient' ? { role: 'patient' } : {}).select(projection);
    res.json(items);
  } catch (error) {
    console.error('Error listing staff:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Update staff member (generic by role)
router.put('/staff/:role/:id', auth, requireRoles('admin'), async (req, res) => {
  try {
    const role = String(req.params.role || '').trim().toLowerCase();
    const { id } = req.params;

    const roleMap = {
      nurse: Nurse,
      pharmacist: Pharmacist,
      lab_technician: LabTechnician,
      radiologist: Radiologist,
      receptionist: Receptionist,
      data_entry: DataEntry,
      doctor: Doctor,
      patient: User,
    };
    const Model = roleMap[role];
    if (!Model) return res.status(400).send({ error: 'Unsupported role' });

    // Whitelist updatable fields; doctor can accept additional hierarchy fields
    const body = req.body || {};
    const allowed = new Set(['firstName', 'lastName', 'email', 'phoneNumber', 'specialty', 'modality']);
    if (role === 'doctor') {
      ['doctorRole', 'tier', 'departmentId', 'supervisorId', 'licenseNumber'].forEach(f => allowed.add(f));
    }
    if (role === 'nurse') {
      // allow department reassignment for nurses
      ['departmentId', 'assignedSubDoctorId'].forEach(f => allowed.add(f));
    }
    if (role === 'patient') {
      // ensure only patient records are updated
      body.role = 'patient';
    }
    const update = {};
    Object.keys(body).forEach(k => { if (allowed.has(k)) update[k] = body[k]; });

    const query = role === 'patient' ? { _id: id, role: 'patient' } : { _id: id };
    const doc = await Model.findOneAndUpdate(query, { $set: update }, { new: true });
    if (!doc) return res.status(404).send({ error: 'Record not found' });
    res.json({ message: 'Updated successfully', item: doc });
  } catch (error) {
    console.error('Error updating staff:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Delete staff member (generic by role)
router.delete('/staff/:role/:id', auth, requireRoles('admin'), async (req, res) => {
  try {
    const role = String(req.params.role || '').trim().toLowerCase();
    const { id } = req.params;

    const roleMap = {
      nurse: Nurse,
      pharmacist: Pharmacist,
      lab_technician: LabTechnician,
      radiologist: Radiologist,
      receptionist: Receptionist,
      data_entry: DataEntry,
      doctor: Doctor,
      patient: User,
    };
    const Model = roleMap[role];
    if (!Model) return res.status(400).send({ error: 'Unsupported role' });

    const query = role === 'patient' ? { _id: id, role: 'patient' } : { _id: id };
    const doc = await Model.findOneAndDelete(query);
    if (!doc) return res.status(404).send({ error: 'Record not found' });
    res.json({ message: 'Deleted successfully' });
  } catch (error) {
    console.error('Error deleting staff:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Convenience: doctor-specific update/delete routes
router.put('/doctors/:id', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const allowed = ['firstName', 'lastName', 'email', 'phoneNumber', 'specialty', 'doctorRole', 'tier', 'departmentId', 'supervisorId', 'licenseNumber'];
    const update = {};
    (allowed).forEach(k => { if (k in (req.body || {})) update[k] = req.body[k]; });
    const doc = await Doctor.findByIdAndUpdate(id, { $set: update }, { new: true });
    if (!doc) return res.status(404).send({ error: 'Doctor not found' });
    res.json({ message: 'Doctor updated', doctor: doc });
  } catch (error) {
    console.error('Error updating doctor:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

router.delete('/doctors/:id', auth, requireRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await Doctor.findByIdAndDelete(id);
    if (!doc) return res.status(404).send({ error: 'Doctor not found' });
    res.json({ message: 'Doctor deleted' });
  } catch (error) {
    console.error('Error deleting doctor:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Create a job offer (admin only)
router.post('/job-offers', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).send({ error: 'Not authorized' });
    }
    const { title, description, department, location, startDate, endDate } = req.body;
    if (!title || !description || !department || !startDate || !endDate) {
      return res.status(400).send({ error: 'Missing required fields (title, description, department, startDate, endDate)' });
    }

    const parsedStart = new Date(startDate);
    const parsedEnd = new Date(endDate);
    if (isNaN(parsedStart.getTime())) {
      return res.status(400).send({ error: 'Invalid startDate. Provide a valid date string or timestamp.' });
    }
    if (isNaN(parsedEnd.getTime())) {
      return res.status(400).send({ error: 'Invalid endDate. Provide a valid date string or timestamp.' });
    }

    if (parsedEnd < parsedStart) {
      return res.status(400).send({ error: 'endDate must be on or after startDate' });
    }

    const offer = await JobOffer.create({ title, description, department, location, startDate: parsedStart, endDate: parsedEnd, postedBy: req.user.id });
    res.status(201).json(offer);
  } catch (error) {
    console.error('Error creating job offer:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Create a meeting (admin only)
router.post('/meetings', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).send({ error: 'Not authorized' });
    }

    const { title, info, doctorIds, date, time } = req.body;
    if (!title || !info || !Array.isArray(doctorIds) || doctorIds.length === 0 || !date || !time) {
      return res.status(400).send({ error: 'Missing required fields' });
    }

    const meeting = await Meeting.create({
      title,
      info,
      doctorIds,
      date: new Date(date),
      time,
      createdBy: req.user.id,
    });

    res.status(201).json(meeting);
  } catch (error) {
    console.error('Error creating meeting:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// List upcoming meetings (from start of today onwards), newest first by createdAt
router.get('/meetings/upcoming', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).send({ error: 'Not authorized' });
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const meetings = await Meeting.find({
      date: { $gte: startOfToday },
      status: { $ne: 'cancelled' }
    })
      .populate('doctorIds', 'firstName lastName')
      .sort({ createdAt: -1 });

    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const response = meetings.map(m => ({
      _id: m._id,
      title: m.title,
      info: m.info,
      date: m.date,
      time: m.time,
      status: m.status,
      doctors: m.doctorIds,
      createdAt: m.createdAt,
      isNew: (now - new Date(m.createdAt).getTime()) < oneDayMs,
    }));

    res.json(response);
  } catch (error) {
    console.error('Error fetching upcoming meetings:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
