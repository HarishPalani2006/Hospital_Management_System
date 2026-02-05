import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Section = ({ title, children }) => (
  <div className="bg-white rounded-lg shadow mb-6">
    <div className="px-4 py-3 border-b border-gray-200">
      <h2 className="text-base font-semibold text-gray-800">{title}</h2>
    </div>
    <div className="p-4">{children}</div>
  </div>
);

const Field = ({ label, children }) => (
  <label className="block text-sm mb-3">
    <span className="text-gray-700 block mb-1">{label}</span>
    {children}
  </label>
);

export default function AdminDepartments() {
  const navigate = useNavigate();
  const [depts, setDepts] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [nurses, setNurses] = useState([]);
  const [dataEntries, setDataEntries] = useState([]);

  const [createForm, setCreateForm] = useState({ name: '', code: '', description: '' });
  const [assignHeads, setAssignHeads] = useState({ deptId: '', headIds: ['', '', ''] });
  const [assignDE, setAssignDE] = useState({ deptId: '', dataEntryIds: [], headDoctorId: '' });
  const [assignSubs, setAssignSubs] = useState({ deptId: '', headDoctorId: '', subDoctorIds: [] });
  const [assignNurses, setAssignNurses] = useState({ subDoctorId: '', nurseIds: [] });

  const token = useMemo(() => localStorage.getItem('token'), []);

  const authHeaders = useMemo(() => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  }), [token]);

  useEffect(() => {
    if (!token) {
      navigate('/login');
      return;
    }
    refreshAll();
  }, [token]);

  const refreshAll = async () => {
    await Promise.all([
      fetchDepartments(),
      fetchDoctors(),
      fetchNurses(),
      fetchDataEntries(),
    ]);
  };

  const fetchDepartments = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/admin/departments', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setDepts(await res.json());
    } catch {}
  };
  const fetchDoctors = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/admin/staff?role=doctor', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setDoctors(await res.json());
    } catch {}
  };
  const fetchNurses = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/admin/staff?role=nurse', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setNurses(await res.json());
    } catch {}
  };
  const fetchDataEntries = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/admin/staff?role=data_entry', { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setDataEntries(await res.json());
    } catch {}
  };

  const onCreateDept = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('http://localhost:5000/api/admin/departments', { method: 'POST', headers: authHeaders, body: JSON.stringify(createForm) });
      if (res.ok) {
        setCreateForm({ name: '', code: '', description: '' });
        await fetchDepartments();
        alert('Department created');
      } else {
        const err = await res.json().catch(()=>({error:'Error'}));
        alert(err.error || 'Error creating department');
      }
    } catch (e) { alert('Network error'); }
  };

  const onAssignHeads = async (e) => {
    e.preventDefault();
    const ids = (assignHeads.headIds || []).filter(Boolean);
    const unique = Array.from(new Set(ids));
    if (!assignHeads.deptId || ids.length !== 3 || unique.length !== 3) {
      alert('Select department and exactly 3 distinct head doctors');
      return;
    }
    try {
      const res = await fetch(`http://localhost:5000/api/admin/departments/${assignHeads.deptId}/assign-heads`, { method: 'POST', headers: authHeaders, body: JSON.stringify({ doctorIds: ids }) });
      if (res.ok) { await fetchDepartments(); alert('Assigned 3 head doctors'); }
      else { const err = await res.json().catch(()=>({error:'Error'})); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  const onAssignDE = async (e) => {
    e.preventDefault();
    if (!assignDE.deptId || assignDE.dataEntryIds.length < 1) { alert('Select department and at least 1 data entry'); return; }
    try {
      const res = await fetch(`http://localhost:5000/api/admin/departments/${assignDE.deptId}/assign-data-entry`, { method: 'POST', headers: authHeaders, body: JSON.stringify({ dataEntryIds: assignDE.dataEntryIds, headDoctorId: assignDE.headDoctorId || undefined }) });
      if (res.ok) { await fetchDepartments(); alert('Assigned data entry staff'); }
      else { const err = await res.json().catch(()=>({error:'Error'})); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  const onAssignSubs = async (e) => {
    e.preventDefault();
    if (!assignSubs.deptId || !assignSubs.headDoctorId || assignSubs.subDoctorIds.length < 3) { alert('Choose department, head, and 3+ sub-doctors'); return; }
    try {
      const res = await fetch(`http://localhost:5000/api/admin/departments/${assignSubs.deptId}/assign-sub-doctors`, { method: 'POST', headers: authHeaders, body: JSON.stringify({ headDoctorId: assignSubs.headDoctorId, subDoctorIds: assignSubs.subDoctorIds }) });
      if (res.ok) { alert('Assigned sub-doctors'); }
      else { const err = await res.json().catch(()=>({error:'Error'})); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  const onAssignNurses = async (e) => {
    e.preventDefault();
    if (!assignNurses.subDoctorId || assignNurses.nurseIds.length < 1) { alert('Choose sub-doctor and at least 1 nurse'); return; }
    try {
      const res = await fetch(`http://localhost:5000/api/admin/sub-doctors/${assignNurses.subDoctorId}/assign-nurses`, { method: 'POST', headers: authHeaders, body: JSON.stringify({ nurseIds: assignNurses.nurseIds }) });
      if (res.ok) { alert('Assigned nurses'); }
      else { const err = await res.json().catch(()=>({error:'Error'})); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  return (
    <div className="max-w-5xl mx-auto p-4">
      <h1 className="text-xl font-bold mb-4">Departments & Hierarchy</h1>

      <Section title="Create Department">
        <form onSubmit={onCreateDept} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Name">
            <input className="border rounded px-2 py-1 w-full" value={createForm.name} onChange={e=>setCreateForm({...createForm,name:e.target.value})} required />
          </Field>
          <Field label="Code">
            <input className="border rounded px-2 py-1 w-full" value={createForm.code} onChange={e=>setCreateForm({...createForm,code:e.target.value})} required />
          </Field>
          <Field label="Description">
            <input className="border rounded px-2 py-1 w-full" value={createForm.description} onChange={e=>setCreateForm({...createForm,description:e.target.value})} />
          </Field>
          <div className="md:col-span-3 text-right">
            <button className="bg-blue-600 text-white px-4 py-2 rounded">Create</button>
          </div>
        </form>
      </Section>

      <Section title="Assign 3 Head Doctors (exactly three)">
        <form onSubmit={onAssignHeads} className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Field label="Department">
            <select className="border rounded px-2 py-1 w-full" value={assignHeads.deptId} onChange={e=>setAssignHeads({ ...assignHeads, deptId:e.target.value })} required>
              <option value="">Select</option>
              {depts.map(d=> <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Head #1">
            <select className="border rounded px-2 py-1 w-full" value={assignHeads.headIds[0]} onChange={e=>setAssignHeads(prev=>({ ...prev, headIds: [e.target.value, prev.headIds[1], prev.headIds[2]] }))} required>
              <option value="">Select</option>
              {doctors.map(d=> <option key={d._id} value={d._id}>{d.firstName} {d.lastName}</option>)}
            </select>
          </Field>
          <Field label="Head #2">
            <select className="border rounded px-2 py-1 w-full" value={assignHeads.headIds[1]} onChange={e=>setAssignHeads(prev=>({ ...prev, headIds: [prev.headIds[0], e.target.value, prev.headIds[2]] }))} required>
              <option value="">Select</option>
              {doctors.map(d=> <option key={d._id} value={d._id}>{d.firstName} {d.lastName}</option>)}
            </select>
          </Field>
          <Field label="Head #3">
            <select className="border rounded px-2 py-1 w-full" value={assignHeads.headIds[2]} onChange={e=>setAssignHeads(prev=>({ ...prev, headIds: [prev.headIds[0], prev.headIds[1], e.target.value] }))} required>
              <option value="">Select</option>
              {doctors.map(d=> <option key={d._id} value={d._id}>{d.firstName} {d.lastName}</option>)}
            </select>
          </Field>
          <div className="md:col-span-4 text-right">
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded">Assign</button>
          </div>
        </form>
      </Section>

      <Section title="Assign Data Entry to Department (optionally to a Head)">
        <form onSubmit={onAssignDE} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Department">
            <select className="border rounded px-2 py-1 w-full" value={assignDE.deptId} onChange={e=>setAssignDE({ ...assignDE, deptId:e.target.value })} required>
              <option value="">Select</option>
              {depts.map(d=> <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Data Entry (multi)">
            <select multiple className="border rounded px-2 py-1 w-full h-24" value={assignDE.dataEntryIds} onChange={e=>setAssignDE({ ...assignDE, dataEntryIds: Array.from(e.target.selectedOptions).map(o=>o.value) })} required>
              {dataEntries.map(u=> <option key={u._id} value={u._id}>{u.firstName} {u.lastName} - {u.email}</option>)}
            </select>
          </Field>
          <Field label="Head Doctor (optional)">
            <select className="border rounded px-2 py-1 w-full" value={assignDE.headDoctorId} onChange={e=>setAssignDE({ ...assignDE, headDoctorId:e.target.value })}>
              <option value="">None</option>
              {doctors.map(d=> <option key={d._id} value={d._id}>{d.firstName} {d.lastName}</option>)}
            </select>
          </Field>
          <div className="md:col-span-3 text-right">
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded">Assign</button>
          </div>
        </form>
      </Section>

      <Section title="Assign Sub-Doctors under a Head (>=3)">
        <form onSubmit={onAssignSubs} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Department">
            <select className="border rounded px-2 py-1 w-full" value={assignSubs.deptId} onChange={e=>setAssignSubs({ ...assignSubs, deptId:e.target.value })} required>
              <option value="">Select</option>
              {depts.map(d=> <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </Field>
          <Field label="Head Doctor">
            <select className="border rounded px-2 py-1 w-full" value={assignSubs.headDoctorId} onChange={e=>setAssignSubs({ ...assignSubs, headDoctorId:e.target.value })} required>
              <option value="">Select</option>
              {doctors.map(d=> <option key={d._id} value={d._id}>{d.firstName} {d.lastName}</option>)}
            </select>
          </Field>
          <Field label="Sub-Doctors (multi)">
            <select multiple className="border rounded px-2 py-1 w-full h-24" value={assignSubs.subDoctorIds} onChange={e=>setAssignSubs({ ...assignSubs, subDoctorIds: Array.from(e.target.selectedOptions).map(o=>o.value) })} required>
              {doctors.map(d=> <option key={d._id} value={d._id}>{d.firstName} {d.lastName}</option>)}
            </select>
          </Field>
          <div className="md:col-span-3 text-right">
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded">Assign</button>
          </div>
        </form>
      </Section>

      <Section title="Assign Nurses under a Sub-Doctor">
        <form onSubmit={onAssignNurses} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Sub-Doctor">
            <select className="border rounded px-2 py-1 w-full" value={assignNurses.subDoctorId} onChange={e=>setAssignNurses({ ...assignNurses, subDoctorId:e.target.value })} required>
              <option value="">Select</option>
              {doctors.map(d=> <option key={d._id} value={d._id}>{d.firstName} {d.lastName}</option>)}
            </select>
          </Field>
          <Field label="Nurses (multi)">
            <select multiple className="border rounded px-2 py-1 w-full h-24" value={assignNurses.nurseIds} onChange={e=>setAssignNurses({ ...assignNurses, nurseIds: Array.from(e.target.selectedOptions).map(o=>o.value) })} required>
              {nurses.map(n=> <option key={n._id} value={n._id}>{n.firstName} {n.lastName}</option>)}
            </select>
          </Field>
          <div className="md:col-span-3 text-right">
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded">Assign</button>
          </div>
        </form>
      </Section>

      <Section title="Departments Overview">
        <div className="overflow-x-auto rounded border border-gray-200">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-700">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Name</th>
                <th className="px-3 py-2 text-left font-medium">Code</th>
                <th className="px-3 py-2 text-left font-medium">Head Doctors</th>
                <th className="px-3 py-2 text-left font-medium">Data Entry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {depts.map(d => (
                <tr key={d._id}>
                  <td className="px-3 py-2">{d.name}</td>
                  <td className="px-3 py-2">{d.code}</td>
                  <td className="px-3 py-2">{(d.headDoctors || []).map(h => `${h.firstName} ${h.lastName}`).join(', ') || '-'}</td>
                  <td className="px-3 py-2">{(d.dataEntryPersons || []).map(p => `${p.firstName} ${p.lastName}`).join(', ') || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
