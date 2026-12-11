import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  FileText,
  Settings,
  ClipboardList,
  Download,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  MessageCircle,
  Phone,
  Search,
  QrCode,
  Mail,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { db, isAppCheckConfigured } from '../lib/firebase.ts';
import { getKarachiNow } from '../lib/clinicAvailability.ts';
import { downloadClinicQrPosterPdf, downloadPrescriptionPdf } from '../lib/pdfGenerator.ts';
import { buildClinicPhoneHref, buildWhatsappReminderUrl } from '../lib/reminderHelpers.ts';
import type {
  Appointment,
  AppointmentStatus,
  ChildProfile,
  ClinicSettings,
  ContactMessage,
  MedicineItem,
  PaymentStatus,
  PaymentSubmission,
  Prescription,
  Testimonial,
} from '../types/clinic.ts';

interface IntegrationStatus {
  gemini: boolean;
  emailSmtp: boolean;
  smsTwilio: boolean;
  whatsappCloud: boolean;
  onlineCardGateway: boolean;
}

export const AdminConsolePage: React.FC = () => {
  const {
    user,
    staffRole,
    staffMfaEnrolled,
    signIn,
    signOutUser,
    settings,
    saveClinicSettings,
    services,
    blogPosts,
    faqs,
    refreshPublicData,
  } = useClinic();
  const pkt = getKarachiNow();

  const [section, setSection] = useState<'overview' | 'queue' | 'payments' | 'clinical' | 'cms' | 'audit'>('overview');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [childrenList, setChildrenList] = useState<ChildProfile[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [pendingReviews, setPendingReviews] = useState<Testimonial[]>([]);
  const [auditLogs, setAuditLogs] = useState<Record<string, string>[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  // Queue filters & payment search
  const [queueDateFilter, setQueueDateFilter] = useState<'all' | 'today'>('all');
  const [queueSearch, setQueueSearch] = useState('');
  const [paySearch, setPaySearch] = useState('');
  const [verifyNoteMap, setVerifyNoteMap] = useState<Record<string, string>>({});
  const [reminderStatusMap, setReminderStatusMap] = useState<Record<string, string>>({});

  // Doctor Parchi / Prescription issuance (Doctor / Admin)
  const [rxMode, setRxMode] = useState<'registered' | 'walkin'>('registered');
  const [rxChildId, setRxChildId] = useState('');
  const [rxWalkInChild, setRxWalkInChild] = useState('');
  const [rxWalkInAge, setRxWalkInAge] = useState('');
  const [rxWalkInParent, setRxWalkInParent] = useState('');
  const [rxAssessment, setRxAssessment] = useState('');
  const [rxMedicines, setRxMedicines] = useState<MedicineItem[]>([
    { name: '', dosage: '', frequency: '', duration: '', notes: '' },
  ]);
  const [rxAdvice, setRxAdvice] = useState('');
  const [rxFollowUp, setRxFollowUp] = useState('');
  const [rxSavedMsg, setRxSavedMsg] = useState('');
  const [rxSaving, setRxSaving] = useState(false);

  // Editable clinic settings form
  const [draftSettings, setDraftSettings] = useState<ClinicSettings>(settings);
  const [cmsSavedMsg, setCmsSavedMsg] = useState('');

  // Staff role assignment & QR poster
  const [staffUid, setStaffUid] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'doctor' | 'receptionist' | 'admin'>('receptionist');
  const [posterUrl, setPosterUrl] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : '',
  );
  const [posterGenerating, setPosterGenerating] = useState(false);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  const writeAudit = async (action: string, targetCollection: string, targetId: string, summary: string) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'auditLogs'), {
        actorUid: user.uid,
        actorEmail: user.email || '',
        action,
        targetCollection,
        targetId,
        summary,
        createdAt: new Date().toISOString(),
      });
    } catch {
      // Non-blocking audit log write
    }
  };

  const loadAdminData = async () => {
    if (!user || !staffRole) return;
    setLoading(true);
    try {
      const [aSnap, pSnap, cSnap, rxSnap, mSnap, tSnap] = await Promise.all([
        getDocs(query(collection(db, 'appointments'), limit(100))),
        getDocs(query(collection(db, 'payments'), limit(100))),
        getDocs(query(collection(db, 'children'), limit(100))),
        getDocs(query(collection(db, 'prescriptions'), limit(60))),
        getDocs(query(collection(db, 'contactMessages'), limit(50))),
        getDocs(query(collection(db, 'testimonials'), limit(50))),
      ]);
      setAppointments(
        aSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }))
          .sort((a, b) => a.queueNumber - b.queueNumber),
      );
      setPayments(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentSubmission, 'id'>) })));
      setChildrenList(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChildProfile, 'id'>) })));
      setPrescriptions(
        rxSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Prescription, 'id'>) }))
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
      );
      setMessages(mSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) })));
      setPendingReviews(tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Testimonial, 'id'>) })));

      if (staffRole === 'admin') {
        const logSnap = await getDocs(
          query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(40)),
        );
        setAuditLogs(logSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, string>) })));
      }
      setAdminError(null);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Could not sync clinic records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetch('/api/integrations/status')
      .then((r) => r.json())
      .then((d: IntegrationStatus) => setIntegrations(d))
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (user && staffRole) {
      void loadAdminData();
    }
  }, [user, staffRole]);

  const kpis = useMemo(() => {
    const todayAppts = appointments.filter((a) => a.appointmentDate === pkt.dateStr);
    const verifiedPays = payments.filter((p) => p.status === 'verified');
    const totalIncome = verifiedPays.reduce((sum, p) => sum + (p.amount || 0), 0);
    return {
      totalAppts: appointments.length,
      todayCount: todayAppts.length,
      pendingCount: appointments.filter((a) => a.status === 'pending').length,
      completedCount: appointments.filter((a) => a.status === 'completed').length,
      pendingPayments: payments.filter((p) => p.status === 'proof_uploaded' || p.status === 'pending').length,
      verifiedRevenue: totalIncome,
    };
  }, [appointments, payments, pkt.dateStr]);

  const chartSeries = useMemo(() => {
    const statuses: AppointmentStatus[] = ['pending', 'confirmed', 'arrived', 'in_progress', 'completed', 'cancelled'];
    return statuses.map((s) => ({
      status: s.replace('_', ' '),
      count: appointments.filter((a) => a.status === s).length,
    }));
  }, [appointments]);

  const updateApptStatus = async (appt: Appointment, nextStatus: AppointmentStatus) => {
    try {
      const now = new Date().toISOString();
      await updateDoc(doc(db, 'appointments', appt.id), {
        status: nextStatus,
        updatedAt: now,
      });
      await writeAudit('update_appointment_status', 'appointments', appt.id, `${appt.referenceCode} -> ${nextStatus}`);
      await loadAdminData();
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Failed to update queue status.');
    }
  };

  const updatePaymentVerification = async (pay: PaymentSubmission, nextStatus: PaymentStatus) => {
    try {
      const now = new Date().toISOString();
      const note = verifyNoteMap[pay.id] || '';
      await updateDoc(doc(db, 'payments', pay.id), {
        status: nextStatus,
        verificationNotes: note,
        verifiedBy: user?.email || 'staff',
        updatedAt: now,
      });
      await updateDoc(doc(db, 'appointments', pay.appointmentId), {
        paymentStatus: nextStatus,
        status: nextStatus === 'verified' ? 'confirmed' : 'pending',
        updatedAt: now,
      });
      await writeAudit('payment_verification', 'payments', pay.id, `${pay.appointmentRef} -> ${nextStatus}`);
      await loadAdminData();
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Failed to verify payment.');
    }
  };

  const addMedicineRow = () => {
    if (rxMedicines.length >= 15) return;
    setRxMedicines((prev) => [...prev, { name: '', dosage: '', frequency: '', duration: '', notes: '' }]);
  };

  const updateMedicineRow = (idx: number, field: keyof MedicineItem, val: string) => {
    setRxMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
  };

  const removeMedicineRow = (idx: number) => {
    if (rxMedicines.length <= 1) return;
    setRxMedicines((prev) => prev.filter((_, i) => i !== idx));
  };

  const buildCleanedMedicines = (): MedicineItem[] =>
    rxMedicines
      .filter((m) => m.name.trim().length > 0)
      .slice(0, 15)
      .map((m) => ({
        name: m.name.trim(),
        dosage: m.dosage.trim() || 'As directed',
        frequency: m.frequency.trim() || 'As directed',
        duration: m.duration.trim() || '5 days',
        ...(m.notes?.trim() ? { notes: m.notes.trim() } : {}),
      }));

  const issuePrescription = async (e: React.FormEvent, shouldDownload = true) => {
    e.preventDefault();
    if (!user || !rxAssessment.trim()) return;
    const cleanedMedicines = buildCleanedMedicines();
    if (cleanedMedicines.length === 0) return;

    const now = new Date().toISOString();

    if (rxMode === 'walkin') {
      if (!rxWalkInChild.trim()) return;
      const walkInRx: Prescription = {
        id: 'walk-in',
        childId: 'walk-in',
        parentUid: user.uid,
        parentName: rxWalkInParent.trim() || 'Walk-in Parent',
        childName: rxWalkInChild.trim(),
        childAge: rxWalkInAge.trim() || undefined,
        date: pkt.dateStr,
        assessment: rxAssessment.trim(),
        medicines: cleanedMedicines,
        advice: rxAdvice.trim(),
        followUpDate: rxFollowUp,
        issuedByUid: user.uid,
        doctorName: settings.doctorName,
        createdAt: now,
      };
      try {
        downloadPrescriptionPdf(walkInRx, settings);
        setRxSavedMsg('Walk-in Doctor Parchi downloaded directly as PDF.');
        setTimeout(() => setRxSavedMsg(''), 3500);
      } catch (err) {
        setAdminError(err instanceof Error ? err.message : 'Could not generate Walk-in Doctor Parchi PDF.');
      }
      return;
    }

    if (!rxChildId) return;
    const child = childrenList.find((c) => c.id === rxChildId);
    if (!child) return;

    setRxSaving(true);
    try {
      const matchingAppt = appointments.find((a) => a.parentUid === child.parentUid && a.childName === child.fullName);
      const rxPayload = {
        ...(matchingAppt ? { appointmentId: matchingAppt.id } : {}),
        childId: child.id,
        parentUid: child.parentUid,
        ...(matchingAppt?.parentName ? { parentName: matchingAppt.parentName } : {}),
        childName: child.fullName,
        childAge: `DOB: ${child.dob}`,
        date: pkt.dateStr,
        assessment: rxAssessment.trim(),
        medicines: cleanedMedicines,
        advice: rxAdvice.trim(),
        followUpDate: rxFollowUp,
        issuedByUid: user.uid,
        doctorName: settings.doctorName,
        createdAt: now,
      };

      const docRef = await addDoc(collection(db, 'prescriptions'), rxPayload);
      const savedRx: Prescription = { id: docRef.id, ...rxPayload };

      if (shouldDownload) {
        downloadPrescriptionPdf(savedRx, settings);
      }

      await writeAudit('issue_prescription', 'prescriptions', docRef.id, `Issued Parchi for ${child.fullName}`);
      setRxAssessment('');
      setRxMedicines([{ name: '', dosage: '', frequency: '', duration: '', notes: '' }]);
      setRxAdvice('');
      setRxFollowUp('');
      setRxSavedMsg(
        shouldDownload
          ? 'Doctor Parchi saved to Parent Portal & downloaded as PDF!'
          : 'Doctor Parchi saved to Parent Portal record.',
      );
      await loadAdminData();
      setTimeout(() => setRxSavedMsg(''), 3500);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Could not save Doctor Parchi.');
    } finally {
      setRxSaving(false);
    }
  };

  const seedDefaultContentToFirestore = async () => {
    try {
      await saveClinicSettings(draftSettings);
      for (const s of services) {
        const { id, ...rest } = s;
        await setDoc(doc(db, 'services', id), rest);
      }
      for (const b of blogPosts) {
        const { id, ...rest } = b;
        await setDoc(doc(db, 'blogPosts', id), rest);
      }
      for (const f of faqs) {
        const { id, ...rest } = f;
        await setDoc(doc(db, 'faqs', id), rest);
      }
      await writeAudit('save_clinic_settings', 'clinicSettings', 'main', 'Updated settings & synced catalog');
      await refreshPublicData();
      setCmsSavedMsg('Clinic settings, services, blog, and FAQs saved to Firestore.');
      setTimeout(() => setCmsSavedMsg(''), 3000);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Could not save clinic settings.');
    }
  };

  const exportBackupJson = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            settings,
            appointments,
            payments,
            children: childrenList,
            prescriptions,
            services,
            blogPosts,
            faqs,
            contactMessages: messages,
            testimonials: pendingReviews,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clinic-full-backup-${pkt.dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportAppointmentsCsv = () => {
    const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Ref Code',
      'Queue #',
      'Date',
      'Slot',
      'Child Name',
      'Parent Name',
      'Phone',
      'Service',
      'Visit Status',
      'Payment Method',
      'Payment Status',
      'Fee PKR',
    ];
    const rows = appointments.map((a) =>
      [
        a.referenceCode,
        a.queueNumber,
        a.appointmentDate,
        a.timeSlot,
        a.childName,
        a.parentName,
        a.parentPhone,
        a.serviceTitle || a.serviceId,
        a.status,
        a.paymentMethod,
        a.paymentStatus,
        a.feeAmount ?? settings.consultationFeeAmount ?? 0,
      ]
        .map(escapeCsv)
        .join(','),
    );
    const csvContent = `\uFEFF${[headers.map(escapeCsv).join(','), ...rows].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clinic-appointments-excel-${pkt.dateStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user || !staffRole) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 mx-auto text-amber-600" />
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Staff & Admin Authorization Required
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Access to the Clinic Admin, Doctor, and Receptionist Console is restricted to authorized staff accounts verified on the server.
          </p>
          {!user && (
            <button type="button" onClick={signIn} className="px-6 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold">
              Sign in with Authorized Google Account
            </button>
          )}
        </div>
      </div>
    );
  }

  const todayQueue = appointments.filter((a) => a.appointmentDate === pkt.dateStr);
  const currentPatient = todayQueue.find((a) => a.status === 'in_progress');
  const nextPatient = todayQueue.find((a) => a.status === 'arrived' || a.status === 'confirmed');
  const filteredQueue = appointments.filter((a) => {
    const matchesDate = queueDateFilter === 'all' || a.appointmentDate === pkt.dateStr;
    const q = queueSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      a.childName.toLowerCase().includes(q) ||
      a.parentName.toLowerCase().includes(q) ||
      a.parentPhone.toLowerCase().includes(q) ||
      a.referenceCode.toLowerCase().includes(q) ||
      String(a.queueNumber).includes(q);
    return matchesDate && matchesQuery;
  });

  const openParchiForAppointment = (appt: Appointment) => {
    const matchedChild = childrenList.find(
      (c) =>
        c.parentUid === appt.parentUid &&
        c.fullName.trim().toLowerCase() === appt.childName.trim().toLowerCase(),
    );
    if (matchedChild && staffRole !== 'receptionist') {
      setRxMode('registered');
      setRxChildId(matchedChild.id);
    } else {
      setRxMode('walkin');
      setRxWalkInChild(appt.childName);
      setRxWalkInParent(appt.parentName);
    }
    setSection('clinical');
  };

  const sendOneDayEmailReminder = async (appt: Appointment) => {
    if (!user) return;
    if (!appt.parentEmail) {
      setReminderStatusMap((prev) => ({ ...prev, [appt.id]: 'No parent email on file' }));
      return;
    }
    setReminderStatusMap((prev) => ({ ...prev, [appt.id]: 'Sending...' }));
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/emails/booking', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kind: 'reminder_1_day',
          toEmail: appt.parentEmail,
          parentName: appt.parentName,
          childName: appt.childName,
          appointmentDate: appt.appointmentDate,
          timeSlot: appt.timeSlot,
          queueNumber: appt.queueNumber,
          referenceCode: appt.referenceCode,
          clinicAddress: settings.exactAddress,
          clinicPhone: settings.phone,
          doctorName: settings.doctorName,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setReminderStatusMap((prev) => ({
          ...prev,
          [appt.id]: 'Setup required (Static host — deploy backend)',
        }));
        return;
      }
      const data = (await res.json()) as { status?: string; message?: string; error?: string };
      if (data.status === 'sent') {
        setReminderStatusMap((prev) => ({ ...prev, [appt.id]: 'Reminder Sent' }));
      } else if (data.status === 'setup_required') {
        setReminderStatusMap((prev) => ({ ...prev, [appt.id]: 'Setup required (Add SMTP secrets)' }));
      } else {
        setReminderStatusMap((prev) => ({
          ...prev,
          [appt.id]: data.error || data.message || 'Email not sent',
        }));
      }
    } catch {
      setReminderStatusMap((prev) => ({ ...prev, [appt.id]: 'Setup required (Backend offline)' }));
    }
  };

  const filteredPayments = payments.filter(
    (p) =>
      !paySearch.trim() ||
      p.parentName.toLowerCase().includes(paySearch.toLowerCase()) ||
      p.appointmentRef.toLowerCase().includes(paySearch.toLowerCase()) ||
      (p.transactionId || '').toLowerCase().includes(paySearch.toLowerCase()),
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
      {/* Sidebar (Horizontal scroll strip on mobile, vertical sidebar on desktop) */}
      <aside className="lg:col-span-3 space-y-3">
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="text-xs text-slate-500">Signed in Staff Role</p>
          <p className="font-display text-base font-bold text-teal-800 dark:text-teal-300 uppercase mt-0.5">
            {staffRole}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 truncate">{user.email}</p>
        </div>

        <div className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0">
          {[
            { key: 'overview', icon: LayoutDashboard, label: 'Overview & Analytics' },
            { key: 'queue', icon: Users, label: 'Queue & Appointments' },
            { key: 'payments', icon: CreditCard, label: `Payments (${kpis.pendingPayments})` },
            { key: 'clinical', icon: FileText, label: 'Doctor Parchi / Rx' },
            ...(staffRole === 'admin'
              ? [
                  { key: 'cms', icon: Settings, label: 'Clinic Content & Fees' },
                  { key: 'audit', icon: ClipboardList, label: 'Audit Logs & Backup' },
                ]
              : []),
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSection(item.key as typeof section)}
              className={`shrink-0 lg:w-full flex items-center gap-2.5 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold text-left transition-colors whitespace-nowrap ${
                section === item.key
                  ? 'bg-teal-700 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:col-span-9 space-y-6">
        {loading && <p className="text-xs text-slate-500">Syncing clinic records...</p>}
        {adminError && (
          <div className="p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-200 flex items-center justify-between gap-2">
            <span>{adminError}</span>
            <button type="button" onClick={() => setAdminError(null)} className="font-semibold underline shrink-0">
              Dismiss
            </button>
          </div>
        )}

        {section === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {[
                { label: 'Total Appointments', val: kpis.totalAppts },
                { label: "Today's Appointments", val: kpis.todayCount },
                { label: 'Pending Appointments', val: kpis.pendingCount },
                { label: 'Completed Consultations', val: kpis.completedCount },
                { label: 'Pending Payment Reviews', val: kpis.pendingPayments },
                { label: 'Verified Revenue (PKR)', val: kpis.verifiedRevenue },
              ].map((stat) => (
                <div key={stat.label} className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                    {stat.val}
                  </p>
                </div>
              ))}
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Appointment Pipeline Breakdown
              </h2>
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height={240} minWidth={0}>
                  <BarChart data={chartSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="status" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0f766e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Go-Live Readiness Checklist */}
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Go-Live Readiness Checklist
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tracks official clinic fields and optional backend integrations before sharing widely with parents.
                  </p>
                </div>
                {staffRole === 'admin' && (
                  <button
                    type="button"
                    onClick={() => setSection('cms')}
                    className="px-3 py-1.5 rounded-lg border border-teal-700/40 text-teal-800 dark:text-teal-300 text-xs font-semibold"
                  >
                    Edit Clinic Info
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  {
                    name: 'Doctor Qualifications & Experience',
                    ok: Boolean(settings.qualifications && !settings.qualifications.includes('[Placeholder') && settings.experience && !settings.experience.includes('[Placeholder')),
                    statusText: settings.qualifications,
                  },
                  {
                    name: 'PMDC Registration Number',
                    ok: Boolean(settings.pmdcNumber && !settings.pmdcNumber.includes('[Pending') && !settings.pmdcNumber.includes('[Placeholder')),
                    statusText: settings.pmdcNumber || 'Pending from Doctor',
                  },
                  {
                    name: 'Appointment Phone & Official WhatsApp',
                    ok: Boolean(settings.phone && !settings.phone.includes('[Placeholder') && settings.whatsapp && !settings.whatsapp.includes('[Placeholder')),
                    statusText: `${settings.phone} / ${settings.whatsapp}`,
                  },
                  {
                    name: 'Clinic Address (Opposite Trauma Center)',
                    ok: Boolean(settings.exactAddress && settings.exactAddress.toLowerCase().includes('trauma center')),
                    statusText: settings.exactAddress,
                  },
                  {
                    name: 'Daily Timings (10 AM – 4 PM) & Fee (PKR 1,000)',
                    ok: Boolean(settings.consultationFeeAmount > 0 && settings.weeklySchedule.some((d) => d.isOpen)),
                    statusText: settings.consultationFeeLabel,
                  },
                  {
                    name: 'Google Business Profile Link (Unconfirmed Placeholder)',
                    ok: Boolean(settings.googleBusinessUrl && /^https?:\/\//i.test(settings.googleBusinessUrl)),
                    statusText: settings.googleBusinessUrl ? 'Linked' : '[Placeholder — Add Google Business URL]',
                  },
                  {
                    name: 'Firebase App Check (reCAPTCHA v3 Abuse Protection)',
                    ok: isAppCheckConfigured,
                    statusText: isAppCheckConfigured
                      ? 'Active (VITE_RECAPTCHA_SITE_KEY set)'
                      : 'Setup required (Add VITE_RECAPTCHA_SITE_KEY)',
                  },
                ].map((item) => (
                  <div
                    key={item.name}
                    className="flex items-start justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 dark:text-slate-200">{item.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {item.statusText}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-semibold ${
                        item.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {item.ok ? 'Ready' : 'Action needed'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Staff Account Security & 2-Step Verification (MFA) */}
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-300 shrink-0" />
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Staff Account Security & 2-Step Verification (MFA)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Protects Admin, Doctor, and Receptionist consoles from unauthorized access.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Lock / Sign Out Now
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">Verified Sign-In Account</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                    {user.emailVerified ? 'Verified Google Auth' : 'Verify Email'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">Inactivity Session Timeout</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Active (30 min)</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">Client Role Self-Elevation</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Blocked by Rules</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800 dark:text-slate-200">2-Step Verification (MFA)</span>
                  <span
                    className={
                      staffMfaEnrolled
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-amber-700 dark:text-amber-400 font-semibold'
                    }
                  >
                    {staffMfaEnrolled ? 'Firebase MFA Enrolled' : 'Enable Google 2-Step / Firebase MFA'}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Recommended: Turn on Google Account 2-Step Verification (Authenticator App / Passkey) on every staff Gmail account, and enable Multi-Factor Authentication in Firebase Console → Authentication → Settings (Identity Platform) for additional SMS/TOTP protection.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                External Integrations Readiness
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  { name: 'Gemini AI Clinic Assistant (Backend)', ok: Boolean(integrations?.gemini) },
                  { name: 'Booking Confirmation & 1-Day Reminder Emails (SMTP)', ok: Boolean(integrations?.emailSmtp) },
                  { name: 'SMS Reminders (Twilio)', ok: Boolean(integrations?.smsTwilio) },
                  { name: 'WhatsApp Business Cloud API', ok: Boolean(integrations?.whatsappCloud) },
                  { name: 'Online Card Payment Gateway', ok: Boolean(integrations?.onlineCardGateway) },
                ].map((intg) => (
                  <div
                    key={intg.name}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200">{intg.name}</span>
                    <span
                      className={
                        intg.ok
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-amber-700 dark:text-amber-400 font-semibold'
                      }
                    >
                      {intg.ok ? 'Active' : 'Setup required'}
                    </span>
                  </div>
                ))}
              </div>
              {!integrations && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Static hosting detected (e.g. GitHub Pages): backend API routes are paused until deployed on Google Cloud Run.
                </p>
              )}
            </div>
          </div>
        )}

        {section === 'queue' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-[#B8E6C1]/25 dark:bg-slate-900">
                <p className="text-xs font-medium text-emerald-900 dark:text-emerald-300">Currently In Consultation</p>
                <p className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {currentPatient ? `#${currentPatient.queueNumber} — ${currentPatient.childName}` : 'No active consultation'}
                </p>
              </div>
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#FFE5A0]/25 dark:bg-slate-900">
                <p className="text-xs font-medium text-amber-900 dark:text-amber-300">Next Patient in Turn</p>
                <p className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                  {nextPatient ? `#${nextPatient.queueNumber} — ${nextPatient.childName}` : 'Queue clear'}
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Appointments & Turn Controls
                  </h2>
                  <p className="text-xs text-slate-500">
                    1-tap status updates, WhatsApp reminders, and direct Parchi writing.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-950 text-xs">
                    <button
                      type="button"
                      onClick={() => setQueueDateFilter('today')}
                      className={`px-3 py-1.5 rounded-lg font-semibold ${
                        queueDateFilter === 'today'
                          ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Today ({todayQueue.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setQueueDateFilter('all')}
                      className={`px-3 py-1.5 rounded-lg font-semibold ${
                        queueDateFilter === 'all'
                          ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      All ({appointments.length})
                    </button>
                  </div>
                  <div className="relative flex-1 sm:w-52">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      value={queueSearch}
                      onChange={(e) => setQueueSearch(e.target.value)}
                      placeholder="Search child / ref / #..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {filteredQueue.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No appointments match the selected filter.
                </p>
              ) : (
                <>
                  {/* Mobile Queue Cards */}
                  <div className="md:hidden space-y-3">
                    {filteredQueue.map((a) => {
                      const waUrl = buildWhatsappReminderUrl(a, settings);
                      const telHref = buildClinicPhoneHref(a.parentPhone);
                      return (
                        <div
                          key={a.id}
                          className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                                  #{a.queueNumber}
                                </span>
                                <span className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                                  {a.childName}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                                {a.parentName} · {a.parentPhone}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                                {a.appointmentDate} · {a.timeSlot} · {a.referenceCode}
                              </p>
                            </div>
                            <span className="text-[11px] font-bold uppercase px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shrink-0">
                              {a.status.replace('_', ' ')}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => void updateApptStatus(a, 'arrived')}
                              className="py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold text-slate-700 dark:text-slate-200"
                            >
                              Arrived
                            </button>
                            <button
                              type="button"
                              onClick={() => void updateApptStatus(a, 'in_progress')}
                              className="py-1.5 px-2 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 font-semibold text-teal-800 dark:text-teal-300"
                            >
                              Checkup
                            </button>
                            <button
                              type="button"
                              onClick={() => void updateApptStatus(a, 'completed')}
                              className="py-1.5 px-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 font-semibold text-emerald-800 dark:text-emerald-300"
                            >
                              Done
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => openParchiForAppointment(a)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              Write Parchi
                            </button>
                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                WhatsApp
                              </a>
                            )}
                            {telHref && (
                              <a
                                href={telHref}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                Call
                              </a>
                            )}
                            {a.parentEmail && (
                              <button
                                type="button"
                                onClick={() => void sendOneDayEmailReminder(a)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-700/40 bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 text-xs font-semibold"
                              >
                                <Mail className="w-3.5 h-3.5" />
                                {reminderStatusMap[a.id] || '1-Day Email'}
                              </button>
                            )}
                            <select
                              value={a.status}
                              onChange={(e) => void updateApptStatus(a, e.target.value as AppointmentStatus)}
                              aria-label={`Change status for ${a.childName}`}
                              className="ml-auto px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                            >
                              {['pending', 'confirmed', 'arrived', 'in_progress', 'completed', 'absent', 'cancelled'].map((s) => (
                                <option key={s} value={s}>{s.replace('_', ' ')}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <tr>
                          <th className="py-2 pr-3">Turn</th>
                          <th className="py-2 pr-3">Child / Parent</th>
                          <th className="py-2 pr-3">Date & Slot</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2">Update Queue & Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredQueue.map((a) => {
                          const waUrl = buildWhatsappReminderUrl(a, settings);
                          return (
                            <tr key={a.id}>
                              <td className="py-3 pr-3 font-mono font-bold tabular-nums">#{a.queueNumber}</td>
                              <td className="py-3 pr-3">
                                <span className="font-semibold text-slate-900 dark:text-white block">{a.childName}</span>
                                <span className="text-slate-500">{a.parentName} · {a.parentPhone}</span>
                              </td>
                              <td className="py-3 pr-3 font-mono tabular-nums">{a.appointmentDate} · {a.timeSlot}</td>
                              <td className="py-3 pr-3 uppercase font-semibold">{a.status.replace('_', ' ')}</td>
                              <td className="py-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    value={a.status}
                                    onChange={(e) => void updateApptStatus(a, e.target.value as AppointmentStatus)}
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                                  >
                                    {['pending', 'confirmed', 'arrived', 'in_progress', 'completed', 'absent', 'cancelled'].map((s) => (
                                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => openParchiForAppointment(a)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    Write Parchi
                                  </button>
                                  {waUrl && (
                                    <a
                                      href={waUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                      WhatsApp Alert
                                    </a>
                                  )}
                                  {a.parentEmail && (
                                    <button
                                      type="button"
                                      onClick={() => void sendOneDayEmailReminder(a)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-700/40 bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 text-xs font-semibold whitespace-nowrap"
                                    >
                                      <Mail className="w-3.5 h-3.5" />
                                      {reminderStatusMap[a.id] || '1-Day Email Reminder'}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {section === 'payments' && (
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Payment Verification Desk
              </h2>
              <input
                value={paySearch}
                onChange={(e) => setPaySearch(e.target.value)}
                placeholder="Search by parent, ref, or TID..."
                className="px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div className="space-y-4">
              {filteredPayments.map((p) => (
                <div key={p.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <span className="font-mono text-xs text-slate-500">{p.appointmentRef}</span>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {p.parentName} (Child: {p.childName}) — {p.method.toUpperCase()} · PKR {p.amount}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        TID: {p.transactionId || 'Not supplied'} · Status: <strong className="uppercase">{p.status.replace('_', ' ')}</strong>
                      </p>
                    </div>
                  </div>
                  {p.proofImageData && (
                    <img
                      src={p.proofImageData}
                      alt={`Payment proof for ${p.appointmentRef}`}
                      className="max-h-48 rounded-xl border border-slate-200 dark:border-slate-700 object-contain"
                    />
                  )}
                  <div className="flex flex-wrap gap-2 items-center">
                    <input
                      value={verifyNoteMap[p.id] ?? p.verificationNotes ?? ''}
                      onChange={(e) => setVerifyNoteMap((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      placeholder="Verification note..."
                      className="flex-1 min-w-[180px] px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => void updatePaymentVerification(p, 'verified')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => void updatePaymentVerification(p, 'rejected')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'clinical' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Doctor Parchi Builder (ڈاکٹر کی پرچی)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Add multiple medicines, save securely to the patient record, and download PDF directly.
                    </p>
                  </div>
                  <div className="flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-950 text-xs">
                    <button
                      type="button"
                      onClick={() => setRxMode('registered')}
                      className={`px-3 py-1.5 rounded-lg font-semibold ${
                        rxMode === 'registered'
                          ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Registered Child
                    </button>
                    <button
                      type="button"
                      onClick={() => setRxMode('walkin')}
                      className={`px-3 py-1.5 rounded-lg font-semibold ${
                        rxMode === 'walkin'
                          ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Quick Walk-in PDF
                    </button>
                  </div>
                </div>

                {staffRole === 'receptionist' && rxMode === 'registered' ? (
                  <p className="text-sm text-amber-700 dark:text-amber-300">
                    Only Doctor or Admin roles may save clinical prescriptions to Parent Portal records. Switch to Quick Walk-in PDF if preparing a desk printout.
                  </p>
                ) : (
                  <form onSubmit={(e) => void issuePrescription(e, true)} className="space-y-4">
                    {rxMode === 'registered' ? (
                      <select
                        required
                        value={rxChildId}
                        onChange={(e) => setRxChildId(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                      >
                        <option value="">Select Registered Child Patient...</option>
                        {childrenList.map((c) => (
                          <option key={c.id} value={c.id}>{c.fullName} (DOB: {c.dob})</option>
                        ))}
                      </select>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          required
                          value={rxWalkInChild}
                          onChange={(e) => setRxWalkInChild(e.target.value)}
                          placeholder="Child Name *"
                          className="px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                        <input
                          value={rxWalkInAge}
                          onChange={(e) => setRxWalkInAge(e.target.value)}
                          placeholder="Age / Weight (e.g. 3y, 14kg)"
                          className="px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                        <input
                          value={rxWalkInParent}
                          onChange={(e) => setRxWalkInParent(e.target.value)}
                          placeholder="Parent Name"
                          className="px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                    )}

                    <textarea
                      required
                      rows={2}
                      value={rxAssessment}
                      onChange={(e) => setRxAssessment(e.target.value)}
                      placeholder="Clinical Assessment / Diagnosis (e.g. Acute URI, mild fever)..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                          Medicines ({rxMedicines.length}/15)
                        </span>
                        <button
                          type="button"
                          onClick={addMedicineRow}
                          disabled={rxMedicines.length >= 15}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-semibold disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Medicine
                        </button>
                      </div>

                      {rxMedicines.map((med, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-500">Medicine #{idx + 1}</span>
                            {rxMedicines.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeMedicineRow(idx)}
                                className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 font-medium"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Remove
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              required={idx === 0}
                              value={med.name}
                              onChange={(e) => updateMedicineRow(idx, 'name', e.target.value)}
                              placeholder="Medicine & Strength (e.g. Syrup Paracetamol 120mg/5mL) *"
                              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                            <input
                              value={med.dosage}
                              onChange={(e) => updateMedicineRow(idx, 'dosage', e.target.value)}
                              placeholder="Dosage (e.g. 5 mL / 1 tsp)"
                              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                            <input
                              value={med.frequency}
                              onChange={(e) => updateMedicineRow(idx, 'frequency', e.target.value)}
                              placeholder="Frequency (e.g. Morning-Evening / 8h)"
                              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                            <input
                              value={med.duration}
                              onChange={(e) => updateMedicineRow(idx, 'duration', e.target.value)}
                              placeholder="Duration (e.g. 5 days)"
                              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            />
                          </div>
                          <input
                            value={med.notes || ''}
                            onChange={(e) => updateMedicineRow(idx, 'notes', e.target.value)}
                            placeholder="Special instruction (optional, e.g. Give after meal)"
                            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          value={rxAdvice}
                          onChange={(e) => setRxAdvice(e.target.value)}
                          placeholder="Parent advice / hydration / warning signs"
                          className="sm:col-span-2 px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                        <input
                          type="date"
                          value={rxFollowUp}
                          onChange={(e) => setRxFollowUp(e.target.value)}
                          aria-label="Follow-up date"
                          className="px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          'Give plenty of oral fluids / ORS. Return immediately if fast breathing, lethargy, or persistent vomiting.',
                          'Measure liquid doses with a marked oral syringe. Complete the full prescribed course.',
                          'Keep child well hydrated and monitor temperature every 6 hours.',
                        ].map((snippet) => (
                          <button
                            key={snippet}
                            type="button"
                            onClick={() => setRxAdvice((prev) => (prev.trim() ? `${prev.trim()} ${snippet}` : snippet))}
                            className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-[#A8DADC]/35 dark:hover:bg-slate-700 text-left"
                          >
                            + {snippet.slice(0, 42)}...
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="submit"
                        disabled={rxSaving}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold"
                      >
                        <Download className="w-4 h-4" />
                        {rxMode === 'walkin'
                          ? 'Download Doctor Parchi (PDF)'
                          : rxSaving
                            ? 'Saving Parchi...'
                            : 'Save & Download Parchi (PDF)'}
                      </button>
                      {rxMode === 'registered' && (
                        <button
                          type="button"
                          disabled={rxSaving}
                          onClick={(e) => void issuePrescription(e, false)}
                          className="py-3 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold"
                        >
                          Save Only
                        </button>
                      )}
                    </div>
                    {rxSavedMsg && <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">{rxSavedMsg}</p>}
                  </form>
                )}
              </div>

              <div className="lg:col-span-5 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 h-fit">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Registered Child Patients ({childrenList.length})
                </h2>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {childrenList.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">{c.fullName}</p>
                        <p className="text-slate-500">DOB: {c.dob} · {c.gender} · Allergies: {c.allergies || 'None'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setRxMode('registered');
                          setRxChildId(c.id);
                        }}
                        className="shrink-0 px-2.5 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-semibold"
                      >
                        Write Parchi
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Issued Doctor Parchis Archive with Direct Download */}
            <div className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Issued Doctor Parchis ({prescriptions.length})
                </h2>
                <span className="text-xs text-slate-500">1-click direct PDF download to device</span>
              </div>
              {prescriptions.length === 0 ? (
                <p className="text-xs text-slate-500">No saved Parchis yet. Issue one above to save & download.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {prescriptions.map((rx) => (
                    <div
                      key={rx.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {rx.childName} · {rx.date}
                          </p>
                          <p className="text-xs text-slate-500 truncate">{rx.assessment}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadPrescriptionPdf(rx, settings)}
                          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Parchi
                        </button>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Medicines: {rx.medicines.map((m) => `${m.name} (${m.dosage})`).join(', ')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'cms' && staffRole === 'admin' && (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Clinic Profile, Availability & Fees Settings
                </h2>
                <button
                  type="button"
                  onClick={() => void seedDefaultContentToFirestore()}
                  className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
                >
                  Save & Publish All Settings
                </button>
              </div>
              {cmsSavedMsg && <p className="text-xs text-emerald-700 font-medium">{cmsSavedMsg}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span>Live Availability Override</span>
                  <select
                    value={draftSettings.availabilityOverride}
                    onChange={(e) =>
                      setDraftSettings((s) => ({
                        ...s,
                        availabilityOverride: e.target.value as ClinicSettings['availabilityOverride'],
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    <option value="auto">Automatic (PKT Weekly Schedule)</option>
                    <option value="open">Force Open Now</option>
                    <option value="closed">Force Closed</option>
                    <option value="on_leave">Doctor On Leave</option>
                    <option value="temporarily_closed">Temporarily Closed</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span>Consultation Fee Amount (PKR)</span>
                  <input
                    type="number"
                    value={draftSettings.consultationFeeAmount}
                    onChange={(e) => setDraftSettings((s) => ({ ...s, consultationFeeAmount: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span>Phone Number</span>
                  <input value={draftSettings.phone} onChange={(e) => setDraftSettings((s) => ({ ...s, phone: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1">
                  <span>WhatsApp Number</span>
                  <input value={draftSettings.whatsapp} onChange={(e) => setDraftSettings((s) => ({ ...s, whatsapp: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1">
                  <span>Clinic Email</span>
                  <input value={draftSettings.email} onChange={(e) => setDraftSettings((s) => ({ ...s, email: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1">
                  <span>Doctor Experience Summary</span>
                  <input value={draftSettings.experience} onChange={(e) => setDraftSettings((s) => ({ ...s, experience: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span>Doctor Qualifications</span>
                  <input value={draftSettings.qualifications} onChange={(e) => setDraftSettings((s) => ({ ...s, qualifications: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span>Exact Clinic Address</span>
                  <input value={draftSettings.exactAddress} onChange={(e) => setDraftSettings((s) => ({ ...s, exactAddress: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span>Doctor Bio / About Summary</span>
                  <textarea rows={2} value={draftSettings.bio} onChange={(e) => setDraftSettings((s) => ({ ...s, bio: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1">
                  <span>Consultation Fee Display Label</span>
                  <input value={draftSettings.consultationFeeLabel} onChange={(e) => setDraftSettings((s) => ({ ...s, consultationFeeLabel: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1">
                  <span>Follow-up Fee Display Label</span>
                  <input value={draftSettings.followUpFeeLabel} onChange={(e) => setDraftSettings((s) => ({ ...s, followUpFeeLabel: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1">
                  <span>Newborn Checkup Fee Label</span>
                  <input value={draftSettings.newbornFeeLabel} onChange={(e) => setDraftSettings((s) => ({ ...s, newbornFeeLabel: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1">
                  <span>Vaccination Visit Fee Label</span>
                  <input value={draftSettings.vaccinationFeeLabel} onChange={(e) => setDraftSettings((s) => ({ ...s, vaccinationFeeLabel: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
                <label className="space-y-1">
                  <span>PMDC Registration Number</span>
                  <input
                    value={draftSettings.pmdcNumber ?? ''}
                    onChange={(e) => setDraftSettings((s) => ({ ...s, pmdcNumber: e.target.value }))}
                    placeholder="e.g. 12345-N (from Doctor)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span>Google Business Profile URL (Optional)</span>
                  <input
                    value={draftSettings.googleBusinessUrl ?? ''}
                    onChange={(e) => setDraftSettings((s) => ({ ...s, googleBusinessUrl: e.target.value }))}
                    placeholder="https://maps.app.goo.gl/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span>Timings / Availability Note</span>
                  <input value={draftSettings.availabilityNote} onChange={(e) => setDraftSettings((s) => ({ ...s, availabilityNote: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Payment Account Numbers (Easypaisa / JazzCash / Bank)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {draftSettings.paymentMethods
                    .filter((pm) => pm.requiresProof)
                    .map((pm) => (
                      <div key={pm.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 dark:text-white">{pm.label}</span>
                          <label className="inline-flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={pm.enabled}
                              onChange={(e) =>
                                setDraftSettings((s) => ({
                                  ...s,
                                  paymentMethods: s.paymentMethods.map((item) =>
                                    item.id === pm.id ? { ...item, enabled: e.target.checked } : item,
                                  ),
                                }))
                              }
                            />
                            <span>Enabled</span>
                          </label>
                        </div>
                        <input
                          value={pm.accountTitle}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              paymentMethods: s.paymentMethods.map((item) =>
                                item.id === pm.id ? { ...item, accountTitle: e.target.value } : item,
                              ),
                            }))
                          }
                          placeholder="Account Title"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <input
                          value={pm.accountNumber}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              paymentMethods: s.paymentMethods.map((item) =>
                                item.id === pm.id ? { ...item, accountNumber: e.target.value } : item,
                              ),
                            }))
                          }
                          placeholder="Account Number / IBAN"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                    ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Weekly Clinic Timings (PKT — Pakistan Standard Time)
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Used for automatic Open/Closed status & appointment slots
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  {draftSettings.weeklySchedule.map((day) => (
                    <div
                      key={day.dayIndex}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 grid grid-cols-1 sm:grid-cols-6 gap-2 items-center"
                    >
                      <div className="flex items-center justify-between sm:justify-start gap-2 sm:col-span-2">
                        <span className="font-bold text-slate-900 dark:text-white w-24">
                          {day.dayName} ({day.dayNameUr})
                        </span>
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={day.isOpen}
                            onChange={(e) =>
                              setDraftSettings((s) => ({
                                ...s,
                                weeklySchedule: s.weeklySchedule.map((item) =>
                                  item.dayIndex === day.dayIndex ? { ...item, isOpen: e.target.checked } : item,
                                ),
                              }))
                            }
                          />
                          <span>{day.isOpen ? 'Open' : 'Closed'}</span>
                        </label>
                      </div>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500 w-10">Morn:</span>
                        <input
                          type="time"
                          disabled={!day.isOpen}
                          value={day.morningStart}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              weeklySchedule: s.weeklySchedule.map((item) =>
                                item.dayIndex === day.dayIndex ? { ...item, morningStart: e.target.value } : item,
                              ),
                            }))
                          }
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
                        />
                        <span>–</span>
                        <input
                          type="time"
                          disabled={!day.isOpen}
                          value={day.morningEnd}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              weeklySchedule: s.weeklySchedule.map((item) =>
                                item.dayIndex === day.dayIndex ? { ...item, morningEnd: e.target.value } : item,
                              ),
                            }))
                          }
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
                        />
                      </label>
                      <label className="flex items-center gap-1 sm:col-span-2">
                        <span className="text-slate-500 w-10">Eve:</span>
                        <input
                          type="time"
                          disabled={!day.isOpen}
                          value={day.eveningStart}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              weeklySchedule: s.weeklySchedule.map((item) =>
                                item.dayIndex === day.dayIndex ? { ...item, eveningStart: e.target.value } : item,
                              ),
                            }))
                          }
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
                        />
                        <span>–</span>
                        <input
                          type="time"
                          disabled={!day.isOpen}
                          value={day.eveningEnd}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              weeklySchedule: s.weeklySchedule.map((item) =>
                                item.dayIndex === day.dayIndex ? { ...item, eveningEnd: e.target.value } : item,
                              ),
                            }))
                          }
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-500">Slot:</span>
                        <input
                          type="number"
                          min={10}
                          max={60}
                          disabled={!day.isOpen}
                          value={day.slotDurationMin}
                          onChange={(e) =>
                            setDraftSettings((s) => ({
                              ...s,
                              weeklySchedule: s.weeklySchedule.map((item) =>
                                item.dayIndex === day.dayIndex
                                  ? { ...item, slotDurationMin: Number(e.target.value) || 20 }
                                  : item,
                              ),
                            }))
                          }
                          className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
                        />
                        <span>m</span>
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Pending Parent Reviews ({pendingReviews.filter((r) => !r.approved).length})
                </h3>
                {pendingReviews.map((rev) => (
                  <div key={rev.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 text-xs space-y-1.5">
                    <p className="font-bold">{rev.parentName} ({rev.rating}/5)</p>
                    <p>{rev.comment}</p>
                    {!rev.approved && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await updateDoc(doc(db, 'testimonials', rev.id), { approved: true });
                            await loadAdminData();
                            await refreshPublicData();
                          } catch (err) {
                            setAdminError(err instanceof Error ? err.message : 'Could not approve review.');
                          }
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-700 text-white font-semibold"
                      >
                        Approve & Publish
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Contact & Insurance Inquiries ({messages.length})
                </h3>
                {messages.map((m) => (
                  <div key={m.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 text-xs space-y-1">
                    <p className="font-bold uppercase text-teal-700">{m.inquiryType}</p>
                    <p className="font-semibold">{m.name} · {m.phone}</p>
                    <p>{m.message}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Assign Staff Role (Doctor / Receptionist)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <input value={staffUid} onChange={(e) => setStaffUid(e.target.value)} placeholder="Firebase User UID" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                <input value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="Staff Email" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                <input value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Staff Name" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950" />
                <div className="flex gap-2">
                  <select value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value as 'doctor' | 'receptionist' | 'admin')} className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
                    <option value="receptionist">Receptionist</option>
                    <option value="doctor">Doctor</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!staffUid.trim() || !staffEmail.trim()) return;
                      try {
                        await setDoc(doc(db, 'admins', staffUid.trim()), {
                          uid: staffUid.trim(),
                          email: staffEmail.trim(),
                          name: staffName.trim() || 'Clinic Staff',
                          role: newStaffRole,
                          createdAt: new Date().toISOString(),
                        });
                        setStaffUid('');
                        setStaffEmail('');
                        setStaffName('');
                        setAdminError(null);
                      } catch (err) {
                        setAdminError(err instanceof Error ? err.message : 'Could not assign staff role.');
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-teal-700 text-white font-semibold"
                  >
                    Assign
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {section === 'audit' && staffRole === 'admin' && (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <QrCode className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    Printable Clinic Counter QR Poster (A4 PDF)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Print and place at Hamza Medical Store desk so waiting parents can scan to book appointments or download their Doctor Parchi.
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                  placeholder="https://your-public-clinic-website.com"
                  className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  disabled={posterGenerating}
                  onClick={async () => {
                    setPosterGenerating(true);
                    try {
                      await downloadClinicQrPosterPdf(settings, posterUrl || window.location.origin);
                      setAdminError(null);
                    } catch (err) {
                      setAdminError(err instanceof Error ? err.message : 'Could not generate QR poster PDF.');
                    } finally {
                      setPosterGenerating(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  {posterGenerating ? 'Generating PDF...' : 'Download Clinic QR Poster'}
                </button>
              </div>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Cloud Ownership & Clinic Backups
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    All records stay safely in Google Cloud Firestore—never tied to a single laptop or phone.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={exportAppointmentsCsv}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-teal-700 text-teal-800 dark:text-teal-300 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Excel / CSV
                  </button>
                  <button
                    type="button"
                    onClick={exportBackupJson}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Full JSON Backup
                  </button>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p><strong>Cloud Storage:</strong> Google Firebase Firestore (saved automatically on Google servers; survives laptop/mobile damage).</p>
                <p><strong>Your Admin Account:</strong> {user.email} (always keep 2-Step Verification enabled on your Google Account).</p>
                <p><strong>Offline Copy Tip:</strong> Save the Excel/CSV or Full JSON Backup weekly to Google Drive or a USB drive.</p>
              </div>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Security Audit Logs ({auditLogs.length})
              </h3>
              <div className="space-y-2 text-xs">
                {auditLogs.length === 0 ? (
                  <p className="text-slate-500">No audit entries yet.</p>
                ) : (
                  auditLogs.map((log) => (
                    <div key={log.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-white">{log.action}</span>
                        <span className="text-slate-500"> · {log.summary}</span>
                      </div>
                      <span className="font-mono text-slate-400 tabular-nums">{log.createdAt?.slice(0, 16)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
