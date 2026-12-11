import type { ClinicSettings, WeeklyScheduleItem } from '../types/clinic.ts';

export interface LiveAvailabilityResult {
  status: 'open' | 'closed' | 'on_leave' | 'temporarily_closed';
  labelEn: string;
  labelUr: string;
  detailEn: string;
  detailUr: string;
  karachiTimeFormatted: string;
}

function parseMinutes(hhmm: string): number {
  if (!hhmm || !hhmm.includes(':')) return -1;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function formatTime12h(hhmm: string): string {
  const mins = parseMinutes(hhmm);
  if (mins < 0) return '';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatDayScheduleLabel(day: WeeklyScheduleItem, lang: 'en' | 'ur' = 'en'): string {
  if (!day.isOpen) return lang === 'ur' ? 'بند' : 'Closed';
  const mStart = parseMinutes(day.morningStart);
  const mEnd = parseMinutes(day.morningEnd);
  const eStart = parseMinutes(day.eveningStart);
  const eEnd = parseMinutes(day.eveningEnd);
  const hasMorning = mStart >= 0 && mEnd > mStart;
  const hasEvening = eStart >= 0 && eEnd > eStart;

  if (hasMorning && hasEvening) {
    return `${formatTime12h(day.morningStart)} – ${formatTime12h(day.morningEnd)} · ${formatTime12h(day.eveningStart)} – ${formatTime12h(day.eveningEnd)}`;
  }
  if (hasMorning) {
    return `${formatTime12h(day.morningStart)} – ${formatTime12h(day.morningEnd)}`;
  }
  if (hasEvening) {
    return `${formatTime12h(day.eveningStart)} – ${formatTime12h(day.eveningEnd)}`;
  }
  return lang === 'ur' ? 'بند' : 'Closed';
}

export function getKarachiNow(): {
  dateStr: string;
  dayIndex: number;
  minutesSinceMidnight: number;
  timeFormatted: string;
} {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  });
  const parts = fmt.formatToParts(now);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const hour = Number(map.hour ?? 0) % 24;
  const minute = Number(map.minute ?? 0);
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    dayIndex: weekdayMap[map.weekday ?? 'Mon'] ?? 1,
    minutesSinceMidnight: hour * 60 + minute,
    timeFormatted: `${h12}:${String(minute).padStart(2, '0')} ${period} PKT`,
  };
}

