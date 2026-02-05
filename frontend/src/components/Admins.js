import React, { useState, useEffect } from 'react';
import { Calendar, Clock, FileText, User, Users, ChevronDown, Home, UserCircle, Calendar as CalendarIcon, Eye, EyeOff, Hospital, Stethoscope, Activity, DollarSign, UserPlus, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Button = ({ children, variant = 'primary', className = '', ...props }) => (
  <button
    className={`inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${variant === 'primary'
        ? 'text-white bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'
        : variant === 'outline'
          ? 'text-blue-600 border-blue-600 hover:bg-blue-50 focus:ring-blue-500'
          : 'text-blue-600 border-blue-600 hover:bg-blue-50 focus:ring-blue-500'
      } ${className}`}
    {...props}
  >
    {children}
  </button>
);

const Card = ({ children, className = '' }) => (
  <div className={`bg-white rounded-lg shadow-md ${className}`}>
    {children}
  </div>
);

const CardHeader = ({ children, icon: Icon }) => (
  <div className="px-4 py-5 border-b border-gray-200 sm:px-6 flex items-center justify-between">
    {children}
    {Icon && <Icon className="h-5 w-5 text-blue-600 ml-2" />}
  </div>
);

const CardTitle = ({ children }) => (
  <h3 className="text-lg leading-6 font-medium text-gray-900">{children}</h3>
);

const CardContent = ({ children }) => (
  <div className="px-4 py-5 sm:p-6">{children}</div>
);

const CardFooter = ({ children }) => (
  <div className="px-4 py-4 sm:px-6">{children}</div>
);

const Input = ({ ...props }) => (
  <input
    className="mt-1 focus:ring-blue-500 focus:border-blue-500 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md px-1 h-6"
    {...props}
  />
);

const Label = ({ children, htmlFor }) => (
  <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700">
    {children}
  </label>
);

const Select = ({ children, ...props }) => (
  <select
    className="mt-1 block w-full pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
    {...props}
  >
    {children}
  </select>
);

export default function AdminDashboard() {
  const [showDoctors, setShowDoctors] = useState(false);
  const [showPatients, setShowPatients] = useState(false);
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [isEditing, setIsEditing] = useState(false);
  const [adminInfo, setAdminInfo] = useState(null);
  const [editedInfo, setEditedInfo] = useState(null);
  const [doctorData, setDoctorData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    specialty: '',
    // combined role selector: '', 'head', 'resident', 'junior'
    combinedRole: '',
    licenseNumber: '',
    phoneNumber: '',
    password: '',
    departmentId: ''
  });
  const [adminData, setAdminData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [showDoctorPassword, setShowDoctorPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [totalDoctors, setTotalDoctors] = useState(0);
  const [totalPatients, setTotalPatients] = useState(0);
  const [doctorOverview, setDoctorOverview] = useState([]);
  const [patientOverview, setPatientOverview] = useState([]);
  const [hospitalCapacity] = useState(10000);
  const [doctorsAll, setDoctorsAll] = useState([]);
  const [meetingForm, setMeetingForm] = useState({ title: '', info: '', doctorIds: [], date: '', time: '' });
  const [upcomingMeetings, setUpcomingMeetings] = useState([]);
  const [rolesSummary, setRolesSummary] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [showAddDept, setShowAddDept] = useState(false);
  const [newDept, setNewDept] = useState({ name: '', code: '', description: '', specialtiesText: '' });
  const [headDoctors, setHeadDoctors] = useState([]);
  const [headsLoading, setHeadsLoading] = useState(false);
  const [supervisorId, setSupervisorId] = useState('');
  const [staffData, setStaffData] = useState({
    role: 'nurse',
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phoneNumber: '',
    specialty: '', // for lab_technician
    modality: '',   // for radiologist
    departmentId: '' // for nurse
  });
  const navigate = useNavigate();

  useEffect(() => {
    fetchAdminProfile();
    fetchTotalDoctors();
    fetchTotalPatients();
    fetchDoctorOverview();
    fetchPatientOverview();
    fetchDoctorsAll();
    fetchUpcomingMeetings();
    fetchRolesSummary();
    fetchDepartments();
  }, []);

  // Fetch head doctors whenever role is a non-head selection and specialty is chosen
  useEffect(() => {
    const fetchHeads = async () => {
      try {
        if (!doctorData.combinedRole || doctorData.combinedRole === 'head') { setHeadDoctors([]); return; }
        if (!doctorData.specialty) { setHeadDoctors([]); return; }
        setHeadsLoading(true);
        const token = localStorage.getItem('token');
        if (!token) { setHeadsLoading(false); return; }
        const res = await fetch(`http://localhost:5000/api/admin/head-doctors?specialty=${encodeURIComponent(doctorData.specialty)}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setHeadDoctors(data || []);
        }
      } catch (e) { /* noop */ }
      finally { setHeadsLoading(false); }
    };
    fetchHeads();
  }, [doctorData.combinedRole, doctorData.specialty]);

  const fetchAdminProfile = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        // Handle not authenticated case
        return;
      }
      const response = await fetch('http://localhost:5000/api/admin/profile', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setAdminInfo(data);
        setEditedInfo(data);
      } else {
        // Handle error
        console.error('Failed to fetch admin profile');
      }
    } catch (error) {
      console.error('Error fetching admin profile:', error);
    }
  };

  const fetchDepartments = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch('http://localhost:5000/api/admin/departments', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setDepartments(await res.json());
    } catch { }
  };

  const createDepartment = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) { alert('Not authenticated'); return; }
      if (!newDept.name || !newDept.code) { alert('Department name and code are required'); return; }
      // Build specialties array: use specialtiesText (comma separated) plus pre-select current specialty if not present
      let specs = [];
      if (newDept.specialtiesText && newDept.specialtiesText.trim()) {
        specs = newDept.specialtiesText.split(',').map(s => s.trim()).filter(Boolean);
      }
      if (doctorData.specialty && !specs.includes(doctorData.specialty)) {
        specs.push(doctorData.specialty);
      }
      const res = await fetch('http://localhost:5000/api/admin/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ name: newDept.name, code: newDept.code, description: newDept.description, specialties: specs })
      });
      if (res.ok) {
        setNewDept({ name: '', code: '', description: '', specialtiesText: '' });
        setShowAddDept(false);
        await fetchDepartments();
        alert('Department created');
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Failed to create department');
      }
    } catch {
      alert('Network error creating department');
    }
  };

  const renderAddStaff = () => {
    const handleInputChange = (e) => {
      const { name, value } = e.target;
      setStaffData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
      e.preventDefault();
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          alert('You are not authenticated. Please log in.');
          return;
        }
        if (staffData.role === 'nurse' && !staffData.departmentId) {
          alert('Please select a Department for the nurse.');
          return;
        }
        const response = await fetch('http://localhost:5000/api/admin/staff', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(staffData)
        });
        if (response.ok) {
          alert('Staff member added successfully');
          setStaffData({
            role: 'nurse',
            firstName: '',
            lastName: '',
            email: '',
            password: '',
            phoneNumber: '',
            specialty: '',
            modality: '',
            departmentId: ''
          });
          fetchRolesSummary();
        } else if (response.status === 401) {
          alert('Your session has expired. Please log in again.');
        } else {
          const errorData = await response.json();
          alert(`Error: ${errorData.error}`);
        }
      } catch (error) {
        alert('An error occurred. Please try again.');
      }
    };

    const roleSpecificFields = () => {
      if (staffData.role === 'lab_technician') {
        return (
          <div className="space-y-2">
            <Label htmlFor="specialty">Lab Specialty</Label>
            <Input id="specialty" name="specialty" value={staffData.specialty} onChange={handleInputChange} placeholder="pathology/biochem/micro" />
          </div>
        );
      }
      if (staffData.role === 'radiologist') {
        return (
          <div className="space-y-2">
            <Label htmlFor="modality">Modality</Label>
            <Select id="modality" name="modality" value={staffData.modality} onChange={handleInputChange}>
              <option value="">Select modality</option>
              <option value="xray">X-Ray</option>
              <option value="ct">CT</option>
              <option value="mri">MRI</option>
              <option value="ultrasound">Ultrasound</option>
              <option value="nuclear">Nuclear</option>
              <option value="interventional">Interventional</option>
            </Select>
          </div>
        );
      }
      if (staffData.role === 'nurse') {
        return (
          <div className="space-y-2">
            <Label htmlFor="departmentId">Department</Label>
            {departments.length > 0 ? (
              <Select id="departmentId" name="departmentId" value={staffData.departmentId} onChange={handleInputChange} required>
                <option value="">Select department</option>
                {departments.map(d => (
                  <option key={d._id} value={d._id}>{d.name}</option>
                ))}
              </Select>
            ) : (
              <>
                <p className="text-xs text-gray-500">No departments found. Create one in Manage Departments, or paste a Department ID, or click Seed Defaults:</p>
                <div className="flex items-center gap-2">
                  <Input id="departmentId" name="departmentId" value={staffData.departmentId} onChange={handleInputChange} placeholder="Department ObjectId" />
                  <button
                    type="button"
                    className="text-xs px-2 py-1 border rounded"
                    onClick={async () => {
                      try {
                        const token = localStorage.getItem('token');
                        if (!token) { alert('Not authenticated'); return; }
                        const res = await fetch('http://localhost:5000/api/admin/departments/seed-defaults', {
                          method: 'POST',
                          headers: { 'Authorization': `Bearer ${token}` }
                        });
                        if (res.ok) {
                          const data = await res.json();
                          alert('Seeded default departments');
                          // refresh department list
                          const r2 = await fetch('http://localhost:5000/api/admin/departments', { headers: { 'Authorization': `Bearer ${token}` } });
                          if (r2.ok) {
                            const list = await r2.json();
                            // update dropdown immediately
                            // setDepartments is available in component scope
                            setDepartments(list || []);
                          }
                        } else {
                          const e = await res.json().catch(() => ({}));
                          alert(e.error || 'Failed to seed');
                        }
                      } catch (e) {
                        alert('Network error seeding');
                      }
                    }}
                  >Seed Defaults</button>
                </div>
              </>
            )}
          </div>
        );
      }
      return null;
    };

    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle>Add Staff</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Select id="role" name="role" value={staffData.role} onChange={handleInputChange} required>
                <option value="nurse">Nurse</option>
                <option value="pharmacist">Pharmacist</option>
                <option value="lab_technician">Lab Technician</option>
                <option value="radiologist">Radiologist</option>
                <option value="receptionist">Receptionist</option>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input id="firstName" name="firstName" value={staffData.firstName} onChange={handleInputChange} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input id="lastName" name="lastName" value={staffData.lastName} onChange={handleInputChange} required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" value={staffData.email} onChange={handleInputChange} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <Input id="phoneNumber" name="phoneNumber" type="tel" value={staffData.phoneNumber} onChange={handleInputChange} />
            </div>
            {roleSpecificFields()}
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" value={staffData.password} onChange={handleInputChange} required />
            </div>
            <Button type="submit" className="ml-auto">Add Staff</Button>
          </form>
        </CardContent>
      </Card>
    );
  };

  const fetchRolesSummary = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const response = await fetch('http://localhost:5000/api/admin/roles/summary', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setRolesSummary(data);
      } else {
        console.error('Failed to fetch roles summary');
      }
    } catch (error) {
      console.error('Error fetching roles summary:', error);
    }
  };

  const fetchTotalDoctors = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }
      const response = await fetch('http://localhost:5000/api/admin/total-doctors', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setTotalDoctors(data.totalDoctors);
      } else {
        console.error('Failed to fetch total doctors');
      }
    } catch (error) {
      console.error('Error fetching total doctors:', error);
    }
  };

  const fetchTotalPatients = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }
      const response = await fetch('http://localhost:5000/api/admin/total-patients', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setTotalPatients(data.totalPatients);
      } else {
        console.error('Failed to fetch total patients');
      }
    } catch (error) {
      console.error('Error fetching total patients:', error);
    }
  };

  const fetchDoctorOverview = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }
      const response = await fetch('http://localhost:5000/api/admin/doctor-overview', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setDoctorOverview(data);
      } else {
        console.error('Failed to fetch doctor overview');
      }
    } catch (error) {
      console.error('Error fetching doctor overview:', error);
    }
  };

  const fetchPatientOverview = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        return;
      }
      const response = await fetch('http://localhost:5000/api/admin/patient-overview', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setPatientOverview(data);
      } else {
        console.error('Failed to fetch patient overview');
      }
    } catch (error) {
      console.error('Error fetching patient overview:', error);
    }
  };

  const fetchDoctorsAll = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const response = await fetch('http://localhost:5000/api/doctor/all', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setDoctorsAll(data);
      } else {
        console.error('Failed to fetch doctors list');
      }
    } catch (error) {
      console.error('Error fetching doctors list:', error);
    }
  };

  const fetchUpcomingMeetings = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const response = await fetch('http://localhost:5000/api/admin/meetings/upcoming', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setUpcomingMeetings(data);
      } else {
        console.error('Failed to fetch upcoming meetings');
      }
    } catch (error) {
      console.error('Error fetching upcoming meetings:', error);
    }
  };

  const renderDashboard = () => {
    const occupancyRate = ((totalPatients / hospitalCapacity) * 100).toFixed(2);
    return (
      <>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader icon={Stethoscope}>
              <CardTitle className="text-sm font-medium">Total Doctors</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalDoctors}</div>
              <p className="text-xs text-gray-500">Active medical staff</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader icon={Users}>
              <CardTitle className="text-sm font-medium">Total Patients</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalPatients}</div>
              <p className="text-xs text-gray-500">Currently admitted</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader icon={Activity}>
              <CardTitle className="text-sm font-medium">Hospital Occupancy</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{occupancyRate}%</div>
              <p className="text-xs text-gray-500">Bed occupancy rate</p>
            </CardContent>
          </Card>
        </div>
        {rolesSummary && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-5 gap-6">
            <Card>
              <CardHeader icon={Users}>
                <CardTitle className="text-sm font-medium">Nurses</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{rolesSummary.nurses ?? 0}</div>
                <p className="text-xs text-gray-500">Registered nurses</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader icon={Users}>
                <CardTitle className="text-sm font-medium">Pharmacists</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{rolesSummary.pharmacists ?? 0}</div>
                <p className="text-xs text-gray-500">Pharmacy staff</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader icon={Users}>
                <CardTitle className="text-sm font-medium">Lab Technicians</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{rolesSummary.lab_technicians ?? 0}</div>
                <p className="text-xs text-gray-500">Diagnostics staff</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader icon={Users}>
                <CardTitle className="text-sm font-medium">Radiologists</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{rolesSummary.radiologists ?? 0}</div>
                <p className="text-xs text-gray-500">Imaging specialists</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader icon={Users}>
                <CardTitle className="text-sm font-medium">Receptionists</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{rolesSummary.receptionists ?? 0}</div>
                <p className="text-xs text-gray-500">Front desk</p>
              </CardContent>
            </Card>
          </div>
        )}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader icon={Stethoscope}>
              <CardTitle className="text-sm font-medium">Doctor Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{doctorOverview.length}</div>
              <p className="text-xs text-gray-500">Total doctors on staff</p>
            </CardContent>
            <CardFooter className="p-2">
              <Button
                variant="ghost"
                className="w-full text-sm text-gray-500 hover:text-gray-900 transition-colors"
                onClick={() => setShowDoctors(!showDoctors)}
              >
                {showDoctors ? "Hide" : "View All"} Doctors
                <ChevronDown className={`h-4 w-4 ml-2 transition-transform ${showDoctors ? "rotate-180" : ""}`} />
              </Button>
            </CardFooter>
            {showDoctors && (
              <div className="px-4 pb-4">
                {doctorOverview.map((doctor, index) => (
                  <div key={index} className="flex justify-between items-center py-2 border-t">
                    <div>
                      <p className="text-sm font-medium">{doctor.name}</p>
                      <p className="text-xs text-gray-500">{doctor.specialty}</p>
                    </div>
                    <p className="text-sm">{doctor.patients} patients</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card>
            <CardHeader icon={Users}>
              <CardTitle className="text-sm font-medium">Patient Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{patientOverview.length}</div>
              <p className="text-xs text-gray-500">Total admitted patients</p>
            </CardContent>
            <CardFooter className="p-2">
              <Button
                variant="ghost"
                className="w-full text-sm text-gray-500 hover:text-gray-900 transition-colors"
                onClick={() => setShowPatients(!showPatients)}
              >
                {showPatients ? "Hide" : "View All"} Patients
                <ChevronDown className={`h-4 w-4 ml-2 transition-transform ${showPatients ? "rotate-180" : ""}`} />
              </Button>
            </CardFooter>
            {showPatients && (
              <div className="px-4 pb-4">
                {patientOverview.map((patient, index) => (
                  <div key={index} className="py-2 border-t">
                    <p className="text-sm font-medium">{patient.name}</p>
                    <p className="text-xs text-gray-500">
                      Total Appointments: {patient.appointments}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                <li className="flex items-center space-x-2">
                  <UserPlus className="h-4 w-4 text-blue-600" />
                  <span>New doctor onboarded: Dr. Emily Taylor</span>
                </li>
                <li className="flex items-center space-x-2">
                  <Activity className="h-4 w-4 text-blue-600" />
                  <span>Emergency ward capacity increased by 10 beds</span>
                </li>
                <li className="flex items-center space-x-2">
                  <DollarSign className="h-4 w-4 text-blue-600" />
                  <span>Monthly budget report generated</span>
                </li>
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Tasks</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {(() => {
                  const newMeetings = upcomingMeetings.filter(m => m.isNew);
                  const oldMeetings = upcomingMeetings.filter(m => !m.isNew);
                  if (newMeetings.length > 0) {
                    return newMeetings.map(m => (
                      <li key={m._id} className="flex items-start justify-between space-x-2 border-t pt-2">
                        <div className="flex items-start space-x-2">
                          <Calendar className="h-4 w-4 text-blue-600 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">{m.title} <span className="ml-2 inline-block text-xs text-white bg-green-600 rounded px-2 py-0.5">New</span></p>
                            <p className="text-xs text-gray-600">{m.info}</p>
                            <p className="text-xs text-gray-500">{new Date(m.date).toLocaleDateString()} at {m.time}</p>
                            <p className="text-xs text-gray-500">Doctors: {m.doctors.map(d => `Dr. ${d.firstName} ${d.lastName}`).join(', ')}</p>
                          </div>
                        </div>
                      </li>
                    ));
                  }
                  // No new meetings: show the single most recent old meeting (if any)
                  if (oldMeetings.length > 0) {
                    const m = oldMeetings[0];
                    return (
                      <li key={m._id} className="flex items-start justify-between space-x-2 border-t pt-2">
                        <div className="flex items-start space-x-2">
                          <Calendar className="h-4 w-4 text-blue-600 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium">{m.title}</p>
                            <p className="text-xs text-gray-600">{m.info}</p>
                            <p className="text-xs text-gray-500">{new Date(m.date).toLocaleDateString()} at {m.time}</p>
                            <p className="text-xs text-gray-500">Doctors: {m.doctors.map(d => `Dr. ${d.firstName} ${d.lastName}`).join(', ')}</p>
                          </div>
                        </div>
                      </li>
                    );
                  }
                  return <li className="text-sm text-gray-500">No upcoming tasks</li>;
                })()}
              </ul>
            </CardContent>
          </Card>
        </div>
      </>
    );
  };

  const renderProfile = () => {
    if (!adminInfo) {
      return <div>Loading profile...</div>;
    }

    const handleInputChange = (e) => {
      const { name, value } = e.target;
      setEditedInfo(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          navigate('/login');
          return;
        }
        const response = await fetch('http://localhost:5000/api/admin/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            firstName: editedInfo.firstName,
            lastName: editedInfo.lastName,
            email: editedInfo.email
          })
        });
        if (response.ok) {
          const updatedAdmin = await response.json();
          setAdminInfo(updatedAdmin.admin);
          setIsEditing(false);
        } else {
          const errorData = await response.json();
          alert(`Error: ${errorData.error}`);
        }
      } catch (error) {
        alert('An error occurred. Please try again.');
      }
    };

    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle>Admin Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  name="firstName"
                  value={isEditing ? editedInfo.firstName : adminInfo.firstName}
                  onChange={handleInputChange}
                  readOnly={!isEditing}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  name="lastName"
                  value={isEditing ? editedInfo.lastName : adminInfo.lastName}
                  onChange={handleInputChange}
                  readOnly={!isEditing}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={isEditing ? editedInfo.email : adminInfo.email}
                onChange={handleInputChange}
                readOnly={!isEditing}
              />
            </div>
          </form>
        </CardContent>
        <CardFooter>
          {isEditing ? (
            <>
              <Button onClick={handleSave} className="mr-2">Save</Button>
              <Button onClick={() => setIsEditing(false)} variant="outline">Cancel</Button>
            </>
          ) : (
            <Button onClick={() => setIsEditing(true)} className="ml-auto">Edit Profile</Button>
          )}
        </CardFooter>
      </Card>
    );
  };

  const renderAddDoctor = () => {
    const handleInputChange = (e) => {
      const { name, value } = e.target;
      setDoctorData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
      e.preventDefault();
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          alert('You are not authenticated. Please log in.');
          return;
        }
        if (!doctorData.combinedRole) {
          alert('Please select a Doctor Role.');
          return;
        }
        const isHead = doctorData.combinedRole === 'head';
        if (!isHead) {
          if (!supervisorId) {
            alert('Please select a Head Doctor supervisor.');
            return;
          }
        }
        const payload = {
          firstName: doctorData.firstName,
          lastName: doctorData.lastName,
          email: doctorData.email,
          specialty: doctorData.specialty,
          // For head, keep a valid doctorRole for schema (default to 'consultant')
          doctorRole: isHead ? 'consultant' : doctorData.combinedRole,
          licenseNumber: doctorData.licenseNumber,
          phoneNumber: doctorData.phoneNumber,
          password: doctorData.password,
          ...(isHead
            ? { tier: 'head', ...(doctorData.departmentId ? { departmentId: doctorData.departmentId } : {}) }
            : { tier: 'none', supervisorId: supervisorId })
        };
        const response = await fetch('http://localhost:5000/api/admin/add-doctor', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });
        if (response.ok) {
          alert('Doctor added successfully');
          setDoctorData({
            firstName: '',
            lastName: '',
            email: '',
            specialty: '',
            combinedRole: '',
            licenseNumber: '',
            phoneNumber: '',
            password: '',
            departmentId: ''
          });
          setSupervisorId('');
        } else if (response.status === 401) {
          alert('Your session has expired. Please log in again.');
          // Redirect to login page or handle re-authentication
        } else {
          const errorData = await response.json();
          alert(`Error: ${errorData.error}`);
        }
      } catch (error) {
        alert('An error occurred. Please try again.');
      }
    };

    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle>Add New Doctor</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input id="firstName" name="firstName" value={doctorData.firstName} onChange={handleInputChange} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input id="lastName" name="lastName" value={doctorData.lastName} onChange={handleInputChange} required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" value={doctorData.email} onChange={handleInputChange} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="specialty">Specialty</Label>
              <Select id="specialty" name="specialty" value={doctorData.specialty} onChange={handleInputChange} required>
                <option value="">Choose a specialty</option>
                <option value="general_medicine">General Medicine (General Physician)</option>
                <option value="general_surgery">General Surgery (GS)</option>
                <option value="family_medicine">Family Medicine</option>
                <option value="internal_medicine">Internal Medicine</option>
                <option value="pediatrics">Pediatrics</option>
                <option value="cardiology">Cardiology</option>
                <option value="neurology">Neurology</option>
                <option value="orthopedics">Orthopedics</option>
                <option value="obstetrics_gynecology">Obstetrics & Gynecology</option>
                <option value="dermatology">Dermatology</option>
                <option value="ent">ENT (Otolaryngology)</option>
                <option value="ophthalmology">Ophthalmology</option>
                <option value="psychiatry">Psychiatry</option>
                <option value="pulmonology">Pulmonology</option>
                <option value="gastroenterology">Gastroenterology</option>
                <option value="nephrology">Nephrology</option>
                <option value="endocrinology">Endocrinology</option>
                <option value="rheumatology">Rheumatology</option>
                <option value="emergency_medicine">Emergency Medicine</option>
                <option value="anesthesiology">Anesthesiology</option>
                <option value="oncology">Oncology</option>
              </Select>
              <p className="text-xs text-gray-500">Includes General roles for common fever, cold, etc.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="combinedRole">Doctor Role</Label>
              <Select id="combinedRole" name="combinedRole" value={doctorData.combinedRole} onChange={handleInputChange} required>
                <option value="">Select role</option>
                <option value="head">Head Doctor</option>
                <option value="resident">Resident</option>
                <option value="junior">Junior</option>
              </Select>
              <p className="text-xs text-gray-500">Choose "Head Doctor" if this doctor leads a department.</p>
            </div>
            {doctorData.combinedRole && doctorData.combinedRole !== 'head' && (
              <div className="space-y-2">
                <Label htmlFor="supervisorId">Head Doctor (Supervisor)</Label>
                <select id="supervisorId" className="mt-1 block w-full border rounded px-2 py-2" value={supervisorId} onChange={e => setSupervisorId(e.target.value)} required>
                  <option value="">Select head doctor</option>
                  {headsLoading ? (
                    <option disabled>Loading...</option>
                  ) : (
                    headDoctors.map(h => (
                      <option key={h._id} value={h._id}>Dr. {h.firstName} {h.lastName} — {h.specialty}</option>
                    ))
                  )}
                </select>
                {(!headsLoading && headDoctors.length === 0 && doctorData.specialty) && (
                  <p className="text-xs text-red-600">No head doctors found for this specialty. Create a head first.</p>
                )}
              </div>
            )}
            {/* Department selector removed per request; head doctors can be created without selecting a department. */}
            <div className="space-y-2">
              <Label htmlFor="licenseNumber">License Number</Label>
              <Input id="licenseNumber" name="licenseNumber" value={doctorData.licenseNumber} onChange={handleInputChange} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <Input id="phoneNumber" name="phoneNumber" type="tel" value={doctorData.phoneNumber} onChange={handleInputChange} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showDoctorPassword ? "text" : "password"}
                  value={doctorData.password}
                  onChange={handleInputChange}
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowDoctorPassword(!showDoctorPassword)}
                >
                  {showDoctorPassword ? (
                    <EyeOff className="h-4 w-4 text-gray-500" />
                  ) : (
                    <Eye className="h-4 w-4 text-gray-500" />
                  )}
                  <span className="sr-only">
                    {showDoctorPassword ? "Hide password" : "Show password"}
                  </span>
                </Button>
              </div>
            </div>
            <Button type="submit" className="ml-auto">Add Doctor</Button>
          </form>
        </CardContent>
      </Card>
    );
  };

  const renderAddAdmin = () => {
    const handleInputChange = (e) => {
      const { name, value } = e.target;
      setAdminData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
      e.preventDefault();
      if (adminData.password !== adminData.confirmPassword) {
        alert("Passwords don't match");
        return;
      }
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          alert('You are not authenticated. Please log in.');
          return;
        }
        const response = await fetch('http://localhost:5000/api/admin/add-admin', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(adminData)
        });
        if (response.ok) {
          alert('Admin added successfully');
          setAdminData({
            firstName: '',
            lastName: '',
            email: '',
            password: '',
            confirmPassword: ''
          });
        } else if (response.status === 401) {
          alert('Your session has expired. Please log in again.');
          // Redirect to login page or handle re-authentication
        } else {
          const errorData = await response.json();
          alert(`Error: ${errorData.error}`);
        }
      } catch (error) {
        alert('An error occurred. Please try again.');
      }
    };

    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle>Add New Admin</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input id="firstName" name="firstName" value={adminData.firstName} onChange={handleInputChange} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input id="lastName" name="lastName" value={adminData.lastName} onChange={handleInputChange} required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" value={adminData.email} onChange={handleInputChange} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showAdminPassword ? "text" : "password"}
                  value={adminData.password}
                  onChange={handleInputChange}
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowAdminPassword(!showAdminPassword)}
                >
                  {showAdminPassword ? (
                    <EyeOff className="h-4 w-4 text-gray-500" />
                  ) : (
                    <Eye className="h-4 w-4 text-gray-500" />
                  )}
                  <span className="sr-only">
                    {showAdminPassword ? "Hide password" : "Show password"}
                  </span>
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showAdminPassword ? "text" : "password"}
                  value={adminData.confirmPassword}
                  onChange={handleInputChange}
                  required
                />
              </div>
            </div>
            <Button type="submit" className="ml-auto">Add Admin</Button>
          </form>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="min-h-screen bg-blue-600">
      <header className="bg-white p-4 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Hospital className="h-6 w-6 text-blue-600" />
          <span className="font-bold text-xl">Hospital Management System</span>
        </div>
        <Button variant="outline" onClick={() => navigate('/')}>Sign Out</Button>
      </header>
      <nav className="bg-blue-700 text-white p-4">
        <ul className="flex space-x-4 justify-center">
          <li>
            <Button
              variant={activeTab === 'Dashboard' ? "outline" : "ghost"}
              className={`hover:bg-white hover:text-blue-600 ${activeTab === 'Dashboard' ? 'bg-white text-blue-600' : 'text-white'}`}
              onClick={() => setActiveTab('Dashboard')}
            >
              <Home className="w-4 h-4 mr-2" />
              Dashboard
            </Button>
          </li>
          <li>
            <Button
              variant={activeTab === 'Profile' ? "outline" : "ghost"}
              className={`hover:bg-white hover:text-blue-600 ${activeTab === 'Profile' ? 'bg-white text-blue-600' : 'text-white'}`}
              onClick={() => setActiveTab('Profile')}
            >
              <UserCircle className="w-4 h-4 mr-2" />
              Profile
            </Button>
          </li>
          <li>
            <Button
              variant={activeTab === 'Add Doctor' ? "outline" : "ghost"}
              className={`hover:bg-white hover:text-blue-600 ${activeTab === 'Add Doctor' ? 'bg-white text-blue-600' : 'text-white'}`}
              onClick={() => setActiveTab('Add Doctor')}
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Add Doctor
            </Button>
          </li>
          <li>
            <Button
              variant={activeTab === 'Add Admin' ? "outline" : "ghost"}
              className={`hover:bg-white hover:text-blue-600 ${activeTab === 'Add Admin' ? 'bg-white text-blue-600' : 'text-white'}`}
              onClick={() => setActiveTab('Add Admin')}
            >
              <ShieldCheck className="w-4 h-4 mr-2" />
              Add Admin
            </Button>
          </li>
          <li>
            <Button
              variant={activeTab === 'Add Staff' ? "outline" : "ghost"}
              className={`hover:bg-white hover:text-blue-600 ${activeTab === 'Add Staff' ? 'bg-white text-blue-600' : 'text-white'}`}
              onClick={() => setActiveTab('Add Staff')}
            >
              <Users className="w-4 h-4 mr-2" />
              Add Staff
            </Button>
          </li>
          <li>
            <Button
              variant="ghost"
              className="hover:bg-white hover:text-blue-600 text-white"
              onClick={() => navigate('/admin/manage')}
            >
              <Calendar className="w-4 h-4 mr-2" />
              Manage
            </Button>
          </li>
        </ul>
      </nav>
      <main className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold text-white mb-8">Welcome, {adminInfo ? `${adminInfo.firstName} ${adminInfo.lastName}` : 'Admin'}</h1>
        {activeTab === 'Dashboard' && renderDashboard()}
        {activeTab === 'Profile' && renderProfile()}
        {activeTab === 'Add Doctor' && renderAddDoctor()}
        {activeTab === 'Add Admin' && renderAddAdmin()}
        {activeTab === 'Add Staff' && renderAddStaff()}
      </main>
    </div>
  );
}