import {
  MAX_LENGTHS,
  VALID_ID_REGEX,
  type AcpRecord,
  type AcpRecordData,
  type AuditAction,
  type AuditLogData,
  type Facility,
  type PreferenceChoice,
  type RecordStatus,
} from '../types/acp';

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_MONTHS_LONG = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export function formatThaiDate(isoDate?: string, longMonth = false): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (Number.isNaN(year) || Number.isNaN(day) || monthIdx < 0 || monthIdx > 11) {
    return isoDate;
  }
  const beYear = year < 2400 ? year + 543 : year;
  const monthName = longMonth ? THAI_MONTHS_LONG[monthIdx] : THAI_MONTHS_SHORT[monthIdx];
  return `${day} ${monthName} ${beYear}`;
}

export function formatNationalId(raw?: string): string {
  if (!raw) return '-';
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 13) return raw;
  return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits.slice(12)}`;
}

export function formatPreferenceLabel(choice: PreferenceChoice): string {
  if (choice === 'decline') return 'ไม่ต้องการ';
  if (choice === 'accept') return 'ต้องการ';
  return 'ไม่ระบุ';
}

export function formatPreferredPlace(place: AcpRecordData['preferredPlace'], otherText?: string): string {
  if (place === 'home') return 'บ้าน';
  if (place === 'hospital') return 'โรงพยาบาล';
  if (place === 'other') return otherText ? `อื่นๆ (${otherText})` : 'อื่นๆ';
  return '-';
}

export function formatStatusLabel(status: AcpRecordData['status']): string {
  if (status === 'active') return 'แผนปัจจุบัน';
  if (status === 'revised') return 'ทบทวนแล้ว';
  return 'เก็บถาวร';
}

export function formatAuditActionLabel(action: AuditAction): string {
  if (action === 'create') return 'สร้างเอกสารใหม่';
  if (action === 'status_change') return 'เปลี่ยนสถานะเอกสาร';
  if (action === 'restore') return 'กู้คืนจากไฟล์สำรอง';
  return 'แก้ไขข้อมูลเอกสาร';
}

export function formatThaiDateTime(
  value?: { toDate?: () => Date } | Date | string | null
): string {
  if (!value) return '-';
  let date: Date | null = null;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (value instanceof Date) {
    date = value;
  } else if (typeof value.toDate === 'function') {
    date = value.toDate();
  }
  if (!date || Number.isNaN(date.getTime())) return '-';
  const day = date.getDate();
  const month = THAI_MONTHS_SHORT[date.getMonth()];
  const beYear = date.getFullYear() + 543;
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${beYear} เวลา ${hh}:${mm} น.`;
}

export function getThaiFiscalYear(isoDate?: string): number | null {
  if (!isoDate) return null;
  const parts = isoDate.split('-');
  if (parts.length < 2) return null;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  if (Number.isNaN(year) || Number.isNaN(month) || month < 1 || month > 12) {
    return null;
  }
  const beYear = year < 2400 ? year + 543 : year;
  return month >= 10 ? beYear + 1 : beYear;
}

export function getCurrentThaiFiscalYear(): number {
  const now = new Date();
  const beYear = now.getFullYear() + 543;
  return now.getMonth() + 1 >= 10 ? beYear + 1 : beYear;
}

export function getAvailableFiscalYears(records: AcpRecord[]): number[] {
  const years = new Set<number>([getCurrentThaiFiscalYear()]);
  records.forEach((r) => {
    const fy = getThaiFiscalYear(r.counselingDate);
    if (fy !== null) years.add(fy);
  });
  return Array.from(years).sort((a, b) => b - a);
}

export function formatFiscalYearRange(fyBe: number): string {
  return `1 ต.ค. ${fyBe - 1} – 30 ก.ย. ${fyBe}`;
}

export interface RecordCompleteness {
  hasCorePreferences: boolean;
  hasPreferredPlace: boolean;
  hasPrimarySignature: boolean;
  hasWitnessSignature: boolean;
  hasSurrogateName: boolean;
  isComplete: boolean;
  missingItems: string[];
}

export function getRecordCompleteness(record: AcpRecordData): RecordCompleteness {
  const p = record.preferences;
  const hasCorePreferences =
    p.cpr !== 'undecided' &&
    p.intubation !== 'undecided' &&
    p.referral !== 'undecided' &&
    p.vasopressors !== 'undecided' &&
    p.dyspneaMedication !== 'undecided';
  const hasPreferredPlace = record.preferredPlace !== '';
  const hasPrimarySignature = Boolean(record.primarySignerSignature);
  const hasWitnessSignature = Boolean(record.witnessSignature);
  const hasSurrogateName = Boolean(record.surrogateName.trim());

  const missingItems: string[] = [];
  if (!hasCorePreferences) missingItems.push('ความประสงค์ข้อ 1–5');
  if (!hasPreferredPlace) missingItems.push('สถานที่ช่วงสุดท้าย');
  if (!hasPrimarySignature) missingItems.push('ลายเซ็นผู้ป่วย/ผู้แทน');
  if (!hasWitnessSignature) missingItems.push('ลายเซ็นพยาน');

  return {
    hasCorePreferences,
    hasPreferredPlace,
    hasPrimarySignature,
    hasWitnessSignature,
    hasSurrogateName,
    isComplete:
      hasCorePreferences &&
      hasPreferredPlace &&
      hasPrimarySignature &&
      hasWitnessSignature,
    missingItems,
  };
}

