import { useState } from 'react';
import { Download, Loader2, Printer, X } from 'lucide-react';
import type { AcpRecord } from '../types/acp';
import {
  formatNationalId,
  formatPreferenceLabel,
  formatPreferredPlace,
  formatStatusLabel,
  formatThaiDate,
  formatThaiDateTime,
  getRecordCompleteness,
} from '../utils/formatters';
import { exportRegistrySummaryToPdf } from '../utils/registryPdfExport';
import { HospitalEmblem } from './HospitalEmblem';

interface RegistryPdfPrintViewProps {
  records: AcpRecord[];
  filterSummary: string;
  filenamePrefix: string;
  exporterName: string;
  onClose: () => void;
  onExportSuccess?: (filename: string) => void;
}

export function RegistryPdfPrintView({
  records,
  filterSummary,
  filenamePrefix,
  exporterName,
  onClose,
  onExportSuccess,
}: RegistryPdfPrintViewProps) {
  const [includeVitalSigns, setIncludeVitalSigns] = useState(true);
  const [includeContactInfo, setIncludeContactInfo] = useState(true);
  const [includeSignOff, setIncludeSignOff] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const patientCount = records.filter((r) => r.formType === 'patient').length;
  const surrogateCount = records.filter((r) => r.formType === 'surrogate').length;
  const noCprCount = records.filter((r) => r.preferences.cpr === 'decline').length;
  const completeCount = records.filter((r) => getRecordCompleteness(r).isComplete).length;

  const handleDownloadPdf = async () => {
    setExportError(null);
    setDownloadingPdf(true);
    try {
      const filename = await exportRegistrySummaryToPdf(records, {
        filenamePrefix,
        filterSummary,
        exporterName,
        includeVitalSigns,
        includeContactInfo,
        includeSignOff,
      });
      onExportSuccess?.(filename);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์ PDF ได้');
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 overflow-y-auto py-5 px-4 print:static print:bg-white print:p-0 print:overflow-visible">
      {/* Force A4 Landscape orientation while this registry summary preview modal is open */}
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 8mm 10mm; }
          thead { display: table-header-group; }
          tr { break-inside: avoid; }
        }
      `}</style>

      {/* Screen Action Bar */}
      <div className="no-print max-w-[297mm] mx-auto mb-4 bg-white border border-slate-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">
            สรุปรายชื่อผู้ป่วยทะเบียน ACP (A4 แนวนอน · {records.length} ราย)
          </h3>
          <p className="text-xs text-slate-500 truncate max-w-2xl">
            เงื่อนไข: {filterSummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none px-2 py-1 border border-slate-200 rounded-lg hover:bg-slate-50">
            <input
              type="checkbox"
              checked={includeVitalSigns}
              onChange={(e) => setIncludeVitalSigns(e.target.checked)}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            สัญญาณชีพ
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none px-2 py-1 border border-slate-200 rounded-lg hover:bg-slate-50">
            <input
              type="checkbox"
              checked={includeContactInfo}
              onChange={(e) => setIncludeContactInfo(e.target.checked)}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            เลขบัตร/เบอร์โทร
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none px-2 py-1 border border-slate-200 rounded-lg hover:bg-slate-50">
            <input
              type="checkbox"
              checked={includeSignOff}
              onChange={(e) => setIncludeSignOff(e.target.checked)}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            ช่องลงนาม
          </label>

          <button
            type="button"
            disabled={downloadingPdf || records.length === 0}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {downloadingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            {downloadingPdf ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลดไฟล์ PDF (.pdf)'}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์ A4
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตัวอย่าง PDF"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {exportError && (
          <div className="w-full text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {exportError}
          </div>
        )}
      </div>

      {/* Printable A4 Landscape Sheet */}
      <article className="print-only-sheet max-w-[297mm] min-h-[200mm] mx-auto bg-white text-slate-950 px-7 py-5 shadow-xl border border-slate-200 text-[10.5px] leading-[1.35] space-y-3">
        {/* Official Header */}
        <header className="border-b-2 border-slate-900 pb-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <HospitalEmblem className="w-11 h-11" />
            <div className="text-[10px] leading-tight">
              <div className="font-bold text-teal-900">กระทรวงสาธารณสุข</div>
              <div className="text-slate-700">สำนักงานสาธารณสุขจังหวัดสระบุรี</div>
              <div className="text-slate-700">คปสอ.ดอนพุด (โรงพยาบาลดอนพุด)</div>
            </div>
          </div>

          <div className="flex-1 text-center px-2">
            <h1 className="text-[13.5px] font-bold text-slate-950 leading-snug">
              ทะเบียนสรุปรายชื่อผู้ป่วยวางแผนดูแลรักษาล่วงหน้า (Advance Care Planning : ACP)
            </h1>
            <p className="text-[10.5px] font-medium text-slate-700 mt-0.5">
              เครือข่ายบริการสุขภาพอำเภอดอนพุด จังหวัดสระบุรี (โรงพยาบาลดอนพุด และ รพ.สต. ในเครือข่าย)
            </p>
          </div>

          <div className="text-right text-[10px] text-slate-700 shrink-0 space-y-0.5">
            <div>
              วันที่ออกรายงาน:{' '}
              <span className="font-semibold font-mono-tabular">{formatThaiDateTime(new Date())}</span>
            </div>
            <div>
              ผู้จัดทำ: <span className="font-semibold">{exporterName}</span>
            </div>
          </div>
        </header>

        {/* Active Filter Criteria */}
        <div className="bg-slate-50 border border-slate-300 px-3 py-1.5 text-[10px] text-slate-800">
          <span className="font-semibold">เงื่อนไขตัวกรองที่เลือก:</span> {filterSummary}
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-4 border border-slate-300 divide-x divide-slate-300 bg-white">
          <div className="px-3 py-2">
            <div className="text-[9.5px] text-slate-500">จำนวนผู้ป่วยตามตัวกรอง</div>
            <div className="text-[14px] font-bold text-slate-900 font-mono-tabular">
              {records.length} ราย
            </div>
          </div>
          <div className="px-3 py-2">
            <div className="text-[9.5px] text-slate-500">สำหรับผู้ป่วย / ผู้ตัดสินใจแทน</div>
            <div className="text-[14px] font-bold text-teal-800 font-mono-tabular">
              {patientCount} / {surrogateCount} ราย
            </div>
          </div>
          <div className="px-3 py-2">
            <div className="text-[9.5px] text-slate-500">ไม่ประสงค์นวดหัวใจ (No CPR)</div>
            <div className="text-[14px] font-bold text-slate-900 font-mono-tabular">
              {noCprCount} ราย
            </div>
          </div>
          <div className="px-3 py-2">
            <div className="text-[9.5px] text-slate-500">เอกสารและลายเซ็นครบถ้วน</div>
            <div className="text-[14px] font-bold text-teal-800 font-mono-tabular">
              {completeCount} ราย
            </div>
          </div>
        </div>

        {/* Filtered Registry Summary Table */}
        <table className="w-full border-collapse border border-slate-300 text-[10px]">
          <thead>
            <tr className="bg-teal-800 text-white">
              <th className="border border-teal-900 px-1.5 py-1.5 text-center w-9">ลำดับ</th>
              <th className="border border-teal-900 px-2 py-1.5 text-left">
                ชื่อ-สกุล / อายุ{includeContactInfo ? ' / เลขบัตร / โทร' : ''}
              </th>
              <th className="border border-teal-900 px-2 py-1.5 text-left">หน่วยบริการ / วันที่</th>
              <th className="border border-teal-900 px-2 py-1.5 text-left">ประเภท / สถานะ</th>
              <th className="border border-teal-900 px-2 py-1.5 text-left">
                โรคประจำตัว{includeVitalSigns ? ' & สัญญาณชีพ' : ''}
              </th>
              <th className="border border-teal-900 px-2 py-1.5 text-left">ความประสงค์หลัก (ACP)</th>
              <th className="border border-teal-900 px-2 py-1.5 text-left">ผู้แทน / แพทย์ / ผู้บันทึก</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r, idx) => {
              const completeness = getRecordCompleteness(r);
              const bp = r.vitalSigns?.bloodPressure;
              const hr = r.vitalSigns?.heartRate;
              const spo2 = r.vitalSigns?.oxygenSaturation;
              const hasVitals = Boolean(bp || hr || spo2);

              return (
                <tr key={r.id} className={idx % 2 === 1 ? 'bg-slate-50/80' : 'bg-white'}>
                  <td className="border border-slate-300 px-1.5 py-1.5 text-center font-mono-tabular align-top">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 align-top">
                    <div className="font-semibold text-slate-900">
                      {r.patientFirstName} {r.patientLastName}{' '}
                      <span className="font-normal text-slate-600 font-mono-tabular">
                        ({r.patientAge} ปี)
                      </span>
                    </div>
                    {includeContactInfo && (
                      <>
                        <div className="text-[9.5px] text-slate-600 font-mono-tabular">
                          บัตร: {r.nationalId ? formatNationalId(r.nationalId) : '-'}
                        </div>
                        {(r.phone || r.secondaryContactPhone) && (
                          <div className="text-[9.5px] text-slate-600 font-mono-tabular">
                            โทร: {r.phone || '-'}
                            {r.secondaryContactPhone ? ` · สำรอง ${r.secondaryContactPhone}` : ''}
                          </div>
                        )}
                      </>
                    )}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 align-top">
                    <div className="font-semibold text-slate-900">{r.facilityName}</div>
                    <div className="text-[9.5px] text-slate-600 font-mono-tabular">
                      วันที่: {formatThaiDate(r.counselingDate)}
                    </div>
                    {r.healthCoverage && (
                      <div className="text-[9px] text-slate-500">{r.healthCoverage}</div>
                    )}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 align-top">
                    <div
                      className={`font-semibold ${
                        r.formType === 'patient' ? 'text-lime-800' : 'text-sky-800'
                      }`}
                    >
                      {r.formType === 'patient' ? 'สำหรับผู้ป่วย' : 'ผู้ตัดสินใจแทน'}
                    </div>
                    <div className="text-slate-700">{formatStatusLabel(r.status)}</div>
                    <div
                      className={`text-[9px] font-medium ${
                        completeness.isComplete ? 'text-teal-800' : 'text-amber-800'
                      }`}
                    >
                      {completeness.isComplete
                        ? 'ครบถ้วนสมบูรณ์'
                        : `ขาด ${completeness.missingItems[0]}`}
                    </div>
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 align-top">
                    <div className="text-slate-900 font-medium">
                      {r.diagnosis || 'ไม่ระบุโรค/ภาวะเจ็บป่วย'}
                    </div>
                    {includeVitalSigns && (
                      <div
                        className={`text-[9.5px] font-mono-tabular mt-0.5 ${
                          spo2 && Number(spo2) < 94
                            ? 'text-amber-800 font-semibold'
                            : hasVitals
                            ? 'text-teal-800'
                            : 'text-slate-400'
                        }`}
                      >
                        {hasVitals
                          ? [
                              bp ? `BP ${bp}` : '',
                              hr ? `HR ${hr}` : '',
                              spo2 ? `SpO₂ ${spo2}%` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')
                          : 'สัญญาณชีพ: -'}
                      </div>
                    )}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 align-top">
                    <div className="font-semibold text-slate-900">
                      CPR: {formatPreferenceLabel(r.preferences.cpr)} · ใส่ท่อ:{' '}
                      {formatPreferenceLabel(r.preferences.intubation)}
                    </div>
                    <div className="text-[9.5px] text-slate-600">
                      ส่งต่อ: {formatPreferenceLabel(r.preferences.referral)} · ยาหอบ:{' '}
                      {formatPreferenceLabel(r.preferences.dyspneaMedication)}
                    </div>
                    <div className="text-[9.5px] text-slate-700">
                      สถานที่: {formatPreferredPlace(r.preferredPlace, r.preferredPlaceOther)}
                    </div>
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 align-top">
                    <div className="text-slate-900">
                      ผู้แทน:{' '}
                      {r.surrogateName
                        ? `${r.surrogateName}${r.surrogateRelation ? ` (${r.surrogateRelation})` : ''}`
                        : '-'}
                    </div>
                    {r.attendingPhysician && (
                      <div className="text-[9.5px] text-slate-600">
                        แพทย์: {r.attendingPhysician}
                      </div>
                    )}
                    <div className="text-[9.5px] text-slate-500">
                      ผู้บันทึก: {r.clinicianName || r.createdByName || '-'}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Optional Sign-Off Footer */}
        {includeSignOff && (
          <div className="grid grid-cols-2 border border-slate-300 divide-x divide-slate-300 bg-slate-50/70 text-[10px] break-inside-avoid">
            <div className="p-3 text-center space-y-4">
              <div className="font-semibold text-slate-900">
                ผู้จัดทำและตรวจสอบทะเบียนข้อมูล ACP
              </div>
              <div className="text-slate-700">
                ลงชื่อ ............................................................ ({exporterName})
              </div>
              <div className="text-[9.5px] text-slate-500">
                วันที่ {formatThaiDate(new Date().toISOString().slice(0, 10), true)}
              </div>
            </div>
            <div className="p-3 text-center space-y-4">
              <div className="font-semibold text-slate-900">
                ผู้รับรองรายงาน / หัวหน้ากลุ่มงาน / ผู้อำนวยการ
              </div>
              <div className="text-slate-700">
                ลงชื่อ ............................................................ (....................................................)
              </div>
              <div className="text-[9.5px] text-slate-500">
                วันที่ .......... / .......................... / ..............
              </div>
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
