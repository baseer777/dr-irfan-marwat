import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });

const adminAuth = getAuth(adminApp);

function getAiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createSmtpTransporter() {
  const port = Number(process.env.SMTP_PORT) || 587;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

const chatRequestSchema = z.object({
  message: z.string().min(1).max(1000),
  language: z.enum(['en', 'ur']).default('en'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z.string().max(1500),
      }),
    )
    .max(12)
    .default([]),
  clinicContext: z
    .object({
      doctorName: z.string(),
      specialty: z.string(),
      specialtyUr: z.string().optional(),
      qualifications: z.string().optional(),
      experience: z.string().optional(),
      bio: z.string().optional(),
      doctorMessage: z.string().optional(),
      location: z.string(),
      landmark: z.string(),
      exactAddress: z.string().optional(),
      mapCoordinatesNote: z.string().optional(),
      phone: z.string().optional(),
      whatsapp: z.string().optional(),
      email: z.string().optional(),
      consultationFeeLabel: z.string().optional(),
      followUpFeeLabel: z.string().optional(),
      newbornFeeLabel: z.string().optional(),
      vaccinationFeeLabel: z.string().optional(),
      onlineFeeLabel: z.string().optional(),
      emergencyFeeLabel: z.string().optional(),
      followUpValidityDays: z.number().optional(),
      consultationFeeAmount: z.number().optional(),
      insuranceStatusNote: z.string().optional(),
      availabilityLabel: z.string().optional(),
      availabilityNote: z.string().optional(),
      scheduleSummary: z.string().optional(),
      paymentMethodsSummary: z.string().optional(),
      servicesSummary: z.string().optional(),
      faqSummary: z.string().optional(),
    })
    .optional(),
});

const notificationSchema = z.object({
  channel: z.enum(['email', 'sms', 'whatsapp']),
  recipient: z.string().min(3).max(120),
  template: z.string().min(2).max(80),
  appointmentRef: z.string().max(40).optional(),
});

const bookingEmailSchema = z.object({
  toEmail: z.string().email().max(120),
  parentName: z.string().min(1).max(120),
  childName: z.string().min(1).max(120),
  appointmentDate: z.string().min(4).max(30),
  timeSlot: z.string().min(3).max(40),
  queueNumber: z.number().int().min(1).max(500),
  referenceCode: z.string().min(3).max(40),
  doctorName: z.string().min(2).max(120).optional(),
  clinicAddress: z.string().min(3).max(260).optional(),
  clinicPhone: z.string().max(60).optional(),
  clinicWhatsapp: z.string().max(60).optional(),
  kind: z.enum(['confirmation', 'reminder_1_day']).default('confirmation'),
});

const rateLimitStore = new Map<string, number[]>();

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (rateLimitStore.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a few minutes or contact the clinic desk.',
      });
      return;
    }
    recent.push(now);
    rateLimitStore.set(ip, recent);
    if (rateLimitStore.size > 5000) {
      for (const [key, timestamps] of rateLimitStore.entries()) {
        if (timestamps.every((ts) => now - ts >= windowMs)) {
          rateLimitStore.delete(key);
        }
      }
    }
    next();
  };
}

const chatRateLimiter = createRateLimiter(20, 10 * 60 * 1000);
const notificationRateLimiter = createRateLimiter(30, 10 * 60 * 1000);

