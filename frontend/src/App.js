import React from 'react';
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import './App.css';
import Home from './components/Home';
import Login from './components/Login';
import SignUp from './components/SignUp';
import Patient from './components/Patient';
import Doctor from './components/Doctors';
import Admin from './components/Admins';
import AdminManage from './components/AdminManage';
import AdminDepartments from './components/AdminDepartments';
import FeaturePage from './components/FeaturePage';
import JobOffers from './components/JobOffers';
import NurseDashboard from './components/NurseDashboard';
import ReceptionistAdmissions from './components/ReceptionistAdmissions';
import DataEntryDashboard from './components/DataEntryDashboard';
import PharmacistDashboard from './components/PharmacistDashboard';
import LabTechDashboard from './components/LabTechDashboard';
import RadiologistDashboard from './components/RadiologistDashboard';
import PatientPortal from './components/PatientPortal';

function App() {
  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/patient" element={<Patient />} />
          <Route path="/patient/portal" element={<PatientPortal />} />
          <Route path="/doctor" element={<Doctor />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/manage" element={<AdminManage />} />
          <Route path="/nurse" element={<NurseDashboard />} />
          <Route path="/receptionist" element={<ReceptionistAdmissions />} />
          <Route path="/data-entry" element={<DataEntryDashboard />} />
          <Route path="/pharmacist" element={<PharmacistDashboard />} />
          <Route path="/lab-tech" element={<LabTechDashboard />} />
          <Route path="/radiology" element={<RadiologistDashboard />} />
          <Route path="/admin/departments" element={<AdminDepartments />} />
          <Route path="/feature/:slug" element={<FeaturePage />} />
          <Route path="/jobs" element={<JobOffers />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;