export function truncateStr(val: string | undefined | null, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

export function sanitizeFacilityId(rawId: string): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, MAX_LENGTHS.id);
  if (!cleaned || !VALID_ID_REGEX.test(cleaned)) {
    return `fac-${Date.now()}`;
  }
  return cleaned;
}

export function sanitizeAcpPayload(
  input: Omit<AcpRecordData, 'createdByUid' | 'createdByName' | 'createdAt' | 'updatedAt'>,
  uid: string,
  userName: string
): Omit<AcpRecordData, 'createdAt' | 'updatedAt'> {
  const safeAge = Math.max(0, Math.min(150, Math.round(Number(input.patientAge) || 0)));
  return {
    formType: input.formType === 'surrogate' ? 'surrogate' : 'patient',
    status:
      input.status === 'revised' || input.status === 'archived' ? input.status : 'active',
    facilityId: sanitizeFacilityId(input.facilityId || 'donphut-hospital'),
    facilityName: truncateStr(input.facilityName || 'โรงพยาบาลดอนพุด', MAX_LENGTHS.facilityName),
    patientFirstName: truncateStr(input.patientFirstName, MAX_LENGTHS.name),
    patientLastName: truncateStr(input.patientLastName, MAX_LENGTHS.name),
    patientAge: safeAge,
    nationalId: truncateStr(input.nationalId, MAX_LENGTHS.nationalId),
    address: truncateStr(input.address, MAX_LENGTHS.address),
    phone: truncateStr(input.phone, MAX_LENGTHS.phone),
    secondaryContactPhone: truncateStr(input.secondaryContactPhone, MAX_LENGTHS.phone),
    diagnosis: truncateStr(input.diagnosis, MAX_LENGTHS.diagnosis),
    underlyingConditions: truncateStr(
      input.underlyingConditions,
      MAX_LENGTHS.underlyingConditions
    ),
    drugAllergies: truncateStr(input.drugAllergies, MAX_LENGTHS.drugAllergies),
    vitalSigns: {
      bloodPressure: truncateStr(input.vitalSigns?.bloodPressure, MAX_LENGTHS.vitalBp),
      heartRate: truncateStr(input.vitalSigns?.heartRate, MAX_LENGTHS.vitalNumeric),
      oxygenSaturation: truncateStr(input.vitalSigns?.oxygenSaturation, MAX_LENGTHS.vitalNumeric),
    },
    attendingPhysician: truncateStr(input.attendingPhysician, MAX_LENGTHS.fullName),
    healthCoverage: truncateStr(input.healthCoverage, MAX_LENGTHS.coverage),
    counselingDate: truncateStr(input.counselingDate, MAX_LENGTHS.date),
    participants: {
      patient: Boolean(input.participants.patient),
      relativeCaregiver: Boolean(input.participants.relativeCaregiver),
      relativeCaregiverName: truncateStr(
        input.participants.relativeCaregiverName,
        MAX_LENGTHS.fullName
      ),
      physician: Boolean(input.participants.physician),
      physicianName: truncateStr(input.participants.physicianName, MAX_LENGTHS.fullName),
      nurse: Boolean(input.participants.nurse),
      nurseName: truncateStr(input.participants.nurseName, MAX_LENGTHS.fullName),
    },
    capacityCriteria: {
      notUnderstand: Boolean(input.capacityCriteria.notUnderstand),
      cannotRemember: Boolean(input.capacityCriteria.cannotRemember),
      cannotChoose: Boolean(input.capacityCriteria.cannotChoose),
      cannotReason: Boolean(input.capacityCriteria.cannotReason),
    },
    surrogateName: truncateStr(input.surrogateName, MAX_LENGTHS.fullName),
    surrogateRelation: truncateStr(input.surrogateRelation, MAX_LENGTHS.profession),
    surrogatePhone: truncateStr(input.surrogatePhone, MAX_LENGTHS.phone),
    preferences: {
      cpr: input.preferences.cpr,
      intubation: input.preferences.intubation,
      referral: input.preferences.referral,
      vasopressors: input.preferences.vasopressors,
      dyspneaMedication: input.preferences.dyspneaMedication,
      otherText: truncateStr(input.preferences.otherText, MAX_LENGTHS.otherText),
      tubeFeeding: input.preferences.tubeFeeding,
      tracheostomy: input.preferences.tracheostomy,
      surgery: input.preferences.surgery,
      dialysis: input.preferences.dialysis,
    },
    preferredPlace: input.preferredPlace,
    preferredPlaceOther: truncateStr(input.preferredPlaceOther, MAX_LENGTHS.preferredPlaceOther),
    spiritualNeeds: truncateStr(input.spiritualNeeds, MAX_LENGTHS.spiritualNeeds),
    notes: truncateStr(input.notes, MAX_LENGTHS.notes),
    primarySignerSignature: (input.primarySignerSignature || '').slice(0, MAX_LENGTHS.signature),
    primarySignerPrintedName: truncateStr(input.primarySignerPrintedName, MAX_LENGTHS.fullName),
    witnessSignature: (input.witnessSignature || '').slice(0, MAX_LENGTHS.signature),
    witnessName: truncateStr(input.witnessName, MAX_LENGTHS.fullName),
    witnessRelation: truncateStr(input.witnessRelation, MAX_LENGTHS.profession),
    clinicianName: truncateStr(input.clinicianName, MAX_LENGTHS.fullName),
    clinicianProfession: truncateStr(input.clinicianProfession, MAX_LENGTHS.profession),
    createdByUid: uid,
    createdByName: truncateStr(userName || 'เจ้าหน้าที่', MAX_LENGTHS.fullName),
  };
}

