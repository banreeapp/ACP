import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  Clock,
  History,
  Pencil,
  Printer,
  RefreshCw,
  UserCheck,
  X,
} from 'lucide-react';
import type { AcpRecord, AuditLog } from '../types/acp';
import {
  formatAuditActionLabel,
  formatNationalId,
  formatPreferenceLabel,
  formatPreferredPlace,
  formatStatusLabel,
  formatThaiDate,
  formatThaiDateTime,
  getRecordCompleteness,
} from '../utils/formatters';

interface PatientDetailModalProps {
  record: AcpRecord;
  fetchAuditLogs: (recordId: string) => Promise<AuditLog[]>;
  canEdit?: boolean;
  onClose: () => void;
  onEdit: (record: AcpRecord) => void;
  onPrint: (record: AcpRecord) => void;
  onPrintSummaryCard: (record: AcpRecord) => void;
}

export function PatientDetailModal({
  record,
  fetchAuditLogs,
  canEdit = true,
  onClose,
  onEdit,
  onPrint,
  onPrintSummaryCard,
}: PatientDetailModalProps) {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true);
    setLoadError(null);
    try {
      const items = await fetchAuditLogs(record.id);
      setAuditLogs(items);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติการแก้ไขเอกสารได้'
      );
    } finally {
      setLoadingLogs(false);
    }
  }, [fetchAuditLogs, record.id]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const completeness = getRecordCompleteness(record);
  const latestLog = auditLogs[0] ?? null;

  const createdMs = record.createdAt?.toMillis?.() ?? 0;
  const updatedMs = record.updatedAt?.toMillis?.() ?? 0;
  const hasLaterUpdate = updatedMs > createdMs + 2000;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="patient-detail-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Sticky Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="patient-detail-title" className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {record.patientFirstName} {record.patientLastName}
              </h2>
              <span className="text-xs text-slate-500 font-mono-tabular">
                อายุ {record.patientAge} ปี
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span
                className={`text-xs font-semibold ${
                  record.formType === 'patient' ? 'text-[#4d7c0f]' : 'text-sky-700'
                }`}
              >
                {record.formType === 'patient'
                  ? 'สำหรับผู้ป่วย'
                  : 'สำหรับผู้ตัดสินใจแทนผู้ป่วย'}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-xs font-medium text-slate-600">
                {formatStatusLabel(record.status)}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono-tabular mt-0.5">
              เลขบัตรประชาชน {record.nationalId ? formatNationalId(record.nationalId) : 'ไม่ระบุ'}
              {' · '}
              รหัสเอกสาร {record.id}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onPrintSummaryCard(record)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-white hover:bg-teal-50 border border-teal-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="พิมพ์ใบสรุปคำสั่งฉบับย่อสำหรับติดไว้ที่หัวเตียงผู้ป่วยที่บ้าน"
            >
              <BedDouble className="w-3.5 h-3.5" />
              บัตรติดหัวเตียง
            </button>
            <button
              type="button"
              onClick={() => onPrint(record)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              พิมพ์ A4
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => onEdit(record)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                แก้ไขเอกสาร
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="p-1.5 text-slate-500 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 bg-slate-50/50">
          {/* 1. Latest Revision / Editor Highlight */}
          <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-semibold text-teal-800">
                    ผู้แก้ไขข้อมูลครั้งล่าสุด (Latest Revision)
                  </div>
                  {loadingLogs ? (
                    <div className="h-5 w-56 bg-slate-100 rounded animate-pulse" />
                  ) : latestLog ? (
                    <>
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-sm font-bold text-slate-900">
                          {latestLog.actorName}
                        </span>
                        {latestLog.actorProfession && (
                          <span className="text-xs text-slate-600">
                            ({latestLog.actorProfession})
                          </span>
                        )}
                        {latestLog.actorFacility && (
                          <span className="text-xs text-slate-500">
                            · {latestLog.actorFacility}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        <span className="font-medium text-slate-800">
                          {formatAuditActionLabel(latestLog.action)}:
                        </span>{' '}
                        {latestLog.summary}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-sm font-bold text-slate-900">
                          {record.createdByName || 'เจ้าหน้าที่เครือข่าย'}
                        </span>
                        <span className="text-xs text-slate-500">
                          (ผู้บันทึกเอกสารตั้งต้น)
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {hasLaterUpdate
                          ? 'มีการแก้ไขข้อมูลก่อนเปิดใช้ระบบ Audit Trail รายบุคคล — การแก้ไขครั้งถัดไปจะบันทึกชื่อผู้แก้ไขล่าสุดโดยอัตโนมัติ'
                          : 'สร้างเอกสารเมื่อเริ่มต้นและยังไม่มีรายการแก้ไขเพิ่มเติมภายหลัง'}
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="text-xs text-slate-500 font-mono-tabular shrink-0 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {latestLog
                  ? formatThaiDateTime(latestLog.createdAt)
                  : formatThaiDateTime(record.updatedAt ?? record.createdAt)}
              </div>
            </div>
          </section>

          {/* 2. Patient & Clinical Summary */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                ข้อมูลทั่วไปและการเจ็บป่วย
              </h3>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">หน่วยบริการ</dt>
                  <dd className="text-slate-900 font-medium text-right">{record.facilityName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">วันที่ให้คำแนะนำ</dt>
                  <dd className="text-slate-900 font-mono-tabular text-right">
                    {formatThaiDate(record.counselingDate, true)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">เบอร์โทรศัพท์หลัก</dt>
                  <dd className="text-slate-900 font-mono-tabular text-right">
                    {record.phone || '-'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">เบอร์ผู้ติดต่อสำรอง (คนที่ 2)</dt>
                  <dd className="text-slate-900 font-mono-tabular text-right">
                    {record.secondaryContactPhone || '-'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">ที่อยู่</dt>
                  <dd className="text-slate-800 text-right">{record.address || '-'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">โรค/ภาวะเจ็บป่วย</dt>
                  <dd className="text-slate-900 font-medium text-right">
                    {record.diagnosis || '-'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">โรคประจำตัวเพิ่มเติม</dt>
                  <dd className="text-slate-800 text-right">
                    {record.underlyingConditions || '-'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">ประวัติการแพ้ยา</dt>
                  <dd
                    className={`text-right inline-flex items-center justify-end gap-1 ${
                      record.drugAllergies?.trim() &&
                      !/^(nkda|none|no\b|ไม่แพ้|ไม่มี|-+$|ปฏิเสธการแพ้)/i.test(
                        record.drugAllergies.trim()
                      )
                        ? 'text-rose-700 font-semibold'
                        : 'text-slate-800'
                    }`}
                  >
                    {record.drugAllergies?.trim() &&
                      !/^(nkda|none|no\b|ไม่แพ้|ไม่มี|-+$|ปฏิเสธการแพ้)/i.test(
                        record.drugAllergies.trim()
                      ) && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                    <span>{record.drugAllergies || '-'}</span>
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">แพทย์เจ้าของไข้</dt>
                  <dd className="text-slate-800 text-right">{record.attendingPhysician || '-'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">ผู้ตัดสินใจแทน</dt>
                  <dd className="text-slate-800 text-right">
                    {record.surrogateName
                      ? `${record.surrogateName}${record.surrogateRelation ? ` (${record.surrogateRelation})` : ''}`
                      : '-'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  ความประสงค์หลักและการลงนาม
                </h3>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium ${
                    completeness.isComplete ? 'text-teal-700' : 'text-amber-700'
                  }`}
                >
                  {completeness.isComplete ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      ครบถ้วน
                    </>
                  ) : (
                    <>ขาด: {completeness.missingItems.join(', ')}</>
                  )}
                </span>
              </div>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">1. นวดหัวใจกู้ชีพ (CPR)</dt>
                  <dd className="text-slate-900 font-medium text-right">
                    {formatPreferenceLabel(record.preferences.cpr)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">2. ใส่ท่อช่วยหายใจ (ETT)</dt>
                  <dd className="text-slate-900 font-medium text-right">
                    {formatPreferenceLabel(record.preferences.intubation)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">3–5. ส่งต่อ / ยากระตุ้น / ยาลดหอบ</dt>
                  <dd className="text-slate-800 text-right">
                    {formatPreferenceLabel(record.preferences.referral)} /{' '}
                    {formatPreferenceLabel(record.preferences.vasopressors)} /{' '}
                    {formatPreferenceLabel(record.preferences.dyspneaMedication)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">6. สายยาง / เจาะคอ / ผ่าตัด / ฟอกไต</dt>
                  <dd className="text-slate-800 text-right">
                    {formatPreferenceLabel(record.preferences.tubeFeeding)} /{' '}
                    {formatPreferenceLabel(record.preferences.tracheostomy)} /{' '}
                    {formatPreferenceLabel(record.preferences.surgery)} /{' '}
                    {formatPreferenceLabel(record.preferences.dialysis)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">สถานที่ช่วงสุดท้าย</dt>
                  <dd className="text-slate-900 font-medium text-right">
                    {formatPreferredPlace(record.preferredPlace, record.preferredPlaceOther)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">สถานะลายมือชื่อ</dt>
                  <dd className="text-slate-800 text-right">
                    ผู้ป่วย/ผู้แทน:{' '}
                    <span className={record.primarySignerSignature ? 'text-teal-700 font-medium' : 'text-amber-700'}>
                      {record.primarySignerSignature ? 'ลงนามแล้ว' : 'ยังไม่ลงนาม'}
                    </span>
                    {' · '}พยาน:{' '}
                    <span className={record.witnessSignature ? 'text-teal-700 font-medium' : 'text-amber-700'}>
                      {record.witnessSignature ? 'ลงนามแล้ว' : 'ยังไม่ลงนาม'}
                    </span>
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">บุคลากรผู้ร่วมวางแผน</dt>
                  <dd className="text-slate-800 text-right">
                    {record.clinicianName
                      ? `${record.clinicianName}${record.clinicianProfession ? ` (${record.clinicianProfession})` : ''}`
                      : '-'}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Vital Signs Summary */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 mb-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-teal-700 shrink-0" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    สัญญาณชีพล่าสุด (Vital Signs)
                  </h3>
                </div>
                {record.vitalSigns?.oxygenSaturation &&
                  Number(record.vitalSigns.oxygenSaturation) < 94 && (
                    <span className="text-xs font-medium text-amber-700">
                      หมายเหตุ: SpO₂ ต่ำกว่าเกณฑ์ปกติ (&lt; 94%)
                    </span>
                  )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                  <p className="text-xs text-slate-500">ความดันโลหิต (BP)</p>
                  <p className="mt-0.5 text-base font-bold text-slate-900 font-mono-tabular">
                    {record.vitalSigns?.bloodPressure || '-'}
                    {record.vitalSigns?.bloodPressure && (
                      <span className="ml-1.5 text-xs font-normal text-slate-500">mmHg</span>
                    )}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                  <p className="text-xs text-slate-500">อัตราการเต้นของหัวใจ (HR)</p>
                  <p className="mt-0.5 text-base font-bold text-slate-900 font-mono-tabular">
                    {record.vitalSigns?.heartRate || '-'}
                    {record.vitalSigns?.heartRate && (
                      <span className="ml-1.5 text-xs font-normal text-slate-500">bpm</span>
                    )}
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                  <p className="text-xs text-slate-500">ความอิ่มตัวของออกซิเจน (SpO₂)</p>
                  <p
                    className={`mt-0.5 text-base font-bold font-mono-tabular ${
                      record.vitalSigns?.oxygenSaturation &&
                      Number(record.vitalSigns.oxygenSaturation) < 94
                        ? 'text-amber-700'
                        : 'text-slate-900'
                    }`}
                  >
                    {record.vitalSigns?.oxygenSaturation || '-'}
                    {record.vitalSigns?.oxygenSaturation && (
                      <span className="ml-1 text-xs font-normal text-slate-500">%</span>
                    )}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Audit Trail Timeline */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-teal-700 shrink-0" />
                <h3 className="text-sm font-semibold text-slate-900">
                  ประวัติการแก้ไขเอกสาร (Audit Trail)
                </h3>
                <span className="text-xs text-slate-500 font-mono-tabular">
                  ({auditLogs.length} รายการ)
                </span>
              </div>
              <button
                type="button"
                onClick={() => void loadLogs()}
                disabled={loadingLogs}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
                รีเฟรช
              </button>
            </div>

            {loadingLogs ? (
              <div className="p-5 space-y-3">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : loadError ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs text-red-700">{loadError}</p>
                <button
                  type="button"
                  onClick={() => void loadLogs()}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  ลองใหม่อีกครั้ง
                </button>
              </div>
            ) : auditLogs.length === 0 ? (
              <div className="p-6 text-sm text-slate-600 space-y-1.5">
                <p className="font-medium text-slate-800">
                  ยังไม่มีรายการประวัติการแก้ไขในสมุดบันทึก Audit Trail
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  เอกสารนี้สร้างโดย <span className="font-semibold text-slate-700">{record.createdByName || 'เจ้าหน้าที่'}</span> เมื่อ{' '}
                  <span className="font-mono-tabular">{formatThaiDateTime(record.createdAt)}</span>
                  {hasLaterUpdate && (
                    <>
                      {' '}และอัปเดตล่าสุดเมื่อ{' '}
                      <span className="font-mono-tabular">{formatThaiDateTime(record.updatedAt)}</span>
                    </>
                  )}
                  {' '}— ตั้งแต่บัดนี้เป็นต้นไป ทุกครั้งที่มีการบันทึกแก้ไข เปลี่ยนสถานะ หรือกู้คืนข้อมูล ระบบจะบันทึกรายชื่อผู้แก้ไขและหัวข้อที่เปลี่ยนแปลงไว้ที่นี่โดยอัตโนมัติ
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {auditLogs.map((log, index) => {
                  const isLatest = index === 0;
                  const actionColor =
                    log.action === 'create'
                      ? 'text-emerald-700'
                      : log.action === 'status_change'
                      ? 'text-amber-700'
                      : log.action === 'restore'
                      ? 'text-sky-700'
                      : 'text-teal-700';

                  return (
                    <div
                      key={log.id}
                      className={`px-5 py-4 space-y-1.5 ${isLatest ? 'bg-teal-50/30' : ''}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className={`font-semibold ${actionColor}`}>
                            {formatAuditActionLabel(log.action)}
                          </span>
                          {isLatest && (
                            <span className="text-[11px] font-semibold text-teal-800">
                              · ล่าสุด
                            </span>
                          )}
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-500">
                            สถานะหลังบันทึก: {formatStatusLabel(log.statusSnapshot)}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 font-mono-tabular">
                          {formatThaiDateTime(log.createdAt)}
                        </span>
                      </div>

                      <div className="text-xs text-slate-800">
                        ผู้ดำเนินการ:{' '}
                        <span className="font-semibold text-slate-900">{log.actorName}</span>
                        {log.actorProfession && (
                          <span className="text-slate-600"> ({log.actorProfession})</span>
                        )}
                        {log.actorFacility && (
                          <span className="text-slate-500"> · {log.actorFacility}</span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">{log.summary}</p>

                      {log.changedSections && (
                        <div className="text-[11px] text-slate-500">
                          ส่วนที่เกี่ยวข้อง: {log.changedSections}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
