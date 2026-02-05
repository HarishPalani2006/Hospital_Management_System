import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const Button = ({ children, primary, onClick, ...props }) => (
  <button
    className={`inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
      primary
        ? 'text-white bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'
        : 'text-blue-600 border border-blue-600 hover:bg-blue-50 focus:ring-blue-500'
    }`}
    onClick={onClick}
    {...props}
  >
    {children}
  </button>
);

export default function JobOffers() {
  const navigate = useNavigate();
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showApply, setShowApply] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState(null);
  const [applyForm, setApplyForm] = useState({ name: '', email: '', phone: '', resumeUrl: '', message: '' });

  const fetchOffers = async () => {
    try {
      setLoading(true);
      const res = await fetch('http://localhost:5000/api/public/job-offers');
      if (!res.ok) throw new Error('Failed to load job offers');
      const data = await res.json();
      setOffers(data);
      setError('');
    } catch (e) {
      setError(e.message || 'Failed to load job offers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOffers();
  }, []);

  const openApply = (offer) => {
    setSelectedOffer(offer);
    setApplyForm({ name: '', email: '', phone: '', resumeUrl: '', message: '' });
    setShowApply(true);
  };

  const submitApplication = async (e) => {
    e.preventDefault();
    if (!selectedOffer) return;
    try {
      const payload = { ...applyForm, offerId: selectedOffer._id };
      const res = await fetch('http://localhost:5000/api/public/job-offers/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setShowApply(false);
        alert('Application submitted successfully');
      } else {
        const err = await res.json();
        alert(`Failed to apply: ${err.error || res.statusText}`);
      }
    } catch (err) {
      alert('Error submitting application');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white p-4 shadow-sm">
        <div className="container mx-auto px-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">Job Openings</h1>
          <div className="flex gap-2">
            <Button onClick={() => navigate(-1)}>Back</Button>
            <Button primary onClick={() => navigate('/')}>Home</Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {loading && <p className="text-gray-600">Loading jobs...</p>}
        {error && <p className="text-red-600">{error}</p>}
        {!loading && !error && (
          offers.length === 0 ? (
            <p className="text-gray-700">No active job openings right now. Please check back later.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {offers.map((offer) => (
                <div key={offer._id} className="rounded-lg shadow-md p-6 bg-white">
                  <h3 className="text-xl font-semibold mb-1">{offer.title}</h3>
                  <p className="text-sm text-gray-500 mb-1">{offer.department} • {offer.location || 'On-site'}</p>
                  <p className="text-gray-700 mb-4 whitespace-pre-wrap">{offer.description}</p>
                  <div className="flex justify-end">
                    <Button primary onClick={() => openApply(offer)}>Apply</Button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </main>

      {showApply && selectedOffer && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-lg w-full max-w-lg">
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h3 className="text-lg font-semibold">Apply: {selectedOffer.title}</h3>
              <button className="text-gray-600" onClick={() => setShowApply(false)}>✕</button>
            </div>
            <div className="p-4">
              <form onSubmit={submitApplication} className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Name</label>
                  <input className="mt-1 block w-full border rounded px-2 py-2" value={applyForm.name} onChange={e => setApplyForm(p => ({ ...p, name: e.target.value }))} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Email</label>
                  <input type="email" className="mt-1 block w-full border rounded px-2 py-2" value={applyForm.email} onChange={e => setApplyForm(p => ({ ...p, email: e.target.value }))} required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Phone</label>
                  <input className="mt-1 block w-full border rounded px-2 py-2" value={applyForm.phone} onChange={e => setApplyForm(p => ({ ...p, phone: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Resume URL</label>
                  <input className="mt-1 block w-full border rounded px-2 py-2" value={applyForm.resumeUrl} onChange={e => setApplyForm(p => ({ ...p, resumeUrl: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Message</label>
                  <textarea className="mt-1 block w-full border rounded px-2 py-2" rows="3" value={applyForm.message} onChange={e => setApplyForm(p => ({ ...p, message: e.target.value }))} />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" onClick={() => setShowApply(false)}>Cancel</Button>
                  <Button primary type="submit">Submit</Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
