import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  where,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Copy,
  Check,
  Download,
  Upload,
  Calendar,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext.tsx';
import { db } from '../lib/firebase.ts';
import { generateTimeSlotsForDate, getKarachiNow } from '../lib/clinicAvailability.ts';
import { downloadReceiptPdf } from '../lib/pdfGenerator.ts';
import { buildCalendarReminderUrl } from '../lib/reminderHelpers.ts';
import { EmergencyNoticeBanner } from '../components/EmergencyNoticeBanner.tsx';
import { buildChildSlotLockKey } from '../lib/antiSpam.ts';
import type { Appointment, ChildProfile, PaymentSubmission } from '../types/clinic.ts';

const ALLOWED_PROOF_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function compressImageFile(file: File): Promise<string> {
  if (!ALLOWED_PROOF_TYPES.has(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WEBP screenshot only.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image file must be under 5 MB.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => reject(new Error('Could not decode image.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export const BookingPage: React.FC = () => {
  const { user, signIn, settings, services, language, availability, navigate } = useClinic();
  const pkt = getKarachiNow();

  const [step, setStep] = useState(1);
  const [savedChildren, setSavedChildren] = useState<ChildProfile[]>([]);

  // Step 1: Parent info
  const [parentName, setParentName] = useState(user?.displayName ?? '');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState(user?.email ?? '');
  const [relationship, setRelationship] = useState('Mother / Father');

  // Step 2: Child info
  const [selectedChildId, setSelectedChildId] = useState('new');
  const [childName, setChildName] = useState('');
  const [childDob, setChildDob] = useState('');
  const [childGender, setChildGender] = useState<'male' | 'female' | 'unspecified'>('unspecified');
  const [patientType, setPatientType] = useState<'new' | 'existing'>('new');

  // Step 3: Appointment info
  const publishedServices = services.filter((s) => s.published);
  const [serviceId, setServiceId] = useState(publishedServices[0]?.id ?? '');
  const [appointmentDate, setAppointmentDate] = useState(pkt.dateStr);
  const [takenSlots, setTakenSlots] = useState<string[]>([]);
  const [dayQueueCount, setDayQueueCount] = useState(0);
  const [timeSlot, setTimeSlot] = useState('');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');

  // Step 4: Payment
  const enabledPayments = settings.paymentMethods.filter((m) => m.enabled);
  const [paymentMethod, setPaymentMethod] = useState(enabledPayments[0]?.method ?? 'cash');
  const [transactionId, setTransactionId] = useState('');
  const [transactionDate, setTransactionDate] = useState(pkt.dateStr);
  const [proofDataUrl, setProofDataUrl] = useState('');
  const [proofError, setProofError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);
  const [confirmedPayment, setConfirmedPayment] = useState<PaymentSubmission | undefined>(undefined);

  useEffect(() => {
    if (user) {
      if (!parentName) setParentName(user.displayName ?? '');
      if (!parentEmail) setParentEmail(user.email ?? '');
      void (async () => {
        try {
          const snap = await getDocs(
            query(collection(db, 'children'), where('parentUid', '==', user.uid), limit(20)),
          );
          setSavedChildren(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChildProfile, 'id'>) })),
          );
        } catch {
          // Ignore if no children yet
        }
      })();
    }
  }, [user]);

  useEffect(() => {
    if (!appointmentDate) return;
    void (async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'appointmentSlots'),
            where('appointmentDate', '==', appointmentDate),
            limit(60),
          ),
        );
        const booked = snap.docs.map((d) => String(d.data().timeSlot));
        setTakenSlots(booked);
        setDayQueueCount(booked.length);
      } catch {
        setTakenSlots([]);
      }
    })();
  }, [appointmentDate]);

  const allSlots = useMemo(
    () => generateTimeSlotsForDate(appointmentDate, settings),
    [appointmentDate, settings],
  );
  const availableSlots = useMemo(
    () => allSlots.filter((s) => !takenSlots.includes(s)),
    [allSlots, takenSlots],
  );

  useEffect(() => {
    if (availableSlots.length > 0 && !availableSlots.includes(timeSlot)) {
      setTimeSlot(availableSlots[0]);
    } else if (availableSlots.length === 0) {
      setTimeSlot('');
    }
  }, [availableSlots, timeSlot]);

  const selectedService = publishedServices.find((s) => s.id === serviceId) ?? publishedServices[0];
  const activePaymentCfg =
    settings.paymentMethods.find((m) => m.method === paymentMethod) ?? settings.paymentMethods[0];

  const handleSelectSavedChild = (cid: string) => {
    setSelectedChildId(cid);
    if (cid === 'new') {
      setPatientType('new');
      setChildName('');
      setChildDob('');
      return;
    }
    const found = savedChildren.find((c) => c.id === cid);
    if (found) {
      setChildName(found.fullName);
      setChildDob(found.dob);
      setChildGender(found.gender);
      setPatientType('existing');
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofError(null);
    try {
      const compressed = await compressImageFile(file);
      setProofDataUrl(compressed);
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const copyField = async (k: string, v: string) => {
    try {
      await navigator.clipboard.writeText(v);
      setCopiedKey(k);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      setSubmitError('Clipboard copy unavailable on this browser. Please copy manually.');
    }
  };

  const handleConfirmBooking = async () => {
    if (!user) return;
    if (!parentName.trim() || !parentPhone.trim() || !childName.trim() || !appointmentDate || !timeSlot) {
      setSubmitError('Please complete all required parent, child, date, and slot fields.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    const sanitizeSlot = timeSlot.replace(/[^a-zA-Z0-9]/g, '');
    const slotKey = `${appointmentDate}_${sanitizeSlot}`;
    const childLockKey = buildChildSlotLockKey(user.uid, childName.trim(), appointmentDate, timeSlot);
    const apptRefDoc = doc(collection(db, 'appointments'));
    const paymentDoc = doc(collection(db, 'payments'));
    const slotDoc = doc(db, 'appointmentSlots', slotKey);
    const childLockDoc = doc(db, 'childBookingLocks', childLockKey);
    const now = new Date().toISOString();
    const referenceCode = `CLN-${appointmentDate.replace(/-/g, '')}-${apptRefDoc.id.slice(0, 4).toUpperCase()}`;
    const queueNumber = dayQueueCount + 1;
    const hasProof = Boolean(activePaymentCfg?.requiresProof && (proofDataUrl || transactionId.trim()));
    const initialPayStatus = hasProof ? 'proof_uploaded' : 'pending';

    const newAppt: Appointment = {
      id: apptRefDoc.id,
      referenceCode,
      parentUid: user.uid,
      parentName: parentName.trim(),
      parentPhone: parentPhone.trim(),
      parentEmail: parentEmail.trim() || user.email || '',
      relationship,
      childId: selectedChildId !== 'new' ? selectedChildId : '',
      childName: childName.trim(),
      childDob: childDob || '',
      childGender,
      patientType,
      serviceId: selectedService?.id || 'general-pediatric-consultation',
      serviceTitle: selectedService?.title || 'Pediatric Consultation',
      appointmentDate,
      timeSlot,
      reason: reason.trim(),
      notes: notes.trim(),
      feeAmount: settings.consultationFeeAmount || 0,
      paymentMethod,
      paymentStatus: initialPayStatus,
      status: 'pending',
      queueNumber,
      createdAt: now,
      updatedAt: now,
    };

    const newPayment: PaymentSubmission = {
      id: paymentDoc.id,
      appointmentId: apptRefDoc.id,
      appointmentRef: referenceCode,
      parentUid: user.uid,
      parentName: parentName.trim(),
      childName: childName.trim(),
      method: paymentMethod,
      amount: settings.consultationFeeAmount || 0,
      transactionId: transactionId.trim(),
      transactionDate,
      proofImageData: proofDataUrl,
      status: initialPayStatus,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await runTransaction(db, async (tx) => {
        const [existingSlot, existingChildLock] = await Promise.all([
          tx.get(slotDoc),
          tx.get(childLockDoc),
        ]);
        if (existingSlot.exists()) {
          throw new Error('SLOT_TAKEN');
        }
        if (existingChildLock.exists()) {
          throw new Error('CHILD_ALREADY_BOOKED');
        }
        const { id: _aid, ...apptPayload } = newAppt;
        const { id: _pid, ...payPayload } = newPayment;

        tx.set(slotDoc, {
          slotKey,
          appointmentDate,
          timeSlot,
          appointmentId: apptRefDoc.id,
          parentUid: user.uid,
          createdAt: now,
        });
        tx.set(childLockDoc, {
          lockKey: childLockKey,
          parentUid: user.uid,
          appointmentId: apptRefDoc.id,
          appointmentDate,
          timeSlot,
          createdAt: now,
        });
        tx.set(apptRefDoc, apptPayload);
        tx.set(paymentDoc, payPayload);

        if (selectedChildId === 'new') {
          const childDoc = doc(collection(db, 'children'));
          tx.set(childDoc, {
            parentUid: user.uid,
            fullName: childName.trim(),
            dob: childDob || pkt.dateStr,
            gender: childGender,
            allergies: '',
            medicalHistory: '',
            createdAt: now,
            updatedAt: now,
          });
        }
      });

      // Best-effort booking confirmation email (gracefully skipped on static hosting or unconfigured SMTP)
      if (newAppt.parentEmail) {
        void (async () => {
          try {
            const idToken = await user.getIdToken();
            await fetch('/api/emails/booking', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({
                toEmail: newAppt.parentEmail,
                parentName: newAppt.parentName,
                childName: newAppt.childName,
                appointmentDate: newAppt.appointmentDate,
                timeSlot: newAppt.timeSlot,
                queueNumber: newAppt.queueNumber,
                referenceCode: newAppt.referenceCode,
                doctorName: settings.doctorName,
                clinicAddress: settings.exactAddress,
                clinicPhone: settings.phone,
                clinicWhatsapp: settings.whatsapp,
                kind: 'confirmation',
              }),
            });
          } catch {
            // Static host or SMTP not configured yet — booking remains saved in Firestore
          }
        })();
      }

      setConfirmedAppt(newAppt);
      setConfirmedPayment(newPayment);
      setStep(5);
    } catch (err) {
      if (err instanceof Error && err.message === 'SLOT_TAKEN') {
        setSubmitError('That time slot was just booked by another parent. Please select another available slot.');
        setStep(3);
      } else if (err instanceof Error && err.message === 'CHILD_ALREADY_BOOKED') {
        setSubmitError('This child already has a pending booking for that slot.');
        setStep(3);
      } else {
        setSubmitError(err instanceof Error ? err.message : 'Booking could not be saved. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {language === 'ur' ? 'آن لائن اپائنٹمنٹ بکنگ' : 'Book Pediatric Appointment'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {settings.doctorName} · {settings.exactAddress}
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
          <span className="font-semibold text-teal-800 dark:text-teal-300">
            {language === 'ur' ? availability.labelUr : availability.labelEn}
          </span>
        </div>
      </div>

      <EmergencyNoticeBanner compact />

      <div className="p-4 rounded-2xl border border-teal-200/80 dark:border-teal-900 bg-[#A8DADC]/20 dark:bg-slate-900 text-xs sm:text-sm text-slate-700 dark:text-slate-200 flex flex-wrap gap-x-5 gap-y-1.5">
        <span><strong>{language === 'ur' ? 'اوقات:' : 'Timings:'}</strong> {settings.availabilityNote}</span>
        <span><strong>{language === 'ur' ? 'فیس:' : 'Fee:'}</strong> {settings.consultationFeeLabel} · {settings.followUpFeeLabel}</span>
        <span><strong>{language === 'ur' ? 'اصول:' : 'Policy:'}</strong> {language === 'ur' ? 'صرف 1 تیماردار' : '1 attendant only inside consultation room'}</span>
      </div>

      {/* Step Indicator */}
      <div className="flex sm:grid sm:grid-cols-5 gap-2 overflow-x-auto pb-1 text-xs font-medium">
        {[
          { n: 1, label: language === 'ur' ? '1. والدین' : '1. Parent' },
          { n: 2, label: language === 'ur' ? '2. بچہ' : '2. Child' },
          { n: 3, label: language === 'ur' ? '3. وقت' : '3. Slot' },
          { n: 4, label: language === 'ur' ? '4. فیس' : '4. Payment' },
          { n: 5, label: language === 'ur' ? '5. تصدیق' : '5. Confirmed' },
        ].map((item) => (
          <div
            key={item.n}
            className={`shrink-0 min-w-[92px] sm:min-w-0 px-3 py-2.5 rounded-xl text-center border ${
              step === item.n
                ? 'bg-teal-700 text-white border-teal-700'
                : step > item.n
                  ? 'bg-[#B8E6C1]/40 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800'
                  : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-800'
            }`}
          >
            <span className="whitespace-nowrap block">{item.label}</span>
          </div>
        ))}
      </div>

      {!user && (
        <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#A8DADC]/25 dark:bg-slate-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Sign in with Google to protect your child’s booking & records
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Authentication isolates your appointments, queue numbers, receipts, and medical records strictly to your Parent Portal.
            </p>
          </div>
          <button
            type="button"
            onClick={signIn}
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold whitespace-nowrap shrink-0"
          >
            Sign in with Google
          </button>
        </div>
      )}

      {submitError && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200">
          {submitError}
        </div>
      )}

      {/* Step 1: Parent Info */}
      {step === 1 && (
        <div className="p-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Step 1: Parent / Guardian Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Full Name *</span>
              <input
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="Parent or guardian name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Phone / WhatsApp *</span>
              <input
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Email (Optional)</span>
              <input
                type="email"
                value={parentEmail}
                onChange={(e) => setParentEmail(e.target.value)}
                placeholder="parent@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Relationship with Child</span>
              <select
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="Mother / Father">Mother / Father</option>
                <option value="Guardian">Legal Guardian</option>
                <option value="Grandparent">Grandparent</option>
              </select>
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={!parentName.trim() || !parentPhone.trim()}
              onClick={() => setStep(2)}
              className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold"
            >
              Continue to Child Info
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Child Info */}
      {step === 2 && (
        <div className="p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Step 2: Child Information
          </h2>

          {savedChildren.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-500">Select Saved Child or Register New:</span>
              <div className="flex flex-wrap gap-2">
                {savedChildren.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectSavedChild(c.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
                      selectedChildId === c.id
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {c.fullName} ({c.dob})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => handleSelectSavedChild('new')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${
                    selectedChildId === 'new'
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  + New Child
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Child Full Name *</span>
              <input
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="Child's full name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Date of Birth *</span>
              <input
                type="date"
                max={pkt.dateStr}
                value={childDob}
                onChange={(e) => setChildDob(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Gender (Clinical Reference)</span>
              <select
                value={childGender}
                onChange={(e) => setChildGender(e.target.value as 'male' | 'female' | 'unspecified')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="unspecified">Prefer not to specify</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Patient Visit Type</span>
              <select
                value={patientType}
                onChange={(e) => setPatientType(e.target.value as 'new' | 'existing')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                <option value="new">New Patient</option>
                <option value="existing">Existing / Follow-up Patient</option>
              </select>
            </label>
          </div>
          <div className="flex justify-between">
            <button type="button" onClick={() => setStep(1)} className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium">
              Back
            </button>
            <button
              type="button"
              disabled={!childName.trim() || !childDob}
              onClick={() => setStep(3)}
              className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold"
            >
              Choose Date & Time Slot
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Service & Available Time Slot */}
      {step === 3 && (
        <div className="p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Step 3: Select Service & Available Time Slot
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Pediatric Service</span>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              >
                {publishedServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {language === 'ur' ? s.titleUr : s.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> Appointment Date
              </span>
              <input
                type="date"
                min={pkt.dateStr}
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-teal-700" />
              Available Slots for {appointmentDate} ({availableSlots.length} open)
            </p>
            {availableSlots.length === 0 ? (
              <p className="text-sm text-amber-700 dark:text-amber-300 bg-[#FFE5A0]/35 p-4 rounded-xl">
                No open slots on this date (clinic closed, holiday, or fully booked). Please pick another date.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {availableSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTimeSlot(slot)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-mono tabular-nums border transition-colors ${
                      timeSlot === slot
                        ? 'bg-teal-700 text-white border-teal-700 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-600'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Reason for Visit</span>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Fever since 2 days, routine checkup, vaccine..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Optional Notes</span>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Allergies or special notes for doctor"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </label>
          </div>

          <div className="flex justify-between">
            <button type="button" onClick={() => setStep(2)} className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium">
              Back
            </button>
            <button
              type="button"
              disabled={!timeSlot}
              onClick={() => setStep(4)}
              className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold"
            >
              Review Fee & Payment
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Fee Summary & Payment */}
      {step === 4 && (
        <div className="p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-6">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Step 4: Consultation Fee Summary & Payment Method
          </h2>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm space-y-2">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">Patient & Service</span>
              <span className="font-semibold text-slate-900 dark:text-white text-right">{childName} · {selectedService?.title}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">Date & Slot</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-white">{appointmentDate} · {timeSlot}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t border-slate-200 dark:border-slate-700 pt-2">
              <span className="font-semibold text-slate-900 dark:text-white">Consultation Fee</span>
              <span className="font-bold text-teal-800 dark:text-teal-300 tabular-nums">
                {settings.consultationFeeAmount > 0 ? `PKR ${settings.consultationFeeAmount}` : settings.consultationFeeLabel}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Select Payment Channel:</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {enabledPayments.map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.method)}
                  className={`p-3 rounded-xl border text-xs font-semibold text-left ${
                    paymentMethod === pm.method
                      ? 'border-teal-700 bg-[#A8DADC]/25 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {language === 'ur' ? pm.labelUr : pm.label}
                </button>
              ))}
            </div>
          </div>

          {activePaymentCfg && !activePaymentCfg.requiresProof && (
            <div className="p-5 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-[#B8E6C1]/25 dark:bg-emerald-950/30 space-y-1.5 text-sm">
              <p className="font-bold text-emerald-900 dark:text-emerald-200">
                {language === 'ur'
                  ? 'ابھی اپنا نمبر بک کریں — فیس کلینک آ کر نقد ادا کریں'
                  : 'Reserve Your Turn Now — Pay Cash at Clinic Desk'}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                {language === 'ur'
                  ? 'آن لائن ایڈوانس ادائیگی کی ضرورت نہیں۔ نیچے تصدیق کرتے ہی آپ کو اپنا نمبر، تاریخ اور وقت مل جائے گا۔ کلینک پہنچ کر استقبالیہ پر فیس ادا کریں۔'
                  : 'No online advance payment required. Confirm below to receive your Queue/Turn Number, Date, and Time Slot immediately, then pay in cash upon arrival at the reception desk.'}
              </p>
            </div>
          )}

          {activePaymentCfg && activePaymentCfg.requiresProof && (
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#FFE5A0]/18 dark:bg-slate-950 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 text-sm">
                  <p className="font-bold text-slate-900 dark:text-white">{activePaymentCfg.label} Details</p>
                  <div className="flex items-center gap-2">
                    <span>Title: {activePaymentCfg.accountTitle}</span>
                    <button type="button" onClick={() => void copyField('t', activePaymentCfg.accountTitle)} className="text-xs text-teal-700">
                      {copiedKey === 't' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums">Account: {activePaymentCfg.accountNumber}</span>
                    <button type="button" onClick={() => void copyField('n', activePaymentCfg.accountNumber)} className="text-xs text-teal-700">
                      {copiedKey === 'n' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  {activePaymentCfg.iban && (
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums">IBAN: {activePaymentCfg.iban}</span>
                      <button type="button" onClick={() => void copyField('i', activePaymentCfg.iban!)} className="text-xs text-teal-700">
                        {copiedKey === 'i' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">{activePaymentCfg.instructions}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="text-xs space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Transaction ID / TID (Optional now, or upload later)</span>
                  <input
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="e.g., TID-94820194"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Payment Date</span>
                  <input
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4 text-teal-700" />
                  <span>{proofDataUrl ? 'Replace Payment Screenshot' : 'Upload Payment Proof Screenshot'}</span>
                  <input type="file" accept="image/*" onChange={handleProofUpload} className="hidden" />
                </label>
                {proofError && <p className="text-xs text-rose-600">{proofError}</p>}
                {proofDataUrl && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    Screenshot attached (status will be Proof Uploaded — requires clinic staff verification).
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
            <button type="button" onClick={() => setStep(3)} className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-center">
              Back
            </button>
            {!user ? (
              <button
                type="button"
                onClick={signIn}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-teal-700 text-white text-sm font-semibold"
              >
                <ShieldCheck className="w-4 h-4" />
                Sign in with Google to Confirm Booking
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmBooking()}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {submitting ? 'Confirming Slot...' : 'Confirm & Generate Queue #'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Step 5: Confirmation */}
      {step === 5 && confirmedAppt && (
        <div className="p-5 sm:p-8 rounded-3xl border border-emerald-300 dark:border-emerald-800 bg-[#B8E6C1]/25 dark:bg-slate-900 space-y-6">
          <div className="flex items-center gap-3 text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-7 h-7" />
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Appointment Reserved!
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Saved securely in your Parent Portal. Email/WhatsApp automated alerts activate once external provider keys are configured.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-white dark:bg-slate-950 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 text-sm">
            <div>
              <span className="text-xs text-slate-500 block">Appointment ID</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">{confirmedAppt.referenceCode}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Assigned Queue / Turn</span>
              <span className="font-mono text-xl font-bold text-teal-700 dark:text-teal-300 tabular-nums">#{confirmedAppt.queueNumber}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Date & Time (PKT)</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {confirmedAppt.appointmentDate} · {confirmedAppt.timeSlot}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Payment Mode & Status</span>
              <span className="font-semibold text-slate-900 dark:text-white uppercase text-xs">
                {confirmedAppt.paymentMethod.replace('_', ' ')} · {confirmedAppt.paymentStatus.replace('_', ' ')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => downloadReceiptPdf(confirmedAppt, confirmedPayment, settings)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold"
            >
              <Download className="w-4 h-4" />
              {language === 'ur' ? 'نمبر سلپ / رسید ڈاؤن لوڈ (PDF)' : 'Download Turn Slip / Receipt (PDF)'}
            </button>
            <a
              href={buildCalendarReminderUrl(confirmedAppt, settings)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-teal-700 text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-900 text-sm font-semibold"
            >
              <Calendar className="w-4 h-4" />
              {language === 'ur' ? 'فون پر یاددہانی الارم لگائیں' : 'Set 1–2h Phone Reminder (Calendar)'}
            </a>
            <button
              type="button"
              onClick={() => navigate('portal')}
              className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm font-semibold"
            >
              Open Parent Portal
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
