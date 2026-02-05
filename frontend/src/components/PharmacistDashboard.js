import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function PharmacistDashboard() {
  const navigate = useNavigate();
  const [list, setList] = useState([]);
  const [filter, setFilter] = useState('approved');
  // Inventory state
  const [inv, setInv] = useState([]);
  const [invQuery, setInvQuery] = useState('');
  const [invLowOnly, setInvLowOnly] = useState(false);
  const [newMed, setNewMed] = useState({ name: '', strength: '', form: 'tablet', pricePerUnit: '', currentStock: '', reorderLevel: '' });
  const token = useMemo(() => localStorage.getItem('token'), []);
  const role = useMemo(() => localStorage.getItem('userRole'), []);

  useEffect(() => {
    if (!token || role !== 'pharmacist') {
      navigate('/login');
      return;
    }
    fetchList(filter);
    fetchInventory();
  }, [token, role, filter]);

  const fetchList = async (status) => {
    try {
      const res = await fetch(`http://localhost:5000/api/pharmacist/prescriptions?status=${encodeURIComponent(status)}`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setList(await res.json());
    } catch {}
  };

  const fetchInventory = async () => {
    try {
      const url = new URL('http://localhost:5000/api/inventory/medications');
      if (invQuery) url.searchParams.set('q', invQuery);
      if (invLowOnly) url.searchParams.set('low', '1');
      const res = await fetch(url.toString(), { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setInv(await res.json());
    } catch {}
  };

  const createMedication = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...newMed,
        pricePerUnit: Number(newMed.pricePerUnit || 0),
        currentStock: Number(newMed.currentStock || 0),
        reorderLevel: Number(newMed.reorderLevel || 0),
      };
      const res = await fetch('http://localhost:5000/api/inventory/medications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      if (res.ok) { setNewMed({ name: '', strength: '', form: 'tablet', pricePerUnit: '', currentStock: '', reorderLevel: '' }); await fetchInventory(); alert('Medication created'); }
      else { const err = await res.json().catch(()=>({error:'Error'})); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  const adjustStock = async (id, delta) => {
    try {
      const res = await fetch(`http://localhost:5000/api/inventory/medications/${id}/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ delta })
      });
      if (res.ok) { await fetchInventory(); }
    } catch {}
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('userRole');
    } catch {}
    navigate('/login');
  };

  const dispense = async (id) => {
    if (!window.confirm('Mark this prescription as dispensed?')) return;
    try {
      const res = await fetch(`http://localhost:5000/api/pharmacist/prescriptions/${id}/dispense`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) { await fetchList(filter); alert('Dispensed'); }
      else { const err = await res.json().catch(()=>({error:'Error'})); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  return (
    <div className="min-h-screen bg-blue-50 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg shadow p-4 mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">Pharmacist Dashboard</h1>
            <p className="text-gray-600 text-sm">Dispense prescriptions and manage pharmacy tasks.</p>
          </div>
          <button onClick={handleLogout} className="border border-gray-300 hover:bg-gray-50 px-3 py-1.5 rounded text-sm">Sign Out</button>
        </div>

        <div className="bg-white rounded-lg shadow p-4 mb-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Prescription Queue</h2>
            <select className="border rounded px-2 py-1" value={filter} onChange={e=>setFilter(e.target.value)}>
              <option value="approved">Approved</option>
              <option value="dispensed">Dispensed</option>
            </select>
          </div>
          <div className="overflow-x-auto mt-3">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-gray-700">
                <tr>
                  <th className="px-3 py-2 text-left">Patient</th>
                  <th className="px-3 py-2 text-left">Prescriber</th>
                  <th className="px-3 py-2 text-left">Items</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {list.length === 0 ? (
                  <tr><td className="px-3 py-4 text-gray-500" colSpan="5">No prescriptions</td></tr>
                ) : list.map(rx => (
                  <tr key={rx._id}>
                    <td className="px-3 py-2">{rx.encounterId?.patientId ? `${rx.encounterId.patientId.firstName} ${rx.encounterId.patientId.lastName}` : '-'}</td>
                    <td className="px-3 py-2">{rx.prescriberId ? `${rx.prescriberId.firstName} ${rx.prescriberId.lastName}` : '-'}</td>
                    <td className="px-3 py-2">
                      <ul className="list-disc pl-4">
                        {(rx.items || []).map((it, idx) => (
                          <li key={idx}>{it.medication} • {it.dosage} • {it.frequency}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-3 py-2">{rx.status}</td>
                    <td className="px-3 py-2 text-right">
                      {rx.status === 'approved' ? (
                        <button className="bg-blue-600 text-white px-3 py-1 rounded" onClick={() => dispense(rx._id)}>Dispense</button>
                      ) : (
                        <span className="text-gray-500">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-medium">Inventory</h2>
            <div className="flex items-center gap-2">
              <input className="border rounded px-2 py-1" placeholder="Search" value={invQuery} onChange={e=>setInvQuery(e.target.value)} />
              <label className="text-sm flex items-center gap-1">
                <input type="checkbox" checked={invLowOnly} onChange={e=>setInvLowOnly(e.target.checked)} /> Low stock
              </label>
              <button className="border rounded px-2 py-1" onClick={fetchInventory}>Search</button>
            </div>
          </div>
          <div className="overflow-x-auto mt-2">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-gray-700">
                <tr>
                  <th className="px-3 py-2 text-left">Name</th>
                  <th className="px-3 py-2 text-left">Strength</th>
                  <th className="px-3 py-2 text-left">Form</th>
                  <th className="px-3 py-2 text-left">Price</th>
                  <th className="px-3 py-2 text-left">Stock</th>
                  <th className="px-3 py-2 text-left">Reorder</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {inv.length === 0 ? (
                  <tr><td className="px-3 py-4 text-gray-500" colSpan="7">No items</td></tr>
                ) : inv.map(m => (
                  <tr key={m._id}>
                    <td className="px-3 py-2">{m.name}</td>
                    <td className="px-3 py-2">{m.strength || '-'}</td>
                    <td className="px-3 py-2">{m.form}</td>
                    <td className="px-3 py-2">{typeof m.pricePerUnit==='number'? m.pricePerUnit.toFixed(2): m.pricePerUnit}</td>
                    <td className="px-3 py-2">{m.currentStock}</td>
                    <td className="px-3 py-2">{m.reorderLevel}</td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex gap-2 justify-end">
                        <button className="border rounded px-2 py-1" onClick={()=>adjustStock(m._id, 1)}>+1</button>
                        <button className="border rounded px-2 py-1" onClick={()=>adjustStock(m._id, -1)}>-1</button>
                        <button className="border rounded px-2 py-1" onClick={()=>{
                          const d = Number(prompt('Adjust by (can be negative):', '10'));
                          if (!Number.isNaN(d)) adjustStock(m._id, d);
                        }}>Adjust…</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 border-t pt-3">
            <h3 className="font-medium mb-2">Add Medication</h3>
            <form onSubmit={createMedication} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
              <div>
                <label className="block text-xs text-gray-600">Name</label>
                <input className="border rounded px-2 py-1 w-full" value={newMed.name} onChange={e=>setNewMed({...newMed, name:e.target.value})} required />
              </div>
              <div>
                <label className="block text-xs text-gray-600">Strength</label>
                <input className="border rounded px-2 py-1 w-full" value={newMed.strength} onChange={e=>setNewMed({...newMed, strength:e.target.value})} />
              </div>
              <div>
                <label className="block text-xs text-gray-600">Form</label>
                <select className="border rounded px-2 py-1 w-full" value={newMed.form} onChange={e=>setNewMed({...newMed, form:e.target.value})}>
                  <option value="tablet">Tablet</option>
                  <option value="capsule">Capsule</option>
                  <option value="syrup">Syrup</option>
                  <option value="injection">Injection</option>
                  <option value="ointment">Ointment</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-600">Price/Unit</label>
                <input type="number" step="0.01" className="border rounded px-2 py-1 w-full" value={newMed.pricePerUnit} onChange={e=>setNewMed({...newMed, pricePerUnit:e.target.value})} />
              </div>
              <div>
                <label className="block text-xs text-gray-600">Stock</label>
                <input type="number" className="border rounded px-2 py-1 w-full" value={newMed.currentStock} onChange={e=>setNewMed({...newMed, currentStock:e.target.value})} />
              </div>
              <div>
                <label className="block text-xs text-gray-600">Reorder</label>
                <input type="number" className="border rounded px-2 py-1 w-full" value={newMed.reorderLevel} onChange={e=>setNewMed({...newMed, reorderLevel:e.target.value})} />
              </div>
              <div className="md:col-span-6 text-right">
                <button className="bg-green-600 text-white px-3 py-2 rounded">Add</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