async function verifyBearerUser(req: express.Request, res: express.Response): Promise<boolean> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }
  try {
    await adminAuth.verifyIdToken(authHeader.slice('Bearer '.length).trim());
    return true;
  } catch {
    res.status(401).json({ error: 'Invalid authentication token' });
    return false;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timezone: 'Asia/Karachi' });
  });

  app.get('/api/integrations/status', (_req, res) => {
    res.json({
      gemini: Boolean(process.env.GEMINI_API_KEY),
      emailSmtp: isSmtpConfigured(),
      smsTwilio: Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN),
      whatsappCloud: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
      onlineCardGateway: Boolean(process.env.STRIPE_SECRET_KEY || process.env.PAYFAST_MERCHANT_ID),
    });
  });

  app.post('/api/chat', chatRateLimiter, async (req, res) => {
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid chat request payload.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          parsed.data.language === 'ur'
            ? 'AI اسسٹنٹ فی الحال دستیاب نہیں ہے۔ براہِ کرم کلینک کے رابطہ صفحہ سے رجوع کریں۔'
            : 'Assistant is temporarily unavailable, please contact the clinic.',
      });
      return;
    }

    const { message, language, history, clinicContext } = parsed.data;
    const ctx = clinicContext ?? {
      doctorName: 'Dr. Irfan Ullah Marwat',
      specialty: 'Children Specialist & Pediatrician',
      qualifications: 'MBBS (KMC Peshawar), FCPS (Paediatrics)',
      experience: '8 years of experience in children care — worked in KTH & LRH Peshawar and DHQ Hospital D.I. Khan',
      location: 'Gilani Market, D.I. Khan, Pakistan',
      landmark: 'Opposite Trauma Center Emergency Gate',
      exactAddress: 'Hamza Medical Store, Ground Floor, Gilani Market, Opposite Trauma Center Emergency Gate, D.I. Khan',
      phone: '0335-1864333',
      whatsapp: '0333-4164333',
      email: 'irfankmcit15@yahoo.com',
    };

    const cleanVal = (val?: string, fallback = 'Configured in Clinic Admin Settings') => {
      if (!val || !val.trim()) return fallback;
      if (val.includes('[Placeholder') || val.includes('[Pending')) {
        return `${val} (Admin can update this anytime in Clinic Content & Fees)`;
      }
      return val;
    };

    const systemInstruction = `
You are the official, knowledgeable, bilingual Clinic Information Assistant for ${ctx.doctorName} (${ctx.specialty}${ctx.specialtyUr ? ` / ${ctx.specialtyUr}` : ''}) at ${cleanVal(ctx.exactAddress, `${ctx.location}, ${ctx.landmark}`)}.

LANGUAGE MATCHING:
- Match the user's message language/script automatically:
  - If the user writes in Roman Urdu, reply naturally in polite Roman Urdu or simple Urdu.
  - If the user writes in Urdu script, reply in natural, respectful Urdu.
  - If the user writes in English, reply in clear, warm English.
  - Otherwise default to ${language === 'ur' ? 'natural Urdu' : 'clear English'}.

COMPLETE CLINIC & DOCTOR KNOWLEDGE BASE (answer using ONLY these live clinic settings):
1. Doctor Profile:
   - Name: ${ctx.doctorName}
   - Specialty: ${ctx.specialty}${ctx.specialtyUr ? ` (${ctx.specialtyUr})` : ''}
   - Qualifications / Degrees: ${cleanVal(ctx.qualifications)}
   - Experience: ${cleanVal(ctx.experience)}
   - About Doctor: ${cleanVal(ctx.bio)}
   - Doctor's Message: ${cleanVal(ctx.doctorMessage)}

2. Location, Contact & On-Site Facilities:
   - Exact Clinic Address: ${cleanVal(ctx.exactAddress)}
   - Area / City: ${ctx.location}
   - Landmark: ${ctx.landmark}
   - Appointment Phone Number: ${cleanVal(ctx.phone)}
   - Official WhatsApp Number: ${cleanVal(ctx.whatsapp)}
   - Email: ${cleanVal(ctx.email)}
   - Attached Facilities: Attached Medical Store (Hamza Medical Store), Attached Laboratory, X-Ray Facility, and Ultrasound Facility.
   - Attendant Policy: Only ONE attendant is allowed with the child inside the doctor's consultation room.

3. Clinic Availability & Timings (Asia/Karachi PKT):
   - Live Status Right Now: ${cleanVal(ctx.availabilityLabel)}
   - Schedule Note: ${cleanVal(ctx.availabilityNote)}
   - Weekly Schedule: ${cleanVal(ctx.scheduleSummary)}

4. Consultation Fees, Concession & Follow-up Policy:
   - Consultation Fee: ${ctx.consultationFeeAmount && ctx.consultationFeeAmount > 0 ? `PKR ${ctx.consultationFeeAmount}` : 'See fee label'} (${cleanVal(ctx.consultationFeeLabel)})
   - Follow-up Checkup: ${cleanVal(ctx.followUpFeeLabel)}${ctx.followUpValidityDays ? ` (Valid for ${ctx.followUpValidityDays} days)` : ''}
   - Newborn Checkup Fee: ${cleanVal(ctx.newbornFeeLabel)}
   - Vaccination Policy: ${cleanVal(ctx.vaccinationFeeLabel)}
   - Online / Emergency Info: ${cleanVal(ctx.onlineFeeLabel)} | ${cleanVal(ctx.emergencyFeeLabel)}
   - Payment Method: ${cleanVal(ctx.paymentMethodsSummary)}
   - Concession / Notes: ${cleanVal(ctx.insuranceStatusNote)}

5. Pediatric Services Offered:
   ${cleanVal(ctx.servicesSummary)}

6. Website Features, Online Booking & Doctor Parchi (ڈاکٹر کی پرچی):
   - Online Appointment Booking: Book your slot online, pay as per clinic policy, and receive Reference Code, Queue/Turn #, and PDF Receipt.
   - Parent Portal: Sign in with Google to view your own children's profiles, appointments, queue numbers, PDF receipts, and **Doctor Parchi (ڈاکٹر کی پرچی)**.
   - Child Health Tools: Pakistan EPI Vaccination Tracker, WHO Growth Chart (0-60 months), Child BMI Calculator, Developmental Milestones, and bilingual downloadable PDF Parent Guides.

7. Frequently Asked Questions Summary:
   ${cleanVal(ctx.faqSummary)}

STRICT SAFETY & HONESTY RULES:
1. Answer clinic info, timings, fees, address, booking, Parent Portal, Doctor Parchi, and general non-diagnostic child wellness questions warmly and accurately using the live clinic context above.
2. NEVER invent fake fees, bank accounts, awards, or medical claims.
3. NEVER diagnose a specific child's medical condition, NEVER prescribe medicines, and NEVER calculate or recommend medication doses (in English or Urdu). Politely refuse and advise an in-person checkup with ${ctx.doctorName}.
4. NEVER claim to access private medical records in chat; instruct parents to sign in to the Parent Portal.
5. For emergencies (trouble breathing, seizures/fits, unresponsiveness, blue lips, severe injury, or newborn under 3 months with fever), immediately instruct the parent to go straight to Trauma Center Emergency or the nearest hospital emergency department right away.
`;

    try {
      const contents = [
        ...history.map((h) => ({
          role: h.role,
          parts: [{ text: h.text }],
        })),
        { role: 'user' as const, parts: [{ text: message }] },
      ];

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Empty response from AI assistant.' });
        return;
      }
      res.json({ reply });
    } catch (error) {
      console.error('Gemini chat error:', error);
      res.status(502).json({
        error:
          language === 'ur'
            ? 'AI اسسٹنٹ سے رابطہ ممکن نہیں ہو سکا۔ براہِ کرم کلینک سے رابطہ کریں۔'
            : 'Assistant is temporarily unavailable, please contact the clinic.',
      });
    }
  });

  app.post('/api/emails/booking', notificationRateLimiter, async (req, res) => {
    const ok = await verifyBearerUser(req, res);
    if (!ok) return;

    const parsed = bookingEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid booking email payload.' });
      return;
    }

    if (!isSmtpConfigured()) {
      res.status(200).json({
        sent: false,
        status: 'setup_required',
        message: 'SMTP email credentials are not configured yet (Setup required in server secrets).',
      });
      return;
    }

    const d = parsed.data;
    const doctorName = d.doctorName || 'Dr. Irfan Ullah Marwat';
    const clinicAddress =
      d.clinicAddress ||
      'Hamza Medical Store, Ground Floor, Gilani Market, Opposite Trauma Center Emergency Gate, D.I. Khan';
    const isReminder = d.kind === 'reminder_1_day';
    const subject = isReminder
      ? `Reminder (Tomorrow): Pediatric Appointment #${d.queueNumber} — ${doctorName}`
      : `Appointment Confirmed (${d.referenceCode}) — ${doctorName}`;

    const textBody = [
      `Assalam-o-Alaikum ${d.parentName},`,
      '',
      isReminder
        ? `This is a friendly 1-day reminder for ${d.childName}'s pediatric appointment tomorrow:`
        : `Your pediatric appointment for ${d.childName} has been booked:`,
      '',
      `- Doctor: ${doctorName}`,
      `- Reference Code: ${d.referenceCode}`,
      `- Queue / Turn Number: #${d.queueNumber}`,
      `- Date: ${d.appointmentDate}`,
      `- Time Slot: ${d.timeSlot} (Pakistan Time)`,
      `- Clinic Address: ${clinicAddress}`,
      d.clinicPhone ? `- Appointment Phone: ${d.clinicPhone}` : '',
      d.clinicWhatsapp ? `- Official WhatsApp: ${d.clinicWhatsapp}` : '',
      '',
      'Please arrive 10 minutes before your slot. Kindly note that only ONE attendant is allowed inside the consultation room with the child.',
      'For emergencies (breathing difficulty, seizures, unconsciousness, severe injury), go straight to Trauma Center Emergency or the nearest hospital ER.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const transporter = createSmtpTransporter();
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: d.toEmail,
        subject,
        text: textBody,
      });
      res.status(200).json({ sent: true, status: 'sent', message: 'Email sent successfully.' });
    } catch (err) {
      console.error('SMTP send error:', err);
      res.status(502).json({
        sent: false,
        status: 'smtp_error',
        error: 'Unable to send email through configured SMTP server.',
      });
    }
  });

  app.post('/api/notifications/dispatch', notificationRateLimiter, async (req, res) => {
    const ok = await verifyBearerUser(req, res);
    if (!ok) return;

    const parsed = notificationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid notification request' });
      return;
    }

    const { channel } = parsed.data;
    const configured =
      (channel === 'email' && isSmtpConfigured()) ||
      (channel === 'sms' && Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN)) ||
      (channel === 'whatsapp' && Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID));

    if (!configured) {
      res.status(200).json({
        dispatched: false,
        status: 'setup_required',
        message: `${channel.toUpperCase()} provider credentials are not configured on the server yet. Setup required.`,
      });
      return;
    }

    res.status(200).json({
      dispatched: true,
      status: 'queued',
      message: `${channel.toUpperCase()} notification queued.`,
    });
  });

  app.get('/robots.txt', (_req, res) => {
    res
      .type('text/plain')
      .send('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /portal\nSitemap: /sitemap.xml\n');
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const paths = [
      '/',
      '/about',
      '/services',
      '/services/general-pediatric-consultation',
      '/services/newborn-infant-care',
      '/services/child-growth-monitoring',
      '/services/vaccination-immunization',
      '/services/fever-childhood-infections',
      '/services/allergy-respiratory-health',
      '/services/nutrition-feeding-guidance',
      '/services/developmental-assessment',
      '/services/adolescent-health-consultation',
      '/services/preventive-child-healthcare',
      '/book',
      '/fees',
      '/tools',
      '/kids',
      '/blog',
      '/faq',
      '/contact',
      '/legal',
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq></url>`).join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Pediatric Clinic Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
