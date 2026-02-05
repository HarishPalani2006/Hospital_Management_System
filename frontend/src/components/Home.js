import React, { useEffect, useState } from 'react';

import { Calendar, Clipboard, Cog, DollarSign, HeartPulse, Hospital, Shield, User, Users, Clock, ChartBar, Globe } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';

const Button = ({ children, primary, onClick, ...props }) => (
  <button
    className={`inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${primary
        ? 'text-white bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'
        : 'text-gray-700 bg-white hover:bg-gray-50 focus:ring-blue-500'
      }`}
    onClick={onClick}
    {...props}
  >
    {children}
  </button>
);

const Card = ({ icon: Icon, title, description, primary, onClick }) => (
  <div
    className={`rounded-lg shadow-md p-6 ${primary ? 'bg-white' : 'bg-gray-100'} cursor-pointer hover:shadow-lg transition`}
    onClick={onClick}
    role="button"
    tabIndex={0}
    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick && onClick(); } }}
  >
    <Icon className="w-8 h-8 text-blue-600 mb-4" />
    <h3 className="text-xl font-bold mb-2">{title}</h3>
    <p className="text-gray-600 mb-4">{description}</p>
    <Button primary onClick={onClick}>Explore</Button>
  </div>
);

const Section = ({ children, bg, height }) => (
  <section className={`${height || 'py-20'} ${bg} content-center`}>
    <div className="container mx-auto px-4 h-full">
      {children}
    </div>
  </section>
);

