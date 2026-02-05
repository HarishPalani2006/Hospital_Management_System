const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors'); // Add this line

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/Harish')
  .then(() => console.log('Connected to MongoDB'))
  .catch((err) => console.error('Could not connect to MongoDB', err));

// Routes
app.use('/api/signup', require('./routes/signup'));
app.use('/api/login', require('./routes/login'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/doctor', require('./routes/doctor'));
app.use('/api/patient', require('./routes/patient'));
app.use('/api/public', require('./routes/public'));
app.use('/api/receptionist', require('./routes/receptionist'));
app.use('/api/nurse', require('./routes/nurse'));
app.use('/api/pharmacist', require('./routes/pharmacist'));
app.use('/api/data-entry', require('./routes/data_entry'));
app.use('/api/lab-tech', require('./routes/lab_tech'));
app.use('/api/radiology', require('./routes/radiology'));
app.use('/api/billing', require('./routes/billing'));
app.use('/api/insurance', require('./routes/insurance'));
app.use('/api/surgery', require('./routes/surgery'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/notifications', require('./routes/notifications'));

// Root route
app.get('/', (req, res) => {
  res.send('Welcome to the Hospital Management System API');
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
