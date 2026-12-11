import type { Appointment, ClinicSettings } from '../types/clinic.ts';

export function normalizePkPhoneForWa(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length >= 10) return `92${digits.slice(1)}`;
  if (digits.startsWith('3') && digits.length === 10) return `92${digits}`;
  return digits;
}

export function isConfiguredContact(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase().includes('placeholder')) return false;
  return trimmed.replace(/[^0-9]/g, '').length >= 7;
}

export function buildClinicPhoneHref(phone: string | undefined): string | null {
  if (!isConfiguredContact(phone)) return null;
  const cleaned = (phone || '').replace(/[^0-9+]/g, '');
  return cleaned ? `tel:${cleaned}` : null;
}

export function buildClinicWhatsappHref(whatsapp: string | undefined, doctorName?: string): string | null {
  if (!isConfiguredContact(whatsapp)) return null;
  const wa = normalizePkPhoneForWa(whatsapp || '');
  if (!wa) return null;
  const text = `Assalam-o-Alaikum, I would like to inquire about an appointment${doctorName ? ` with ${doctorName}` : ''}.`;
  return `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
}

export function buildWhatsappReminderUrl(
  appt: Appointment,
  settings: ClinicSettings,
): string | null {
  const waNum = normalizePkPhoneForWa(appt.parentPhone || '');
  if (!waNum) return null;

  const message = [
    `Assalam-o-Alaikum ${appt.parentName},`,
    `Reminder for ${appt.childName}'s pediatric visit with ${settings.doctorName}:`,
    `• Turn / Queue #: #${appt.queueNumber}`,
    `• Date & Time: ${appt.appointmentDate} at ${appt.timeSlot} (PKT)`,
    `• Ref Code: ${appt.referenceCode}`,
    `• Location: ${settings.location} (${settings.landmark})`,
    `Please arrive 10 minutes before your turn. (یاددہانی: براہِ کرم اپنے نمبر سے 10 منٹ پہلے کلینک تشریف لائیں)`,
  ].join('\n');

  return `https://wa.me/${waNum}?text=${encodeURIComponent(message)}`;
}

function parseSlotTo24h(slot: string): { hour: number; minute: number } {
  const m = slot.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return { hour: 10, minute: 0 };
  let hour = Number(m[1]) % 12;
  const minute = Number(m[2]);
  if (m[3].toUpperCase() === 'PM') hour += 12;
  return { hour, minute };
}

export function buildCalendarReminderUrl(
  appt: Appointment,
  settings: ClinicSettings,
): string {
  const { hour, minute } = parseSlotTo24h(appt.timeSlot || '10:00 AM');
  const startUtc = new Date(`${appt.appointmentDate}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:00`);
  const endUtc = new Date(startUtc.getTime() + 20 * 60000);

  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');

  const title = `Clinic Turn #${appt.queueNumber} — ${appt.childName} (${settings.doctorName})`;
  const details = `Ref: ${appt.referenceCode}\nQueue #: #${appt.queueNumber}\nSlot: ${appt.appointmentDate} ${appt.timeSlot} PKT\nPayment: ${appt.paymentMethod.toUpperCase()} (${appt.paymentStatus})`;
  const location = `${settings.location}, ${settings.landmark}`;

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${fmt(startUtc)}/${fmt(endUtc)}&details=${encodeURIComponent(details)}&location=${encodeURIComponent(location)}`;
}
