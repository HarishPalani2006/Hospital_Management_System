import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Field = ({ label, children }) => (
  <label className="block text-sm mb-3">
    <span className="text-gray-700 block mb-1">{label}</span>
    {children}
  </label>
);

export default function ReceptionistAdmissions() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [heads, setHeads] = useState([]);
  const [subs, setSubs] = useState([]);
  const [dataEntries, setDataEntries] = useState([]);
  const [encounters, setEncounters] = useState([]);

  const [form, setForm] = useState({ patientId: '', departmentId: '', headDoctorId: '', subDoctorId: '', dataEntryId: '' });

  const token = useMemo(() => localStorage.getItem('token'), []);
  const role = useMemo(() => localStorage.getItem('userRole'), []);

  const authHeaders = useMemo(() => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }), [token]);

  useEffect(() => {
    if (!token || (role !== 'receptionist' && role !== 'admin')) {
      navigate('/login');
      return;
    }
    refreshLookups();
    fetchEncounters();
  }, [token, role]);

  const refreshLookups = async () => {
    await Promise.all([
      fetchPatients(''),
      fetchDepartments(),
    ]);
  };

  const fetchPatients = async (q) => {
    try {
      const res = await fetch(`http://localhost:5000/api/receptionist/lookup/patients${q ? `?q=${encodeURIComponent(q)}` : ''}`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setPatients(await res.json());
    } catch {}
  };

  const fetchDepartments = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/receptionist/lookup/departments', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setDepartments(await res.json());
    } catch {}
  };

  const fetchDoctors = async (departmentId) => {
    try {
      if (!departmentId) { setHeads([]); setSubs([]); return; }
      const [headsRes, subsRes, deRes] = await Promise.all([
        fetch(`http://localhost:5000/api/receptionist/lookup/doctors?departmentId=${departmentId}&tier=head`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`http://localhost:5000/api/receptionist/lookup/doctors?departmentId=${departmentId}&tier=sub`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`http://localhost:5000/api/receptionist/lookup/data-entries?departmentId=${departmentId}`, { headers: { 'Authorization': `Bearer ${token}` } }),
      ]);
      if (headsRes.ok) setHeads(await headsRes.json());
      if (subsRes.ok) setSubs(await subsRes.json());
      if (deRes.ok) setDataEntries(await deRes.json());
    } catch {}
  };

  const fetchEncounters = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/receptionist/encounters?status=open', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setEncounters(await res.json());
    } catch {}
  };

  const onChangeField = (name, value) => {
    setForm(prev => ({ ...prev, [name]: value }));
    if (name === 'departmentId') {
      fetchDoctors(value);
      setForm(prev => ({ ...prev, headDoctorId: '', subDoctorId: '', dataEntryId: '' }));
    }
  };

  const onCreateEncounter = async (e) => {
    e.preventDefault();
    if (!form.patientId || !form.departmentId || (!form.headDoctorId && !form.subDoctorId)) {
      alert('Please select patient, department and at least one of head/sub doctor');
      return;
    }
    try {
      const res = await fetch('http://localhost:5000/api/receptionist/encounters', { method: 'POST', headers: authHeaders, body: JSON.stringify(form) });
      if (res.ok) {
        alert('Encounter started');
        setForm({ patientId: '', departmentId: '', headDoctorId: '', subDoctorId: '', dataEntryId: '' });
        await fetchEncounters();
      } else {
        const err = await res.json().catch(()=>({error:'Error'}));
        alert(err.error || 'Error starting encounter');
      }
    } catch {
      alert('Network error');
    }
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('userRole');
    } catch {}
    navigate('/login');
  };

  return (
    <div className="max-w-5xl mx-auto p-4">
      <div className="bg-white rounded-lg shadow p-4 mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">Receptionist Admissions</h1>
        <button onClick={handleLogout} className="border border-gray-300 hover:bg-gray-50 px-3 py-1.5 rounded text-sm">Sign Out</button>
      </div>

      <div className="bg-white rounded-lg shadow mb-6">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-base font-semibold text-gray-800">Start Encounter</h2>
        </div>
        <div className="p-4">
          <form onSubmit={onCreateEncounter} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Patient">
              <select className="border rounded px-2 py-1 w-full" value={form.patientId} onChange={(e)=>onChangeField('patientId', e.target.value)} required>
                <option value="">Select</option>
                {patients.map(p => <option key={p._id} value={p._id}>{p.firstName} {p.lastName} - {p.email}</option>)}
              </select>
            </Field>
            <Field label="Department">
              <select className="border rounded px-2 py-1 w-full" value={form.departmentId} onChange={(e)=>onChangeField('departmentId', e.target.value)} required>
                <option value="">Select</option>
                {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
            </Field>
            <Field label="Head Doctor (optional)">
              <select className="border rounded px-2 py-1 w-full" value={form.headDoctorId} onChange={(e)=>onChangeField('headDoctorId', e.target.value)}>
                <option value="">Select</option>
                {heads.map(d => <option key={d._id} value={d._id}>{d.firstName} {d.lastName}</option>)}
              </select>
            </Field>
            <Field label="Sub-Doctor (optional)">
              <select className="border rounded px-2 py-1 w-full" value={form.subDoctorId} onChange={(e)=>onChangeField('subDoctorId', e.target.value)}>
                <option value="">Select</option>
                {subs.map(d => <option key={d._id} value={d._id}>{d.firstName} {d.lastName}</option>)}
              </select>
            </Field>
            <Field label="Data Entry (optional)">
              <select className="border rounded px-2 py-1 w-full" value={form.dataEntryId} onChange={(e)=>onChangeField('dataEntryId', e.target.value)}>
                <option value="">Select</option>
                {dataEntries.map(u => <option key={u._id} value={u._id}>{u.firstName} {u.lastName}</option>)}
              </select>
            </Field>
            <div className="md:col-span-3 text-right">
              <button className="bg-blue-600 text-white px-4 py-2 rounded">Start Encounter</button>
            </div>
          </form>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-base font-semibold text-gray-800">Open Encounters</h2>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-700">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Patient</th>
                <th className="px-3 py-2 text-left font-medium">Department</th>
                <th className="px-3 py-2 text-left font-medium">Head Doctor</th>
                <th className="px-3 py-2 text-left font-medium">Sub-Doctor</th>
                <th className="px-3 py-2 text-left font-medium">Data Entry</th>
                <th className="px-3 py-2 text-left font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {encounters.map(e => (
                <tr key={e._id}>
                  <td className="px-3 py-2">{e.patientId?.firstName} {e.patientId?.lastName}</td>
                  <td className="px-3 py-2">{e.departmentId?.name}</td>
                  <td className="px-3 py-2">{e.headDoctorId ? `${e.headDoctorId.firstName} ${e.headDoctorId.lastName}` : '-'}</td>
                  <td className="px-3 py-2">{e.subDoctorId ? `${e.subDoctorId.firstName} ${e.subDoctorId.lastName}` : '-'}</td>
                  <td className="px-3 py-2">{e.dataEntryId ? `${e.dataEntryId.firstName} ${e.dataEntryId.lastName}` : '-'}</td>
                  <td className="px-3 py-2">{e.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
