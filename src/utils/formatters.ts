import {
  MAX_LENGTHS,
  VALID_ID_REGEX,
  type AcpRecord,
  type AcpRecordData,
  type Facility,
  type PreferenceChoice,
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
    diagnosis: truncateStr(input.diagnosis, MAX_LENGTHS.diagnosis),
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
  'ที่อยู่',
  'โรคหรือภาวะเจ็บป่วย',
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
      r.address,
      r.diagnosis,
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

