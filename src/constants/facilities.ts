import type { AcpRecordData, Facility, TreatmentPreferences } from '../types/acp';

export const DEFAULT_FACILITIES: Facility[] = [
  {
    id: 'donphut-hospital',
    name: 'โรงพยาบาลดอนพุด',
    type: 'hospital',
    subdistrict: 'ต.ดอนพุด อ.ดอนพุด จ.สระบุรี',
    phone: '036-389-165',
    isDefault: true,
    createdByUid: 'system',
  },
  {
    id: 'pcu-donphut',
    name: 'รพ.สต.ดอนพุด',
    type: 'pcu',
    subdistrict: 'ต.ดอนพุด อ.ดอนพุด',
    phone: '',
    isDefault: true,
    createdByUid: 'system',
  },
  {
    id: 'pcu-phailio',
    name: 'รพ.สต.ไผ่หลิ่ว',
    type: 'pcu',
    subdistrict: 'ต.ไผ่หลิ่ว อ.ดอนพุด',
    phone: '',
    isDefault: true,
    createdByUid: 'system',
  },
  {
    id: 'pcu-dongtangao',
    name: 'รพ.สต.ดงตะงาว',
    type: 'pcu',
    subdistrict: 'ต.ดงตะงาว อ.ดอนพุด',
    phone: '',
    isDefault: true,
    createdByUid: 'system',
  },
  {
    id: 'pcu-banluang',
    name: 'รพ.สต.บ้านหลวง',
    type: 'pcu',
    subdistrict: 'ต.บ้านหลวง อ.ดอนพุด',
    phone: '',
    isDefault: true,
    createdByUid: 'system',
  },
];

export const HEALTH_COVERAGE_OPTIONS = [
  'บัตรทอง (UC)',
  'ข้าราชการ / รัฐวิสาหกิจ',
  'ประกันสังคม',
  'ผู้สูงอายุ / ผู้พิการ (ท.74)',
  'ชำระเงินเอง',
  'อื่นๆ',
];

export const PROFESSION_OPTIONS = [
  'พยาบาลวิชาชีพ',
  'แพทย์',
  'นักวิชาการสาธารณสุข',
  'เจ้าพนักงานสาธารณสุข',
  'เภสัชกร',
  'นักสังคมสงเคราะห์',
  'อื่นๆ',
];

export interface PreferenceItemMeta {
  key: keyof Omit<TreatmentPreferences, 'otherText'>;
  numberLabel: string;
  label: string;
  isSubItem?: boolean;
}

export const TREATMENT_PREFERENCE_ITEMS: PreferenceItemMeta[] = [
  {
    key: 'cpr',
    numberLabel: '1.',
    label: 'การนวดหัวใจผายปอดกู้ชีพ (Cardiopulmonary resuscitation)',
  },
  {
    key: 'intubation',
    numberLabel: '2.',
    label: 'การใส่ท่อช่วยหายใจ',
  },
  {
    key: 'referral',
    numberLabel: '3.',
    label: 'การส่งต่อผู้ป่วยไปรักษา รพ.อื่น',
  },
  {
    key: 'vasopressors',
    numberLabel: '4.',
    label: 'การให้ยากระตุ้นความดันโลหิต',
  },
  {
    key: 'dyspneaMedication',
    numberLabel: '5.',
    label: 'การให้ยาลดอาการเหนื่อยหอบ',
  },
  {
    key: 'tubeFeeding',
    numberLabel: '-',
    label: 'การให้อาหารทางสายยาง',
    isSubItem: true,
  },
  {
    key: 'tracheostomy',
    numberLabel: '-',
    label: 'การเจาะคอ',
    isSubItem: true,
  },
  {
    key: 'surgery',
    numberLabel: '-',
    label: 'การผ่าตัด',
    isSubItem: true,
  },
  {
    key: 'dialysis',
    numberLabel: '-',
    label: 'การฟอกไต',
    isSubItem: true,
  },
];

export const CAPACITY_CRITERIA_ITEMS = [
  {
    key: 'notUnderstand' as const,
    label: '1. ผู้ป่วยไม่สามารถเข้าใจข้อมูลเบื้องต้นที่สำคัญของการรักษา',
  },
  {
    key: 'cannotRemember' as const,
    label: '2. ผู้ป่วยไม่สามารถจดจำข้อดี-ข้อเสียของทางเลือกการรักษาได้',
  },
  {
    key: 'cannotChoose' as const,
    label: '3. ผู้ป่วยไม่สามารถเลือกวิธีการรักษาได้โดยคำนึงถึงผลที่อาจเกิดตามมา',
  },
  {
    key: 'cannotReason' as const,
    label: '4. ผู้ป่วยไม่สามารถใช้เหตุผลที่เหมาะสมในการตัดสินใจเลือกวิธีการรักษา',
  },
];

export function createEmptyAcpForm(
  formType: 'patient' | 'surrogate' = 'patient',
  defaultFacility?: Facility,
  clinicianName = '',
  clinicianProfession = 'พยาบาลวิชาชีพ'
): Omit<AcpRecordData, 'createdByUid' | 'createdByName' | 'createdAt' | 'updatedAt'> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const fac = defaultFacility ?? DEFAULT_FACILITIES[0];
  return {
    formType,
    status: 'active',
    facilityId: fac.id,
    facilityName: fac.name,
    patientFirstName: '',
    patientLastName: '',
    patientAge: 65,
    nationalId: '',
    address: '',
    phone: '',
    secondaryContactPhone: '',
    diagnosis: '',
    underlyingConditions: '',
    drugAllergies: '',
    vitalSigns: {
      bloodPressure: '',
      heartRate: '',
      oxygenSaturation: '',
    },
    attendingPhysician: '',
    healthCoverage: 'บัตรทอง (UC)',
    counselingDate: todayIso,
    participants: {
      patient: formType === 'patient',
      relativeCaregiver: formType === 'surrogate',
      relativeCaregiverName: '',
      physician: false,
      physicianName: '',
      nurse: true,
      nurseName: clinicianName,
    },
    capacityCriteria: {
      notUnderstand: false,
      cannotRemember: false,
      cannotChoose: false,
      cannotReason: false,
    },
    surrogateName: '',
    surrogateRelation: '',
    surrogatePhone: '',
    preferences: {
      cpr: 'undecided',
      intubation: 'undecided',
      referral: 'undecided',
      vasopressors: 'undecided',
      dyspneaMedication: 'undecided',
      otherText: '',
      tubeFeeding: 'undecided',
      tracheostomy: 'undecided',
      surgery: 'undecided',
      dialysis: 'undecided',
    },
    preferredPlace: 'home',
    preferredPlaceOther: '',
    spiritualNeeds: '',
    notes: '',
    primarySignerSignature: '',
    primarySignerPrintedName: '',
    witnessSignature: '',
    witnessName: '',
    witnessRelation: '',
    clinicianName,
    clinicianProfession,
  };
}
