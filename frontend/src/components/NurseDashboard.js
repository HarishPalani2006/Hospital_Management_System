import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Field = ({ label, children }) => (
  <label className="block text-sm mb-3">
    <span className="text-gray-700 block mb-1">{label}</span>
    {children}
  </label>
);

export default function NurseDashboard() {
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [deptPatients, setDeptPatients] = useState([]);
  const [encounters, setEncounters] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [selectedEncounterId, setSelectedEncounterId] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [patientEncounters, setPatientEncounters] = useState([]);
  const [patientDoctors, setPatientDoctors] = useState([]);
  const [vitals, setVitals] = useState({ bp: '', hr: '', spo2: '', temp: '', rr: '' });
  const [note, setNote] = useState('');
  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedRxId, setSelectedRxId] = useState('');
  const [selectedItemIndex, setSelectedItemIndex] = useState('');
  const [adminStatus, setAdminStatus] = useState('given');
  const [adminNote, setAdminNote] = useState('');
  const [results, setResults] = useState({ labResults: [], imagingResults: [] });

  const token = useMemo(() => localStorage.getItem('token'), []);
  const role = useMemo(() => localStorage.getItem('userRole'), []);

  useEffect(() => {
    if (!token || role !== 'nurse') {
      navigate('/login');
      return;
    }
    refreshAll();
  }, [token, role]);

  const handleLogout = () => {
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('userRole');
    } catch {}
    navigate('/login');
  };

  const fetchDepartmentPatients = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/nurse/department/patients', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) {
        const list = await res.json();
        setDeptPatients(Array.isArray(list) ? list : []);
      }
    } catch {}
  };

  // Fetch prescriptions whenever encounter selection changes
  useEffect(() => {
    if (selectedEncounterId) {
      fetchPrescriptions(selectedEncounterId);
      fetchResults(selectedEncounterId);
    } else {
      setPrescriptions([]);
      setSelectedRxId('');
      setSelectedItemIndex('');
      setResults({ labResults: [], imagingResults: [] });
    }
  }, [selectedEncounterId]);

  const refreshAll = async () => {
    await Promise.all([
      fetchAssigned(),
      fetchTasks(),
      fetchDepartmentPatients(),
    ]);
  };

  const fetchAssigned = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/nurse/assigned-patients', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setPatients(data.patients || []);
        setEncounters(data.encounters || []);
        if (!selectedEncounterId && (data.encounters || []).length) {
          setSelectedEncounterId(data.encounters[0]._id);
        }
      }
    } catch {}
  };

  const fetchTasks = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/nurse/today-tasks', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setTasks(await res.json());
    } catch {}
  };

  const fetchPrescriptions = async (encounterId) => {
    try {
      const res = await fetch(`http://localhost:5000/api/nurse/encounters/${encounterId}/prescriptions`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setPrescriptions(await res.json());
    } catch {}
  };

  const fetchResults = async (encounterId) => {
    try {
      const res = await fetch(`http://localhost:5000/api/nurse/encounters/${encounterId}/results`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setResults(await res.json());
    } catch {}
  };

  const submitVitals = async (e) => {
    e.preventDefault();
    if (!selectedEncounterId) { alert('Select a patient (encounter will be auto-selected)'); return; }
    try {
      const res = await fetch(`http://localhost:5000/api/nurse/encounters/${selectedEncounterId}/vitals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(vitals),
      });
      if (res.ok) { alert('Vitals recorded'); setVitals({ bp: '', hr: '', spo2: '', temp: '', rr: '' }); }
      else { const err = await res.json().catch(()=>({error:'Error'})); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  const submitNote = async (e) => {
    e.preventDefault();
    if (!selectedEncounterId) { alert('Select an encounter'); return; }
    if (!note.trim()) { alert('Enter note'); return; }
    try {
      const res = await fetch(`http://localhost:5000/api/nurse/encounters/${selectedEncounterId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ text: note }),
      });
      if (res.ok) { alert('Note added'); setNote(''); }
      else { const err = await res.json().catch(()=>({error:'Error'})); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  const submitAdministration = async (e) => {
    e.preventDefault();
    if (!selectedEncounterId) { alert('Select an encounter'); return; }
    if (!selectedRxId || selectedItemIndex === '') { alert('Select prescription and item'); return; }
    try {
      const res = await fetch(`http://localhost:5000/api/nurse/encounters/${selectedEncounterId}/administer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ prescriptionId: selectedRxId, itemIndex: Number(selectedItemIndex), status: adminStatus, note: adminNote })
      });
      if (res.ok) { alert('Administration recorded'); setAdminNote(''); }
      else { const err = await res.json().catch(()=>({error:'Error'})); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  return (
    <div className="min-h-screen bg-blue-50 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg shadow p-4 mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">Nurse Dashboard</h1>
            <p className="text-gray-600 text-sm">Assigned patients, encounters, and today&apos;s tasks.</p>
          </div>
          <button onClick={handleLogout} className="border border-gray-300 hover:bg-gray-50 px-3 py-1.5 rounded text-sm">Sign Out</button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-lg shadow p-4 lg:col-span-2">
            <h2 className="font-medium mb-2">Assigned Patients</h2>
            {patients.length === 0 ? (
              <p className="text-sm text-gray-500">No assigned patients</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50 text-gray-700">
                    <tr>
                      <th className="px-3 py-2 text-left">Name</th>
                      <th className="px-3 py-2 text-left">Email</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {patients.map(p => (
                      <tr key={p._id}>
                        <td className="px-3 py-2">{p.firstName} {p.lastName}</td>
                        <td className="px-3 py-2">{p.email}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="border-t mt-6 pt-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-medium">Results</h3>
              <button
                className="text-sm border rounded px-2 py-1"
                onClick={() => selectedEncounterId && fetchResults(selectedEncounterId)}
              >Refresh</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border rounded p-3">
                <h4 className="font-medium mb-2">Lab Results</h4>
                {results.labResults.length === 0 ? (
                  <p className="text-sm text-gray-500">No completed lab results</p>
                ) : (
                  <ul className="text-sm space-y-2">
                    {results.labResults.map(r => (
                      <li key={r._id} className="border rounded p-2">
                        <div className="text-xs text-gray-500">{new Date(r.completedAt || r.createdAt).toLocaleString()} • {r.priority}</div>
                        <div className="text-gray-800">{r.testType}</div>
                        <div className="text-gray-700 mt-1">{r.resultText || '-'}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="border rounded p-3">
                <h4 className="font-medium mb-2">Imaging Results</h4>
                {results.imagingResults.length === 0 ? (
                  <p className="text-sm text-gray-500">No completed imaging reports</p>
                ) : (
                  <ul className="text-sm space-y-2">
                    {results.imagingResults.map(r => (
                      <li key={r._id} className="border rounded p-2">
                        <div className="text-xs text-gray-500">{new Date(r.completedAt || r.createdAt).toLocaleString()} • {r.priority}</div>
                        <div className="text-gray-800">{r.modality}{r.bodyPart ? ` (${r.bodyPart})` : ''}</div>
                        <div className="text-gray-700 mt-1">{r.reportText || '-'}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-4">
            <h2 className="font-medium mb-2">Today&apos;s Tasks</h2>
            {tasks.length === 0 ? (
              <p className="text-sm text-gray-500">No tasks</p>
            ) : (
              <ul className="text-sm list-disc pl-5 space-y-1">
                {tasks.map((t, idx) => (
                  <li key={idx}>{t.type} — {t.patient}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-4 mt-4">
          <h2 className="font-medium mb-2">Basic Health Check</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <Field label="Select Patient">
              <select
                className="border rounded px-2 py-1 w-full"
                value={selectedPatientId}
                onChange={async (e)=>{
                  const pid = e.target.value;
                  setSelectedPatientId(pid);
                  setPatientEncounters([]);
                  setPatientDoctors([]);
                  setSelectedEncounterId('');
                  if (!pid) return;
                  try {
                    const res = await fetch(`http://localhost:5000/api/nurse/patients/${pid}/encounters`, { headers: { 'Authorization': `Bearer ${token}` } });
                    if (res.ok) {
                      const encs = await res.json();
                      setPatientEncounters(encs);
                      // collect unique doctors (head and sub)
                      const docsMap = new Map();
                      for (const enc of encs) {
                        if (enc.headDoctorId) docsMap.set(enc.headDoctorId._id || enc.headDoctorId, enc.headDoctorId);
                        if (enc.subDoctorId) docsMap.set(enc.subDoctorId._id || enc.subDoctorId, enc.subDoctorId);
                      }
                      setPatientDoctors(Array.from(docsMap.values()).filter(Boolean));
                      // pick latest open encounter else latest any
                      const openLatest = encs.find(e=>e.status==='open') || encs[0];
                      if (openLatest) setSelectedEncounterId(openLatest._id);
                    }
                  } catch {}
                }}
              >
                <option value="">Select</option>
                {deptPatients.map(p => (
                  <option key={p._id} value={p._id}>{p.firstName} {p.lastName} • {p.email}</option>
                ))}
              </select>
            </Field>
          </div>

          <form onSubmit={submitVitals} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
            <Field label="BP">
              <input className="border rounded px-2 py-1 w-full" value={vitals.bp} onChange={e=>setVitals({...vitals, bp:e.target.value})} placeholder="120/80" />
            </Field>
            <Field label="HR">
              <input className="border rounded px-2 py-1 w-full" value={vitals.hr} onChange={e=>setVitals({...vitals, hr:e.target.value})} placeholder="72" />
            </Field>
            <Field label="SpO2">
              <input className="border rounded px-2 py-1 w-full" value={vitals.spo2} onChange={e=>setVitals({...vitals, spo2:e.target.value})} placeholder="98" />
            </Field>
            <Field label="Temp (°C)">
              <input className="border rounded px-2 py-1 w-full" value={vitals.temp} onChange={e=>setVitals({...vitals, temp:e.target.value})} placeholder="36.6" />
            </Field>
            <div>
              <button className="bg-blue-600 text-white px-3 py-2 rounded w-full">Record Vitals</button>
            </div>
          </form>

          {selectedPatientId && (
            <div className="mt-4 border rounded p-3">
              <h3 className="font-medium mb-2">Doctors for this Patient</h3>
              {patientDoctors.length === 0 ? (
                <p className="text-sm text-gray-500">No doctors found</p>
              ) : (
                <ul className="text-sm list-disc pl-5 space-y-1">
                  {patientDoctors.map((d, idx) => (
                    <li key={d._id || idx}>{d.firstName} {d.lastName} {d.tier ? `• ${d.tier}` : ''}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <form onSubmit={submitNote} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end mt-4">
            <Field label="Resp Rate">
              <input className="border rounded px-2 py-1 w-full" value={vitals.rr} onChange={e=>setVitals({...vitals, rr:e.target.value})} placeholder="16" />
            </Field>
            <Field label="Nursing Note">
              <input className="border rounded px-2 py-1 w-full" value={note} onChange={e=>setNote(e.target.value)} placeholder="Patient resting, meds administered..." />
            </Field>
            <div className="md:col-span-3 text-right">
              <button className="bg-green-600 text-white px-3 py-2 rounded">Add Note</button>
            </div>
          </form>

          <div className="border-t mt-6 pt-4">
            <h3 className="font-medium mb-2">Medication Administration (MAR)</h3>
            {prescriptions.length === 0 ? (
              <p className="text-sm text-gray-500">No prescriptions for this encounter.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                  <Field label="Prescription">
                    <select className="border rounded px-2 py-1 w-full" value={selectedRxId} onChange={e=>{ setSelectedRxId(e.target.value); setSelectedItemIndex(''); }}>
                      <option value="">Select</option>
                      {prescriptions.map(rx => (
                        <option key={rx._id} value={rx._id}>{rx._id.slice(-6)} • {new Date(rx.createdAt).toLocaleDateString()}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Item">
                    <select className="border rounded px-2 py-1 w-full" value={selectedItemIndex} onChange={e=>setSelectedItemIndex(e.target.value)} disabled={!selectedRxId}>
                      <option value="">Select</option>
                      {selectedRxId && prescriptions.find(rx => rx._id === selectedRxId)?.items?.map((it, idx) => (
                        <option key={idx} value={idx}>{it.medication} • {it.dosage} • {it.frequency}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Status">
                    <select className="border rounded px-2 py-1 w-full" value={adminStatus} onChange={e=>setAdminStatus(e.target.value)}>
                      <option value="given">Given</option>
                      <option value="held">Held</option>
                      <option value="refused">Refused</option>
                    </select>
                  </Field>
                </div>
                <form onSubmit={submitAdministration} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                  <Field label="Admin Note">
                    <input className="border rounded px-2 py-1 w-full" value={adminNote} onChange={e=>setAdminNote(e.target.value)} placeholder="Any observations..." />
                  </Field>
                  <div className="md:col-span-4 text-right">
                    <button className="bg-purple-600 text-white px-3 py-2 rounded">Record Administration</button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
