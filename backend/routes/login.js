const express = require('express');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Admin = require('../models/Admin');
const Nurse = require('../models/Nurse');
const Pharmacist = require('../models/Pharmacist');
const LabTechnician = require('../models/LabTechnician');
const Radiologist = require('../models/Radiologist');
const Receptionist = require('../models/Receptionist');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const router = express.Router();

router.post('/', async (req, res) => {
  const rawEmail = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  const normalizedRole = String(req.body.role || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');

  console.log('Received login:', { email: rawEmail, role: normalizedRole });

  try {
    let user;
    // Map role to model where applicable
    const roleModelMap = {
      doctor: Doctor,
      admin: Admin,
      nurse: Nurse,
      pharmacist: Pharmacist,
      lab_technician: LabTechnician,
      radiologist: Radiologist,
      receptionist: Receptionist,
      data_entry: require('../models/DataEntry'),
    };

    const Model = roleModelMap[normalizedRole];
    // Escape regex special chars in email and do a case-insensitive exact match
    const escapedEmail = rawEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const emailRegex = new RegExp(`^${escapedEmail}$`, 'i');
    if (Model) {
      user = await Model.findOne({ email: emailRegex });
    } else {
      // Fallback to base User collection (e.g., patient)
      user = await User.findOne({ email: emailRegex, role: normalizedRole });
    }

    if (!user) {
      return res.status(400).send({ error: 'Invalid email or role' });
    }

    let isMatch = false;
    try {
      isMatch = await bcrypt.compare(password, user.password);
    } catch (e) {
      // proceed to plaintext fallback
    }

    if (!isMatch) {
      // Legacy fallback: older records may have plaintext passwords
      if (user.password === password) {
        // Migrate: rehash and save
        try {
          const saltRounds = 10;
          const hashed = await bcrypt.hash(password, saltRounds);
          user.password = hashed;
          await user.save();
          isMatch = true;
        } catch (e) {
          // If migration fails, still allow login this time but don't save
          isMatch = true;
        }
      }
    }

    if (!isMatch) {
      return res.status(400).send({ error: 'Invalid password' });
    }

    // Some older records may not have 'role' set on the user document.
    // Fall back to the normalizedRole provided at login time to ensure RBAC works.
    const effectiveRole = user.role || normalizedRole;
    const secret = process.env.JWT_SECRET || 'your_jwt_secret';
    const token = jwt.sign({ id: user._id, role: effectiveRole }, secret, { expiresIn: '24h' });
    res.send({ token, role: effectiveRole });
  } catch (error) {
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;