export function computeAcpAuditDiff(
  prev: AcpRecordData,
  next: AcpRecordData
): { changedSections: string; summary: string } {
  const sections: string[] = [];

  if (prev.status !== next.status) {
    sections.push(
      `สถานะ (${formatStatusLabel(prev.status)} → ${formatStatusLabel(next.status)})`
    );
  }
  if (prev.formType !== next.formType) {
    sections.push('ประเภทแบบฟอร์ม');
  }
  if (
    prev.facilityId !== next.facilityId ||
    prev.facilityName !== next.facilityName ||
    prev.counselingDate !== next.counselingDate
  ) {
    sections.push('หน่วยบริการ/วันที่ให้คำแนะนำ');
  }
  if (
    prev.patientFirstName !== next.patientFirstName ||
    prev.patientLastName !== next.patientLastName ||
    prev.patientAge !== next.patientAge ||
    prev.nationalId !== next.nationalId ||
    prev.address !== next.address ||
    prev.phone !== next.phone ||
    (prev.secondaryContactPhone ?? '') !== (next.secondaryContactPhone ?? '')
  ) {
    sections.push('ข้อมูลทั่วไปผู้ป่วย');
  }
  if (
    prev.diagnosis !== next.diagnosis ||
    (prev.underlyingConditions ?? '') !== (next.underlyingConditions ?? '') ||
    (prev.drugAllergies ?? '') !== (next.drugAllergies ?? '') ||
    prev.attendingPhysician !== next.attendingPhysician ||
    prev.healthCoverage !== next.healthCoverage
  ) {
    sections.push('การวินิจฉัย/โรคประจำตัว/แพ้ยา/แพทย์/สิทธิรักษา');
  }
  if (
    (prev.vitalSigns?.bloodPressure ?? '') !== (next.vitalSigns?.bloodPressure ?? '') ||
    (prev.vitalSigns?.heartRate ?? '') !== (next.vitalSigns?.heartRate ?? '') ||
    (prev.vitalSigns?.oxygenSaturation ?? '') !== (next.vitalSigns?.oxygenSaturation ?? '')
  ) {
    sections.push('สัญญาณชีพ (Vital Signs)');
  }
  if (JSON.stringify(prev.participants) !== JSON.stringify(next.participants)) {
    sections.push('ผู้เข้าร่วมสนทนา');
  }
  if (JSON.stringify(prev.capacityCriteria) !== JSON.stringify(next.capacityCriteria)) {
    sections.push('เกณฑ์ประเมินความสามารถ');
  }
  if (
    prev.surrogateName !== next.surrogateName ||
    prev.surrogateRelation !== next.surrogateRelation ||
    prev.surrogatePhone !== next.surrogatePhone
  ) {
    sections.push('ผู้ตัดสินใจแทน');
  }
  if (JSON.stringify(prev.preferences) !== JSON.stringify(next.preferences)) {
    sections.push('ความประสงค์การรักษา');
  }
  if (
    prev.preferredPlace !== next.preferredPlace ||
    prev.preferredPlaceOther !== next.preferredPlaceOther ||
    prev.spiritualNeeds !== next.spiritualNeeds ||
    prev.notes !== next.notes
  ) {
    sections.push('สถานที่ช่วงสุดท้าย/จิตวิญญาณ/หมายเหตุ');
  }
  if (
    prev.primarySignerSignature !== next.primarySignerSignature ||
    prev.primarySignerPrintedName !== next.primarySignerPrintedName
  ) {
    sections.push('ลายมือชื่อผู้ป่วย/ผู้แทน');
  }
  if (
    prev.witnessSignature !== next.witnessSignature ||
    prev.witnessName !== next.witnessName ||
    prev.witnessRelation !== next.witnessRelation
  ) {
    sections.push('ลายมือชื่อพยาน');
  }
  if (
    prev.clinicianName !== next.clinicianName ||
    prev.clinicianProfession !== next.clinicianProfession
  ) {
    sections.push('บุคลากรผู้ร่วมวางแผน');
  }

  if (sections.length === 0) {
    return {
      changedSections: 'ตรวจสอบและบันทึกซ้ำ',
      summary: 'บันทึกตรวจสอบข้อมูลเอกสาร ACP โดยไม่มีการเปลี่ยนแปลงสาระสำคัญ',
    };
  }

  const changedSections = truncateStr(sections.join(', '), MAX_LENGTHS.auditSections);
  const summary = truncateStr(
    `แก้ไขข้อมูลในส่วน: ${sections.join(', ')}`,
    MAX_LENGTHS.auditSummary
  );
  return { changedSections, summary };
}

