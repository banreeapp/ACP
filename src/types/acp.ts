import type { Timestamp } from 'firebase/firestore';

export type FormType = 'patient' | 'surrogate';
export type RecordStatus = 'active' | 'revised' | 'archived';
export type PreferenceChoice = 'decline' | 'accept' | 'undecided';
export type PreferredPlace = 'home' | 'hospital' | 'other' | '';
export type FacilityType = 'hospital' | 'pcu' | 'other';
export type StaffRole = 'admin' | 'staff' | 'viewer';
export type StaffStatus = 'approved' | 'pending' | 'revoked';
export type AuditAction = 'create' | 'update' | 'status_change' | 'restore';

export interface AcpAiSummaryResult {
  clinicalSummary: string;
  eolPreferencesSummary: string;
  notesDraft: string;
  followUpChecklist: string[];
}

export interface DiscussionParticipants {
  patient: boolean;
  relativeCaregiver: boolean;
  relativeCaregiverName: string;
  physician: boolean;
  physicianName: string;
  nurse: boolean;
  nurseName: string;
}

export interface CapacityCriteria {
  notUnderstand: boolean;
  cannotRemember: boolean;
  cannotChoose: boolean;
  cannotReason: boolean;
}

export interface TreatmentPreferences {
  cpr: PreferenceChoice;
  intubation: PreferenceChoice;
  referral: PreferenceChoice;
  vasopressors: PreferenceChoice;
  dyspneaMedication: PreferenceChoice;
  otherText: string;
  tubeFeeding: PreferenceChoice;
  tracheostomy: PreferenceChoice;
  surgery: PreferenceChoice;
  dialysis: PreferenceChoice;
}

export interface VitalSigns {
  bloodPressure: string;
  heartRate: string;
  oxygenSaturation: string;
}

export interface AcpRecordData {
  formType: FormType;
  status: RecordStatus;
  facilityId: string;
  facilityName: string;
  patientFirstName: string;
  patientLastName: string;
  patientAge: number;
  nationalId: string;
  address: string;
  phone: string;
  secondaryContactPhone?: string;
  diagnosis: string;
  underlyingConditions?: string;
  drugAllergies?: string;
  vitalSigns?: VitalSigns;
  attendingPhysician: string;
  healthCoverage: string;
  counselingDate: string;
  participants: DiscussionParticipants;
  capacityCriteria: CapacityCriteria;
  surrogateName: string;
  surrogateRelation: string;
  surrogatePhone: string;
  preferences: TreatmentPreferences;
  preferredPlace: PreferredPlace;
  preferredPlaceOther: string;
  spiritualNeeds: string;
  notes: string;
  primarySignerSignature: string;
  primarySignerPrintedName: string;
  witnessSignature: string;
  witnessName: string;
  witnessRelation: string;
  clinicianName: string;
  clinicianProfession: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AcpRecord extends AcpRecordData {
  id: string;
}

export interface FacilityData {
  name: string;
  type: FacilityType;
  subdistrict: string;
  phone: string;
  isDefault: boolean;
  createdByUid: string;
  createdAt?: Timestamp;
}

export interface Facility extends FacilityData {
  id: string;
}

export interface StaffProfile {
  uid: string;
  email: string;
  displayName: string;
  role: StaffRole;
  status: StaffStatus;
  facilityId: string;
  facilityName: string;
  profession: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuditLogData {
  action: AuditAction;
  actorUid: string;
  actorName: string;
  actorProfession: string;
  actorFacility: string;
  changedSections: string;
  summary: string;
  statusSnapshot: RecordStatus;
  createdAt?: Timestamp;
}

export interface AuditLog extends AuditLogData {
  id: string;
}

export const MAX_LENGTHS = {
  id: 128,
  facilityName: 150,
  name: 100,
  fullName: 150,
  nationalId: 20,
  address: 400,
  phone: 40,
  diagnosis: 400,
  underlyingConditions: 500,
  drugAllergies: 500,
  coverage: 100,
  date: 20,
  otherText: 200,
  preferredPlaceOther: 150,
  spiritualNeeds: 500,
  notes: 1000,
  signature: 120000,
  profession: 100,
  vitalBp: 20,
  vitalNumeric: 10,
  auditSections: 400,
  auditSummary: 500,
} as const;

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
