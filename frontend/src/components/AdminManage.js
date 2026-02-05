import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Calendar, FileText, Home, Hospital } from 'lucide-react';

const Button = ({ children, variant = 'primary', className = '', ...props }) => (
  <button
    className={`inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
      variant === 'primary'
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

const Label = ({ children, htmlFor }) => (
  <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700">
    {children}
  </label>
);

const Input = ({ ...props }) => (
  <input
    className="mt-1 focus:ring-blue-500 focus:border-blue-500 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md px-2 py-2"
    {...props}
  />
);

export default function AdminManage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showMeetingForm, setShowMeetingForm] = useState(false);
  const [showJobForm, setShowJobForm] = useState(false);
  const [doctorsAll, setDoctorsAll] = useState([]);
  const [doctorSearch, setDoctorSearch] = useState('');
  const [meetingForm, setMeetingForm] = useState({ title: '', info: '', doctorIds: [], date: '', time: '' });
  const [jobForm, setJobForm] = useState({ title: '', description: '', department: '', location: 'On-site', startDate: '', startTime: '', endDate: '', endTime: '' });
  const [staffRole, setStaffRole] = useState('nurse');
  const [staffList, setStaffList] = useState([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffError, setStaffError] = useState('');
  const [editingItem, setEditingItem] = useState(null); // {role, _id, ...fields}
  const [editForm, setEditForm] = useState({});
  const [headDoctors, setHeadDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({
    role: 'nurse',
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phoneNumber: '',
    departmentId: '',
    specialty: '',
    modality: '',
  });
  // Expose a reusable loader for head doctors
  const loadHeadDoctors = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch('http://localhost:5000/api/admin/head-doctors', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const list = await res.json();
        setHeadDoctors(Array.isArray(list) ? list : []);
      }
    } catch (e) { /* noop */ }
  };

  useEffect(() => {
    // Open forms based on query params (e.g., /admin/manage?jobform=1)
    const params = new URLSearchParams(location.search);
    if (params.get('jobform') === '1') setShowJobForm(true);
    if (params.get('meetingform') === '1') setShowMeetingForm(true);

    // Fetch doctors for multi-select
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
        }
      } catch (e) { /* noop */ }
    };

    fetchDoctorsAll();
    loadHeadDoctors();
    // Load departments for dropdowns
    const loadDepts = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const res = await fetch('http://localhost:5000/api/admin/departments', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) setDepartments(await res.json());
      } catch (e) { /* noop */ }
    };
    loadDepts();
  }, []);

  // Move helpers to component scope so they're available to JSX handlers
  const refreshStaff = async () => {
    // triggers useEffect by re-setting role
    setStaffRole(r => r);
  };

  // Resolve a doctor's head name using headDoctors first, then fallback to staffList
  const getHeadName = (item) => {
    if (!item || item.tier === 'head') return '-';
    const sid = item.supervisorId ? String(item.supervisorId) : '';
    if (!sid) return '-';
    let hd = headDoctors.find(h => String(h._id) === sid);
    if (!hd) {
      // fallback: search in staffList (role=doctor) in case headDoctors isn't fully populated yet
      hd = staffList.find(d => String(d._id) === sid);
    }
    return hd ? `Dr. ${hd.firstName} ${hd.lastName}` : '-';
  };

  const openEdit = (item) => {
    const base = {
      firstName: item.firstName || '',
      lastName: item.lastName || '',
      email: item.email || '',
      phoneNumber: item.phoneNumber || '',
    };
    if (staffRole === 'doctor') {
      Object.assign(base, {
        specialty: item.specialty || '',
        doctorRole: item.doctorRole || '',
        tier: item.tier || 'none',
        supervisorId: item.supervisorId ? String(item.supervisorId) : '',
      });
      // If not head and supervisorId is empty, try to preselect a head from same department or specialty
      if ((base.tier !== 'head') && !base.supervisorId) {
        let match = null;
        if (item.departmentId) {
          const deptId = String(item.departmentId);
          match = headDoctors.find(h => h.departmentId && String(h.departmentId) === deptId);
        }
        if (!match && item.specialty) {
          match = headDoctors.find(h => (h.specialty || '').toLowerCase() === (item.specialty || '').toLowerCase());
        }
        if (match) base.supervisorId = String(match._id);
      }
    } else if (staffRole === 'lab_technician') {
      Object.assign(base, { specialty: item.specialty || '' });
    } else if (staffRole === 'radiologist') {
      Object.assign(base, { modality: item.modality || '' });
    }
    setEditingItem({ ...item, role: staffRole });
    setEditForm(base);
  };

  const saveEdit = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) { alert('Not authenticated'); return; }
      const role = editingItem.role;
      const id = editingItem._id;
      const payload = { ...editForm };
      if (role === 'doctor' && payload.tier !== 'head') {
        if (payload.supervisorId) payload.tier = 'sub';
      }
      const res = await fetch(`http://localhost:5000/api/admin/staff/${encodeURIComponent(role)}/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        // Optimistic local update so UI reflects immediately without waiting
        setStaffList(prev => prev.map(it => it._id === id ? { ...it, ...payload } : it));
        // If doctor tier changed to/from head, refresh head list
        if (role === 'doctor') {
          loadHeadDoctors();
        }
        setEditingItem(null);
        setEditForm({});
        await refreshStaff();
        alert('Updated successfully');
      } else {
        const err = await res.json().catch(()=>({}));
        alert(err.error || 'Failed to update');
      }
    } catch (e) {
      alert('Network error updating');
    }
  };

  const deleteItem = async (item) => {
    if (!window.confirm('Are you sure you want to delete this record?')) return;
    try {
      const token = localStorage.getItem('token');
      if (!token) { alert('Not authenticated'); return; }
      const role = staffRole;
      const id = item._id;
      const res = await fetch(`http://localhost:5000/api/admin/staff/${encodeURIComponent(role)}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        await refreshStaff();
        alert('Deleted successfully');
      } else {
        const err = await res.json().catch(()=>({}));
        alert(err.error || 'Failed to delete');
      }
    } catch (e) {
      alert('Network error deleting');
    }
  };

  // Fetch staff list when staffRole changes
  useEffect(() => {
    const fetchStaff = async () => {
      try {
        setLoadingStaff(true);
        setStaffError('');
        const token = localStorage.getItem('token');
        if (!token) { setStaffError('Not authenticated'); setLoadingStaff(false); return; }
        const res = await fetch(`http://localhost:5000/api/admin/staff?role=${encodeURIComponent(staffRole)}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const items = await res.json();
          setStaffList(items || []);
        } else {
          const err = await res.json().catch(() => ({}));
          setStaffError(err.error || 'Failed to fetch staff');
        }
      } catch (e) {
        setStaffError('Error fetching staff');
      } finally {
        setLoadingStaff(false);
      }
    };
    fetchStaff();
    // Ensure head list is fresh when viewing doctors
    if (staffRole === 'doctor') {
      loadHeadDoctors();
    }
  }, [staffRole]);

  // Filter doctors by search text (name or specialty)
  const filteredDoctors = doctorsAll.filter(d => {
    if (!doctorSearch) return true;
    const q = doctorSearch.toLowerCase();
    return (
      (d.firstName && d.firstName.toLowerCase().includes(q)) ||
      (d.lastName && d.lastName.toLowerCase().includes(q)) ||
      (d.specialty && d.specialty.toLowerCase().includes(q))
    );
  });

  const submitMeeting = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      if (!token) { alert('Not authenticated'); return; }
      const res = await fetch('http://localhost:5000/api/admin/meetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(meetingForm)
      });
      if (res.ok) {
        setMeetingForm({ title: '', info: '', doctorIds: [], date: '', time: '' });
        alert('Meeting scheduled successfully');
      } else {
        const err = await res.json();
        alert(`Failed to schedule meeting: ${err.error || res.statusText}`);
      }
    } catch (err) {
      alert('Error scheduling meeting');
    }
  };

  const submitJob = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      if (!token) { alert('Not authenticated'); return; }
      // Combine start & end date + time into ISO datetime strings
      let startDateISO = '';
      if (jobForm.startDate) {
        const stime = jobForm.startTime && jobForm.startTime.length >= 4 ? jobForm.startTime : '00:00';
        const sdt = new Date(`${jobForm.startDate}T${stime}:00`);
        startDateISO = sdt.toISOString();
      }
      // Combine end date + time into a single ISO datetime string
      let endDateISO = '';
      if (jobForm.endDate) {
        const time = jobForm.endTime && jobForm.endTime.length >= 4 ? jobForm.endTime : '23:59';
        // Build local datetime then convert to ISO to avoid timezone ambiguity on backend
        const dt = new Date(`${jobForm.endDate}T${time}:00`);
        endDateISO = dt.toISOString();
      }

      const payload = { ...jobForm, startDate: startDateISO, endDate: endDateISO };
      const res = await fetch('http://localhost:5000/api/admin/job-offers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setJobForm({ title: '', description: '', department: '', location: 'On-site', startDate: '', startTime: '', endDate: '', endTime: '' });
        alert('Job offer posted');
        navigate('/'); // go to Home so it fetches and displays immediately
      } else {
        const err = await res.json();
        alert(`Failed to post job: ${err.error || res.statusText}`);
      }
    } catch (err) {
      alert('Error posting job');
    }
  };

  return (
    <div className="min-h-screen bg-blue-600">
      <header className="bg-white p-4 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Hospital className="h-6 w-6 text-blue-600" />
          <span className="font-bold text-xl">Hospital Management System</span>
        </div>
        <div className="space-x-2">
          <Button variant="outline" onClick={() => navigate('/admin')}><Home className="w-4 h-4 mr-1"/>Back to Dashboard</Button>
        </div>
      </header>
      <main className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-6">Admin Management</h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader icon={Calendar}>
              <CardTitle>Meeting Schedule</CardTitle>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="mb-4" onClick={() => setShowMeetingForm(v => !v)}>
                {showMeetingForm ? 'Hide' : 'Show'} Meeting Form
              </Button>
              {showMeetingForm && (
                <form onSubmit={submitMeeting} className="space-y-4">
                  <div>
                    <Label htmlFor="mtitle">Title</Label>
                    <Input id="mtitle" value={meetingForm.title} onChange={e => setMeetingForm(p => ({ ...p, title: e.target.value }))} required />
                  </div>
                  <div>
                    <Label htmlFor="minfo">Info</Label>
                    <Input id="minfo" value={meetingForm.info} onChange={e => setMeetingForm(p => ({ ...p, info: e.target.value }))} required />
                  </div>
                  <div>
                    <Label>Select Doctors</Label>
                    <div className="flex items-center gap-2 mb-2">
                      <input
                        type="text"
                        className="mt-1 block w-full border rounded px-2 py-2"
                        placeholder="Search doctors by name or specialty..."
                        value={doctorSearch}
                        onChange={e => setDoctorSearch(e.target.value)}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setDoctorSearch('')}
                      >Clear</Button>
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          const allIds = filteredDoctors.map(d => d._id);
                          setMeetingForm(prev => ({ ...prev, doctorIds: Array.from(new Set([...(prev.doctorIds||[]), ...allIds])) }));
                        }}
                      >Select All</Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setMeetingForm(prev => ({ ...prev, doctorIds: [] }))}
                      >Clear All</Button>
                    </div>
                    <div className="max-h-48 overflow-auto border rounded p-2 space-y-2">
                      {filteredDoctors.length === 0 ? (
                        <p className="text-sm text-gray-500">No doctors match your search.</p>
                      ) : (
                        filteredDoctors.map(d => {
                          const id = d._id;
                          const checked = (meetingForm.doctorIds || []).includes(id);
                          return (
                            <label key={id} className="flex items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  setMeetingForm(prev => {
                                    const set = new Set(prev.doctorIds || []);
                                    if (e.target.checked) set.add(id); else set.delete(id);
                                    return { ...prev, doctorIds: Array.from(set) };
                                  });
                                }}
                              />
                              <span>Dr. {d.firstName} {d.lastName} - {d.specialty}</span>
                            </label>
                          );
                        })
                      )}
                    </div>
                    {(!meetingForm.doctorIds || meetingForm.doctorIds.length === 0) && (
                      <p className="text-xs text-red-600 mt-1">Please select at least one doctor.</p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="mdate">Date</Label>
                      <Input id="mdate" type="date" value={meetingForm.date} onChange={e => setMeetingForm(p => ({ ...p, date: e.target.value }))} required />
                    </div>
                    <div>
                      <Label htmlFor="mtime">Time</Label>
                      <Input id="mtime" type="time" value={meetingForm.time} onChange={e => setMeetingForm(p => ({ ...p, time: e.target.value }))} required />
                    </div>
                  </div>
                  <Button type="submit">Create Meeting</Button>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader icon={FileText}>
              <CardTitle>Job Offer</CardTitle>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="mb-4" onClick={() => setShowJobForm(v => !v)}>
                {showJobForm ? 'Hide' : 'Show'} Job Offer Form
              </Button>
              {showJobForm && (
                <form onSubmit={submitJob} className="space-y-4">
                  <div>
                    <Label htmlFor="jtitle">Title</Label>
                    <Input id="jtitle" value={jobForm.title} onChange={e => setJobForm(p => ({ ...p, title: e.target.value }))} required />
                  </div>
                  <div>
                    <Label htmlFor="jdept">Department</Label>
                    <Input id="jdept" value={jobForm.department} onChange={e => setJobForm(p => ({ ...p, department: e.target.value }))} required />
                  </div>
                  <div>
                    <Label htmlFor="jloc">Location</Label>
                    <Input id="jloc" value={jobForm.location} onChange={e => setJobForm(p => ({ ...p, location: e.target.value }))} />
                  </div>
                  <div>
                    <Label htmlFor="jsdate">Start Date</Label>
                    <Input
                      id="jsdate"
                      type="date"
                      value={jobForm.startDate}
                      min={new Date().toISOString().slice(0,10)}
                      onChange={e => setJobForm(p => ({ ...p, startDate: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="jstime">Start Time</Label>
                    <Input
                      id="jstime"
                      type="time"
                      value={jobForm.startTime}
                      onChange={e => setJobForm(p => ({ ...p, startTime: e.target.value }))}
                      placeholder="00:00"
                    />
                    <p className="text-xs text-gray-500 mt-1">Leave empty to start at midnight.</p>
                  </div>
                  <div>
                    <Label htmlFor="jend">End Date</Label>
                    <Input
                      id="jend"
                      type="date"
                      value={jobForm.endDate}
                      min={new Date().toISOString().slice(0,10)}
                      onChange={e => setJobForm(p => ({ ...p, endDate: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="jtime">End Time</Label>
                    <Input
                      id="jtime"
                      type="time"
                      value={jobForm.endTime}
                      onChange={e => setJobForm(p => ({ ...p, endTime: e.target.value }))}
                      placeholder="23:59"
                    />
                    <p className="text-xs text-gray-500 mt-1">Leave empty to close at end of day.</p>
                  </div>
                  <div>
                    <Label htmlFor="jdesc">Description</Label>
                    <Input id="jdesc" value={jobForm.description} onChange={e => setJobForm(p => ({ ...p, description: e.target.value }))} required />
                  </div>
                  <Button type="submit">Post Job</Button>
                </form>
              )}
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Manage Staff</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-6">
                <Button variant="outline" onClick={() => setShowCreateForm(v=>!v)}>
                  {showCreateForm ? 'Hide' : 'Add New Staff'}
                </Button>
                {showCreateForm && (
                  <form
                    onSubmit={async (e)=>{
                      e.preventDefault();
                      try {
                        const token = localStorage.getItem('token');
                        if (!token) { alert('Not authenticated'); return; }
                        const payload = { ...createForm };
                        // Trim role-specific fields
                        if (payload.role !== 'nurse') delete payload.departmentId;
                        if (payload.role !== 'lab_technician') delete payload.specialty;
                        if (payload.role !== 'radiologist') delete payload.modality;
                        const res = await fetch('http://localhost:5000/api/admin/staff', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                          body: JSON.stringify(payload),
                        });
                        if (res.ok) {
                          alert('Staff created');
                          setShowCreateForm(false);
                          setCreateForm({ role: 'nurse', firstName:'', lastName:'', email:'', password:'', phoneNumber:'', departmentId:'', specialty:'', modality:'' });
                          // Refresh current staff list
                          setStaffRole(r=>r);
                        } else {
                          const err = await res.json().catch(()=>({}));
                          alert(err.error || 'Failed to create staff');
                        }
                      } catch (e) {
                        alert('Network error creating staff');
                      }
                    }}
                    className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4"
                  >
                    <div>
                      <Label>Role</Label>
                      <select className="mt-1 block w-full border rounded px-2 py-2" value={createForm.role} onChange={e=>setCreateForm(f=>({ ...f, role:e.target.value }))}>
                        <option value="nurse">Nurse</option>
                        <option value="pharmacist">Pharmacist</option>
                        <option value="lab_technician">Lab Technician</option>
                        <option value="radiologist">Radiologist</option>
                        <option value="receptionist">Receptionist</option>
                        <option value="doctor">Doctor</option>
                        <option value="patient">Patient</option>
                      </select>
                    </div>
                    <div>
                      <Label>First Name</Label>
                      <Input value={createForm.firstName} onChange={e=>setCreateForm(f=>({ ...f, firstName:e.target.value }))} required />
                    </div>
                    <div>
                      <Label>Last Name</Label>
                      <Input value={createForm.lastName} onChange={e=>setCreateForm(f=>({ ...f, lastName:e.target.value }))} required />
                    </div>
                    <div>
                      <Label>Email</Label>
                      <Input type="email" value={createForm.email} onChange={e=>setCreateForm(f=>({ ...f, email:e.target.value }))} required />
                    </div>
                    <div>
                      <Label>Password</Label>
                      <Input type="password" value={createForm.password} onChange={e=>setCreateForm(f=>({ ...f, password:e.target.value }))} required />
                    </div>
                    <div>
                      <Label>Phone</Label>
                      <Input value={createForm.phoneNumber} onChange={e=>setCreateForm(f=>({ ...f, phoneNumber:e.target.value }))} />
                    </div>
                    {createForm.role === 'nurse' && (
                      <div>
                        <Label>Department</Label>
                        <select className="mt-1 block w-full border rounded px-2 py-2" value={createForm.departmentId} onChange={e=>setCreateForm(f=>({ ...f, departmentId:e.target.value }))} required>
                          <option value="">Select department</option>
                          {departments.map(d => (
                            <option key={d._id} value={d._id}>{d.name}</option>
                          ))}
                        </select>
                        <p className="text-xs text-gray-500 mt-1">Nurse will be tied to this department.</p>
                      </div>
                    )}
                    {createForm.role === 'lab_technician' && (
                      <div>
                        <Label>Lab Specialty</Label>
                        <Input value={createForm.specialty} onChange={e=>setCreateForm(f=>({ ...f, specialty:e.target.value }))} />
                      </div>
                    )}
                    {createForm.role === 'radiologist' && (
                      <div>
                        <Label>Modality</Label>
                        <Input value={createForm.modality} onChange={e=>setCreateForm(f=>({ ...f, modality:e.target.value }))} />
                      </div>
                    )}
                    <div className="md:col-span-3 text-right">
                      <Button type="submit">Create</Button>
                    </div>
                  </form>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end mb-4">
                <div>
                  <Label htmlFor="roleSelect">Role</Label>
                  <select
                    id="roleSelect"
                    className="mt-1 block w-full border rounded px-2 py-2"
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value)}
                  >
                    <option value="nurse">Nurse</option>
                    <option value="pharmacist">Pharmacist</option>
                    <option value="lab_technician">Lab Technician</option>
                    <option value="radiologist">Radiologist</option>
                    <option value="receptionist">Receptionist</option>
                    <option value="doctor">Doctor</option>
                    <option value="patient">Patient</option>
                  </select>
                </div>
                <div>
                  <Label>&nbsp;</Label>
                  <Button variant="outline" onClick={() => setStaffRole(r => r)}>Refresh</Button>
                </div>
                <div>
                  {loadingStaff && <p className="text-sm text-gray-500">Loading...</p>}
                  {staffError && <p className="text-sm text-red-600">{staffError}</p>}
                </div>
              </div>
              <div className="overflow-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="text-left border-b">
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2 pr-4">Phone</th>
                      {staffRole === 'nurse' && (<th className="py-2 pr-4">Department</th>)}
                      {staffRole === 'doctor' && (<th className="py-2 pr-4">Specialty</th>)}
                      {staffRole === 'doctor' && (<th className="py-2 pr-4">Head</th>)}
                      {staffRole === 'lab_technician' && (<th className="py-2 pr-4">Specialty</th>)}
                      {staffRole === 'radiologist' && (<th className="py-2 pr-4">Modality</th>)}
                      <th className="py-2 pr-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staffList.length === 0 ? (
                      <tr><td className="py-3 text-gray-500" colSpan={7}>No records</td></tr>
                    ) : (
                      staffList.map(item => (
                        <tr key={item._id} className="border-b">
                          <td className="py-2 pr-4">{item.firstName} {item.lastName}</td>
                          <td className="py-2 pr-4">{item.email}</td>
                          <td className="py-2 pr-4">{item.phoneNumber || '-'}</td>
                          {staffRole === 'nurse' && (
                            <td className="py-2 pr-4">{departments.find(d => String(d._id) === String(item.departmentId))?.name || '-'}</td>
                          )}
                          {staffRole === 'doctor' && (<td className="py-2 pr-4">{item.specialty || '-'}</td>)}
                          {staffRole === 'doctor' && (
                            <td className="py-2 pr-4">{item.tier === 'head' ? 'Yes' : '-'}</td>
                          )}
                          {staffRole === 'lab_technician' && (<td className="py-2 pr-4">{item.specialty || '-'}</td>)}
                          {staffRole === 'radiologist' && (<td className="py-2 pr-4">{item.modality || '-'}</td>)}
                          <td className="py-2 pr-4">
                            <div className="flex gap-2">
                              <Button variant="outline" onClick={() => openEdit(item)}>Edit</Button>
                              <Button variant="outline" onClick={() => deleteItem(item)}>Delete</Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {editingItem && (
                <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center p-4">
                  <Card className="w-full max-w-lg">
                    <CardHeader>
                      <CardTitle>Edit {staffRole.charAt(0).toUpperCase()+staffRole.slice(1)}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>First Name</Label>
                          <Input value={editForm.firstName || ''} onChange={e=>setEditForm(f=>({...f, firstName:e.target.value}))} />
                        </div>
                        <div>
                          <Label>Last Name</Label>
                          <Input value={editForm.lastName || ''} onChange={e=>setEditForm(f=>({...f, lastName:e.target.value}))} />
                        </div>
                        <div className="col-span-2">
                          <Label>Email</Label>
                          <Input type="email" value={editForm.email || ''} onChange={e=>setEditForm(f=>({...f, email:e.target.value}))} />
                        </div>
                        <div className="col-span-2">
                          <Label>Phone</Label>
                          <Input value={editForm.phoneNumber || ''} onChange={e=>setEditForm(f=>({...f, phoneNumber:e.target.value}))} />
                        </div>
                        {staffRole === 'doctor' && (
                          <>
                            <div className="col-span-2">
                              <Label>Specialty</Label>
                              <Input value={editForm.specialty || ''} onChange={e=>setEditForm(f=>({...f, specialty:e.target.value}))} />
                            </div>
                            <div>
                              <Label>Doctor Role</Label>
                              <Input value={editForm.doctorRole || ''} onChange={e=>setEditForm(f=>({...f, doctorRole:e.target.value}))} placeholder="consultant/specialist/resident/junior" />
                            </div>
                            <div>
                              <Label>Tier</Label>
                              <select className="mt-1 block w-full border rounded px-2 py-2" value={editForm.tier || 'none'} onChange={e=>setEditForm(f=>({...f, tier:e.target.value}))}>
                                <option value="none">None</option>
                                <option value="head">Head</option>
                                <option value="sub">Sub</option>
                              </select>
                            </div>
                            {editForm.tier !== 'head' && (
                              <div className="col-span-2">
                                <Label>Head Doctor</Label>
                                <select className="mt-1 block w-full border rounded px-2 py-2" value={editForm.supervisorId || ''} onChange={e=>setEditForm(f=>({...f, supervisorId:e.target.value}))}>
                                  <option value="">Select a head doctor</option>
                                  {headDoctors.map(h => (
                                    <option key={h._id} value={h._id}>Dr. {h.firstName} {h.lastName} — {h.specialty || 'General'}</option>
                                  ))}
                                </select>
                                <p className="text-xs text-gray-500 mt-1">Choose a head doctor to assign as supervisor.</p>
                              </div>
                            )}
                          </>
                        )}
                        {staffRole === 'lab_technician' && (
                          <div className="col-span-2">
                            <Label>Lab Specialty</Label>
                            <Input value={editForm.specialty || ''} onChange={e=>setEditForm(f=>({...f, specialty:e.target.value}))} />
                          </div>
                        )}
                        {staffRole === 'radiologist' && (
                          <div className="col-span-2">
                            <Label>Modality</Label>
                            <Input value={editForm.modality || ''} onChange={e=>setEditForm(f=>({...f, modality:e.target.value}))} />
                          </div>
                        )}
                      </div>
                    </CardContent>
                    <div className="px-4 py-4 flex justify-end gap-2">
                      <Button variant="outline" onClick={()=>{ setEditingItem(null); setEditForm({}); }}>Cancel</Button>
                      <Button onClick={saveEdit}>Save</Button>
                    </div>
                  </Card>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
