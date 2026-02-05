import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function LabTechDashboard() {
  const navigate = useNavigate();
  const [list, setList] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [resultText, setResultText] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const token = useMemo(() => localStorage.getItem('token'), []);
  const role = useMemo(() => localStorage.getItem('userRole'), []);

  useEffect(() => {
    if (!token || role !== 'lab_technician') {
      navigate('/login');
      return;
    }
    fetchList(filter);
  }, [token, role, filter]);

  const fetchList = async (status) => {
    try {
      const res = await fetch(`http://localhost:5000/api/lab-tech/orders?status=${encodeURIComponent(status)}`, { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setList(await res.json());
    } catch {}
  };

  const completeOrder = async () => {
    if (!selectedId) { alert('Select an order'); return; }
    try {
      const res = await fetch(`http://localhost:5000/api/lab-tech/orders/${selectedId}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ resultText })
      });
      if (res.ok) { setResultText(''); setSelectedId(''); await fetchList(filter); alert('Order completed'); }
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
            <h1 className="text-xl font-semibold">Lab Technician Dashboard</h1>
            <p className="text-gray-600 text-sm">Manage lab orders and upload results.</p>
          </div>
          <button onClick={handleLogout} className="border border-gray-300 hover:bg-gray-50 px-3 py-1.5 rounded text-sm">Sign Out</button>
        </div>

        <div className="bg-white rounded-lg shadow p-4 mb-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Lab Orders</h2>
            <select className="border rounded px-2 py-1" value={filter} onChange={e=>setFilter(e.target.value)}>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div className="overflow-x-auto mt-3">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-gray-700">
                <tr>
                  <th className="px-3 py-2 text-left">Patient</th>
                  <th className="px-3 py-2 text-left">Test</th>
                  <th className="px-3 py-2 text-left">Priority</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {list.length === 0 ? (
                  <tr><td className="px-3 py-4 text-gray-500" colSpan="5">No orders</td></tr>
                ) : list.map(o => (
                  <tr key={o._id}>
                    <td className="px-3 py-2">{o.encounterId?.patientId ? `${o.encounterId.patientId.firstName} ${o.encounterId.patientId.lastName}` : '-'}</td>
                    <td className="px-3 py-2">{o.testType}</td>
                    <td className="px-3 py-2">{o.priority}</td>
                    <td className="px-3 py-2">{o.status}</td>
                    <td className="px-3 py-2 text-right">
                      {o.status === 'pending' ? (
                        <button
                          className={`px-3 py-1 rounded ${selectedId===o._id ? 'bg-blue-800' : 'bg-blue-600'} text-white`}
                          onClick={()=> setSelectedId(prev => prev===o._id ? '' : o._id)}
                          title={selectedId===o._id ? 'Click to unselect' : 'Click to select'}
                        >
                          {selectedId===o._id ? 'Selected' : 'Select'}
                        </button>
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
          <h2 className="font-medium mb-2">Complete Selected Order</h2>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
            <div className="md:col-span-4">
              <input className="border rounded px-2 py-1 w-full" value={resultText} onChange={e=>setResultText(e.target.value)} placeholder="Result text..." />
            </div>
            <div className="text-right">
              <button className="bg-green-600 text-white px-3 py-2 rounded" onClick={completeOrder}>Complete</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