export function sanitizeAuditLogPayload(params: {
  action: AuditAction;
  actorUid: string;
  actorName: string;
  actorProfession: string;
  actorFacility: string;
  changedSections: string;
  summary: string;
  statusSnapshot: RecordStatus;
}): Omit<AuditLogData, 'createdAt'> {
  return {
    action: params.action,
    actorUid: sanitizeFacilityId(params.actorUid),
    actorName: truncateStr(params.actorName || 'เจ้าหน้าที่', MAX_LENGTHS.fullName) || 'เจ้าหน้าที่',
    actorProfession: truncateStr(params.actorProfession || '', MAX_LENGTHS.profession),
    actorFacility: truncateStr(params.actorFacility || '', MAX_LENGTHS.facilityName),
    changedSections: truncateStr(params.changedSections || '', MAX_LENGTHS.auditSections),
    summary:
      truncateStr(params.summary || 'บันทึกการปรับปรุงเอกสาร', MAX_LENGTHS.auditSummary) ||
      'บันทึกการปรับปรุงเอกสาร',
    statusSnapshot:
      params.statusSnapshot === 'revised' || params.statusSnapshot === 'archived'
        ? params.statusSnapshot
        : 'active',
  };
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

function escapeXml(value: string | number | undefined | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const EXPORT_HEADERS = [
  'รหัสเอกสาร',
  'ประเภทแบบฟอร์ม',
  'สถานะเอกสาร',
  'ความสมบูรณ์ข้อมูล',
  'หน่วยบริการ / สถานที่ให้คำแนะนำ',
  'วันที่ให้คำแนะนำ',
  'ชื่อผู้ป่วย',
  'นามสกุล',
  'อายุ (ปี)',
  'เลขประจำตัวประชาชน',
  'เบอร์โทรศัพท์',
  'เบอร์ผู้ติดต่อสำรอง (คนที่ 2)',
  'ที่อยู่',
  'โรคหรือภาวะเจ็บป่วย',
  'โรคประจำตัวเพิ่มเติม',
  'ประวัติการแพ้ยา',
  'ความดันโลหิต (mmHg)',
  'ชีพจร (bpm)',
  'ออกซิเจน (% SpO2)',
  'แพทย์เจ้าของไข้',
  'สิทธิการรักษา',
  'ผู้เข้าร่วมสนทนา',
  'เกณฑ์ประเมินความสามารถ (กรณีผู้แทน)',
  'ผู้แสดงเจตนาแทน / ผู้ตัดสินใจแทน',
  'ความสัมพันธ์',
  'เบอร์ผู้ตัดสินใจแทน',
  'CPR (นวดหัวใจกู้ชีพ)',
  'ใส่ท่อช่วยหายใจ',
  'ส่งต่อ รพ.อื่น',
  'ยากระตุ้นความดัน',
  'ยาลดอาการเหนื่อยหอบ',
  'ให้อาหารทางสายยาง',
  'เจาะคอ',
  'ผ่าตัด',
  'ฟอกไต',
  'การรักษาอื่นๆ',
  'สถานที่ช่วงเวลาสุดท้าย',
  'ความต้องการด้านจิตวิญญาณ',
  'หมายเหตุ',
  'ลายเซ็นผู้ป่วย/ผู้แทน',
  'ลายเซ็นพยาน',
  'ชื่อพยาน',
  'บุคลากรผู้ร่วมวางแผน',
  'วิชาชีพ',
];

function buildExportRows(records: AcpRecord[], formatNumericAsCsvFormula: boolean): Array<Array<string | number>> {
  return records.map((r) => {
    const completeness = getRecordCompleteness(r);

    const participantList: string[] = [];
    if (r.participants.patient) participantList.push('ผู้ป่วย');
    if (r.participants.relativeCaregiver) {
      participantList.push(
        r.participants.relativeCaregiverName
          ? `ญาติ/ผู้ดูแล (${r.participants.relativeCaregiverName})`
          : 'ญาติ/ผู้ดูแล'
      );
    }
    if (r.participants.physician) {
      participantList.push(
        r.participants.physicianName ? `แพทย์ (${r.participants.physicianName})` : 'แพทย์'
      );
    }
    if (r.participants.nurse) {
      participantList.push(
        r.participants.nurseName ? `พยาบาล (${r.participants.nurseName})` : 'พยาบาล'
      );
    }

    const capacityList: string[] = [];
    if (r.formType === 'surrogate') {
      if (r.capacityCriteria.notUnderstand) capacityList.push('ข้อ 1');
      if (r.capacityCriteria.cannotRemember) capacityList.push('ข้อ 2');
      if (r.capacityCriteria.cannotChoose) capacityList.push('ข้อ 3');
      if (r.capacityCriteria.cannotReason) capacityList.push('ข้อ 4');
    }

    const fmtTextNum = (val: string) => {
      if (!val) return '';
      if (formatNumericAsCsvFormula) return `="${val.replace(/"/g, '')}"`;
      return val;
    };

    return [
      r.id,
      r.formType === 'patient' ? 'สำหรับผู้ป่วย' : 'สำหรับผู้ตัดสินใจแทนผู้ป่วย',
      formatStatusLabel(r.status),
      completeness.isComplete
        ? 'ครบถ้วนสมบูรณ์'
        : `ยังไม่ครบ (${completeness.missingItems.join(', ')})`,
      r.facilityName,
      formatThaiDate(r.counselingDate),
      r.patientFirstName,
      r.patientLastName,
      r.patientAge,
      fmtTextNum(r.nationalId),
      fmtTextNum(r.phone),
      fmtTextNum(r.secondaryContactPhone || ''),
      r.address,
      r.diagnosis,
      r.underlyingConditions || '',
      r.drugAllergies || '',
      r.vitalSigns?.bloodPressure || '',
      r.vitalSigns?.heartRate || '',
      r.vitalSigns?.oxygenSaturation || '',
      r.attendingPhysician,
      r.healthCoverage,
      participantList.join(', '),
      r.formType === 'surrogate' ? capacityList.join(', ') || '-' : '-',
      r.surrogateName,
      r.surrogateRelation,
      fmtTextNum(r.surrogatePhone),
      formatPreferenceLabel(r.preferences.cpr),
      formatPreferenceLabel(r.preferences.intubation),
      formatPreferenceLabel(r.preferences.referral),
      formatPreferenceLabel(r.preferences.vasopressors),
      formatPreferenceLabel(r.preferences.dyspneaMedication),
      formatPreferenceLabel(r.preferences.tubeFeeding),
      formatPreferenceLabel(r.preferences.tracheostomy),
      formatPreferenceLabel(r.preferences.surgery),
      formatPreferenceLabel(r.preferences.dialysis),
      r.preferences.otherText,
      formatPreferredPlace(r.preferredPlace, r.preferredPlaceOther),
      r.spiritualNeeds,
      r.notes,
      r.primarySignerSignature ? 'ลงนามแล้ว' : 'ยังไม่ลงนาม',
      r.witnessSignature ? 'ลงนามแล้ว' : 'ยังไม่ลงนาม',
      r.witnessName ? `${r.witnessName}${r.witnessRelation ? ` (${r.witnessRelation})` : ''}` : '',
      r.clinicianName,
      r.clinicianProfession,
    ];
  });
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRecordsToCsv(records: AcpRecord[], filenamePrefix = 'donphut-acp-report'): void {
  const rows = buildExportRows(records, true);
  const csvContent =
    '\uFEFF' +
    [
      EXPORT_HEADERS.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(blob, `${filenamePrefix}-${dateStamp}.csv`);
}

export function exportRecordsToExcel(records: AcpRecord[], filenamePrefix = 'donphut-acp-report'): void {
  const rows = buildExportRows(records, false);

  const headerCells = EXPORT_HEADERS.map(
    (h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
  ).join('');

  const dataRowsXml = rows
    .map((row) => {
      const cells = row
        .map((cell, idx) => {
          const isNumericAge = idx === 8 && typeof cell === 'number';
          const type = isNumericAge ? 'Number' : 'String';
          return `<Cell><Data ss:Type="${type}">${escapeXml(cell)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Tahoma" ss:Size="10" ss:Color="#0F172A"/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:FontName="Tahoma" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0F766E" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="ACP_Report">
  <Table>
   <Row>${headerCells}</Row>
   ${dataRowsXml}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([workbookXml], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(blob, `${filenamePrefix}-${dateStamp}.xls`);
}

export interface SystemBackupBundle {
  metadata: {
    app: string;
    version: string;
    exportedAt: string;
    exportedBy: string;
    recordCount: number;
    facilityCount: number;
  };
  facilities: Array<Omit<Facility, 'createdAt'>>;
  acp_records: Array<Omit<AcpRecord, 'createdAt' | 'updatedAt'>>;
}

export function exportSystemBackupJson(
  records: AcpRecord[],
  facilities: Facility[],
  exportedBy: string
): SystemBackupBundle {
  const cleanFacilities = facilities.map(({ createdAt: _c, ...rest }) => rest);
  const cleanRecords = records.map(({ createdAt: _c, updatedAt: _u, ...rest }) => rest);

  const bundle: SystemBackupBundle = {
    metadata: {
      app: 'Donphut Hospital ACP Documentation',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      exportedBy,
      recordCount: cleanRecords.length,
      facilityCount: cleanFacilities.length,
    },
    facilities: cleanFacilities,
    acp_records: cleanRecords,
  };

  const jsonStr = JSON.stringify(bundle, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(blob, `donphut-acp-backup-${dateStamp}.json`);
  return bundle;
}

export function parseSystemBackupJson(rawText: string): SystemBackupBundle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('ไฟล์ที่เลือกไม่ใช่รูปแบบ JSON ที่ถูกต้อง');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('โครงสร้างไฟล์สำรองข้อมูลไม่ถูกต้อง');
  }

  const obj = parsed as Partial<SystemBackupBundle>;
  if (!Array.isArray(obj.acp_records)) {
    throw new Error('ไม่พบรายการข้อมูลผู้ป่วย (acp_records) ในไฟล์สำรองข้อมูล');
  }

  const validRecords = obj.acp_records.filter(
    (item) =>
      item &&
      typeof item === 'object' &&
      typeof item.patientFirstName === 'string' &&
      typeof item.patientLastName === 'string' &&
      item.preferences &&
      typeof item.preferences === 'object'
  );

  if (validRecords.length === 0 && obj.acp_records.length > 0) {
    throw new Error('ข้อมูลผู้ป่วยในไฟล์สำรองไม่ตรงตามโครงสร้างของระบบ ACP');
  }

  return {
    metadata: {
      app: obj.metadata?.app || 'Donphut Hospital ACP Documentation',
      version: obj.metadata?.version || '1.0',
      exportedAt: obj.metadata?.exportedAt || '',
      exportedBy: obj.metadata?.exportedBy || 'ไม่ระบุ',
      recordCount: validRecords.length,
      facilityCount: Array.isArray(obj.facilities) ? obj.facilities.length : 0,
    },
    facilities: Array.isArray(obj.facilities) ? obj.facilities : [],
    acp_records: validRecords,
  };
}

export interface ExecutiveFacilityRow {
  id: string;
  name: string;
  type: Facility['type'];
  subdistrict: string;
  total: number;
  sharePct: number;
  patientForm: number;
  surrogateForm: number;
  activeCount: number;
  revisedCount: number;
  archivedCount: number;
  completeCount: number;
  completePct: number;
  noCprCount: number;
  noIntubationCount: number;
  homePlaceCount: number;
  annualDueCount: number;
}

export interface ExecutiveReportSummary {
  scopedCount: number;
  hospitalTotal: number;
  pcuTotal: number;
  activeFacilityCount: number;
  patientFormCount: number;
  surrogateFormCount: number;
  activeStatusCount: number;
  revisedStatusCount: number;
  archivedStatusCount: number;
  completeCount: number;
  completeRate: number;
  primarySigCount: number;
  witnessSigCount: number;
  surrogateDesignatedCount: number;
  annualDueCount: number;
  approachingAnnualCount: number;
  preferredPlaceCounts: {
    home: number;
    hospital: number;
    other: number;
    unset: number;
  };
  preferenceBreakdown: Array<{
    key: string;
    label: string;
    decline: number;
    accept: number;
    undecided: number;
  }>;
  facilityRows: ExecutiveFacilityRow[];
}

export function buildExecutiveReportSummary(
  scopedRecords: AcpRecord[],
  facilities: Facility[]
): ExecutiveReportSummary {
  const nowDate = new Date();
  const oneYearAgo = new Date(nowDate);
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const oneYearCutoffIso = oneYearAgo.toISOString().slice(0, 10);

  const elevenMonthsAgo = new Date(nowDate);
  elevenMonthsAgo.setMonth(elevenMonthsAgo.getMonth() - 11);
  const elevenMonthCutoffIso = elevenMonthsAgo.toISOString().slice(0, 10);

  const scopedCount = scopedRecords.length;
  const safeDenom = Math.max(1, scopedCount);

  const facMap = new Map<string, ExecutiveFacilityRow>();
  facilities.forEach((f) => {
    facMap.set(f.id, {
      id: f.id,
      name: f.name,
      type: f.type,
      subdistrict: f.subdistrict || '',
      total: 0,
      sharePct: 0,
      patientForm: 0,
      surrogateForm: 0,
      activeCount: 0,
      revisedCount: 0,
      archivedCount: 0,
      completeCount: 0,
      completePct: 0,
      noCprCount: 0,
      noIntubationCount: 0,
      homePlaceCount: 0,
      annualDueCount: 0,
    });
  });

  let patientFormCount = 0;
  let surrogateFormCount = 0;
  let activeStatusCount = 0;
  let revisedStatusCount = 0;
  let archivedStatusCount = 0;
  let completeCount = 0;
  let primarySigCount = 0;
  let witnessSigCount = 0;
  let surrogateDesignatedCount = 0;
  let annualDueCount = 0;
  let approachingAnnualCount = 0;
  const preferredPlaceCounts = { home: 0, hospital: 0, other: 0, unset: 0 };

  scopedRecords.forEach((r) => {
    const comp = getRecordCompleteness(r);
    if (r.formType === 'patient') patientFormCount += 1;
    else surrogateFormCount += 1;

    if (r.status === 'active') activeStatusCount += 1;
    else if (r.status === 'revised') revisedStatusCount += 1;
    else archivedStatusCount += 1;

    if (comp.isComplete) completeCount += 1;
    if (comp.hasPrimarySignature) primarySigCount += 1;
    if (comp.hasWitnessSignature) witnessSigCount += 1;
    if (comp.hasSurrogateName) surrogateDesignatedCount += 1;

    if (r.preferredPlace === 'home') preferredPlaceCounts.home += 1;
    else if (r.preferredPlace === 'hospital') preferredPlaceCounts.hospital += 1;
    else if (r.preferredPlace === 'other') preferredPlaceCounts.other += 1;
    else preferredPlaceCounts.unset += 1;

    const isAnnualDue =
      r.status !== 'archived' && Boolean(r.counselingDate) && r.counselingDate <= oneYearCutoffIso;
    if (isAnnualDue) annualDueCount += 1;
    else if (
      r.status !== 'archived' &&
      Boolean(r.counselingDate) &&
      r.counselingDate > oneYearCutoffIso &&
      r.counselingDate <= elevenMonthCutoffIso
    ) {
      approachingAnnualCount += 1;
    }

    let row = facMap.get(r.facilityId);
    if (!row) {
      row = {
        id: r.facilityId,
        name: r.facilityName || r.facilityId,
        type: 'other',
        subdistrict: '',
        total: 0,
        sharePct: 0,
        patientForm: 0,
        surrogateForm: 0,
        activeCount: 0,
        revisedCount: 0,
        archivedCount: 0,
        completeCount: 0,
        completePct: 0,
        noCprCount: 0,
        noIntubationCount: 0,
        homePlaceCount: 0,
        annualDueCount: 0,
      };
      facMap.set(r.facilityId, row);
    }

    row.total += 1;
    if (r.formType === 'patient') row.patientForm += 1;
    else row.surrogateForm += 1;
    if (r.status === 'active') row.activeCount += 1;
    else if (r.status === 'revised') row.revisedCount += 1;
    else row.archivedCount += 1;
    if (comp.isComplete) row.completeCount += 1;
    if (r.preferences.cpr === 'decline') row.noCprCount += 1;
    if (r.preferences.intubation === 'decline') row.noIntubationCount += 1;
    if (r.preferredPlace === 'home') row.homePlaceCount += 1;
    if (isAnnualDue) row.annualDueCount += 1;
  });

  const facilityRows = Array.from(facMap.values())
    .map((row) => ({
      ...row,
      sharePct: scopedCount === 0 ? 0 : Math.round((row.total / safeDenom) * 100),
      completePct: row.total === 0 ? 0 : Math.round((row.completeCount / row.total) * 100),
    }))
    .sort((a, b) => {
      if (a.type === 'hospital' && b.type !== 'hospital') return -1;
      if (a.type !== 'hospital' && b.type === 'hospital') return 1;
      return b.total - a.total;
    });

  const hospitalTotal = facilityRows
    .filter((r) => r.type === 'hospital')
    .reduce((sum, r) => sum + r.total, 0);
  const pcuTotal = facilityRows
    .filter((r) => r.type !== 'hospital')
    .reduce((sum, r) => sum + r.total, 0);
  const activeFacilityCount = facilityRows.filter((r) => r.total > 0).length;

  const prefDefs: Array<{
    key: keyof AcpRecordData['preferences'];
    label: string;
  }> = [
    { key: 'cpr', label: '1. การนวดหัวใจผายปอดกู้ชีพ (CPR)' },
    { key: 'intubation', label: '2. การใส่ท่อช่วยหายใจและเครื่องช่วยหายใจ' },
    { key: 'referral', label: '3. การส่งต่อไปรักษาต่อยังโรงพยาบาลอื่น' },
    { key: 'vasopressors', label: '4. การใช้ยากระตุ้นความดันโลหิต' },
    { key: 'dyspneaMedication', label: '5. ยาบรรเทาอาการเหนื่อยหอบ/ความไม่สุขสบาย' },
    { key: 'tubeFeeding', label: '6.1 การให้อาหารทางสายยาง' },
    { key: 'tracheostomy', label: '6.2 การเจาะคอเพื่อช่วยหายใจ' },
    { key: 'surgery', label: '6.3 การผ่าตัดใหญ่' },
    { key: 'dialysis', label: '6.4 การฟอกเลือดล้างไต' },
  ];

  const preferenceBreakdown = prefDefs.map((item) => {
    let decline = 0;
    let accept = 0;
    let undecided = 0;
    scopedRecords.forEach((r) => {
      const val = r.preferences[item.key];
      if (val === 'decline') decline += 1;
      else if (val === 'accept') accept += 1;
      else undecided += 1;
    });
    return { key: item.key, label: item.label, decline, accept, undecided };
  });

  return {
    scopedCount,
    hospitalTotal,
    pcuTotal,
    activeFacilityCount,
    patientFormCount,
    surrogateFormCount,
    activeStatusCount,
    revisedStatusCount,
    archivedStatusCount,
    completeCount,
    completeRate: scopedCount === 0 ? 0 : Math.round((completeCount / safeDenom) * 100),
    primarySigCount,
    witnessSigCount,
    surrogateDesignatedCount,
    annualDueCount,
    approachingAnnualCount,
    preferredPlaceCounts,
    preferenceBreakdown,
    facilityRows,
  };
}

export function exportExecutiveSummaryExcel(
  scopedRecords: AcpRecord[],
  facilities: Facility[],
  fiscalYearLabel: string,
  filenamePrefix = 'donphut-moph-executive-summary'
): void {
  const summary = buildExecutiveReportSummary(scopedRecords, facilities);

  const facilityHeaders = [
    'ลำดับ',
    'หน่วยบริการ (รพ. / รพ.สต.)',
    'ตำบล',
    'รวมทั้งหมด (ราย)',
    'สัดส่วน (%)',
    'ฉบับผู้ป่วย (ราย)',
    'ฉบับผู้ตัดสินใจแทน (ราย)',
    'แผนปัจจุบัน (ราย)',
    'ทบทวนแล้ว (ราย)',
    'เก็บถาวร (ราย)',
    'เอกสารสมบูรณ์ (ราย)',
    'อัตราความสมบูรณ์ (%)',
    'ไม่รับ CPR (ราย)',
    'ไม่ใส่ท่อช่วยหายใจ (ราย)',
    'ประสงค์ดูแลที่บ้าน (ราย)',
    'ครบกำหนดทบทวน >1 ปี (ราย)',
  ];

  const makeRowXml = (cells: Array<{ value: string | number; type: 'String' | 'Number'; style?: string }>) =>
    `<Row>${cells
      .map(
        (c) =>
          `<Cell${c.style ? ` ss:StyleID="${c.style}"` : ''}><Data ss:Type="${c.type}">${escapeXml(
            c.value
          )}</Data></Cell>`
      )
      .join('')}</Row>`;

  const facHeaderRow = makeRowXml(
    facilityHeaders.map((h) => ({ value: h, type: 'String', style: 'Header' }))
  );

  const facDataRows = summary.facilityRows
    .map((row, index) =>
      makeRowXml([
        { value: index + 1, type: 'Number' },
        { value: row.name, type: 'String' },
        { value: row.subdistrict || '-', type: 'String' },
        { value: row.total, type: 'Number' },
        { value: row.sharePct, type: 'Number' },
        { value: row.patientForm, type: 'Number' },
        { value: row.surrogateForm, type: 'Number' },
        { value: row.activeCount, type: 'Number' },
        { value: row.revisedCount, type: 'Number' },
        { value: row.archivedCount, type: 'Number' },
        { value: row.completeCount, type: 'Number' },
        { value: row.completePct, type: 'Number' },
        { value: row.noCprCount, type: 'Number' },
        { value: row.noIntubationCount, type: 'Number' },
        { value: row.homePlaceCount, type: 'Number' },
        { value: row.annualDueCount, type: 'Number' },
      ])
    )
    .join('');

  const totalRow = makeRowXml([
    { value: '', type: 'String', style: 'Total' },
    { value: 'รวมทั้งเครือข่ายอำเภอดอนพุด', type: 'String', style: 'Total' },
    { value: 'ทุกตำบล', type: 'String', style: 'Total' },
    { value: summary.scopedCount, type: 'Number', style: 'Total' },
    { value: summary.scopedCount > 0 ? 100 : 0, type: 'Number', style: 'Total' },
    { value: summary.patientFormCount, type: 'Number', style: 'Total' },
    { value: summary.surrogateFormCount, type: 'Number', style: 'Total' },
    { value: summary.activeStatusCount, type: 'Number', style: 'Total' },
    { value: summary.revisedStatusCount, type: 'Number', style: 'Total' },
    { value: summary.archivedStatusCount, type: 'Number', style: 'Total' },
    { value: summary.completeCount, type: 'Number', style: 'Total' },
    { value: summary.completeRate, type: 'Number', style: 'Total' },
    {
      value: summary.facilityRows.reduce((s, r) => s + r.noCprCount, 0),
      type: 'Number',
      style: 'Total',
    },
    {
      value: summary.facilityRows.reduce((s, r) => s + r.noIntubationCount, 0),
      type: 'Number',
      style: 'Total',
    },
    { value: summary.preferredPlaceCounts.home, type: 'Number', style: 'Total' },
    { value: summary.annualDueCount, type: 'Number', style: 'Total' },
  ]);

  const indicatorHeader = makeRowXml([
    { value: 'ตัวชี้วัด / หัวข้อความประสงค์การรักษา', type: 'String', style: 'Header' },
    { value: 'ไม่ต้องการ (ราย)', type: 'String', style: 'Header' },
    { value: 'ต้องการ (ราย)', type: 'String', style: 'Header' },
    { value: 'ไม่ระบุ (ราย)', type: 'String', style: 'Header' },
  ]);

  const prefRowsXml = summary.preferenceBreakdown
    .map((p) =>
      makeRowXml([
        { value: p.label, type: 'String' },
        { value: p.decline, type: 'Number' },
        { value: p.accept, type: 'Number' },
        { value: p.undecided, type: 'Number' },
      ])
    )
    .join('');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Tahoma" ss:Size="10" ss:Color="#0F172A"/>
  </Style>
  <Style ss:ID="Title">
   <Font ss:FontName="Tahoma" ss:Size="12" ss:Bold="1" ss:Color="#0F172A"/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:FontName="Tahoma" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0F766E" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="Total">
   <Font ss:FontName="Tahoma" ss:Size="10" ss:Bold="1" ss:Color="#0F172A"/>
   <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Summary_By_Facility">
  <Table>
   ${makeRowXml([
     {
       value: `รายงานสรุปสถิติการวางแผนดูแลล่วงหน้า (ACP) เครือข่ายอำเภอดอนพุด จังหวัดสระบุรี · ${fiscalYearLabel}`,
       type: 'String',
       style: 'Title',
     },
   ])}
   ${facHeaderRow}
   ${facDataRows}
   ${totalRow}
  </Table>
 </Worksheet>
 <Worksheet ss:Name="Clinical_Indicators">
  <Table>
   ${makeRowXml([
     {
       value: `สรุปผลความประสงค์การดูแลรักษาล่วงหน้า · ${fiscalYearLabel}`,
       type: 'String',
       style: 'Title',
     },
   ])}
   ${indicatorHeader}
   ${prefRowsXml}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([workbookXml], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(blob, `${filenamePrefix}-${dateStamp}.xls`);
}

