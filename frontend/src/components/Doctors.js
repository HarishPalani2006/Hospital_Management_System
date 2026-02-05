import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, FileText, User, Users, ChevronDown, Home, UserCircle, Calendar as CalendarIcon, Eye, EyeOff, Hospital, Stethoscope } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Button = ({ children, variant = 'primary', className = '', ...props }) => (
  <button
    className={`inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-md shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${variant === 'primary'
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

const CardFooter = ({ children }) => (
  <div className="px-4 py-4 sm:px-6">{children}</div>
);

const Input = ({ ...props }) => (
  <input
    className="mt-1 focus:ring-blue-500 focus:border-blue-500 block w-full shadow-sm sm:text-sm border-gray-300 rounded-md px-1 h-6"
    {...props}
  />
);

const Label = ({ children, htmlFor }) => (
  <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700">
    {children}
  </label>
);

const Select = ({ children, ...props }) => (
  <select
    className="mt-1 block w-full pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
    {...props}
  >
    {children}
  </select>
);

export default function DoctorDashboard() {
  const [showAppointments, setShowAppointments] = useState(false);
  const [showPatients, setShowPatients] = useState(false);
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [isEditing, setIsEditing] = useState(false);
  const [doctorInfo, setDoctorInfo] = useState(null);
  const [editedInfo, setEditedInfo] = useState(null);
  const [patients, setPatients] = useState([]);
  const [expandedPatients, setExpandedPatients] = useState({});
  const [appointmentData, setAppointmentData] = useState({
    patientId: '',
    date: '',
    time: '',
    reason: '',
    prescriptionId: '',
    medication: '',
    dosage: '',
    frequency: ''
  });
  const [prescriptionList, setPrescriptionList] = useState([]);
  const [currentPrescription, setCurrentPrescription] = useState({
    medication: '',
    dosage: '',
    frequency: ''
  });
  const [availableSlots, setAvailableSlots] = useState([]);
  const [selectedAction, setSelectedAction] = useState('');
  const [existingPrescriptions, setExistingPrescriptions] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [labOrder, setLabOrder] = useState({ testType: '', priority: 'routine' });
  const [imagingOrder, setImagingOrder] = useState({ modality: '', bodyPart: '', priority: 'routine' });
  const [timeline, setTimeline] = useState([]);
  const [orders, setOrders] = useState({ encounterId: '', labOrders: [], imagingOrders: [] });
  const [ordersStatusFilter, setOrdersStatusFilter] = useState('all'); // all | pending | completed
  const [patientAppointments, setPatientAppointments] = useState({}); // patientId -> appointments[]
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoPatientName, setInfoPatientName] = useState('');
  const [infoTimeline, setInfoTimeline] = useState([]);
  const navigate = useNavigate();
  // Notifications state
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);

  // Handlers hoisted to top-level so they are accessible across render sections
  const submitLabOrder = async (e) => {
    e.preventDefault();
    if (!appointmentData.patientId) { alert('Please select a patient first'); return; }
    if (!labOrder.testType) { alert('Enter test type'); return; }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/doctor/orders/lab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ patientId: appointmentData.patientId, testType: labOrder.testType, priority: labOrder.priority })
      });
      if (res.ok) { alert('Lab order created'); setLabOrder({ testType: '', priority: 'routine' }); }
      else { const err = await res.json().catch(() => ({ error: 'Error' })); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  const openEncounter = async () => {
    if (!appointmentData.patientId) { alert('Please select a patient first'); return; }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/doctor/encounters/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ patientId: appointmentData.patientId })
      });
      if (res.ok) {
        const data = await res.json();
        alert('Encounter opened');
        // Switch to View Orders and refresh
        setSelectedAction('view-orders');
        try {
          const res2 = await fetch(`http://localhost:5000/api/doctor/orders?patientId=${appointmentData.patientId}`, { headers: { 'Authorization': `Bearer ${token}` } });
          if (res2.ok) setOrders(await res2.json());
        } catch { }
      } else {
        let msg = '';
        try { msg = await res.text(); } catch { }
        // Try parse JSON error
        try { const j = JSON.parse(msg); msg = j.error || JSON.stringify(j); } catch { }
        alert(`Failed to open encounter (HTTP ${res.status}). ${msg || 'Unknown error'}`);
      }
    } catch { alert('Network error'); }
  };

  const submitImagingOrder = async (e) => {
    e.preventDefault();
    if (!appointmentData.patientId) { alert('Please select a patient first'); return; }
    if (!imagingOrder.modality) { alert('Select modality'); return; }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/doctor/orders/imaging', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ patientId: appointmentData.patientId, modality: imagingOrder.modality, bodyPart: imagingOrder.bodyPart, priority: imagingOrder.priority })
      });
      if (res.ok) { alert('Imaging order created'); setImagingOrder({ modality: '', bodyPart: '', priority: 'routine' }); }
      else { const err = await res.json().catch(() => ({ error: 'Error' })); alert(err.error || 'Error'); }
    } catch { alert('Network error'); }
  };

  const fetchEncounterTimeline = async () => {
    if (!appointmentData.patientId) { alert('Select a patient'); return; }
    try {
      const token = localStorage.getItem('token');
      // Prefer patient-wide timeline across all encounters
      let res = await fetch(`http://localhost:5000/api/doctor/timeline/all?patientId=${appointmentData.patientId}`,
        { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) {
        setTimeline(await res.json());
        return;
      }
      // Fallback to legacy endpoint that requires an open encounter
      res = await fetch(`http://localhost:5000/api/doctor/timeline?patientId=${appointmentData.patientId}`,
        { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) setTimeline(await res.json());
      else {
        // On 404 or other codes, show empty timeline and avoid noisy alerts
        setTimeline([]);
        try { await res.json(); } catch { }
      }
    } catch {
      alert('Network error');
    }
  };

  // Top-level: fetch upcoming meetings for this doctor
  const fetchUpcomingMeetings = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const response = await fetch('http://localhost:5000/api/doctor/meetings/upcoming', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setMeetings(data);
      }
    } catch (e) {
      // noop
    }
  }, []);

  // moved below after callbacks are defined

  useEffect(() => {
    if (appointmentData.patientId) {
      fetchExistingPrescriptions(appointmentData.patientId);
    }
  }, [appointmentData.patientId]);

  // Auto-refresh orders when patient or action changes to 'view-orders'
  useEffect(() => {
    // Reset orders/timeline when switching patients
    setOrders({ encounterId: '', labOrders: [], imagingOrders: [] });
    setTimeline([]);
    if (selectedAction === 'view-orders' && appointmentData.patientId) {
      (async () => {
        try {
          const token = localStorage.getItem('token');
          const res = await fetch(`http://localhost:5000/api/doctor/orders?patientId=${appointmentData.patientId}`, { headers: { 'Authorization': `Bearer ${token}` } });
          if (res.ok) setOrders(await res.json());
        } catch { }
      })();
    }
  }, [appointmentData.patientId, selectedAction]);

  // Auto-fetch timeline when History action is selected
  useEffect(() => {
    if (selectedAction === 'patient-history' && appointmentData.patientId) {
      fetchEncounterTimeline();
    }
  }, [selectedAction, appointmentData.patientId]);

  // Test connection on component mount
  useEffect(() => {
    const testConnection = async () => {
      try {
        const token = localStorage.getItem('token');
        console.log('Testing API connection...');
        const response = await fetch('http://localhost:5000/api/doctor/profile', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        console.log('API test response status:', response.status);
        console.log('API test response ok:', response.ok);
        if (response.ok) {
          console.log('API connection successful');
        } else {
          console.log('API connection failed:', await response.text());
        }
      } catch (error) {
        console.error('API connection test failed:', error);
      }
    };

    testConnection();
  }, []);

  // Minimal init to ensure doctorInfo is populated for the header, independent of callback order
  useEffect(() => {
    (async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) { navigate('/login'); return; }
        const res = await fetch('http://localhost:5000/api/doctor/profile', { headers: { 'Authorization': `Bearer ${token}` } });
        if (res.ok) {
          const data = await res.json();
          setDoctorInfo(data);
          setEditedInfo(data);
        }
      } catch { }
    })();
  }, [navigate]);


  const fetchExistingPrescriptions = async (patientId) => {
    if (!patientId) return;
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/doctor/prescriptions/${patientId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const prescriptions = await response.json();
        setExistingPrescriptions(prescriptions);
      } else {
        console.error('Failed to fetch existing prescriptions');
        setExistingPrescriptions([]);
      }
    } catch (error) {
      console.error('Error fetching existing prescriptions:', error);
      setExistingPrescriptions([]);
    }
  };

  const fetchDoctorProfile = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      const response = await fetch('http://localhost:5000/api/doctor/profile', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setDoctorInfo(data);
        setEditedInfo(data);
      } else {
        console.error('Failed to fetch doctor profile');
      }
    } catch (error) {
      console.error('Error fetching doctor profile:', error);
    }
  }, [navigate]);

  const fetchPatientsWithAppointments = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      // First try broader patient list based on encounters
      let list = [];
      try {
        const myp = await fetch('http://localhost:5000/api/doctor/my-patients', { headers: { 'Authorization': `Bearer ${token}` } });
        if (myp.ok) list = await myp.json();
      } catch { }

      if (!Array.isArray(list) || list.length === 0) {
        // Fallback to patients-with-appointments endpoint
        const response = await fetch('http://localhost:5000/api/doctor/patients-with-appointments', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (response.ok) {
          list = await response.json();
          console.log('Patients with appointments (fallback):', list);
        } else {
          console.error('Failed to fetch patients with appointments');
        }
      }
      setPatients(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error('Error fetching patients with appointments:', error);
    }
  }, [navigate]);

  const fetchAppointments = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      const response = await fetch('http://localhost:5000/api/doctor/appointments', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        const today = new Date();
        const todayStr = today.toLocaleDateString();
        // Keep only today's appointments and sort them by time ascending
        const todaysAppointments = data
          .filter((appointment) => {
            const d = new Date(appointment.date);
            return d.toLocaleDateString() === todayStr;
          })
          .sort((a, b) => {
            const aDate = new Date(`${a.date} ${a.time}`);
            const bDate = new Date(`${b.date} ${b.time}`);
            return aDate - bDate;
          });
        setAppointments(todaysAppointments);
      } else {
        console.error('Failed to fetch appointments');
      }
    } catch (error) {
      console.error('Error fetching appointments:', error);
    }
  }, [navigate]);

  // Ensure initial data loads for dashboard widgets
  useEffect(() => {
    // Fetch key datasets on mount: patients, today's appointments, and upcoming meetings
    fetchPatientsWithAppointments();
    fetchAppointments();
    fetchUpcomingMeetings();
  }, [fetchPatientsWithAppointments, fetchAppointments, fetchUpcomingMeetings]);

  const renderDashboard = () => (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader icon={Calendar}>
            <CardTitle className="text-sm font-medium">Today's Appointments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl font-bold">{appointments.length}</div>
                {appointments.length > 0 ? (
                  <p className="text-xs text-gray-500">
                    Next: {appointments[0].patientId.firstName} {appointments[0].patientId.lastName} at {appointments[0].time}
                  </p>
                ) : (
                  <p className="text-xs text-gray-500">No appointments today</p>
                )}

                {selectedAction === 'create-lab-order' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="testType">Test Type</Label>
                      <Input id="testType" value={labOrder.testType} onChange={e => setLabOrder({ ...labOrder, testType: e.target.value })} placeholder="CBC, LFT, KFT..." />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="priority">Priority</Label>
                      <Select id="priority" value={labOrder.priority} onChange={e => setLabOrder({ ...labOrder, priority: e.target.value })}>
                        <option value="routine">Routine</option>
                        <option value="urgent">Urgent</option>
                      </Select>
                    </div>
                    <div className="pt-2">
                      <Button type="button" onClick={submitLabOrder}>Create Lab Order</Button>
                    </div>
                  </>
                )}

                {selectedAction === 'create-imaging-order' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="modality">Modality</Label>
                      <Select id="modality" value={imagingOrder.modality} onChange={e => setImagingOrder({ ...imagingOrder, modality: e.target.value })}>
                        <option value="">Select</option>
                        <option value="xray">X-Ray</option>
                        <option value="ct">CT</option>
                        <option value="mri">MRI</option>
                        <option value="ultrasound">Ultrasound</option>
                        <option value="nuclear">Nuclear</option>
                        <option value="interventional">Interventional</option>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="bodyPart">Body Part</Label>
                      <Input id="bodyPart" value={imagingOrder.bodyPart} onChange={e => setImagingOrder({ ...imagingOrder, bodyPart: e.target.value })} placeholder="Chest, Abdomen..." />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="priority_img">Priority</Label>
                      <Select id="priority_img" value={imagingOrder.priority} onChange={e => setImagingOrder({ ...imagingOrder, priority: e.target.value })}>
                        <option value="routine">Routine</option>
                        <option value="urgent">Urgent</option>
                      </Select>
                    </div>
                    <div className="pt-2">
                      <Button type="button" onClick={submitImagingOrder}>Create Imaging Order</Button>
                    </div>
                  </>
                )}

                {selectedAction === 'view-timeline' && (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-gray-600">Encounter Timeline for selected patient</p>
                      <Button type="button" variant="outline" onClick={fetchEncounterTimeline}>Refresh</Button>
                    </div>
                    <div className="mt-3 max-h-72 overflow-y-auto border rounded">
                      <ul className="text-sm divide-y">
                        {timeline.length === 0 ? (
                          <li className="p-2 text-gray-500">No timeline events</li>
                        ) : (
                          timeline.map((ev, idx) => (
                            <li key={idx} className="p-2">
                              <div className="text-xs text-gray-500">{new Date(ev.ts).toLocaleString()} • {ev.type}</div>
                              <div className="text-gray-800">
                                {ev.type === 'vital' && (
                                  <span>BP: {ev.data.bp || '-'} HR: {ev.data.hr || '-'} SpO2: {ev.data.spo2 || '-'} Temp: {ev.data.temp || '-'} RR: {ev.data.rr || '-'}</span>
                                )}
                                {ev.type === 'note' && (
                                  <span>{ev.data.authorRole}: {ev.data.text}</span>
                                )}
                                {ev.type === 'prescription' && (
                                  <span>Prescription • {(ev.data.items || []).map(i => `${i.medication} ${i.dosage} ${i.frequency}`).join(', ')}</span>
                                )}
                                {ev.type === 'administration' && (
                                  <span>Administered • {ev.data.status} • {ev.data.note || ''}</span>
                                )}
                                {ev.type === 'lab_order' && (
                                  <div>
                                    <div>
                                      Lab • {ev.data.testType} • {ev.data.status === 'completed' ? 'completed' : (ev.data.priority || ev.data.status || '-')}
                                    </div>
                                    {ev.data.status === 'completed' && ev.data.resultText && (
                                      <div className="text-sm text-gray-700 mt-1">Result: {ev.data.resultText}</div>
                                    )}
                                    {Array.isArray(ev.data.attachments) && ev.data.attachments.length > 0 && (
                                      <div className="mt-1 grid grid-cols-3 gap-2">
                                        {ev.data.attachments.map((att, aidx) => (
                                          <img key={aidx} src={att.url} alt={att.name || `lab-${aidx}`} className="w-full h-20 object-cover rounded border" />
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                                {ev.type === 'imaging_order' && (
                                  <div>
                                    <div>Imaging • {ev.data.modality} {ev.data.bodyPart ? `(${ev.data.bodyPart})` : ''} • {ev.data.priority}</div>
                                    {ev.data.status === 'completed' && (
                                      <div className="text-sm">
                                        <div className="text-gray-700">Report: {ev.data.reportText || '-'}</div>
                                        {Array.isArray(ev.data.reportImages) && ev.data.reportImages.length > 0 && (
                                          <div className="mt-1 grid grid-cols-3 gap-2">
                                            {ev.data.reportImages.map((img, idx) => (
                                              <img key={idx} src={img} alt={`timeline-imaging-${idx}`} className="w-full h-20 object-cover rounded border" />
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                  </>
                )}

                {selectedAction === 'view-orders' && (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-gray-600">Orders for current encounter</p>
                      <div className="flex items-center gap-2">
                        <select
                          className="border rounded px-2 py-1 text-sm"
                          value={ordersStatusFilter}
                          onChange={e => setOrdersStatusFilter(e.target.value)}
                          title="Filter by status"
                        >
                          <option value="all">All</option>
                          <option value="pending">Pending</option>
                          <option value="completed">Completed</option>
                        </select>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={async () => {
                            if (!appointmentData.patientId) { alert('Select a patient'); return; }
                            try {
                              const token = localStorage.getItem('token');
                              const res = await fetch(`http://localhost:5000/api/doctor/orders?patientId=${appointmentData.patientId}`, { headers: { 'Authorization': `Bearer ${token}` } });
                              if (res.ok) setOrders(await res.json());
                              else {
                                // If no encounter yet, just show empty orders without alerts
                                setOrders({ encounterId: '', labOrders: [], imagingOrders: [] });
                              }
                            } catch { alert('Network error'); }
                          }}
                        >Refresh</Button>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="border rounded p-3">
                        <h4 className="font-medium mb-2">Lab Orders</h4>
                        {orders.labOrders.length === 0 ? (
                          <p className="text-sm text-gray-500">No lab orders</p>
                        ) : (
                          <ul className="text-sm space-y-2">
                            {orders.labOrders
                              .filter(o => ordersStatusFilter === 'all' ? true : o.status === ordersStatusFilter)
                              .map(o => (
                                <li key={o._id} className="border rounded p-2">
                                  <div className="text-xs text-gray-500">{new Date(o.createdAt).toLocaleString()} • {o.priority}</div>
                                  <div className="text-gray-800">{o.testType}</div>
                                  {o.status === 'completed' && (
                                    <div className="text-gray-700 mt-1">Result: {o.resultText || '-'}</div>
                                  )}
                                </li>
                              ))}
                          </ul>
                        )}
                      </div>
                      <div className="border rounded p-3">
                        <h4 className="font-medium mb-2">Imaging Orders</h4>
                        {orders.imagingOrders.length === 0 ? (
                          <p className="text-sm text-gray-500">No imaging orders</p>
                        ) : (
                          <ul className="text-sm space-y-2">
                            {orders.imagingOrders
                              .filter(o => ordersStatusFilter === 'all' ? true : o.status === ordersStatusFilter)
                              .map(o => (
                                <li key={o._id} className="border rounded p-2">
                                  <div className="text-xs text-gray-500">{new Date(o.createdAt).toLocaleString()} • {o.priority}</div>
                                  <div className="text-gray-800">{o.modality}{o.bodyPart ? ` (${o.bodyPart})` : ''}</div>
                                  {o.status === 'completed' && (
                                    <div className="text-gray-700 mt-1">
                                      <div>Report: {o.reportText || '-'}</div>
                                      {Array.isArray(o.reportImages) && o.reportImages.length > 0 && (
                                        <div className="mt-2 grid grid-cols-3 gap-2">
                                          {o.reportImages.map((img, idx) => (
                                            <img key={idx} src={img} alt={`imaging-${idx}`} className="w-full h-24 object-cover rounded border" />
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </li>
                              ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </CardContent>
          <CardFooter className="p-2">
            <Button
              variant="ghost"
              className="w-full text-sm text-gray-500 hover:text-gray-900 transition-colors"
              onClick={() => setShowAppointments(!showAppointments)}
            >
              {showAppointments ? "Hide" : "View"} Today's Appointments
              <ChevronDown className={`h-4 w-4 ml-2 transition-transform ${showAppointments ? "rotate-180" : ""}`} />
            </Button>
          </CardFooter>
          {showAppointments && (
            <div className="px-4 pb-4">
              {appointments.length > 0 ? (
                <div className="overflow-x-auto rounded-md border border-gray-200">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50 text-gray-700">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Patient</th>
                        <th className="px-3 py-2 text-left font-medium">Time</th>
                        <th className="px-3 py-2 text-left font-medium">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {appointments.map((appointment, index) => (
                        <tr key={index} className="hover:bg-gray-50">
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span className="font-medium">{appointment.patientId.firstName} {appointment.patientId.lastName}</span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">{appointment.time}</td>
                          <td className="px-3 py-2">{appointment.reason || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-gray-500 text-center py-4">No appointments scheduled for today</p>
              )}
            </div>
          )}
        </Card>
        <Card>
          <CardHeader icon={Users}>
            <CardTitle className="text-sm font-medium">Patients</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{patients.length}</div>
            <p className="text-xs text-gray-500">Total patients under care</p>
          </CardContent>
          <CardFooter className="p-2">
            <Button
              variant="ghost"
              className="w-full text-sm text-gray-500 hover:text-gray-900 transition-colors"
              onClick={() => setShowPatients(!showPatients)}
            >
              {showPatients ? "Hide" : "View All"} Patients
              <ChevronDown className={`h-4 w-4 ml-2 transition-transform ${showPatients ? "rotate-180" : ""}`} />
            </Button>
          </CardFooter>
          {showPatients && (
            <div className="px-4 pb-4">
              {patients.map((patient, index) => (
                <div key={patient._id || index} className="py-2 border-t">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{patient.firstName} {patient.lastName}</p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="text-xs"
                      onClick={async () => {
                        const pid = patient._id || index;
                        setExpandedPatients(prev => ({ ...prev, [pid]: !prev[pid] }));
                        if (!patientAppointments[pid]) {
                          try {
                            const token = localStorage.getItem('token');
                            const res = await fetch(`http://localhost:5000/api/doctor/patient/${patient._id}/appointments`, { headers: { 'Authorization': `Bearer ${token}` } });
                            if (res.ok) {
                              const list = await res.json();
                              setPatientAppointments(prev => ({ ...prev, [pid]: list }));
                            } else {
                              setPatientAppointments(prev => ({ ...prev, [pid]: [] }));
                            }
                          } catch {
                            setPatientAppointments(prev => ({ ...prev, [pid]: [] }));
                          }
                        }
                      }}
                    >
                      {expandedPatients[patient._id || index] ? 'Hide' : 'View'}
                      <ChevronDown className={`h-4 w-4 ml-2 transition-transform ${expandedPatients[patient._id || index] ? 'rotate-180' : ''}`} />
                    </Button>
                  </div>

                  {expandedPatients[patient._id || index] && (
                    <div className="mt-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
                      <div className="text-xs text-gray-600 font-medium mb-2">Appointments</div>
                      {!(patientAppointments[patient._id || index] || []).length ? (
                        <div className="text-xs text-gray-500">No appointments</div>
                      ) : (
                        <ul className="text-sm divide-y">
                          {(patientAppointments[patient._id || index] || []).map(app => (
                            <li key={app._id} className="py-2 flex items-center justify-between">
                              <div>
                                <div className="font-medium">{new Date(app.date).toLocaleDateString()} • {app.time || '-'}</div>
                                <div className="text-xs text-gray-500">{app.reason || '-'}</div>
                              </div>
                              <Button type="button" variant="outline" className="text-xs"
                                onClick={async () => {
                                  try {
                                    const token = localStorage.getItem('token');
                                    // Use patient-wide timeline so Info works even without an open encounter
                                    let res = await fetch(`http://localhost:5000/api/doctor/timeline/all?patientId=${patient._id}`, { headers: { 'Authorization': `Bearer ${token}` } });
                                    if (!res.ok) {
                                      // Fallback to legacy open-encounter timeline
                                      res = await fetch(`http://localhost:5000/api/doctor/timeline?patientId=${patient._id}`, { headers: { 'Authorization': `Bearer ${token}` } });
                                    }
                                    if (res.ok) {
                                      const tl = await res.json();
                                      setInfoTimeline(tl);
                                      setInfoPatientName(`${patient.firstName} ${patient.lastName}`);
                                      setInfoOpen(true);
                                    } else {
                                      let msg = '';
                                      try { const j = await res.json(); msg = j.error; } catch { }
                                      alert(msg || 'Unable to load appointment info');
                                    }
                                  } catch (e) {
                                    alert('Network error');
                                  }
                                }}
                              >Info</Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              <li className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-blue-600" />
                <span>Completed appointment with John Doe</span>
              </li>
              <li className="flex items-center space-x-2">
                <FileText className="h-4 w-4 text-blue-600" />
                <span>Updated medical records for Alice Johnson</span>
              </li>
              <li className="flex items-center space-x-2">
                <User className="h-4 w-4 text-blue-600" />
                <span>New patient registered: David Lee</span>
              </li>
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {meetings.length === 0 ? (
                <li className="text-sm text-gray-500">No upcoming meetings</li>
              ) : (
                meetings.map((m) => (
                  <li key={m._id} className="flex items-start space-x-2">
                    <Calendar className="h-4 w-4 text-blue-600 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">{m.title}</p>
                      <p className="text-xs text-gray-600">{m.info}</p>
                      <p className="text-xs text-gray-500">{new Date(m.date).toLocaleDateString()} at {m.time}</p>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );

  // Notifications helpers
  const fetchNotifications = async (unreadOnly = false) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      setNotifLoading(true);
      const url = new URL('http://localhost:5000/api/notifications/my');
      if (unreadOnly) url.searchParams.set('unread', '1');
      const res = await fetch(url.toString(), { headers: { 'Authorization': `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
        setUnreadCount(data.filter(n => !n.read).length);
      }
    } catch { }
    finally { setNotifLoading(false); }
  };

  const markOneRead = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/notifications/${id}/read`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => n._id === id ? { ...n, read: true } : n));
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch { }
  };

  const markAllRead = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/notifications/read-all', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
        setUnreadCount(0);
      }
    } catch { }
  };

  const renderProfile = () => {
    const handleInputChange = (e) => {
      const { name, value } = e.target;
      setEditedInfo(prev => ({ ...prev, [name]: value }));
    };

    const handleSave = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch('http://localhost:5000/api/doctor/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(editedInfo)
        });
        if (response.ok) {
          const updatedProfile = await response.json();
          setDoctorInfo(updatedProfile);
          setIsEditing(false);
        } else {
          const errorData = await response.json();
          alert(`Failed to update doctor profile: ${errorData.error}`);
        }
      } catch (error) {
        alert('Error updating doctor profile. Please try again.');
      }
    };

    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle>Doctor Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  name="firstName"
                  value={isEditing ? editedInfo.firstName : doctorInfo?.firstName}
                  onChange={handleInputChange}
                  readOnly={!isEditing}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  name="lastName"
                  value={isEditing ? editedInfo.lastName : doctorInfo?.lastName}
                  onChange={handleInputChange}
                  readOnly={!isEditing}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={isEditing ? editedInfo.email : doctorInfo?.email}
                onChange={handleInputChange}
                readOnly={!isEditing}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="specialty">Specialty</Label>
              <Input
                id="specialty"
                name="specialty"
                value={isEditing ? editedInfo.specialty : doctorInfo?.specialty}
                onChange={handleInputChange}
                readOnly={!isEditing}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="licenseNumber">License Number</Label>
              <Input
                id="licenseNumber"
                name="licenseNumber"
                value={isEditing ? editedInfo.licenseNumber : doctorInfo?.licenseNumber}
                onChange={handleInputChange}
                readOnly={!isEditing}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <Input
                id="phoneNumber"
                name="phoneNumber"
                value={isEditing ? editedInfo.phoneNumber : doctorInfo?.phoneNumber}
                onChange={handleInputChange}
                readOnly={!isEditing}
              />
            </div>
          </form>
        </CardContent>
        <CardFooter>
          {isEditing ? (
            <>
              <Button onClick={handleSave} className="mr-2">Save</Button>
              <Button onClick={() => setIsEditing(false)} variant="outline">Cancel</Button>
            </>
          ) : (
            <Button onClick={() => setIsEditing(true)} className="ml-auto">Edit Profile</Button>
          )}
        </CardFooter>
      </Card>
    );
  };

  const renderPatientManagement = () => {
    const handleInputChange = (e) => {
      const { name, value } = e.target;
      setAppointmentData(prev => ({ ...prev, [name]: value }));

      if (name === 'action') {
        setSelectedAction(value);
      }

      if (name === 'patientId') {
        fetchExistingPrescriptions(value);
      }

      // Keep available slots in sync when either patient or date changes
      if (name === 'patientId') {
        fetchAvailableSlots(value, appointmentData.date);
      }
      if (name === 'date') {
        fetchAvailableSlots(appointmentData.patientId, value);
      }
    };

    const fetchAvailableSlots = async (patientId, date) => {
      if (!patientId || !date) return;
      try {
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/doctor/available-slots?patientId=${patientId}&date=${date}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (response.ok) {
          const slots = await response.json();
          setAvailableSlots(slots);
        } else {
          console.error('Failed to fetch available slots');
          setAvailableSlots([]);
        }
      } catch (error) {
        console.error('Error fetching available slots:', error);
        setAvailableSlots([]);
      }
    };

    const handleEditPrescription = (prescription) => {
      setAppointmentData({
        ...appointmentData,
        prescriptionId: prescription._id,
        medication: prescription.medication || '',
        dosage: prescription.dosage || '',
        frequency: prescription.frequency || ''
      });
      setSelectedAction('prescribe-medication');
    };

    const handleCurrentPrescriptionChange = (e) => {
      const { name, value } = e.target;
      setCurrentPrescription(prev => ({ ...prev, [name]: value }));
    };

    const addPrescriptionToList = () => {
      if (currentPrescription.medication && currentPrescription.dosage && currentPrescription.frequency) {
        setPrescriptionList(prev => [...prev, { ...currentPrescription, id: Date.now() }]);
        setCurrentPrescription({ medication: '', dosage: '', frequency: '' });
      } else {
        alert('Please fill in all prescription fields before adding.');
      }
    };

    const removePrescriptionFromList = (id) => {
      setPrescriptionList(prev => prev.filter(prescription => prescription.id !== id));
    };

    const clearPrescriptionList = () => {
      setPrescriptionList([]);
      setCurrentPrescription({ medication: '', dosage: '', frequency: '' });
    };

    const testConnection = async () => {
      try {
        const token = localStorage.getItem('token');
        console.log('Testing API connection...');
        const response = await fetch('http://localhost:5000/api/doctor/profile', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        console.log('API test response status:', response.status);
        console.log('API test response ok:', response.ok);
        if (response.ok) {
          console.log('API connection successful');
        } else {
          console.log('API connection failed:', await response.text());
        }
      } catch (error) {
        console.error('API connection test failed:', error);
      }
    };

    const handleDeletePrescription = async (prescriptionId) => {
      if (window.confirm('Are you sure you want to delete this prescription?')) {
        try {
          const token = localStorage.getItem('token');
          const response = await fetch(`http://localhost:5000/api/doctor/prescriptions/${prescriptionId}`, {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });
          if (response.ok) {
            alert('Prescription deleted successfully');
            fetchExistingPrescriptions(appointmentData.patientId);
          } else {
            const errorData = await response.json();
            alert(`Failed to delete prescription: ${errorData.error}`);
            console.error('Error details:', errorData.details);
          }
        } catch (error) {
          alert('Error deleting prescription. Please try again.');
          console.error('Error deleting prescription:', error);
        }
      }
    };

    // submitLabOrder, submitImagingOrder, and fetchEncounterTimeline are now defined at top-level

    const handleSubmit = async (e) => {
      e.preventDefault();
      if (selectedAction === 'prescribe-medication') {
        // Check if patient is selected
        if (!appointmentData.patientId) {
          alert('Please select a patient before submitting prescriptions.');
          return;
        }

        // Check if we have prescriptions to submit
        if (prescriptionList.length === 0) {
          alert('Please add at least one prescription before submitting.');
          return;
        }

        try {
          const token = localStorage.getItem('token');

          console.log('Submitting prescriptions (multi-item):', prescriptionList);
          console.log('Patient ID:', appointmentData.patientId);
          console.log('Token exists:', !!token);

          // Submit as a single multi-item prescription using back-compat endpoint
          const response = await fetch('http://localhost:5000/api/doctor/prescribe-medication', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
              patientId: appointmentData.patientId,
              items: prescriptionList.map(p => ({
                medication: p.medication,
                dosage: p.dosage,
                frequency: p.frequency,
              })),
            })
          });

          if (response.ok) {
            alert(`${prescriptionList.length} prescription item(s) added successfully!`);
            setPrescriptionList([]);
            setCurrentPrescription({ medication: '', dosage: '', frequency: '' });
            fetchExistingPrescriptions(appointmentData.patientId);
            setSelectedAction('');
          } else {
            const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
            alert(`Failed to add prescriptions: ${errorData.error || 'Unknown error'}`);
          }
        } catch (error) {
          console.error('Detailed error submitting prescriptions:', error);
          console.error('Error message:', error.message);
          console.error('Error stack:', error.stack);
          alert(`Error submitting prescriptions: ${error.message}. Please check console for details and try again.`);
        }
      } else if (selectedAction === 'schedule-appointment') {
        try {
          const token = localStorage.getItem('token');
          const response = await fetch('http://localhost:5000/api/doctor/schedule-appointment', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
              patientId: appointmentData.patientId,
              date: appointmentData.date,
              time: appointmentData.time,
              reason: appointmentData.reason
            })
          });
          if (response.ok) {
            alert('Appointment scheduled successfully');
            setAppointmentData({
              patientId: '',
              date: '',
              time: '',
              reason: '',
              prescriptionId: '',
              medication: '',
              dosage: '',
              frequency: ''
            });
            setSelectedAction('');
          } else {
            const errorData = await response.json();
            alert(`Failed to schedule appointment: ${errorData.error}`);
          }
        } catch (error) {
          alert('Error scheduling appointment. Please try again.');
        }
      }
    };

    return (
      <>
        <Card className="w-full max-w-2xl mx-auto">
          <CardHeader>
            <CardTitle>Patient Management</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="patient">Select Patient</Label>
                <Select id="patient" name="patientId" value={appointmentData.patientId} onChange={handleInputChange}>
                  <option value="">Choose a patient</option>
                  {patients.map((patient) => (
                    <option key={patient._id} value={patient._id}>
                      {patient.firstName} {patient.lastName}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="action">Action</Label>
                <Select id="action" name="action" value={selectedAction} onChange={handleInputChange}>
                  <option value="">Choose an action</option>
                  <option value="prescribe-medication">Prescribe Medication</option>
                  <option value="create-lab-order">Create Lab Order</option>
                  <option value="create-imaging-order">Create Imaging Order</option>
                  <option value="patient-history">History</option>
                </Select>
              </div>
              {selectedAction === 'create-lab-order' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="testType_pm">Test Type</Label>
                    <Input id="testType_pm" value={labOrder.testType} onChange={e => setLabOrder({ ...labOrder, testType: e.target.value })} placeholder="CBC, LFT, KFT..." />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="priority_pm">Priority</Label>
                    <Select id="priority_pm" value={labOrder.priority} onChange={e => setLabOrder({ ...labOrder, priority: e.target.value })}>
                      <option value="routine">Routine</option>
                      <option value="urgent">Urgent</option>
                    </Select>
                  </div>
                  <div className="pt-2">
                    <Button type="button" onClick={submitLabOrder}>Create Lab Order</Button>
                  </div>
                </>
              )}

              {selectedAction === 'create-imaging-order' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="modality_pm">Modality</Label>
                    <Select id="modality_pm" value={imagingOrder.modality} onChange={e => setImagingOrder({ ...imagingOrder, modality: e.target.value })}>
                      <option value="">Select</option>
                      <option value="xray">X-Ray</option>
                      <option value="ct">CT</option>
                      <option value="mri">MRI</option>
                      <option value="ultrasound">Ultrasound</option>
                      <option value="nuclear">Nuclear</option>
                      <option value="interventional">Interventional</option>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="bodyPart_pm">Body Part</Label>
                    <Input id="bodyPart_pm" value={imagingOrder.bodyPart} onChange={e => setImagingOrder({ ...imagingOrder, bodyPart: e.target.value })} placeholder="Chest, Abdomen..." />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="priority_img_pm">Priority</Label>
                    <Select id="priority_img_pm" value={imagingOrder.priority} onChange={e => setImagingOrder({ ...imagingOrder, priority: e.target.value })}>
                      <option value="routine">Routine</option>
                      <option value="urgent">Urgent</option>
                    </Select>
                  </div>
                  <div className="pt-2">
                    <Button type="button" onClick={submitImagingOrder}>Create Imaging Order</Button>
                  </div>
                </>
              )}
              {/* Schedule Appointment action removed as per request */}
              {selectedAction === 'prescribe-medication' && (
                <>
                  {existingPrescriptions.length > 0 && (
                    <div className="space-y-2 mb-4">
                      <Label>Existing Prescriptions</Label>
                      {existingPrescriptions.map((prescription) => (
                        <div key={prescription._id} className="flex items-center justify-between bg-gray-100 p-2 rounded">
                          <span>{prescription.medication} - {prescription.dosage} - {prescription.frequency}</span>
                          <div>
                            <Button type="button" onClick={() => handleEditPrescription(prescription)} variant="outline" size="sm" className="mr-2">Edit</Button>
                            <Button onClick={() => handleDeletePrescription(prescription._id)} variant="outline" size="sm">Delete</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {/* New Prescription Entry Section */}
                  <div className="border-2 border-dashed border-gray-300 p-4 rounded-lg">
                    <Label className="text-lg font-semibold mb-3 block">Add New Prescriptions</Label>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                      <div className="space-y-2">
                        <Label htmlFor="currentMedication">Medication</Label>
                        <Input
                          id="currentMedication"
                          name="medication"
                          value={currentPrescription.medication}
                          onChange={handleCurrentPrescriptionChange}
                          placeholder="Medication name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="currentDosage">Dosage</Label>
                        <Input
                          id="currentDosage"
                          name="dosage"
                          value={currentPrescription.dosage}
                          onChange={handleCurrentPrescriptionChange}
                          placeholder="e.g., 500mg"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="currentFrequency">Frequency</Label>
                        <Input
                          id="currentFrequency"
                          name="frequency"
                          value={currentPrescription.frequency}
                          onChange={handleCurrentPrescriptionChange}
                          placeholder="e.g., Twice daily"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2 mb-4">
                      <Button type="button" onClick={addPrescriptionToList} variant="outline" className="bg-green-50 hover:bg-green-100 text-green-700 border-green-300">
                        + Add Prescription
                      </Button>
                      {prescriptionList.length > 0 && (
                        <Button type="button" onClick={clearPrescriptionList} variant="outline" className="bg-red-50 hover:bg-red-100 text-red-700 border-red-300">
                          Clear All
                        </Button>
                      )}
                      <Button type="button" onClick={testConnection} variant="outline" className="bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-300">
                        Test Connection
                      </Button>
                    </div>

                    {/* Prescription List Display */}
                    {prescriptionList.length > 0 && (
                      <div className="space-y-2">
                        <Label className="font-semibold">Prescriptions to Submit ({prescriptionList.length})</Label>
                        {prescriptionList.map((prescription) => (
                          <div key={prescription.id} className="flex items-center justify-between bg-blue-50 p-3 rounded border border-blue-200">
                            <span className="text-sm">
                              <strong>{prescription.medication}</strong> - {prescription.dosage} - {prescription.frequency}
                            </span>
                            <Button
                              type="button"
                              onClick={() => removePrescriptionFromList(prescription.id)}
                              variant="outline"
                              size="sm"
                              className="text-red-600 hover:bg-red-50 border-red-300"
                            >
                              Remove
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
              {(selectedAction === 'prescribe-medication') && (
                <Button type="submit" className="ml-auto">
                  {prescriptionList.length > 0 ? `Submit ${prescriptionList.length} Prescription(s)` : 'Submit Prescriptions'}
                </Button>
              )}
            </form>
          </CardContent>
        </Card>

        {selectedAction === 'patient-history' && (
          <Card className="w-full max-w-3xl mx-auto mt-4">
            <CardHeader>
              <div className="flex items-center justify-between w-full">
                <CardTitle>Patient History</CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">{appointmentData.patientId ? 'Showing timeline for selected patient' : 'Select a patient to view history'}</span>
                  <Button type="button" variant="outline" onClick={fetchEncounterTimeline}>Refresh</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {!appointmentData.patientId ? (
                <div className="text-sm text-gray-500">Please select a patient above to view history.</div>
              ) : (
                <div className="mt-1 max-h-96 overflow-y-auto border rounded">
                  <ul className="text-sm divide-y">
                    {timeline.length === 0 ? (
                      <li className="p-2 text-gray-500">No history found</li>
                    ) : (
                      timeline.map((ev, idx) => (
                        <li key={idx} className="p-2">
                          <div className="text-xs text-gray-500">{new Date(ev.ts).toLocaleString()} • {ev.type}</div>
                          <div className="text-gray-800">
                            {ev.type === 'vital' && (
                              <span>BP: {ev.data.bp || '-'} HR: {ev.data.hr || '-'} SpO2: {ev.data.spo2 || '-'} Temp: {ev.data.temp || '-'} RR: {ev.data.rr || '-'}</span>
                            )}
                            {ev.type === 'note' && (
                              <span>{ev.data.authorRole}: {ev.data.text}</span>
                            )}
                            {ev.type === 'prescription' && (
                              <span>Prescription • {(ev.data.items || []).map(i => `${i.medication} ${i.dosage} ${i.frequency}`).join(', ')}</span>
                            )}
                            {ev.type === 'administration' && (
                              <span>Administered • {ev.data.status} • {ev.data.note || ''}</span>
                            )}
                            {ev.type === 'lab_order' && (
                              <div>
                                <div>
                                  Lab • {ev.data.testType} • {ev.data.status === 'completed' ? 'completed' : (ev.data.priority || ev.data.status || '-')}
                                </div>
                                {ev.data.status === 'completed' && ev.data.resultText && (
                                  <div className="text-sm text-gray-700 mt-1">Result: {ev.data.resultText}</div>
                                )}
                                {Array.isArray(ev.data.attachments) && ev.data.attachments.length > 0 && (
                                  <div className="mt-1 grid grid-cols-3 gap-2">
                                    {ev.data.attachments.map((att, aidx) => (
                                      <img key={aidx} src={att.url} alt={att.name || `lab-${aidx}`} className="w-full h-20 object-cover rounded border" />
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                            {ev.type === 'imaging_order' && (
                              <div>
                                <div>Imaging • {ev.data.modality} {ev.data.bodyPart ? `(${ev.data.bodyPart})` : ''} • {ev.data.priority}</div>
                                {ev.data.status === 'completed' && (
                                  <div className="text-sm">
                                    <div className="text-gray-700">Report: {ev.data.reportText || '-'}</div>
                                    {Array.isArray(ev.data.reportImages) && ev.data.reportImages.length > 0 && (
                                      <div className="mt-1 grid grid-cols-3 gap-2">
                                        {ev.data.reportImages.map((img, iidx) => (
                                          <img key={iidx} src={img} alt={`preview-${iidx}`} className="w-full h-20 object-cover rounded border" />
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-blue-600">
      <header className="bg-white p-4 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Hospital className="h-6 w-6 text-blue-600" />
          <span className="font-bold text-xl">Hospital Management System</span>
        </div>
        <div className="flex items-center gap-3 relative">
          <button
            className="relative p-2 rounded hover:bg-gray-100"
            title="Notifications"
            onClick={async () => { setNotifOpen(!notifOpen); if (!notifOpen) await fetchNotifications(true); }}
          >
            {/* Bell icon */}
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C8.67 6.165 8 7.388 8 8.75V14.16c0 .538-.214 1.055-.595 1.436L6 17h5m4 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs rounded-full px-1.5">{unreadCount}</span>
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-10 w-80 bg-white border rounded shadow-lg z-20">
              <div className="flex items-center justify-between px-3 py-2 border-b">
                <div className="font-medium">Notifications</div>
                <div className="flex items-center gap-2">
                  <button className="text-xs text-blue-600" onClick={markAllRead}>Mark all read</button>
                  <button className="text-xs" onClick={() => fetchNotifications(true)}>{notifLoading ? '...' : 'Refresh'}</button>
                </div>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-3 py-4 text-sm text-gray-500">No notifications</div>
                ) : (
                  <ul className="text-sm divide-y">
                    {notifications.slice(0, 10).map(n => (
                      <li key={n._id} className="px-3 py-2 flex items-start justify-between gap-2">
                        <div>
                          <div className="font-medium text-gray-800">{n.title}</div>
                          <div className="text-gray-600">{n.message}</div>
                          <div className="text-xs text-gray-400">{new Date(n.createdAt).toLocaleString()}</div>
                        </div>
                        {!n.read && (
                          <button className="text-xs text-blue-600" onClick={() => markOneRead(n._id)}>Mark read</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
          <Button variant="outline" onClick={() => { localStorage.removeItem('token'); navigate('/login'); }}>Sign Out</Button>
        </div>
      </header>
      <nav className="bg-blue-700 text-white p-4">
        <ul className="flex space-x-4 justify-center">
          <li>
            <Button
              variant={activeTab === 'Dashboard' ? "outline" : "ghost"}
              className={`hover:bg-white hover:text-blue-600 ${activeTab === 'Dashboard' ? 'bg-white text-blue-600' : 'text-white'}`}
              onClick={() => setActiveTab('Dashboard')}
            >
              <Home className="w-4 h-4 mr-2" />
              Dashboard
            </Button>
          </li>
          <li>
            <Button
              variant={activeTab === 'Profile' ? "outline" : "ghost"}
              className={`hover:bg-white hover:text-blue-600 ${activeTab === 'Profile' ? 'bg-white text-blue-600' : 'text-white'}`}
              onClick={() => setActiveTab('Profile')}
            >
              <UserCircle className="w-4 h-4 mr-2" />
              Profile
            </Button>
          </li>
          <li>
            <Button
              variant={activeTab === 'Patient Management' ? "outline" : "ghost"}
              className={`hover:bg-white hover:text-blue-600 ${activeTab === 'Patient Management' ? 'bg-white text-blue-600' : 'text-white'}`}
              onClick={() => setActiveTab('Patient Management')}
            >
              <Users className="w-4 h-4 mr-2" />
              Patient Management
            </Button>
          </li>
        </ul>
      </nav>
      <main className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold text-white mb-8">Welcome, Dr. {doctorInfo?.firstName} {doctorInfo?.lastName}</h1>
        {activeTab === 'Dashboard' && renderDashboard()}
        {activeTab === 'Profile' && renderProfile()}
        {activeTab === 'Patient Management' && renderPatientManagement()}
        {infoOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50">
            <div className="bg-white rounded shadow-lg w-full max-w-3xl mt-10">
              <div className="flex items-center justify-between border-b px-4 py-2">
                <div className="font-medium">Appointment Info — {infoPatientName}</div>
                <button className="text-sm" onClick={() => setInfoOpen(false)}>Close</button>
              </div>
              <div className="max-h-[70vh] overflow-y-auto p-4 text-sm">
                {infoTimeline.length === 0 ? (
                  <div className="text-gray-500">No encounter events</div>
                ) : (
                  <ul className="space-y-2">
                    {infoTimeline.map((ev, idx) => (
                      <li key={idx} className="border rounded p-2">
                        <div className="text-xs text-gray-500">{new Date(ev.ts).toLocaleString()} • {ev.type}</div>
                        <div className="text-gray-800">
                          {ev.type === 'vital' && (
                            <span>BP: {ev.data.bp || '-'} HR: {ev.data.hr || '-'} SpO2: {ev.data.spo2 || '-'} Temp: {ev.data.temp || '-'} RR: {ev.data.rr || '-'}</span>
                          )}
                          {ev.type === 'note' && (
                            <span>{ev.data.authorRole}: {ev.data.text}</span>
                          )}
                          {ev.type === 'prescription' && (
                            <span>Prescription • {(ev.data.items || []).map(i => `${i.medication} ${i.dosage} ${i.frequency}`).join(', ')}</span>
                          )}
                          {ev.type === 'administration' && (
                            <span>Administered • {ev.data.status} • {ev.data.note || ''}</span>
                          )}
                          {ev.type === 'lab_order' && (
                            <span>Lab • {ev.data.testType} • {ev.data.priority}</span>
                          )}
                          {ev.type === 'imaging_order' && (
                            <div>
                              <div>Imaging • {ev.data.modality} {ev.data.bodyPart ? `(${ev.data.bodyPart})` : ''} • {ev.data.priority}</div>
                              {ev.data.status === 'completed' && (
                                <div className="text-sm">
                                  <div className="text-gray-700">Report: {ev.data.reportText || '-'}</div>
                                  {Array.isArray(ev.data.reportImages) && ev.data.reportImages.length > 0 && (
                                    <div className="mt-1 grid grid-cols-3 gap-2">
                                      {ev.data.reportImages.map((img, iidx) => (
                                        <img key={iidx} src={img} alt={`preview-${iidx}`} className="w-full h-20 object-cover rounded border" />
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}