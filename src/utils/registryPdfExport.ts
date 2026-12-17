import { jsPDF } from 'jspdf';
import type { AcpRecord } from '../types/acp';
import {
  formatNationalId,
  formatPreferenceLabel,
  formatPreferredPlace,
  formatStatusLabel,
  formatThaiDate,
  formatThaiDateTime,
  getRecordCompleteness,
} from './formatters';

export interface RegistryPdfOptions {
  filenamePrefix?: string;
  filterSummary?: string;
  exporterName?: string;
  includeVitalSigns?: boolean;
  includeContactInfo?: boolean;
  includeSignOff?: boolean;
}

const PAGE_W = 2480; // A4 Landscape at ~212 DPI
const PAGE_H = 1754;
const PAD_X = 80;
const CONTENT_W = PAGE_W - PAD_X * 2; // 2320
const PAD_TOP = 64;
const FOOTER_Y = PAGE_H - 58;
const MAX_BODY_Y = PAGE_H - 96;

const FONT_SANS = `'Plus Jakarta Sans', 'Noto Sans Thai', -apple-system, BlinkMacSystemFont, sans-serif`;
const FONT_MONO = `'JetBrains Mono', 'Noto Sans Thai', monospace`;

const EMBLEM_SVG = `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="32" cy="32" r="30" fill="#FFFFFF" stroke="#0F766E" stroke-width="2.5"/>
  <circle cx="32" cy="32" r="24.5" fill="#F0FDFA" stroke="#0F766E" stroke-width="1"/>
  <path d="M32 14V50M25 20.5C27.5 18 36.5 18 39 20.5C41 22.5 39 26.5 32 28C25 29.5 23 33.5 25 36C27.5 38.5 36.5 38.5 39 36" stroke="#0F766E" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M19 21C23 19 27 21 32 25C37 21 41 19 45 21C43.5 26 39 28.5 32 28.5C25 28.5 20.5 26 19 21Z" fill="#0F766E" fill-opacity="0.16" stroke="#0F766E" stroke-width="1.6" stroke-linejoin="round"/>
  <circle cx="32" cy="13" r="2.2" fill="#0F766E"/>
</svg>`;

let cachedEmblemImg: HTMLImageElement | null = null;

