import { useMemo, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import type { AcpRecord, Facility } from '../types/acp';
import {
  buildExecutiveReportSummary,
  exportExecutiveSummaryExcel,
  formatFiscalYearRange,
  formatThaiDate,
  getAvailableFiscalYears,
  getThaiFiscalYear,
} from '../utils/formatters';
import { HospitalEmblem } from './HospitalEmblem';

interface ExecutiveReportPrintViewProps {
  records: AcpRecord[];
  facilities: Facility[];
  initialFiscalYear: string;
  presenterName: string;
  presenterProfession: string;
  presenterFacility: string;
  onClose: () => void;
}

export function ExecutiveReportPrintView({
  records,
  facilities,
  initialFiscalYear,
  presenterName,
  presenterProfession,
  presenterFacility,
  onClose,
}: ExecutiveReportPrintViewProps) {
  const [fiscalYear, setFiscalYear] = useState<string>(initialFiscalYear);
  const [showSignOff, setShowSignOff] = useState(true);

  const fiscalYears = useMemo(() => getAvailableFiscalYears(records), [records]);

  const scopedRecords = useMemo(
    () =>
      fiscalYear === 'all'
        ? records
        : records.filter((r) => String(getThaiFiscalYear(r.counselingDate) ?? '') === fiscalYear),
    [records, fiscalYear]
  );

  const summary = useMemo(
    () => buildExecutiveReportSummary(scopedRecords, facilities),
    [scopedRecords, facilities]
  );

  const fiscalYearLabel =
    fiscalYear === 'all'
      ? 'ข้อมูลสะสมทั้งหมด'
      : `ปีงบประมาณ พ.ศ. ${fiscalYear} (${formatFiscalYearRange(Number(fiscalYear))})`;

  const todayIso = new Date().toISOString().slice(0, 10);
  const safeDenom = Math.max(1, summary.scopedCount);
  const totalNoCpr = summary.facilityRows.reduce((s, r) => s + r.noCprCount, 0);
  const totalNoEtt = summary.facilityRows.reduce((s, r) => s + r.noIntubationCount, 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 overflow-y-auto py-5 px-4 print:static print:bg-white print:p-0 print:overflow-visible">
      {/* Force A4 Landscape orientation while this executive report modal is mounted */}
      <style>{`@media print { @page { size: A4 landscape; margin: 8mm 10mm; } }`}</style>

      {/* Screen Action Bar */}
      <div className="no-print max-w-[297mm] mx-auto mb-4 bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">
            รายงานสรุปภาพรวมกระทรวงสาธารณสุข (A4 แนวนอน) · คปสอ.ดอนพุด
          </h3>
          <p className="text-xs text-slate-500">
            สรุปสถิติราย รพ.ดอนพุด และ รพ.สต. ในเครือข่าย เพื่อนำเสนอผู้บริหารอำเภอดอนพุด (เลือก Save as PDF เพื่อบันทึกเป็นไฟล์ PDF)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            value={fiscalYear}
            onChange={(e) => setFiscalYear(e.target.value)}
            aria-label="เลือกปีงบประมาณของรายงาน"
            className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="all">ทุกปีงบประมาณ ({records.length} ราย)</option>
            {fiscalYears.map((fy) => (
              <option key={fy} value={String(fy)}>
                ปีงบประมาณ {fy}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none px-2 py-1 border border-slate-200 rounded-lg hover:bg-slate-50">
            <input
              type="checkbox"
              checked={showSignOff}
              onChange={(e) => setShowSignOff(e.target.checked)}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            ช่องลงนามผู้บริหาร
          </label>

          <button
            type="button"
            onClick={() =>
              exportExecutiveSummaryExcel(
                scopedRecords,
                facilities,
                fiscalYearLabel,
                fiscalYear === 'all'
                  ? 'donphut-moph-executive-summary'
                  : `donphut-moph-executive-fy${fiscalYear}`
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            ส่งออก Excel สรุปราย รพ.สต.
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์ / บันทึก PDF (A4 แนวนอน)
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างรายงาน"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* A4 Landscape Official MOPH Report Sheet */}
      <article className="print-only-sheet max-w-[297mm] min-h-[200mm] mx-auto bg-white text-slate-950 px-7 py-5 shadow-xl border border-slate-200 text-[10.5px] leading-[1.35] space-y-3">
        {/* Official MOPH Header */}
        <header className="border-b-2 border-slate-900 pb-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <HospitalEmblem className="w-12 h-12" />
            <div className="text-[10px] leading-tight">
              <div className="font-bold text-teal-900">กระทรวงสาธารณสุข</div>
              <div className="text-slate-700">สำนักงานสาธารณสุขจังหวัดสระบุรี</div>
              <div className="text-slate-700">คปสอ.ดอนพุด (โรงพยาบาลดอนพุด)</div>
            </div>
          </div>

          <div className="flex-1 text-center px-2">
            <h1 className="text-[14px] font-bold text-slate-950 leading-snug">
              รายงานภาพรวมผลการดำเนินงานการวางแผนดูแลรักษาล่วงหน้า (Advance Care Planning : ACP)
            </h1>
            <p className="text-[11px] font-semibold text-slate-800 mt-0.5">
              เครือข่ายบริการสุขภาพอำเภอดอนพุด จังหวัดสระบุรี (โรงพยาบาลดอนพุด และ รพ.สต. ในเครือข่าย)
            </p>
          </div>

          <div className="border border-slate-400 px-3 py-1.5 text-[9.5px] leading-snug shrink-0 bg-slate-50/70">
            <div>
              <span className="font-semibold">แบบรายงาน:</span> ภาพรวมผู้บริหาร CUP (MOPH-ACP)
            </div>
            <div>
              <span className="font-semibold">รอบข้อมูล:</span> {fiscalYearLabel}
            </div>
            <div className="font-mono-tabular">
              <span className="font-semibold">วันที่ออกรายงาน:</span> {formatThaiDate(todayIso, true)}
            </div>
          </div>
        </header>

        {/* 1. Executive KPI Summary Strip */}
        <section className="grid grid-cols-5 border border-slate-800 divide-x divide-slate-800">
          <div className="px-3 py-2">
            <div className="text-[9.5px] text-slate-600 font-medium">ผู้มีเอกสาร ACP ทั้งเครือข่าย</div>
            <div className="text-[15px] font-bold text-slate-950 font-mono-tabular mt-0.5">
              {summary.scopedCount} <span className="text-[10px] font-normal">ราย</span>
            </div>
            <div className="text-[9px] text-slate-600 font-mono-tabular">
              รพ.แม่ข่าย {summary.hospitalTotal} · รพ.สต. {summary.pcuTotal} ({summary.activeFacilityCount} แห่ง)
            </div>
          </div>

          <div className="px-3 py-2">
            <div className="text-[9.5px] text-slate-600 font-medium">ฉบับสำหรับผู้ป่วย (Living Will)</div>
            <div className="text-[15px] font-bold text-[#3f6212] font-mono-tabular mt-0.5">
              {summary.patientFormCount}{' '}
              <span className="text-[10px] font-normal text-slate-700">
                ราย ({summary.scopedCount === 0 ? 0 : Math.round((summary.patientFormCount / safeDenom) * 100)}%)
              </span>
            </div>
            <div className="text-[9px] text-slate-600">ผู้ป่วยแสดงเจตนาด้วยตนเอง</div>
          </div>

          <div className="px-3 py-2">
            <div className="text-[9.5px] text-slate-600 font-medium">ฉบับผู้ตัดสินใจแทนผู้ป่วย</div>
            <div className="text-[15px] font-bold text-sky-800 font-mono-tabular mt-0.5">
              {summary.surrogateFormCount}{' '}
              <span className="text-[10px] font-normal text-slate-700">
                ราย ({summary.scopedCount === 0 ? 0 : Math.round((summary.surrogateFormCount / safeDenom) * 100)}%)
              </span>
            </div>
            <div className="text-[9px] text-slate-600">ผ่านเกณฑ์ประเมินความสามารถ</div>
          </div>

          <div className="px-3 py-2">
            <div className="text-[9.5px] text-slate-600 font-medium">อัตราความสมบูรณ์เอกสาร</div>
            <div className="text-[15px] font-bold text-teal-800 font-mono-tabular mt-0.5">
              {summary.completeRate}%{' '}
              <span className="text-[10px] font-normal text-slate-700">
                ({summary.completeCount}/{summary.scopedCount} ราย)
              </span>
            </div>
            <div className="text-[9px] text-slate-600 font-mono-tabular">
              ลงนามผู้ป่วย/ผู้แทน {summary.primarySigCount} · พยาน {summary.witnessSigCount}
            </div>
          </div>

          <div className="px-3 py-2">
            <div className="text-[9.5px] text-slate-600 font-medium">ติดตามทบทวนรอบ 1 ปี</div>
            <div className="text-[15px] font-bold text-amber-800 font-mono-tabular mt-0.5">
              {summary.annualDueCount} <span className="text-[10px] font-normal text-slate-700">ราย</span>
            </div>
            <div className="text-[9px] text-slate-600 font-mono-tabular">
              ครบกำหนด &gt;1 ปี · ใกล้ครบใน 1 เดือน {summary.approachingAnnualCount} ราย
            </div>
          </div>
        </section>

        {/* 2. Facility-by-Facility MOPH Breakdown Table */}
        <section className="space-y-1">
          <div className="flex items-center justify-between">
            <h2 className="text-[11.5px] font-bold text-slate-950">
              1. ตารางสรุปผลการดำเนินงานรายโรงพยาบาลและโรงพยาบาลส่งเสริมสุขภาพตำบล (รพ.สต.) อำเภอดอนพุด
            </h2>
            <span className="text-[9.5px] text-slate-600 font-mono-tabular">
              หน่วย: ราย / ร้อยละ (%)
            </span>
          </div>

          <table className="w-full border-collapse border border-slate-800 text-[10px]">
            <thead>
              <tr className="bg-teal-900 text-white">
                <th rowSpan={2} className="border border-slate-700 px-1.5 py-1 text-center w-8">
                  ที่
                </th>
                <th rowSpan={2} className="border border-slate-700 px-2 py-1 text-left">
                  หน่วยบริการ (โรงพยาบาล / รพ.สต.)
                </th>
                <th rowSpan={2} className="border border-slate-700 px-1.5 py-1 text-center w-16">
                  รวมทั้งหมด
                  <div className="text-[8.5px] font-normal">(ราย / %)</div>
                </th>
                <th colSpan={2} className="border border-slate-700 px-1.5 py-0.5 text-center">
                  ประเภทแบบฟอร์ม
                </th>
                <th colSpan={3} className="border border-slate-700 px-1.5 py-0.5 text-center">
                  สถานะแผนการดูแล
                </th>
                <th colSpan={2} className="border border-slate-700 px-1.5 py-0.5 text-center">
                  ความสมบูรณ์เอกสาร
                </th>
                <th colSpan={4} className="border border-slate-700 px-1.5 py-0.5 text-center">
                  ตัวชี้วัดความประสงค์และติดตาม
                </th>
              </tr>
              <tr className="bg-teal-50 text-slate-900 font-semibold">
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-12">ผู้ป่วย</th>
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-12">ผู้แทน</th>
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-12">ปัจจุบัน</th>
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-12">ทบทวน</th>
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-11">ถาวร</th>
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-12">ครบถ้วน</th>
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-11">ร้อยละ</th>
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-14">ไม่รับ CPR</th>
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-14">ไม่ใส่ท่อ</th>
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-14">ดูแลที่บ้าน</th>
                <th className="border border-slate-700 px-1.5 py-0.5 text-center w-14">ทบทวน&gt;1ปี</th>
              </tr>
            </thead>
            <tbody>
              {summary.facilityRows.map((row, idx) => (
                <tr key={row.id} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                  <td className="border border-slate-400 px-1.5 py-1 text-center font-mono-tabular">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-400 px-2 py-1 text-left">
                    <span className="font-semibold text-slate-900">{row.name}</span>
                    {row.subdistrict && (
                      <span className="ml-1.5 text-[9px] text-slate-600">({row.subdistrict})</span>
                    )}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular font-semibold">
                    {row.total}{' '}
                    <span className="text-[9px] font-normal text-slate-600">({row.sharePct}%)</span>
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular">
                    {row.patientForm}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular">
                    {row.surrogateForm}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular">
                    {row.activeCount}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular">
                    {row.revisedCount}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular">
                    {row.archivedCount}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular">
                    {row.completeCount}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular">
                    {row.completePct}%
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular">
                    {row.noCprCount}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular">
                    {row.noIntubationCount}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular">
                    {row.homePlaceCount}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1 text-right font-mono-tabular font-semibold">
                    {row.annualDueCount}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-200/80 font-bold text-slate-950">
                <td colSpan={2} className="border border-slate-800 px-2 py-1 text-left">
                  รวมทั้งเครือข่ายอำเภอดอนพุด ({summary.facilityRows.length} หน่วยบริการ)
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {summary.scopedCount} ({summary.scopedCount > 0 ? '100%' : '0%'})
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {summary.patientFormCount}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {summary.surrogateFormCount}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {summary.activeStatusCount}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {summary.revisedStatusCount}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {summary.archivedStatusCount}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {summary.completeCount}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {summary.completeRate}%
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {totalNoCpr}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {totalNoEtt}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {summary.preferredPlaceCounts.home}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-right font-mono-tabular">
                  {summary.annualDueCount}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        {/* 3. Secondary Clinical Breakdown (2 Columns) */}
        <section className="grid grid-cols-12 gap-4 pt-0.5">
          {/* Left 7 cols: Treatment Preferences Breakdown */}
          <div className="col-span-7 space-y-1">
            <h2 className="text-[11px] font-bold text-slate-950">
              2. สรุปความประสงค์การดูแลรักษาล่วงหน้า (ข้อ 1–6)
            </h2>
            <table className="w-full border-collapse border border-slate-700 text-[9.5px]">
              <thead>
                <tr className="bg-slate-100 font-semibold text-slate-900">
                  <th className="border border-slate-500 px-2 py-1 text-left">หัตถการ / การรักษา</th>
                  <th className="border border-slate-500 px-2 py-1 text-center w-20">ไม่ต้องการ</th>
                  <th className="border border-slate-500 px-2 py-1 text-center w-20">ต้องการ</th>
                  <th className="border border-slate-500 px-2 py-1 text-center w-16">ไม่ระบุ</th>
                </tr>
              </thead>
              <tbody>
                {summary.preferenceBreakdown.map((pref) => (
                  <tr key={pref.key}>
                    <td className="border border-slate-400 px-2 py-0.5 text-left">{pref.label}</td>
                    <td className="border border-slate-400 px-2 py-0.5 text-right font-mono-tabular">
                      {pref.decline}
                    </td>
                    <td className="border border-slate-400 px-2 py-0.5 text-right font-mono-tabular">
                      {pref.accept}
                    </td>
                    <td className="border border-slate-400 px-2 py-0.5 text-right font-mono-tabular text-slate-600">
                      {pref.undecided}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Right 5 cols: Preferred Place & Quality Governance */}
          <div className="col-span-5 space-y-1">
            <h2 className="text-[11px] font-bold text-slate-950">
              3. สถานที่ช่วงสุดท้ายของชีวิต และคุณภาพการบันทึก
            </h2>
            <table className="w-full border-collapse border border-slate-700 text-[9.5px]">
              <thead>
                <tr className="bg-slate-100 font-semibold text-slate-900">
                  <th className="border border-slate-500 px-2 py-1 text-left">ตัวชี้วัดคุณภาพ / สถานที่</th>
                  <th className="border border-slate-500 px-2 py-1 text-right w-20">จำนวน (ราย)</th>
                  <th className="border border-slate-500 px-2 py-1 text-right w-16">ร้อยละ</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: 'สถานที่ช่วงสุดท้าย: ที่บ้าน (Home Care)', count: summary.preferredPlaceCounts.home },
                  { label: 'สถานที่ช่วงสุดท้าย: โรงพยาบาล', count: summary.preferredPlaceCounts.hospital },
                  { label: 'สถานที่ช่วงสุดท้าย: อื่นๆ / ไม่ระบุ', count: summary.preferredPlaceCounts.other + summary.preferredPlaceCounts.unset },
                  { label: 'ระบุผู้แสดงเจตนาแทน / บุคคลใกล้ชิดแล้ว', count: summary.surrogateDesignatedCount },
                  { label: 'ลงลายมือชื่อดิจิทัลผู้ป่วย/ผู้แทนแล้ว', count: summary.primarySigCount },
                  { label: 'ลงลายมือชื่อดิจิทัลพยานครบถ้วนแล้ว', count: summary.witnessSigCount },
                  { label: 'เอกสารครบสมบูรณ์พร้อมใช้งานทางคลินิก', count: summary.completeCount },
                ].map((item) => (
                  <tr key={item.label}>
                    <td className="border border-slate-400 px-2 py-1 text-left">{item.label}</td>
                    <td className="border border-slate-400 px-2 py-1 text-right font-mono-tabular font-medium">
                      {item.count}
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-right font-mono-tabular">
                      {summary.scopedCount === 0 ? 0 : Math.round((item.count / safeDenom) * 100)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Official MOPH Sign-off Block */}
        {showSignOff && (
          <footer className="pt-3 border-t border-slate-300 grid grid-cols-3 gap-8 text-[10px]">
            <div className="text-center space-y-1">
              <div className="font-semibold text-slate-900">ผู้จัดทำ / ผู้รายงานข้อมูล</div>
              <div className="pt-5">ลงชื่อ .......................................................</div>
              <div>
                ( <span className="font-medium">{presenterName || '............................................'}</span> )
              </div>
              <div className="text-slate-700">
                {presenterProfession || 'บุคลากรผู้รับผิดชอบ'} · {presenterFacility || 'โรงพยาบาลดอนพุด'}
              </div>
            </div>

            <div className="text-center space-y-1">
              <div className="font-semibold text-slate-900">ผู้ตรวจสอบความถูกต้อง</div>
              <div className="pt-5">ลงชื่อ .......................................................</div>
              <div>( ....................................................... )</div>
              <div className="text-slate-700">หัวหน้ากลุ่มงาน / คณะทำงานดูแลแบบประคับประคอง</div>
            </div>

            <div className="text-center space-y-1">
              <div className="font-semibold text-slate-900">รับทราบ / เสนอผู้บริหารอำเภอดอนพุด</div>
              <div className="pt-5">ลงชื่อ .......................................................</div>
              <div>( ....................................................... )</div>
              <div className="text-slate-700">ผู้อำนวยการโรงพยาบาลดอนพุด / ประธาน คปสอ.ดอนพุด</div>
            </div>
          </footer>
        )}
      </article>
    </div>
  );
}
