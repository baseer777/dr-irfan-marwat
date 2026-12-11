import { useRef, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase.ts';

export function useSpamGuard(minSeconds = 2.5) {
  const [honeypot, setHoneypot] = useState('');
  const mountedAtRef = useRef<number>(Date.now());

  const resetTimer = () => {
    mountedAtRef.current = Date.now();
    setHoneypot('');
  };

  const validateHuman = (language: 'en' | 'ur' = 'en'): { ok: boolean; error?: string } => {
    if (honeypot.trim().length > 0) {
      return {
        ok: false,
        error:
          language === 'ur'
            ? 'غیر معمولی سرگرمی کی وجہ سے فارم بلاک کیا گیا۔'
            : 'Submission blocked by spam protection.',
      };
    }
    const elapsedSec = (Date.now() - mountedAtRef.current) / 1000;
    if (elapsedSec < minSeconds) {
      return {
        ok: false,
        error:
          language === 'ur'
            ? 'براہِ کرم فارم جمع کرانے سے پہلے چند سیکنڈ انتظار کریں۔'
            : 'Please wait a couple of seconds before submitting the form.',
      };
    }
    return { ok: true };
  };

  return { honeypot, setHoneypot, validateHuman, resetTimer };
}

export async function touchContactThrottle(uid: string): Promise<void> {
  await setDoc(doc(db, 'contactThrottles', uid), {
    uid,
    lastSentAt: serverTimestamp(),
  });
}

export function buildChildSlotLockKey(
  parentUid: string,
  childName: string,
  appointmentDate: string,
  timeSlot: string,
): string {
  const cleanChild = childName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 28) || 'child';
  const cleanSlot = timeSlot.replace(/[^a-zA-Z0-9]/g, '');
  const cleanUid = parentUid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 28);
  return `${cleanUid}_${cleanChild}_${appointmentDate}_${cleanSlot}`;
}
