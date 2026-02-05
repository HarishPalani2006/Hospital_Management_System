import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Field = ({ label, children }) => (
  <label className="block text-sm mb-3">
    <span className="text-gray-700 block mb-1">{label}</span>
    {children}
  </label>
);

export default function DataEntryDashboard() {
  const navigate = useNavigate();
  const [encounters, setEncounters] = useState([]);
  const [status, setStatus] = useState('open');
  const [selectedEncounterId, setSelectedEncounterId] = useState('');
  const [note, setNote] = useState('');
  const token = useMemo(() => localStorage.getItem('token'), []);
  const role = useMemo(() => localStorage.getItem('userRole'), []);

  useEffect(() => {
    if (!token || role !== 'data_entry') {
      navigate('/login');
      return;
    }
    fetchEncounters(status);
  }, [token, role, status]);

  const fetchEncounters = async (st) => {
    try {
      const res = await fetch(`http://localhost:5000/api/data-entry/encounters?status=${encodeURIComponent(st)}`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setEncounters(data);
        if (!selectedEncounterId && data.length) setSelectedEncounterId(data[0]._id);
      }
    } catch {}
  };

  const addNote = async (e) => {
    e.preventDefault();
    if (!selectedEncounterId || !note.trim()) { alert('Select an encounter and enter a note'); return; }
    try {
      const res = await fetch(`http://localhost:5000/api/data-entry/encounters/${selectedEncounterId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ text: note })
      });
      if (res.ok) { alert('Note added'); setNote(''); }
      else { const err = await res.json().catch(()=>({error:'Error'})); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('userRole');
    } catch {}
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-blue-50 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg shadow p-4 mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">Data Entry Dashboard</h1>
            <p className="text-gray-600 text-sm">Manage patient records, documents, and discharge summaries.</p>
          </div>
          <button onClick={handleLogout} className="border border-gray-300 hover:bg-gray-50 px-3 py-1.5 rounded text-sm">Sign Out</button>
        </div>

        <div className="bg-white rounded-lg shadow p-4 mb-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Encounters</h2>
            <select className="border rounded px-2 py-1" value={status} onChange={e=>setStatus(e.target.value)}>
              <option value="open">Open</option>
              <option value="discharged">Discharged</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="overflow-x-auto mt-3">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-gray-700">
                <tr>
                  <th className="px-3 py-2 text-left">Patient</th>
                  <th className="px-3 py-2 text-left">Head Doctor</th>
                  <th className="px-3 py-2 text-left">Sub-Doctor</th>
                  <th className="px-3 py-2 text-left">Updated</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {encounters.length === 0 ? (
                  <tr><td className="px-3 py-4 text-gray-500" colSpan="5">No encounters</td></tr>
                ) : encounters.map(enc => (
                  <tr key={enc._id}>
                    <td className="px-3 py-2">{enc.patientId ? `${enc.patientId.firstName} ${enc.patientId.lastName}` : '-'}</td>
                    <td className="px-3 py-2">{enc.headDoctorId ? `${enc.headDoctorId.firstName} ${enc.headDoctorId.lastName}` : '-'}</td>
                    <td className="px-3 py-2">{enc.subDoctorId ? `${enc.subDoctorId.firstName} ${enc.subDoctorId.lastName}` : '-'}</td>
                    <td className="px-3 py-2">{new Date(enc.updatedAt || enc.createdAt).toLocaleString()}</td>
                    <td className="px-3 py-2 text-right">
                      <button className={`px-3 py-1 rounded ${selectedEncounterId===enc._id ? 'bg-blue-800' : 'bg-blue-600'} text-white`} onClick={()=>setSelectedEncounterId(enc._id)}>Select</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="font-medium mb-2">Add Data Entry Note</h2>
          <form onSubmit={addNote} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
            <Field label="Selected Encounter">
              <select className="border rounded px-2 py-1 w-full" value={selectedEncounterId} onChange={e=>setSelectedEncounterId(e.target.value)}>
                <option value="">Select</option>
                {encounters.map(e => (<option key={e._id} value={e._id}>{e._id.slice(-6)} • {e.patientId ? `${e.patientId.firstName} ${e.patientId.lastName}` : ''}</option>))}
              </select>
            </Field>
            <Field label="Note">
              <input className="border rounded px-2 py-1 w-full" value={note} onChange={e=>setNote(e.target.value)} placeholder="Discharge summary draft..." />
            </Field>
            <div className="md:col-span-3 text-right">
              <button className="bg-green-600 text-white px-3 py-2 rounded">Add Note</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