function loadEmblemImage(): Promise<HTMLImageElement | null> {
  if (cachedEmblemImg) return Promise.resolve(cachedEmblemImg);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      cachedEmblemImg = img;
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(EMBLEM_SVG)}`;
  });
}

function segmentWords(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const seg = new Intl.Segmenter('th', { granularity: 'word' });
      return Array.from(seg.segment(clean), (s) => s.segment);
    } catch {
      // Fallback below
    }
  }
  return clean.split(/(\s+)/);
}

function segmentGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
      return Array.from(seg.segment(text), (s) => s.segment);
    } catch {
      // Fallback below
    }
  }
  return Array.from(text);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: string
): string[] {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return [];
  ctx.font = font;
  if (ctx.measureText(trimmed).width <= maxWidth) {
    return [trimmed];
  }

  const tokens = segmentWords(trimmed);
  const lines: string[] = [];
  let current = '';

  const pushGraphemeBroken = (token: string) => {
    const graphemes = segmentGraphemes(token);
    for (const g of graphemes) {
      const test = current + g;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current.trimEnd());
        current = g.trimStart();
      } else {
        current = test;
      }
    }
  };

  for (const token of tokens) {
    const candidate = current + token;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (!current.trim()) {
      pushGraphemeBroken(token);
    } else {
      lines.push(current.trimEnd());
      const next = token.trimStart();
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        current = '';
        pushGraphemeBroken(next);
      }
    }
  }

  if (current.trim()) {
    lines.push(current.trimEnd());
  }

  return lines;
}

interface CellLine {
  text: string;
  font: string;
  color: string;
  lineHeight: number;
}

interface PreparedRow {
  columns: CellLine[][];
  rowHeight: number;
}

interface ColumnDef {
  header: string;
  width: number;
  align?: 'left' | 'center';
}

function createPageCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ไม่สามารถสร้าง Canvas สำหรับส่งออก PDF ได้');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.textBaseline = 'top';
  return { canvas, ctx };
}

function drawFirstPageHeader(
  ctx: CanvasRenderingContext2D,
  emblem: HTMLImageElement | null,
  records: AcpRecord[],
  options: RegistryPdfOptions
): number {
  let y = PAD_TOP;

  // Top Header Row
  if (emblem) {
    ctx.drawImage(emblem, PAD_X, y, 86, 86);
  }

  const titleX = emblem ? PAD_X + 108 : PAD_X;
  ctx.fillStyle = '#0F766E';
  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.fillText('กระทรวงสาธารณสุข · สำนักงานสาธารณสุขจังหวัดสระบุรี · คปสอ.ดอนพุด', titleX, y + 2);

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 32px ${FONT_SANS}`;
  ctx.fillText('ทะเบียนสรุปรายชื่อผู้ป่วยวางแผนดูแลรักษาล่วงหน้า (Advance Care Planning : ACP)', titleX, y + 30);

  ctx.fillStyle = '#475569';
  ctx.font = `500 20px ${FONT_SANS}`;
  ctx.fillText('เครือข่ายบริการสุขภาพอำเภอดอนพุด จังหวัดสระบุรี (โรงพยาบาลดอนพุด และ รพ.สต. ในเครือข่าย)', titleX, y + 70);

  // Right export timestamp & presenter
  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillText(`วันที่พิมพ์/ส่งออก: ${formatThaiDateTime(new Date())}`, PAGE_W - PAD_X, y + 10);
  if (options.exporterName) {
    ctx.fillStyle = '#64748B';
    ctx.font = `500 18px ${FONT_SANS}`;
    ctx.fillText(`ผู้ส่งออกรายงาน: ${options.exporterName}`, PAGE_W - PAD_X, y + 40);
  }
  ctx.textAlign = 'left';

  y += 108;

  // Heavy double-weight rule
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(PAD_X, y, CONTENT_W, 3);
  y += 16;

  // Active Filter Scope Bar
  const filterText =
    options.filterSummary?.trim() || 'แสดงทั้งหมด (ไม่จำกัดหน่วยบริการ สถานะ และปีงบประมาณ)';
  const filterLines = wrapTextLines(
    ctx,
    `เงื่อนไขการกรองข้อมูล: ${filterText}`,
    CONTENT_W - 36,
    `500 19px ${FONT_SANS}`
  );
  const filterBoxH = Math.max(46, filterLines.length * 26 + 20);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(PAD_X, y, CONTENT_W, filterBoxH);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(PAD_X, y, CONTENT_W, filterBoxH);

  ctx.fillStyle = '#1E293B';
  ctx.font = `500 19px ${FONT_SANS}`;
  filterLines.forEach((line, idx) => {
    ctx.fillText(line, PAD_X + 18, y + 12 + idx * 26);
  });

  y += filterBoxH + 14;

  // KPI Summary Strip
  const patientCount = records.filter((r) => r.formType === 'patient').length;
  const surrogateCount = records.filter((r) => r.formType === 'surrogate').length;
  const noCprCount = records.filter((r) => r.preferences.cpr === 'decline').length;
  const completeCount = records.filter((r) => getRecordCompleteness(r).isComplete).length;

  const kpis = [
    { label: 'จำนวนผู้ป่วยตามตัวกรอง', value: `${records.length} ราย`, color: '#0F172A' },
    { label: 'สำหรับผู้ป่วย / ผู้ตัดสินใจแทน', value: `${patientCount} / ${surrogateCount} ราย`, color: '#0F766E' },
    { label: 'ไม่ประสงค์นวดหัวใจ (No CPR)', value: `${noCprCount} ราย`, color: '#1E293B' },
    { label: 'เอกสารและลายเซ็นครบถ้วน', value: `${completeCount} ราย`, color: '#0F766E' },
  ];

  const kpiW = CONTENT_W / 4;
  const kpiH = 74;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(PAD_X, y, CONTENT_W, kpiH);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(PAD_X, y, CONTENT_W, kpiH);

  kpis.forEach((kpi, idx) => {
    const cellX = PAD_X + idx * kpiW;
    if (idx > 0) {
      ctx.beginPath();
      ctx.moveTo(cellX, y);
      ctx.lineTo(cellX, y + kpiH);
      ctx.stroke();
    }
    ctx.fillStyle = '#64748B';
    ctx.font = `500 17px ${FONT_SANS}`;
    ctx.fillText(kpi.label, cellX + 18, y + 12);

    ctx.fillStyle = kpi.color;
    ctx.font = `700 24px ${FONT_SANS}`;
    ctx.fillText(kpi.value, cellX + 18, y + 38);
  });

  return y + kpiH + 18;
}

