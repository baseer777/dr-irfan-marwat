export type Language = 'en' | 'ur';

export type PageRoute =
  | 'home'
  | 'about'
  | 'services'
  | 'service-detail'
  | 'book'
  | 'fees'
  | 'tools'
  | 'kids'
  | 'blog'
  | 'faq'
  | 'contact'
  | 'portal'
  | 'admin'
  | 'legal';

export type StaffRoleType = 'admin' | 'doctor' | 'receptionist';

export type AvailabilityStatus =
  | 'open'
  | 'closed'
  | 'on_leave'
  | 'temporarily_closed';

export interface WeeklyScheduleItem {
  dayIndex: number; // 0 = Sunday ... 6 = Saturday
  dayName: string;
  dayNameUr: string;
  isOpen: boolean;
  morningStart: string;
  morningEnd: string;
  eveningStart: string;
  eveningEnd: string;
  slotDurationMin: number;
}

export interface PaymentAccountConfig {
  id: string;
  method:
    | 'easypaisa'
    | 'jazzcash'
    | 'nayapay'
    | 'sadapay'
    | 'bank_transfer'
    | 'card'
    | 'cash'
    | 'qr';
  label: string;
  labelUr: string;
  enabled: boolean;
  requiresProof: boolean;
  accountTitle: string;
  accountNumber: string;
  iban?: string;
  bankName?: string;
  instructions: string;
  instructionsUr: string;
}

export interface ClinicSettings {
  doctorName: string;
  specialty: string;
  specialtyUr: string;
  location: string;
  landmark: string;
  exactAddress: string;
  phone: string;
  whatsapp: string;
  email: string;
  qualifications: string;
  experience: string;
  bio: string;
  bioUr: string;
  doctorMessage: string;
  doctorMessageUr: string;
  availabilityOverride: 'auto' | 'open' | 'closed' | 'on_leave' | 'temporarily_closed';
  availabilityNote: string;
  consultationFeeLabel: string;
  followUpFeeLabel: string;
  newbornFeeLabel: string;
  vaccinationFeeLabel: string;
  onlineFeeLabel: string;
  emergencyFeeLabel: string;
  followUpValidityDays: number;
  consultationFeeAmount: number;
  insuranceStatusNote: string;
  weeklySchedule: WeeklyScheduleItem[];
  holidays: string[];
  paymentMethods: PaymentAccountConfig[];
  mapCoordinatesNote: string;
  pmdcNumber?: string;
  googleBusinessUrl?: string;
  updatedAt: string;
}

export interface ClinicService {
  id: string;
  slug: string;
  order: number;
  title: string;
  titleUr: string;
  summary: string;
  summaryUr: string;
  description: string;
  descriptionUr: string;
  includes: string[];
  whenToSeek: string[];
  published: boolean;
  updatedAt: string;
}

export interface VaccinationEntry {
  vaccineId: string;
  vaccineName: string;
  dueAgeLabel: string;
  administeredDate?: string;
  status: 'completed' | 'due' | 'upcoming' | 'overdue';
  notes?: string;
}

export interface GrowthEntry {
  id: string;
  date: string;
  ageMonths: number;
  weightKg: number;
  heightCm: number;
  bmi?: number;
}

export interface ChildProfile {
  id: string;
  parentUid: string;
  fullName: string;
  dob: string;
  gender: 'male' | 'female' | 'unspecified';
  bloodGroup?: string;
  allergies?: string;
  medicalHistory?: string;
  doctorNotes?: string;
  vaccinations?: VaccinationEntry[];
  growthRecords?: GrowthEntry[];
  createdAt: string;
  updatedAt: string;
}

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'absent'
  | 'cancelled'
  | 'rescheduled';

export type PaymentStatus =
  | 'pending'
  | 'proof_uploaded'
  | 'under_verification'
  | 'verified'
  | 'rejected'
  | 'refunded'
  | 'failed';

export interface Appointment {
  id: string;
  referenceCode: string;
  parentUid: string;
  parentName: string;
  parentPhone: string;
  parentEmail?: string;
  relationship?: string;
  childId?: string;
  childName: string;
  childDob?: string;
  childGender?: 'male' | 'female' | 'unspecified';
  patientType?: 'new' | 'existing';
  serviceId: string;
  serviceTitle?: string;
  appointmentDate: string;
  timeSlot: string;
  reason?: string;
  notes?: string;
  feeAmount?: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  status: AppointmentStatus;
  queueNumber: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentSubmission {
  id: string;
  appointmentId: string;
  appointmentRef: string;
  parentUid: string;
  parentName: string;
  childName: string;
  method: string;
  amount: number;
  transactionId?: string;
  transactionDate?: string;
  proofImageData?: string;
  status: PaymentStatus;
  verificationNotes?: string;
  verifiedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MedicineItem {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  notes?: string;
}

export interface Prescription {
  id: string;
  appointmentId?: string;
  childId: string;
  parentUid: string;
  parentName?: string;
  childName: string;
  childAge?: string;
  date: string;
  assessment: string;
  medicines: MedicineItem[];
  advice?: string;
  followUpDate?: string;
  issuedByUid: string;
  doctorName: string;
  createdAt: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  titleUr?: string;
  category: string;
  excerpt: string;
  content: string;
  contentUr?: string;
  author: string;
  publishedAt: string;
  published: boolean;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  questionUr?: string;
  answer: string;
  answerUr?: string;
  order: number;
}

export interface Testimonial {
  id: string;
  authorUid: string;
  parentName: string;
  rating: number;
  comment: string;
  approved: boolean;
  consentToPublish: boolean;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  senderUid: string;
  name: string;
  phone: string;
  email?: string;
  inquiryType: 'contact' | 'insurance';
  message: string;
  status: 'new' | 'reviewed';
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  phone?: string;
  email: string;
  address?: string;
  preferredLanguage: Language;
  consentGiven: boolean;
  whatsappOptIn?: boolean;
  createdAt: string;
  updatedAt: string;
}
