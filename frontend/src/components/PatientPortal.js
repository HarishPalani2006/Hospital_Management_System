import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

function Section({ title, children, right }) {
  return (
    <div className="bg-white rounded-lg shadow p-4 mb-4">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-medium">{title}</h2>
        {right}
      </div>
      {children}
    </div>
  );
}

export default function PatientPortal() {
  const navigate = useNavigate();
  const token = useMemo(() => localStorage.getItem('token'), []);
  const role = useMemo(() => localStorage.getItem('userRole'), []);

  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [results, setResults] = useState({ labResults: [], imagingResults: [] });
  const [activity, setActivity] = useState([]);
  const [careTeam, setCareTeam] = useState([]);

  useEffect(() => {
    if (!token || role !== 'patient') {
      navigate('/login');
      return;
    }
    refreshAll();
  }, [token, role]);

  const refreshAll = async () => {
    await Promise.all([
      fetchAppointments(),
      fetchPrescriptions(),
      fetchResults(),
      fetchActivity(),
      fetchCareTeam(),
    ]);
  };

  const fetchAppointments = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/patient/appointments', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setAppointments(await res.json());
    } catch {}
  };
  const fetchPrescriptions = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/patient/prescriptions', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setPrescriptions(await res.json());
    } catch {}
  };
  const fetchResults = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/patient/results', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setResults(await res.json());
    } catch {}
  };
  const fetchActivity = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/patient/recent-activity', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setActivity(await res.json());
    } catch {}
  };
  const fetchCareTeam = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/patient/care-team', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setCareTeam(await res.json());
    } catch {}
  };

  return (
    <div className="min-h-screen bg-blue-50 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg shadow p-4 mb-4">
          <h1 className="text-xl font-semibold">Patient Portal</h1>
          <p className="text-gray-600 text-sm">View your appointments, prescriptions, results, and activity.</p>
        </div>

        <Section title="Upcoming Appointments" right={<button className="border rounded px-2 py-1 text-sm" onClick={fetchAppointments}>Refresh</button>}>
          {appointments.length === 0 ? (
            <p className="text-sm text-gray-500">No upcoming appointments</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-gray-700">
                  <tr>
                    <th className="px-3 py-2 text-left">Date</th>
                    <th className="px-3 py-2 text-left">Time</th>
                    <th className="px-3 py-2 text-left">Doctor</th>
                    <th className="px-3 py-2 text-left">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {appointments.map(a => (
                    <tr key={a._id}>
                      <td className="px-3 py-2">{new Date(a.date).toLocaleDateString()}</td>
                      <td className="px-3 py-2">{a.time}</td>
                      <td className="px-3 py-2">{a.doctorId ? `${a.doctorId.firstName} ${a.doctorId.lastName}` : '-'}</td>
                      <td className="px-3 py-2">{a.reason || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Section title="Prescriptions" right={<button className="border rounded px-2 py-1 text-sm" onClick={fetchPrescriptions}>Refresh</button>}>
          {prescriptions.length === 0 ? (
            <p className="text-sm text-gray-500">No prescriptions found</p>
          ) : (
            <ul className="text-sm space-y-2">
              {prescriptions.map(rx => (
                <li key={rx._id} className="border rounded p-2">
                  <div className="text-xs text-gray-500">{new Date(rx.createdAt).toLocaleString()}</div>
                  {rx.items ? (
                    <div>
                      <div className="font-medium">Prescription Items</div>
                      <ul className="list-disc pl-5">
                        {rx.items.map((it, idx) => (
                          <li key={idx}>{it.medication} • {it.dosage} • {it.frequency}</li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div>{rx.medication} • {rx.dosage} • {rx.frequency}</div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Results" right={<button className="border rounded px-2 py-1 text-sm" onClick={fetchResults}>Refresh</button>}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h4 className="font-medium mb-2">Lab Results</h4>
              {results.labResults.length === 0 ? (
                <p className="text-sm text-gray-500">No lab results</p>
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
            <div>
              <h4 className="font-medium mb-2">Imaging Reports</h4>
              {results.imagingResults.length === 0 ? (
                <p className="text-sm text-gray-500">No imaging reports</p>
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
        </Section>

        <Section title="Recent Activity" right={<button className="border rounded px-2 py-1 text-sm" onClick={fetchActivity}>Refresh</button>}>
          {activity.length === 0 ? (
            <p className="text-sm text-gray-500">No activity yet</p>
          ) : (
            <ul className="text-sm space-y-2">
              {activity.map(a => (
                <li key={a._id} className="border rounded p-2">
                  <div className="text-xs text-gray-500">{new Date(a.timestamp).toLocaleString()} • {a.type}</div>
                  <div>{a.message}</div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Care Team" right={<button className="border rounded px-2 py-1 text-sm" onClick={fetchCareTeam}>Refresh</button>}>
          {careTeam.length === 0 ? (
            <p className="text-sm text-gray-500">No care team found</p>
          ) : (
            <ul className="text-sm space-y-1">
              {careTeam.map((m, i) => (
                <li key={i}>{m.firstName} {m.lastName} — {m.specialty || 'Doctor'}</li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