function drawContinuationHeader(
  ctx: CanvasRenderingContext2D,
  options: RegistryPdfOptions
): number {
  let y = PAD_TOP;
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillText(
    'ทะเบียนสรุปรายชื่อผู้ป่วยวางแผนดูแลรักษาล่วงหน้า (ACP) · คปสอ.ดอนพุด จังหวัดสระบุรี (ต่อ)',
    PAD_X,
    y
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = `500 17px ${FONT_SANS}`;
  ctx.fillText(formatThaiDateTime(new Date()), PAGE_W - PAD_X, y + 4);
  ctx.textAlign = 'left';

  if (options.filterSummary) {
    ctx.fillStyle = '#475569';
    ctx.font = `500 17px ${FONT_SANS}`;
    const shortLines = wrapTextLines(
      ctx,
      `เงื่อนไข: ${options.filterSummary}`,
      CONTENT_W,
      `500 17px ${FONT_SANS}`
    );
    ctx.fillText(shortLines[0] ?? '', PAD_X, y + 32);
    y += 58;
  } else {
    y += 38;
  }

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(PAD_X, y, CONTENT_W, 2);
  return y + 14;
}

function drawTableHeader(
  ctx: CanvasRenderingContext2D,
  columns: ColumnDef[],
  startY: number
): number {
  const headerH = 54;
  ctx.fillStyle = '#0F766E';
  ctx.fillRect(PAD_X, startY, CONTENT_W, headerH);

  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(PAD_X, startY, CONTENT_W, headerH);

  let x = PAD_X;
  columns.forEach((col, idx) => {
    if (idx > 0) {
      ctx.strokeStyle = '#115E59';
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.lineTo(x, startY + headerH);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 19px ${FONT_SANS}`;
    if (col.align === 'center') {
      ctx.textAlign = 'center';
      ctx.fillText(col.header, x + col.width / 2, startY + 16);
      ctx.textAlign = 'left';
    } else {
      ctx.fillText(col.header, x + 12, startY + 16);
    }
    x += col.width;
  });

  return startY + headerH;
}

function prepareRow(
  ctx: CanvasRenderingContext2D,
  record: AcpRecord,
  index: number,
  columns: ColumnDef[],
  options: RegistryPdfOptions
): PreparedRow {
  const includeVitals = options.includeVitalSigns !== false;
  const includeContact = options.includeContactInfo !== false;
  const completeness = getRecordCompleteness(record);

  const cellPad = 24;
  const colLines: CellLine[][] = [];

  const pushWrapped = (
    target: CellLine[],
    text: string,
    maxW: number,
    font: string,
    color: string,
    lineHeight: number
  ) => {
    const wrapped = wrapTextLines(ctx, text, maxW, font);
    wrapped.forEach((w) => target.push({ text: w, font, color, lineHeight }));
  };

  // Col 0: #
  colLines.push([
    {
      text: String(index + 1),
      font: `600 19px ${FONT_MONO}`,
      color: '#334155',
      lineHeight: 26,
    },
  ]);

  // Col 1: Patient Name / Age / National ID / Phone
  const c1: CellLine[] = [];
  pushWrapped(
    c1,
    `${record.patientFirstName} ${record.patientLastName} (${record.patientAge} ปี)`,
    columns[1].width - cellPad,
    `700 19px ${FONT_SANS}`,
    '#0F172A',
    26
  );
  if (includeContact) {
    const idLabel = record.nationalId ? formatNationalId(record.nationalId) : 'ไม่ระบุเลขบัตร';
    pushWrapped(
      c1,
      `บัตร: ${idLabel}`,
      columns[1].width - cellPad,
      `400 17px ${FONT_MONO}`,
      '#475569',
      23
    );
    const phones = [record.phone, record.secondaryContactPhone ? `สำรอง ${record.secondaryContactPhone}` : '']
      .filter(Boolean)
      .join(' · ');
    if (phones) {
      pushWrapped(
        c1,
        `โทร: ${phones}`,
        columns[1].width - cellPad,
        `400 17px ${FONT_SANS}`,
        '#475569',
        23
      );
    }
  }
  colLines.push(c1);

  // Col 2: Facility / Counseling Date
  const c2: CellLine[] = [];
  pushWrapped(
    c2,
    record.facilityName || '-',
    columns[2].width - cellPad,
    `600 18px ${FONT_SANS}`,
    '#0F172A',
    25
  );
  pushWrapped(
    c2,
    `วันที่: ${formatThaiDate(record.counselingDate)}`,
    columns[2].width - cellPad,
    `400 17px ${FONT_SANS}`,
    '#475569',
    23
  );
  if (record.healthCoverage) {
    pushWrapped(
      c2,
      record.healthCoverage,
      columns[2].width - cellPad,
      `400 16px ${FONT_SANS}`,
      '#64748B',
      22
    );
  }
  colLines.push(c2);

  // Col 3: Form Type / Status / Completeness
  const c3: CellLine[] = [];
  pushWrapped(
    c3,
    record.formType === 'patient' ? 'สำหรับผู้ป่วย' : 'ผู้ตัดสินใจแทน',
    columns[3].width - cellPad,
    `700 18px ${FONT_SANS}`,
    record.formType === 'patient' ? '#3F6212' : '#0369A1',
    25
  );
  pushWrapped(
    c3,
    `สถานะ: ${formatStatusLabel(record.status)}`,
    columns[3].width - cellPad,
    `500 17px ${FONT_SANS}`,
    '#334155',
    23
  );
  pushWrapped(
    c3,
    completeness.isComplete ? 'ครบถ้วนสมบูรณ์' : `ขาด ${completeness.missingItems[0]}`,
    columns[3].width - cellPad,
    `600 16px ${FONT_SANS}`,
    completeness.isComplete ? '#0F766E' : '#B45309',
    22
  );
  colLines.push(c3);

  // Col 4: Diagnosis & Vital Signs
  const c4: CellLine[] = [];
  pushWrapped(
    c4,
    record.diagnosis || 'ไม่ระบุโรค/ภาวะเจ็บป่วย',
    columns[4].width - cellPad,
    `500 18px ${FONT_SANS}`,
    '#0F172A',
    25
  );
  if (includeVitals) {
    const bp = record.vitalSigns?.bloodPressure;
    const hr = record.vitalSigns?.heartRate;
    const spo2 = record.vitalSigns?.oxygenSaturation;
    if (bp || hr || spo2) {
      const parts: string[] = [];
      if (bp) parts.push(`BP ${bp}`);
      if (hr) parts.push(`HR ${hr}`);
      if (spo2) parts.push(`SpO₂ ${spo2}%`);
      const isLowSpo2 = Boolean(spo2 && Number(spo2) < 94);
      pushWrapped(
        c4,
        parts.join(' · '),
        columns[4].width - cellPad,
        `600 16px ${FONT_MONO}`,
        isLowSpo2 ? '#B45309' : '#0F766E',
        23
      );
    } else {
      pushWrapped(
        c4,
        'สัญญาณชีพ: -',
        columns[4].width - cellPad,
        `400 16px ${FONT_SANS}`,
        '#94A3B8',
        22
      );
    }
  }
  colLines.push(c4);

  // Col 5: Preferences Summary
  const c5: CellLine[] = [];
  pushWrapped(
    c5,
    `CPR: ${formatPreferenceLabel(record.preferences.cpr)} · ใส่ท่อ: ${formatPreferenceLabel(record.preferences.intubation)}`,
    columns[5].width - cellPad,
    `600 18px ${FONT_SANS}`,
    '#0F172A',
    25
  );
  pushWrapped(
    c5,
    `ส่งต่อ: ${formatPreferenceLabel(record.preferences.referral)} · ยาหอบ: ${formatPreferenceLabel(record.preferences.dyspneaMedication)}`,
    columns[5].width - cellPad,
    `400 17px ${FONT_SANS}`,
    '#475569',
    23
  );
  pushWrapped(
    c5,
    `สถานที่ช่วงสุดท้าย: ${formatPreferredPlace(record.preferredPlace, record.preferredPlaceOther)}`,
    columns[5].width - cellPad,
    `500 17px ${FONT_SANS}`,
    '#334155',
    23
  );
  colLines.push(c5);

  // Col 6: Surrogate / Attending Physician / Clinician
  const c6: CellLine[] = [];
  const surrogateLabel = record.surrogateName
    ? `${record.surrogateName}${record.surrogateRelation ? ` (${record.surrogateRelation})` : ''}`
    : '-';
  pushWrapped(
    c6,
    `ผู้แทน: ${surrogateLabel}`,
    columns[6].width - cellPad,
    `500 17px ${FONT_SANS}`,
    '#0F172A',
    24
  );
  if (record.attendingPhysician) {
    pushWrapped(
      c6,
      `แพทย์: ${record.attendingPhysician}`,
      columns[6].width - cellPad,
      `400 16px ${FONT_SANS}`,
      '#475569',
      22
    );
  }
  pushWrapped(
    c6,
    `ผู้บันทึก: ${record.clinicianName || record.createdByName || '-'}`,
    columns[6].width - cellPad,
    `400 16px ${FONT_SANS}`,
    '#64748B',
    22
  );
  colLines.push(c6);

  const maxColHeight = colLines.reduce((max, lines) => {
    const h = lines.reduce((sum, l) => sum + l.lineHeight, 0);
    return Math.max(max, h);
  }, 0);

  return {
    columns: colLines,
    rowHeight: Math.max(54, maxColHeight + 22),
  };
}

function drawRow(
  ctx: CanvasRenderingContext2D,
  row: PreparedRow,
  columns: ColumnDef[],
  y: number,
  isAlt: boolean
): void {
  if (isAlt) {
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(PAD_X, y, CONTENT_W, row.rowHeight);
  }

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.strokeRect(PAD_X, y, CONTENT_W, row.rowHeight);

  let x = PAD_X;
  columns.forEach((col, colIdx) => {
    if (colIdx > 0) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + row.rowHeight);
      ctx.stroke();
    }

    let lineY = y + 11;
    const lines = row.columns[colIdx] ?? [];
    for (const line of lines) {
      ctx.font = line.font;
      ctx.fillStyle = line.color;
      if (col.align === 'center') {
        ctx.textAlign = 'center';
        ctx.fillText(line.text, x + col.width / 2, lineY);
        ctx.textAlign = 'left';
      } else {
        ctx.fillText(line.text, x + 12, lineY);
      }
      lineY += line.lineHeight;
    }

    x += col.width;
  });
}

function drawSignOffBlock(
  ctx: CanvasRenderingContext2D,
  y: number,
  exporterName?: string
): number {
  const blockH = 128;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(PAD_X, y, CONTENT_W, blockH);
  ctx.strokeRect(PAD_X, y, CONTENT_W, blockH);

  const halfW = CONTENT_W / 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X + halfW, y);
  ctx.lineTo(PAD_X + halfW, y + blockH);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 18px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('ผู้จัดทำและตรวจสอบทะเบียนข้อมูล ACP', PAD_X + halfW / 2, y + 16);
  ctx.fillText('ผู้รับรองรายงาน / หัวหน้ากลุ่มงาน / ผู้อำนวยการ', PAD_X + halfW + halfW / 2, y + 16);

  ctx.font = `400 18px ${FONT_SANS}`;
  ctx.fillStyle = '#334155';
  ctx.fillText(
    `ลงชื่อ ........................................................................... (${exporterName || 'เจ้าหน้าที่ผู้รับผิดชอบ'})`,
    PAD_X + halfW / 2,
    y + 62
  );
  ctx.fillText(
    'ลงชื่อ ........................................................................... (.........................................................)',
    PAD_X + halfW + halfW / 2,
    y + 62
  );

  ctx.font = `400 16px ${FONT_SANS}`;
  ctx.fillStyle = '#64748B';
  ctx.fillText(`วันที่ ${formatThaiDate(new Date().toISOString().slice(0, 10), true)}`, PAD_X + halfW / 2, y + 94);
  ctx.fillText('วันที่ ........... / ......................... / ...............', PAD_X + halfW + halfW / 2, y + 94);
  ctx.textAlign = 'left';

  return y + blockH;
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  pageIndex: number,
  totalPages: number
): void {
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, FOOTER_Y - 12);
  ctx.lineTo(PAGE_W - PAD_X, FOOTER_Y - 12);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `400 16px ${FONT_SANS}`;
  ctx.fillText(
    'เอกสารสรุปทะเบียนผู้ป่วย ACP · โรงพยาบาลดอนพุด และเครือข่าย รพ.สต. จังหวัดสระบุรี (ใช้เฉพาะบุคลากรที่ได้รับอนุญาต)',
    PAD_X,
    FOOTER_Y
  );

  ctx.textAlign = 'right';
  ctx.font = `600 16px ${FONT_SANS}`;
  ctx.fillStyle = '#334155';
  ctx.fillText(`หน้า ${pageIndex + 1} / ${totalPages}`, PAGE_W - PAD_X, FOOTER_Y);
  ctx.textAlign = 'left';
}

export async function exportRegistrySummaryToPdf(
  records: AcpRecord[],
  options: RegistryPdfOptions = {}
): Promise<string> {
  if (records.length === 0) {
    throw new Error('ไม่มีข้อมูลผู้ป่วยตามตัวกรองสำหรับการส่งออก PDF');
  }

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const emblem = await loadEmblemImage();

  const columns: ColumnDef[] = [
    { header: 'ลำดับ', width: 76, align: 'center' },
    { header: 'ชื่อ-สกุล / เลขบัตร / โทร', width: 420 },
    { header: 'หน่วยบริการ / วันที่', width: 290 },
    { header: 'ประเภท / สถานะ', width: 284 },
    { header: 'โรคประจำตัว & สัญญาณชีพ', width: 470 },
    { header: 'ความประสงค์หลัก (ACP)', width: 410 },
    { header: 'ผู้แทน / แพทย์ / ผู้บันทึก', width: 370 },
  ];

  const pages: Array<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }> = [];

  let page = createPageCanvas();
  pages.push(page);
  let y = drawFirstPageHeader(page.ctx, emblem, records, options);
  y = drawTableHeader(page.ctx, columns, y);

  for (let i = 0; i < records.length; i += 1) {
    const row = prepareRow(page.ctx, records[i], i, columns, options);
    if (y + row.rowHeight > MAX_BODY_Y) {
      page = createPageCanvas();
      pages.push(page);
      y = drawContinuationHeader(page.ctx, options);
      y = drawTableHeader(page.ctx, columns, y);
    }
    drawRow(page.ctx, row, columns, y, i % 2 === 1);
    y += row.rowHeight;
  }

  if (options.includeSignOff) {
    const signOffNeed = 152;
    if (y + signOffNeed > MAX_BODY_Y) {
      page = createPageCanvas();
      pages.push(page);
      y = drawContinuationHeader(page.ctx, options);
    } else {
      y += 20;
    }
    drawSignOffBlock(page.ctx, y, options.exporterName);
  }

  pages.forEach((p, idx) => {
    drawFooter(p.ctx, idx, pages.length);
  });

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pages.forEach((p, idx) => {
    if (idx > 0) pdf.addPage('a4', 'landscape');
    const imgData = p.canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, 297, 210, undefined, 'FAST');
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const prefix = options.filenamePrefix || 'donphut-acp-registry-summary';
  const filename = `${prefix}-${dateStamp}.pdf`;
  pdf.save(filename);
  return filename;
}
