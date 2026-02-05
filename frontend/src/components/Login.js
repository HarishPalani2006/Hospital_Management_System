import React, { useState } from 'react';
import { Shield, User, Stethoscope, Eye, EyeOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Login = () => {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState('patient');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const roles = [
    { id: 'admin', label: 'Admin', icon: Shield },
    { id: 'patient', label: 'Patient', icon: User },
    { id: 'doctor', label: 'Doctor', icon: Stethoscope },
    { id: 'nurse', label: 'Nurse', icon: User },
    { id: 'pharmacist', label: 'Pharmacist', icon: User },
    { id: 'lab_technician', label: 'Lab Technician', icon: User },
    { id: 'radiologist', label: 'Radiologist', icon: User },
    { id: 'receptionist', label: 'Receptionist', icon: User },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch('http://localhost:5000/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, role: selectedRole }),
      });
      if (response.ok) {
        const data = await response.json();
        localStorage.setItem('token', data.token);
        localStorage.setItem('userRole', data.role);
        localStorage.setItem('userEmail', email);
        // Redirect based on role
        if (data.role === 'admin') {
          navigate('/admin');
        } else if (data.role === 'doctor') {
          navigate('/doctor');
        } else if (data.role === 'patient') {
          navigate('/patient');
        } else if (data.role === 'nurse') {
          navigate('/nurse');
        } else if (data.role === 'receptionist') {
          navigate('/receptionist');
        } else if (data.role === 'data_entry') {
          navigate('/data-entry');
        } else if (data.role === 'pharmacist') {
          navigate('/pharmacist');
        } else if (data.role === 'lab_technician') {
          navigate('/lab-tech');
        } else if (data.role === 'radiologist') {
          navigate('/radiology');
        } else {
          // For other staff roles without dedicated dashboards yet
          navigate('/');
        }
      } else {
        // Try to parse JSON first; if that fails, fall back to text or status
        let backendMessage = '';
        try {
          const errorData = await response.json();
          backendMessage = errorData?.error || JSON.stringify(errorData);
        } catch (_) {
          try {
            backendMessage = await response.text();
          } catch (_) {
            backendMessage = '';
          }
        }
        setError(backendMessage || `Login failed (HTTP ${response.status}).`);
      }
    } catch (error) {
      setError('Unable to reach server. Please ensure the backend is running on http://localhost:5000 and try again.');
    }
  };

  return (
    <div className="min-h-screen bg-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="bg-blue-600 p-6 text-white">
          <h2 className="text-2xl font-bold text-center">Login to HealthCare Portal</h2>
          <p className="text-center text-blue-100 mt-1">Access your account</p>
        </div>
        <div className="p-6">
          <div className="mb-6">
            <label htmlFor="role" className="block text-lg font-medium text-gray-700 mb-1 text-left">Role</label>
            <select
              id="role"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              {roles.map((role) => (
                <option key={role.id} value={role.id}>{role.label}</option>
              ))}
            </select>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-lg font-medium text-gray-700 mb-1 text-left">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-lg font-medium text-gray-700 mb-1 text-left">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-400" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-400" />
                  )}
                </button>
              </div>
            </div>
            <div>
              {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
            </div>
            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 transition-colors"
            >
              Login as {roles.find((r) => r.id === selectedRole)?.label}
            </button>
          </form>
        </div>
        <div className="bg-gray-50 px-6 py-4 text-center">
          <p className="text-sm text-gray-600">
            Don't have an account?{' '}
            <button onClick={() => navigate('/signup')} className="text-blue-600 font-semibold hover:underline">
              Sign up
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;