export function calculateClinicAvailability(settings: ClinicSettings): LiveAvailabilityResult {
  const pkt = getKarachiNow();

  if (settings.availabilityOverride === 'on_leave') {
    return {
      status: 'on_leave',
      labelEn: 'Doctor On Leave',
      labelUr: 'ڈاکٹر چھٹی پر ہیں',
      detailEn: settings.availabilityNote || 'Online booking remains open for upcoming dates.',
      detailUr: 'آئندہ دنوں کے لیے آن لائن اپائنٹمنٹ بکنگ کھلی ہے۔',
      karachiTimeFormatted: pkt.timeFormatted,
    };
  }

  if (settings.availabilityOverride === 'temporarily_closed') {
    return {
      status: 'temporarily_closed',
      labelEn: 'Temporarily Closed',
      labelUr: 'عارضی طور پر بند',
      detailEn: settings.availabilityNote || 'Clinic is temporarily closed right now.',
      detailUr: 'کلینک اس وقت عارضی طور پر بند ہے۔',
      karachiTimeFormatted: pkt.timeFormatted,
    };
  }

  if (settings.availabilityOverride === 'open') {
    return {
      status: 'open',
      labelEn: 'Open Now',
      labelUr: 'کلینک کھلا ہے',
      detailEn: settings.availabilityNote || 'Accepting scheduled visits at Gilani Market, D.I. Khan.',
      detailUr: 'گیلانی مارکیٹ، ڈی آئی خان کلینک میں معائنہ جاری ہے۔',
      karachiTimeFormatted: pkt.timeFormatted,
    };
  }

  if (settings.availabilityOverride === 'closed') {
    return {
      status: 'closed',
      labelEn: 'Closed Right Now',
      labelUr: 'اس وقت بند ہے',
      detailEn: settings.availabilityNote || 'You may still book an upcoming appointment slot online.',
      detailUr: 'آپ آئندہ دنوں کے لیے آن لائن وقت بک کر سکتے ہیں۔',
      karachiTimeFormatted: pkt.timeFormatted,
    };
  }

  if (settings.holidays?.includes(pkt.dateStr)) {
    return {
      status: 'closed',
      labelEn: 'Closed Today (Holiday)',
      labelUr: 'آج تعطیل ہے',
      detailEn: 'Clinic is closed for a scheduled holiday today.',
      detailUr: 'آج مقررہ تعطیل کی وجہ سے کلینک بند ہے۔',
      karachiTimeFormatted: pkt.timeFormatted,
    };
  }

  const todaySched: WeeklyScheduleItem | undefined = settings.weeklySchedule?.find(
    (s) => s.dayIndex === pkt.dayIndex,
  );

  if (!todaySched || !todaySched.isOpen) {
    return {
      status: 'closed',
      labelEn: 'Closed Today',
      labelUr: 'آج کلینک بند ہے',
      detailEn: 'Check weekly timings or book a slot for the next open day.',
      detailUr: 'ہفتہ وار اوقات دیکھیں یا اگلے کھلے دن کے لیے بکنگ کریں۔',
      karachiTimeFormatted: pkt.timeFormatted,
    };
  }

  const mStart = parseMinutes(todaySched.morningStart);
  const mEnd = parseMinutes(todaySched.morningEnd);
  const eStart = parseMinutes(todaySched.eveningStart);
  const eEnd = parseMinutes(todaySched.eveningEnd);
  const hasMorning = mStart >= 0 && mEnd > mStart;
  const hasEvening = eStart >= 0 && eEnd > eStart;
  const cur = pkt.minutesSinceMidnight;

  const mStartLabel = formatTime12h(todaySched.morningStart);
  const mEndLabel = formatTime12h(todaySched.morningEnd);
  const eStartLabel = formatTime12h(todaySched.eveningStart);
  const eEndLabel = formatTime12h(todaySched.eveningEnd);

  if (hasMorning && cur >= mStart && cur < mEnd) {
    return {
      status: 'open',
      labelEn: hasEvening ? 'Open Now (Morning Shift)' : 'Open Now',
      labelUr: hasEvening ? 'کلینک کھلا ہے (صبح کی شفٹ)' : 'کلینک کھلا ہے',
      detailEn: hasEvening
        ? `Open until ${mEndLabel} · Evening ${eStartLabel} – ${eEndLabel}`
        : `Open today ${mStartLabel} – ${mEndLabel} (15–20 min checkups)`,
      detailUr: hasEvening
        ? `صبح ${mEndLabel} تک کھلا ہے · شام ${eStartLabel} تا ${eEndLabel}`
        : `آج ${mStartLabel} تا ${mEndLabel} کھلا ہے (15–20 منٹ معائنہ)`,
      karachiTimeFormatted: pkt.timeFormatted,
    };
  }

  if (hasEvening && cur >= eStart && cur < eEnd) {
    return {
      status: 'open',
      labelEn: 'Open Now (Evening Shift)',
      labelUr: 'کلینک کھلا ہے (شام کی شفٹ)',
      detailEn: `Closes at ${eEndLabel} PKT`,
      detailUr: `${eEndLabel} بجے بند ہوگا`,
      karachiTimeFormatted: pkt.timeFormatted,
    };
  }

  if (hasMorning && cur < mStart) {
    return {
      status: 'closed',
      labelEn: `Opens At ${mStartLabel}`,
      labelUr: `${mStartLabel} پر کھلے گا`,
      detailEn: hasEvening
        ? `Today's hours: ${mStartLabel} – ${mEndLabel} & ${eStartLabel} – ${eEndLabel}`
        : `Today's hours: ${mStartLabel} – ${mEndLabel} (Daily Mon–Sun)`,
      detailUr: hasEvening
        ? `آج کے اوقات: ${mStartLabel} – ${mEndLabel} اور ${eStartLabel} – ${eEndLabel}`
        : `آج کے اوقات: ${mStartLabel} تا ${mEndLabel} (روزانہ پیر تا اتوار)`,
      karachiTimeFormatted: pkt.timeFormatted,
    };
  }

  if (hasMorning && hasEvening && cur >= mEnd && cur < eStart) {
    return {
      status: 'closed',
      labelEn: `Evening Opens At ${eStartLabel}`,
      labelUr: `شام کی شفٹ ${eStartLabel} پر کھلے گی`,
      detailEn: `Evening consultation hours: ${eStartLabel} – ${eEndLabel} PKT`,
      detailUr: `شام کے اوقات: ${eStartLabel} تا ${eEndLabel}`,
      karachiTimeFormatted: pkt.timeFormatted,
    };
  }

  return {
    status: 'closed',
    labelEn: 'Closed For Today',
    labelUr: 'آج کے اوقات مکمل ہو گئے',
    detailEn: hasMorning
      ? `Reopens tomorrow at ${mStartLabel} (Daily ${mStartLabel} – ${mEndLabel})`
      : `Book online for tomorrow${settings.phone ? ` or call ${settings.phone}` : ''}.`,
    detailUr: hasMorning
      ? `کل صبح ${mStartLabel} پر دوبارہ کھلے گا (روزانہ ${mStartLabel} تا ${mEndLabel})`
      : 'کل کے لیے آن لائن وقت بک کریں۔',
    karachiTimeFormatted: pkt.timeFormatted,
  };
}

export function generateTimeSlotsForDate(
  dateStr: string,
  settings: ClinicSettings,
): string[] {
  if (!dateStr) return [];
  if (settings.holidays?.includes(dateStr)) return [];
  const d = new Date(`${dateStr}T12:00:00`);
  const dayIndex = d.getDay();
  const sched = settings.weeklySchedule?.find((s) => s.dayIndex === dayIndex);
  if (!sched || !sched.isOpen) return [];

  const duration = Math.max(10, Math.min(60, sched.slotDurationMin || 20));
  const slots: string[] = [];

  const addRange = (startStr: string, endStr: string) => {
    let cur = parseMinutes(startStr);
    const end = parseMinutes(endStr);
    if (cur < 0 || end <= cur) return;
    while (cur + duration <= end) {
      const h = Math.floor(cur / 60);
      const m = cur % 60;
      const period = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      slots.push(`${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`);
      cur += duration;
    }
  };

  addRange(sched.morningStart, sched.morningEnd);
  addRange(sched.eveningStart, sched.eveningEnd);
  return slots;
}