const Home = () => {
  const navigate = useNavigate();
  const [jobOffers, setJobOffers] = useState([]);
  const [nowTick, setNowTick] = useState(Date.now());
  const [showApply, setShowApply] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState(null);
  const [applyForm, setApplyForm] = useState({ name: '', email: '', phone: '', resumeUrl: '', message: '' });

  // helper to compute status pill (no exact date shown)
  const endMeta = (dateStr) => {
    if (!dateStr) return null;
    const end = new Date(dateStr);
    const now = new Date();
    const msLeft = end.getTime() - now.getTime();
    const daysLeft = Math.ceil(msLeft / (24 * 60 * 60 * 1000));
    let color = 'bg-green-100 text-green-700 border-green-300';
    let label = 'Open';
    if (daysLeft <= 7) { color = 'bg-yellow-100 text-yellow-700 border-yellow-300'; label = 'Closing soon'; }
    if (daysLeft <= 3) { color = 'bg-red-100 text-red-700 border-red-300'; label = 'Urgent'; }
    return { label, daysLeft, color };
  };

  // compute progress percentage from createdAt to endDate
  const progressPercent = (offer) => {
    if (!offer?.endDate || !offer?.createdAt) return 0;
    const start = new Date(offer.createdAt).getTime();
    const end = new Date(offer.endDate).getTime();
    const now = Date.now();
    const total = Math.max(end - start, 1);
    const elapsed = Math.min(Math.max(now - start, 0), total);
    return Math.round((elapsed / total) * 100);
  };

  // fetch offers helper so we can reuse in effects
  const fetchOffers = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/public/job-offers');
      if (res.ok) {
        const data = await res.json();
        setJobOffers(data);
      }
    } catch (e) { /* noop */ }
  };

  useEffect(() => {
    fetchOffers();
  }, []);

  // Tick every 30s to auto-remove expired offers without manual refresh
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // Poll for new offers every 30s and refetch when window/tab regains focus
  useEffect(() => {
    const id = setInterval(fetchOffers, 30000);
    const onVisible = () => { if (document.visibilityState === 'visible') fetchOffers(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const openApply = (offer) => {
    setSelectedOffer(offer);
    setApplyForm({ name: '', email: '', phone: '', resumeUrl: '', message: '' });
    setShowApply(true);
  };

  const submitApplication = async (e) => {
    e.preventDefault();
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

  const handleButtonClick = (route) => {
    navigate(route);
  };

  return (
    <div className="flex flex-col min-h-screen">
      <header className="flex items-center justify-between px-6 py-4 bg-white">
        <div className="flex items-center gap-2">
          <Hospital className="w-8 h-8 text-blue-600" />
          <span className="text-xl font-bold">Hospital Management System</span>
        </div>
        <nav className="flex items-center gap-4">
          <Button primary onClick={() => handleButtonClick('/login')}>Login</Button>
          <Button onClick={() => handleButtonClick('/signup')}>Sign Up</Button>
        </nav>
      </header>

      <main className="flex-1">
        <Section bg="bg-blue-600" height="min-h-[30rem]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center h-full">
            <div>
              <h1 className="text-5xl font-bold text-white mb-6 text-left">
                Streamline Your Hospital Management
              </h1>
              <p className="text-xl text-white mb-10 text-left">
                Our comprehensive hospital management system helps you optimize patient care, streamline operations,
                and improve overall efficiency.
              </p>
              <div className="flex gap-4 justify-left">
                <Button primary onClick={() => handleButtonClick('/login')}>Explore Features</Button>
                <Button onClick={() => handleButtonClick('/login')}>Appointments</Button>
              </div>
            </div>
            <div className="bg-gray-200 w-full h-full min-h-[20rem] rounded-lg overflow-hidden">
              <img src="home-1.jpeg" alt="" />
            </div>
          </div>
        </Section>

        <Section>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: User, title: "Patient Management", description: "Efficiently manage patient records, appointments, and medical history.", route: '/feature/patient-management' },
              { icon: Hospital, title: "Doctor Management", description: "Manage doctor profiles, schedules, and patient assignments.", route: '/feature/doctor-management' },
              { icon: Calendar, title: "Appointment Scheduling", description: "Streamline appointment booking and management for patients and doctors.", route: '/feature/appointment-scheduling' }
            ].map((card, index) => (
              <Card key={index} icon={card.icon} title={card.title} description={card.description} primary onClick={() => handleButtonClick(card.route)} />
            ))}
          </div>
        </Section>

        {/* Job Offers Section (rendered only if offers exist) */}
        {(() => {
          const visibleOffers = jobOffers; // server already enforces time window
          if (!visibleOffers || visibleOffers.length === 0) return null;
          return (
            <Section bg="bg-gray-100">
              <h2 className="text-3xl font-bold mb-8 text-center">Job Openings</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {visibleOffers.map((offer) => (
                  <div key={offer._id} className="relative rounded-lg shadow-md p-6 bg-white transition-transform hover:-translate-y-0.5">
                    {/* Corner status ribbon (always shown). No exact date text. */}
                    {(() => {
                      const meta = offer.endDate ? endMeta(offer.endDate) : { label: 'Open', color: 'bg-green-100 text-green-700 border-green-300' };
                      return (
                        <span
                          className={`absolute top-2 right-2 text-[10px] font-semibold px-2 py-1 rounded-full border ${meta.color}`}
                        >
                          {meta.label}
                        </span>
                      );
                    })()}
                    <h3 className="text-xl font-semibold mb-1">{offer.title}</h3>
                    <p className="text-sm text-gray-500 mb-1">{offer.department} • {offer.location || 'On-site'}</p>
                    <p className="text-gray-700 mb-3 line-clamp-3">{offer.description}</p>
                    {offer.endDate && offer.createdAt && (
                      <div className="mb-4">
                        <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-green-500 via-yellow-500 to-red-500"
                            style={{ width: `${progressPercent(offer)}%` }}
                          />
                        </div>
                        <div className="flex justify-between mt-1 text-[10px] text-gray-500">
                          <span>Start</span>
                          <span>End</span>
                        </div>
                      </div>
                    )}
                    <div className="flex justify-end">
                      <Button primary onClick={() => openApply(offer)}>Apply</Button>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          );
        })()}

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
                    <Button variant="outline" type="button" onClick={() => setShowApply(false)}>Cancel</Button>
                    <Button primary type="submit">Submit</Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        <Section bg="bg-gray-100" height="min-h-[25rem]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div className="bg-gray-200 w-full h-64 min-h-[18rem] rounded-lg overflow-hidden flex justify-center items-center">
              <img src="home-2.jpeg" alt="" className='w-full' />
            </div>
            <div>
              <h2 className="text-3xl font-bold mb-4 text-left">Modernize Your Hospital Operations</h2>
              <p className="text-xl text-gray-600 mb-8 text-left">
                Our hospital management system provides cutting-edge features to streamline your workflows, improve
                patient satisfaction, and drive better outcomes.
              </p>
              <div className="flex gap-4 justify-left">
                <Button primary onClick={() => handleButtonClick('/login')}>Explore Features</Button>
                <Button onClick={() => handleButtonClick('/login')}>Appointments</Button>
              </div>
            </div>
          </div>
        </Section>

        <Section>
          <h2 className="text-3xl font-bold mb-12 text-center">
            Why Choose Our Hospital Management System?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: Clipboard, title: "Improved Efficiency", description: "Our system streamlines administrative tasks, reducing paperwork and improving overall hospital efficiency.", route: '/feature/improved-efficiency' },
              { icon: Users, title: "Enhanced Patient Care", description: "With comprehensive patient records and intelligent scheduling, our system helps you provide better care to your patients.", route: '/feature/enhanced-patient-care' },
              { icon: DollarSign, title: "Cost Savings", description: "Our hospital management system helps you optimize operations and reduce overhead costs, leading to significant cost savings.", route: '/feature/cost-savings' },
              { icon: HeartPulse, title: "Improved Patient Outcomes", description: "By streamlining processes and enhancing patient care, our system helps you improve overall patient outcomes and satisfaction.", route: '/feature/improved-patient-outcomes' },
              { icon: Shield, title: "Secure Data Management", description: "Our system ensures the security and confidentiality of all patient data, with robust encryption and access controls.", route: '/feature/secure-data-management' },
              { icon: Cog, title: "Customizable Solutions", description: "Our system is highly configurable, allowing you to tailor it to your specific hospital's needs and workflows.", route: '/feature/customizable-solutions' },
              { icon: Clock, title: "Time-Saving Features", description: "Automate routine tasks and streamline workflows to save valuable time for healthcare professionals.", route: '/feature/time-saving-features' },
              { icon: ChartBar, title: "Advanced Analytics", description: "Gain insights into hospital operations with powerful reporting and analytics tools.", route: '/feature/advanced-analytics' },
              { icon: Globe, title: "Scalable Infrastructure", description: "Our system grows with your organization, supporting multiple locations and expanding user bases.", route: '/feature/scalable-infrastructure' }
            ].map((card, index) => (
              <Card key={index} icon={card.icon} title={card.title} description={card.description} onClick={() => handleButtonClick(card.route)} />
            ))}
          </div>
        </Section>
      </main>

      <footer className="bg-blue-900 text-blue-50 mt-12">
        <div className="container mx-auto px-4 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
            <div>
              <h4 className="text-sm font-semibold tracking-wider uppercase text-blue-200 mb-4">Services</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="#" className="hover:underline">Outpatient Care</a></li>
                <li><a href="#" className="hover:underline">Inpatient Services</a></li>
                <li><a href="#" className="hover:underline">Emergency & Trauma</a></li>
                <li><a href="#" className="hover:underline">Laboratory</a></li>
                <li><a href="#" className="hover:underline">Pharmacy</a></li>
                <li><a href="#" className="hover:underline">Radiology & Imaging</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold tracking-wider uppercase text-blue-200 mb-4">Patients</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="#" className="hover:underline">Find a Doctor</a></li>
                <li><a href="#" className="hover:underline">Book Appointment</a></li>
                <li><a href="#" className="hover:underline">Patient Portal</a></li>
                <li><a href="#" className="hover:underline">Insurance & Billing</a></li>
                <li><a href="#" className="hover:underline">Visitor Information</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold tracking-wider uppercase text-blue-200 mb-4">Doctors</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="#" className="hover:underline">Doctor Directory</a></li>
                <li><a href="#" className="hover:underline">Schedules</a></li>
                <li><a href="#" className="hover:underline">Meetings</a></li>
                <li><a href="#" className="hover:underline">Care Guidelines</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold tracking-wider uppercase text-blue-200 mb-4">Resources</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="#" className="hover:underline">Health Library</a></li>
                <li><a href="#" className="hover:underline">Blog & News</a></li>
                <li><a href="#" className="hover:underline">FAQs</a></li>
                <li><a href="#" className="hover:underline">Site Map</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold tracking-wider uppercase text-blue-200 mb-4">About</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="#" className="hover:underline">About HMS</a></li>
                <li><a href="#" className="hover:underline">Why Choose Us</a></li>
                <li><Link to="/jobs" className="hover:underline">Careers</Link></li>
                <li><a href="#" className="hover:underline">Contact</a></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="bg-blue-950">
          <div className="container mx-auto px-4 py-4 flex flex-col md:flex-row items-center justify-between gap-2">
            <p className="text-xs text-blue-200">&copy; 2024 Hospital Management System. All rights reserved.</p>
            <div className="flex items-center gap-4 text-xs text-blue-200">
              <a href="#" className="hover:underline">Legal</a>
              <span className="opacity-50">|</span>
              <a href="#" className="hover:underline">Privacy Policy</a>
              <span className="opacity-50">|</span>
              <a href="#" className="hover:underline">Terms of Use</a>
              <span className="opacity-50">|</span>
              <Link to="/jobs" className="hover:underline">Job Offers</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default Home;