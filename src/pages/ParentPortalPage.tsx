import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { deleteUser } from 'firebase/auth';
import {
  Baby,
  Calendar,
  Download,
  FileText,
  Plus,
  Receipt,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { db } from '../lib/firebase.ts';
import { downloadPrescriptionPdf, downloadReceiptPdf } from '../lib/pdfGenerator.ts';
import { buildCalendarReminderUrl } from '../lib/reminderHelpers.ts';
import { buildChildSlotLockKey } from '../lib/antiSpam.ts';
import type {
  Appointment,
  ChildProfile,
  PaymentSubmission,
  Prescription,
} from '../types/clinic.ts';

export const ParentPortalPage: React.FC = () => {
  const { user, signIn, signOutUser, userProfile, settings, language, navigate } = useClinic();
  const [tab, setTab] = useState<'appointments' | 'children' | 'prescriptions' | 'profile'>('appointments');

  const [children, setChildren] = useState<ChildProfile[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  // Add child state
  const [newChildName, setNewChildName] = useState('');
  const [newChildDob, setNewChildDob] = useState('');
  const [newChildGender, setNewChildGender] = useState<'male' | 'female' | 'unspecified'>('male');
  const [newChildAllergies, setNewChildAllergies] = useState('');

  // Proof upload for existing appointment
  const [uploadingPaymentId, setUploadingPaymentId] = useState<string | null>(null);
  const [tidInput, setTidInput] = useState('');

  // Profile edit & account deletion
  const [profPhone, setProfPhone] = useState(userProfile?.phone ?? '');
  const [profAddress, setProfAddress] = useState(userProfile?.address ?? '');
  const [profWhatsappOptIn, setProfWhatsappOptIn] = useState(Boolean(userProfile?.whatsappOptIn));
  const [profSaved, setProfSaved] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteStatusMsg, setDeleteStatusMsg] = useState<string | null>(null);

  const loadPortalData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [cSnap, aSnap, pSnap, rxSnap] = await Promise.all([
        getDocs(query(collection(db, 'children'), where('parentUid', '==', user.uid), limit(25))),
        getDocs(query(collection(db, 'appointments'), where('parentUid', '==', user.uid), limit(40))),
        getDocs(query(collection(db, 'payments'), where('parentUid', '==', user.uid), limit(40))),
        getDocs(query(collection(db, 'prescriptions'), where('parentUid', '==', user.uid), limit(40))),
      ]);
      setChildren(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChildProfile, 'id'>) })));
      setAppointments(
        aSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      );
      setPayments(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentSubmission, 'id'>) })));
      setPrescriptions(rxSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Prescription, 'id'>) })));
      setPortalError(null);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Unable to load your clinic records right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      void loadPortalData();
    }
  }, [user]);

  useEffect(() => {
    if (userProfile) {
      setProfPhone(userProfile.phone ?? '');
      setProfAddress(userProfile.address ?? '');
      setProfWhatsappOptIn(Boolean(userProfile.whatsappOptIn));
    }
  }, [userProfile]);

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newChildName.trim() || !newChildDob) return;
    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'children'), {
        parentUid: user.uid,
        fullName: newChildName.trim(),
        dob: newChildDob,
        gender: newChildGender,
        allergies: newChildAllergies.trim(),
        medicalHistory: '',
        createdAt: now,
        updatedAt: now,
      });
      setNewChildName('');
      setNewChildDob('');
      setNewChildAllergies('');
      await loadPortalData();
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Could not save child profile.');
    }
  };

  const handleCancelAppointment = async (appt: Appointment) => {
    if (!user) return;
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'appointments', appt.id), {
        status: 'cancelled',
        updatedAt: now,
      });
      const sanitizeSlot = appt.timeSlot.replace(/[^a-zA-Z0-9]/g, '');
      const slotKey = `${appt.appointmentDate}_${sanitizeSlot}`;
      const childLockKey = buildChildSlotLockKey(user.uid, appt.childName, appt.appointmentDate, appt.timeSlot);
      try {
        await deleteDoc(doc(db, 'appointmentSlots', slotKey));
      } catch {
        // Slot may already be cleared
      }
      try {
        await deleteDoc(doc(db, 'childBookingLocks', childLockKey));
      } catch {
        // Child lock may already be cleared
      }
      await loadPortalData();
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Could not cancel appointment.');
    }
  };

  const handleSubmitPaymentTid = async (payment: PaymentSubmission) => {
    if (!user || !tidInput.trim()) return;
    const now = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'payments', payment.id), {
        transactionId: tidInput.trim(),
        status: 'proof_uploaded',
        updatedAt: now,
      });
      await updateDoc(doc(db, 'appointments', payment.appointmentId), {
        paymentStatus: 'proof_uploaded',
        updatedAt: now,
      });
      setUploadingPaymentId(null);
      setTidInput('');
      await loadPortalData();
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Could not submit Transaction ID.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        phone: profPhone.trim(),
        address: profAddress.trim(),
        whatsappOptIn: profWhatsappOptIn,
        updatedAt: new Date().toISOString(),
      });
      setProfSaved(true);
      setTimeout(() => setProfSaved(false), 2000);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleDeleteAllMyData = async () => {
    if (!user || deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeletingAccount(true);
    setPortalError(null);
    setDeleteStatusMsg(null);

    try {
      const [cSnap, aSnap, pSnap, rxSnap, lockSnap] = await Promise.all([
        getDocs(query(collection(db, 'children'), where('parentUid', '==', user.uid), limit(50))),
        getDocs(query(collection(db, 'appointments'), where('parentUid', '==', user.uid), limit(100))),
        getDocs(query(collection(db, 'payments'), where('parentUid', '==', user.uid), limit(100))),
        getDocs(query(collection(db, 'prescriptions'), where('parentUid', '==', user.uid), limit(100))),
        getDocs(query(collection(db, 'childBookingLocks'), where('parentUid', '==', user.uid), limit(100))),
      ]);

      const deletions: Promise<unknown>[] = [];
      cSnap.docs.forEach((d) => deletions.push(deleteDoc(d.ref)));
      aSnap.docs.forEach((d) => {
        const data = d.data() as Appointment;
        const slotKey = `${data.appointmentDate}_${(data.timeSlot || '').replace(/[^a-zA-Z0-9]/g, '')}`;
        deletions.push(deleteDoc(doc(db, 'appointmentSlots', slotKey)).catch(() => undefined));
        deletions.push(deleteDoc(d.ref));
      });
      pSnap.docs.forEach((d) => deletions.push(deleteDoc(d.ref)));
      rxSnap.docs.forEach((d) => deletions.push(deleteDoc(d.ref)));
      lockSnap.docs.forEach((d) => deletions.push(deleteDoc(d.ref)));
      deletions.push(deleteDoc(doc(db, 'contactThrottles', user.uid)).catch(() => undefined));
      deletions.push(deleteDoc(doc(db, 'users', user.uid)).catch(() => undefined));

      await Promise.all(deletions);

      try {
        await deleteUser(user);
      } catch {
        // If session is older than 5 minutes, Firebase Auth requires fresh login to delete auth login,
        // so sign out cleanly after wiping all Firestore clinic records.
        setDeleteStatusMsg(
          language === 'ur'
            ? 'آپ کا تمام کلینک ڈیٹا مستقل طور پر حذف کر دیا گیا ہے اور آپ کو لاگ آؤٹ کیا جا رہا ہے۔'
            : 'All your clinic records (children, appointments, payment proofs, prescriptions, and profile) have been permanently deleted.',
        );
        await signOutUser();
      }
    } catch (err) {
      setPortalError(
        err instanceof Error ? err.message : 'Unable to complete account deletion right now.',
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="p-8 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5 text-center">
          <ShieldCheck className="w-10 h-10 mx-auto text-teal-700 dark:text-teal-400" />
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'محفوظ پیرنٹ پورٹل' : 'Secure Parent Portal'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
            Sign in with Google to view your children’s profiles, upcoming queue numbers, verified payment receipts, and digital prescriptions. Each parent account can only access their own records.
          </p>
          <button
            type="button"
            onClick={signIn}
            className="px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'پیرنٹ پورٹل' : 'Parent Portal'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Signed in as {user.displayName || user.email} · Strict parent-isolated records
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('book')}
            className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
          >
            + Book New Appointment
          </button>
          <button
            type="button"
            onClick={signOutUser}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Sign Out
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {[
          {
            key: 'appointments',
            icon: Calendar,
            label:
              language === 'ur'
                ? `اپائنٹمنٹس اور رسیدیں (${appointments.length})`
                : `Appointments & Receipts (${appointments.length})`,
          },
          {
            key: 'prescriptions',
            icon: FileText,
            label:
              language === 'ur'
                ? `ڈاکٹر کی پرچی (${prescriptions.length})`
                : `Doctor Parchi (${prescriptions.length})`,
          },
          {
            key: 'children',
            icon: Baby,
            label: language === 'ur' ? `بچوں کے پروفائل (${children.length})` : `My Children (${children.length})`,
          },
          {
            key: 'profile',
            icon: UserCheck,
            label: language === 'ur' ? 'پروفائل اور رابطہ' : 'Profile & Consent',
          },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap ${
              tab === t.key
                ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <t.icon className="w-4 h-4 shrink-0" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {loading && <p className="text-sm text-slate-500">Loading your records...</p>}
      {portalError && (
        <div className="p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-200 flex items-center justify-between gap-2">
          <span>{portalError}</span>
          <button type="button" onClick={() => setPortalError(null)} className="font-semibold underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {tab === 'appointments' && (
        <div className="space-y-4">
          {appointments.length === 0 ? (
            <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300">No appointments booked yet.</p>
              <button type="button" onClick={() => navigate('book')} className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold">
                Book First Appointment
              </button>
            </div>
          ) : (
            appointments.map((appt) => {
              const pay = payments.find((p) => p.appointmentId === appt.id);
              const matchedRx = prescriptions.find(
                (rx) =>
                  rx.appointmentId === appt.id ||
                  (appt.childId && rx.childId === appt.childId) ||
                  rx.childName.toLowerCase() === appt.childName.toLowerCase(),
              );
              const canCancel = appt.status === 'pending' || appt.status === 'confirmed';
              const canUploadTid = pay && (pay.status === 'pending' || pay.status === 'rejected');
              return (
                <div key={appt.id} className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-xs text-slate-500 tabular-nums">
                        Ref: {appt.referenceCode} · Queue #{appt.queueNumber}
                      </p>
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                        {appt.childName} — {appt.serviceTitle || appt.serviceId}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                        {appt.appointmentDate} at {appt.timeSlot}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold uppercase px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                        Visit: {appt.status.replace('_', ' ')}
                      </span>
                      <span className="font-semibold uppercase px-2.5 py-1 rounded-lg bg-[#A8DADC]/30 dark:bg-teal-950 text-teal-900 dark:text-teal-200">
                        Payment: {appt.paymentStatus.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => downloadReceiptPdf(appt, pay, settings)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      {language === 'ur' ? 'رسید ڈاؤن لوڈ (PDF)' : 'Download PDF Receipt'}
                    </button>
                    {matchedRx && (
                      <button
                        type="button"
                        onClick={() => downloadPrescriptionPdf(matchedRx, settings)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {language === 'ur' ? 'ڈاکٹر کی پرچی ڈاؤن لوڈ (PDF)' : 'Download Doctor Parchi (PDF)'}
                      </button>
                    )}
                    {canCancel && (
                      <a
                        href={buildCalendarReminderUrl(appt, settings)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-teal-700 text-teal-800 dark:text-teal-300 text-xs font-semibold"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        {language === 'ur' ? 'فون یاددہانی لگائیں' : 'Set Phone Reminder'}
                      </a>
                    )}
                    {canUploadTid && (
                      <button
                        type="button"
                        onClick={() => setUploadingPaymentId(pay.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-semibold"
                      >
                        Submit Transaction ID
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => void handleCancelAppointment(appt)}
                        className="px-3.5 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                      >
                        Cancel Appointment
                      </button>
                    )}
                  </div>

                  {uploadingPaymentId === pay?.id && (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-2 items-center">
                      <input
                        value={tidInput}
                        onChange={(e) => setTidInput(e.target.value)}
                        placeholder="Enter Easypaisa / JazzCash / Bank TID"
                        className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSubmitPaymentTid(pay)}
                        className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
                      >
                        Submit for Verification
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'children' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 h-fit">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-teal-700" />
              Add Child Profile
            </h2>
            <form onSubmit={handleAddChild} className="space-y-3">
              <input
                required
                value={newChildName}
                onChange={(e) => setNewChildName(e.target.value)}
                placeholder="Child Full Name"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
              <input
                required
                type="date"
                value={newChildDob}
                onChange={(e) => setNewChildDob(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
              <select
                value={newChildGender}
                onChange={(e) => setNewChildGender(e.target.value as 'male' | 'female' | 'unspecified')}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="unspecified">Prefer not to specify</option>
              </select>
              <input
                value={newChildAllergies}
                onChange={(e) => setNewChildAllergies(e.target.value)}
                placeholder="Known Allergies (optional)"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold">
                Save Child Profile
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {children.length === 0 ? (
              <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-500">
                No child profiles saved yet. Add a child on the left or during appointment booking.
              </div>
            ) : (
              children.map((c) => (
                <div key={c.id} className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{c.fullName}</h3>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">DOB: {c.dob}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Gender: {c.gender} · Allergies: {c.allergies || 'None recorded'}
                  </p>
                  {c.doctorNotes && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200">
                      <span className="font-semibold block mb-0.5">Doctor Clinical Note:</span>
                      {c.doctorNotes}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'prescriptions' && (
        <div className="space-y-4">
          {prescriptions.length === 0 ? (
            <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-500">
              {language === 'ur'
                ? 'ابھی تک کوئی ڈیجیٹل پرچی جاری نہیں ہوئی۔ صرف ڈاکٹر عرفان اللہ مروت یا مجاز طبی عملہ ہی پرچی اور دوائیں محفوظ کر سکتا ہے۔'
                : 'No digital Doctor Parchis issued yet. Only Dr. Irfan Ullah Marwat or authorized clinical staff can issue prescriptions.'}
            </div>
          ) : (
            prescriptions.map((rx) => (
              <div key={rx.id} className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {rx.childName} — {rx.date}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {language === 'ur' ? `جاری کردہ: ${rx.doctorName}` : `Issued by ${rx.doctorName}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadPrescriptionPdf(rx, settings)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold min-h-[42px]"
                  >
                    <Download className="w-4 h-4" />
                    {language === 'ur' ? 'ڈاکٹر کی پرچی ڈاؤن لوڈ کریں (PDF)' : 'Download Doctor Parchi (PDF)'}
                  </button>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  <span className="font-semibold">Assessment:</span> {rx.assessment}
                </p>
                <div className="space-y-2">
                  {rx.medicines.map((m, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <p className="font-bold text-slate-900 dark:text-white">
                        {i + 1}. {m.name}
                      </p>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                        {m.dosage} · {m.frequency} · {m.duration}
                      </p>
                      {m.notes && <p className="text-slate-500 mt-0.5">Note: {m.notes}</p>}
                    </div>
                  ))}
                </div>
                {rx.advice && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">Advice:</span> {rx.advice}
                  </p>
                )}
                {rx.followUpDate && (
                  <p className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                    Follow-up Date: {rx.followUpDate}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="max-w-xl space-y-6">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {language === 'ur' ? 'والدین کا رابطہ اور اطلاع کی اجازت' : 'Parent Contact & Notification Consent'}
            </h2>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <label className="block text-sm space-y-1">
                <span>{language === 'ur' ? 'فون / واٹس ایپ' : 'Phone / WhatsApp'}</span>
                <input
                  value={profPhone}
                  onChange={(e) => setProfPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </label>
              <label className="block text-sm space-y-1">
                <span>{language === 'ur' ? 'گھر کا پتہ' : 'Home Address'}</span>
                <input
                  value={profAddress}
                  onChange={(e) => setProfAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </label>
              <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={profWhatsappOptIn}
                  onChange={(e) => setProfWhatsappOptIn(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  {language === 'ur'
                    ? 'میں اپائنٹمنٹ کی تصدیق اور باری کی یاددہانی کے لیے واٹس ایپ / ای میل اطلاعات کی اجازت دیتا/دیتی ہوں۔'
                    : 'I consent to receive appointment confirmations and reminders via Email/WhatsApp when clinic messaging providers are active.'}
                </span>
              </label>
              <div className="flex items-center gap-3">
                <button type="submit" className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold">
                  {language === 'ur' ? 'محفوظ کریں' : 'Save Preferences'}
                </button>
                {profSaved && <span className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">Saved!</span>}
              </div>
            </form>
          </div>

          <div className="p-6 rounded-2xl border border-rose-300 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/35 space-y-3">
            <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200">
              <Trash2 className="w-4 h-4 shrink-0" />
              <h3 className="font-display text-base font-bold">
                {language === 'ur' ? 'میرا اکاؤنٹ اور تمام ڈیٹا مستقل طور پر حذف کریں' : 'Delete My Account & All Clinic Data'}
              </h3>
            </div>
            <p className="text-xs text-rose-900/90 dark:text-rose-200/90 leading-relaxed">
              {language === 'ur'
                ? 'اس عمل سے آپ کا پروفائل، آپ کے بچوں کے تمام پروفائلز، اپائنٹمنٹس، ادائیگی کی رسیدیں اور ڈاکٹر کی پرچیاں مستقل طور پر حذف ہو جائیں گی۔ یہ عمل واپس نہیں ہو سکتا۔'
                : 'This permanently deletes your profile, all linked child profiles, appointments, payment proof records, and prescriptions owned by your account. This action cannot be undone.'}
            </p>
            <label className="block text-xs space-y-1 text-rose-900 dark:text-rose-200">
              <span>{language === 'ur' ? 'تصدیق کے لیے نیچے DELETE لکھیں:' : 'Type DELETE below to confirm:'}</span>
              <input
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
              />
            </label>
            <button
              type="button"
              disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
              onClick={() => void handleDeleteAllMyData()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-40 text-white text-xs sm:text-sm font-semibold"
            >
              {deletingAccount
                ? language === 'ur'
                  ? 'ڈیٹا حذف ہو رہا ہے...'
                  : 'Deleting all records...'
                : language === 'ur'
                  ? 'اکاؤنٹ اور ڈیٹا مستقل حذف کریں'
                  : 'Permanently Delete My Account & Data'}
            </button>
            {deleteStatusMsg && <p className="text-xs text-emerald-800 dark:text-emerald-300">{deleteStatusMsg}</p>}
          </div>
        </div>
      )}
    </div>
  );
};
