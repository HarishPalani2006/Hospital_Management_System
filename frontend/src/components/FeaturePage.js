import React, { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

export default function FeaturePage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const contentMap = useMemo(() => ({
    'patient-management': {
      title: 'Patient Management',
      subtitle: 'Centralize patient records, streamline appointments, and improve care coordination.',
      bullets: [
        'Unified patient profiles with history and documents',
        'Smart appointment scheduling and reminders',
        'Secure access controls and audit logs',
      ],
      // External high-quality placeholder image
      imageUrl: 'https://images.unsplash.com/photo-1584467735815-f778f274e29e?w=1600&fit=crop&fm=avif&q=80',
    },
    'doctor-management': {
      title: 'Doctor Management',
      subtitle: 'Manage doctor profiles, availability, specialties, and workloads.',
      bullets: [
        'Profile pages with specialties and credentials',
        'Availability and shift calendar',
        'Performance and workload insights',
      ],
      imageUrl: 'https://images.unsplash.com/photo-1550831107-1553da8c8464?w=1600&fit=crop&fm=avif&q=80',
    },
    'appointment-scheduling': {
      title: 'Appointment Scheduling',
      subtitle: 'Frictionless booking with conflict detection and automated notifications.',
      bullets: [
        'Real-time slot availability',
        'Automated email/SMS notifications',
        'Reschedule and cancellation workflows',
      ],
      imageUrl: 'https://images.unsplash.com/photo-1512314889357-e157c22f938d?w=1600&fit=crop&fm=avif&q=80',
    },
    'improved-efficiency': {
      title: 'Improved Efficiency',
      subtitle: 'Reduce paperwork and speed up routine tasks across departments.',
      bullets: ['Digitized workflows', 'Templates and automations', 'Operational dashboards'],
      imageUrl: 'https://images.unsplash.com/photo-1557800636-894a64c1696f?w=1600&fit=crop&fm=avif&q=80',
    },
    'enhanced-patient-care': {
      title: 'Enhanced Patient Care',
      subtitle: 'Equip your staff with tools that boost quality and satisfaction.',
      bullets: ['Care pathways', 'Outcome tracking', 'Feedback loops'],
      imageUrl: 'https://images.unsplash.com/photo-1527613426441-4da17471b66d?w=1600&fit=crop&fm=avif&q=80',
    },
    'cost-savings': {
      title: 'Cost Savings',
      subtitle: 'Optimize operations to reduce overheads and resource waste.',
      bullets: ['Resource utilization', 'Procurement insights', 'Process optimization'],
      imageUrl: 'https://images.unsplash.com/photo-1559526324-593bc073d938?w=1600&fit=crop&fm=avif&q=80',
    },
    'improved-patient-outcomes': {
      title: 'Improved Patient Outcomes',
      subtitle: 'Data-driven care plans and continuous monitoring.',
      bullets: ['Evidence-based protocols', 'Longitudinal analytics', 'Care team collaboration'],
      imageUrl: 'https://images.unsplash.com/photo-1580281657527-47f249e8a57c?w=1600&fit=crop&fm=avif&q=80',
    },
    'secure-data-management': {
      title: 'Secure Data Management',
      subtitle: 'Protect PHI with encryption, RBAC, and compliance tooling.',
      bullets: ['Encryption at rest and in transit', 'Role-based access control', 'Audit trails'],
      imageUrl: 'https://images.unsplash.com/photo-1510511459019-5dda7724fd87?w=1600&fit=crop&fm=avif&q=80',
    },
    'customizable-solutions': {
      title: 'Customizable Solutions',
      subtitle: 'Tailor modules and workflows to your hospital’s needs.',
      bullets: ['Modular design', 'Configurable forms', 'Extensible APIs'],
      imageUrl: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1600&fit=crop&fm=avif&q=80',
    },
    'time-saving-features': {
      title: 'Time-Saving Features',
      subtitle: 'Automate repetitive tasks and streamline approvals.',
      bullets: ['Smart defaults', 'Bulk operations', 'One-click actions'],
      imageUrl: 'https://images.unsplash.com/photo-1512069772995-ec65ed0b4b21?w=1600&fit=crop&fm=avif&q=80',
    },
    'advanced-analytics': {
      title: 'Advanced Analytics',
      subtitle: 'Turn operational data into actionable insights.',
      bullets: ['Interactive dashboards', 'Predictive models', 'Exportable reports'],
      imageUrl: 'https://images.unsplash.com/photo-1551281044-8a5d2b2c5a59?w=1600&fit=crop&fm=avif&q=80',
    },
    'scalable-infrastructure': {
      title: 'Scalable Infrastructure',
      subtitle: 'Grow confidently across locations and teams.',
      bullets: ['Cloud-native', 'High availability', 'Multi-site support'],
      imageUrl: 'https://images.unsplash.com/photo-1518779578993-ec3579fee39f?w=1600&fit=crop&fm=avif&q=80',
    },
  }), []);

  const info = contentMap[slug] || {
    title: slug.split('-').map(s => s[0]?.toUpperCase() + s.slice(1)).join(' '),
    subtitle: 'This page is under construction. Content coming soon.',
    bullets: ['Overview', 'Key capabilities', 'Getting started'],
    imageUrl: 'https://images.unsplash.com/photo-1496307042754-b4aa456c4a2d?w=1600&fit=crop&fm=avif&q=80',
  };

  // Prefer local AVIF asset, then JPG, then external AVIF URL
  const [imgSrc, setImgSrc] = useState(`/images/${slug}.avif`);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white p-4 shadow-sm">
        <div className="container mx-auto px-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">{info.title}</h1>
          <button className="text-blue-600" onClick={() => navigate(-1)}>Back</button>
        </div>
      </header>
      <main className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-2xl font-semibold mb-2">{info.title}</h2>
            <p className="text-gray-600 mb-4">{info.subtitle}</p>
            <ul className="list-disc pl-5 space-y-2 text-gray-700">
              {info.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <img
              src={imgSrc}
              alt={info.title}
              className="w-full h-[28rem] md:h-[36rem] object-cover"
              onError={() => {
                if (imgSrc.endsWith('.avif')) {
                  setImgSrc(`/images/${slug}.jpg`);
                } else {
                  setImgSrc(info.imageUrl);
                }
              }}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
