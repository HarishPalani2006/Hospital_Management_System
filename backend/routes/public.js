const express = require('express');
const JobOffer = require('../models/JobOffer');
const JobApplication = require('../models/JobApplication');
const Doctor = require('../models/Doctor');

const router = express.Router();

// List active job offers (public)
router.get('/job-offers', async (req, res) => {
  try {
    const now = new Date();
    const offers = await JobOffer.find({
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now },
    }).sort({ createdAt: -1 });
    res.json(offers);
  } catch (error) {
    console.error('Error fetching job offers:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Public: list all doctors with designation for booking (optional filters: departmentId, specialty)
router.get('/doctors', async (req, res) => {
  try {
    const { departmentId, specialty } = req.query;
    const query = {};
    if (departmentId) query.departmentId = departmentId;
    if (specialty) query.specialty = specialty;
    const doctors = await Doctor.find(query).select('_id firstName lastName specialty tier doctorRole departmentId');
    res.json(doctors);
  } catch (error) {
    console.error('Error fetching doctors:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

// Apply to a job offer (public)
router.post('/job-offers/apply', async (req, res) => {
  try {
    const { offerId, name, email, phone, resumeUrl, message } = req.body;
    if (!offerId || !name || !email) {
      return res.status(400).send({ error: 'offerId, name, and email are required' });
    }
    const application = await JobApplication.create({ offerId, name, email, phone, resumeUrl, message });
    res.status(201).json({ message: 'Application submitted', application });
  } catch (error) {
    console.error('Error submitting job application:', error);
    res.status(500).send({ error: 'Server error' });
  }
});

module.exports = router;

// Public: list head doctors (optionally filter by departmentId)
router.get('/head-doctors', async (req, res) => {
  try {
    const { departmentId } = req.query;
    const query = { tier: 'head' };
    if (departmentId) query.departmentId = departmentId;
    const heads = await Doctor.find(query).select('_id firstName lastName email specialty departmentId');
    res.json(heads);
  } catch (error) {
    console.error('Error fetching head doctors:', error);
    res.status(500).send({ error: 'Server error' });
  }
});
