import { useMemo, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  HardDriveDownload,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AcpRecord, Facility, RecordStatus } from '../types/acp';
import {
  exportRecordsToCsv,
  exportRecordsToExcel,
  exportSystemBackupJson,
  formatStatusLabel,
  formatThaiDate,
  parseSystemBackupJson,
  type SystemBackupBundle,
} from '../utils/formatters';

interface LastBackupMeta {
  exportedAt: string;
  recordCount: number;
  facilityCount: number;
}

const BACKUP_META_STORAGE_KEY = 'donphut_acp_last_backup_v1';

function readLastBackupMeta(): LastBackupMeta | null {
  try {
    const raw = window.localStorage.getItem(BACKUP_META_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LastBackupMeta;
  } catch {
    return null;
  }
}

interface DataManagementProps {
  records: AcpRecord[];
  facilities: Facility[];
  currentUserName: string;
  currentUid: string;
  isAdmin: boolean;
  onRestoreBackup: (
    bundle: SystemBackupBundle,
    mode: 'skip-existing' | 'overwrite'
  ) => Promise<{ created: number; updated: number; skipped: number; facilitiesAdded: number }>;
  onBulkUpdateStatus: (recordIds: string[], nextStatus: RecordStatus) => Promise<void>;
  onDeleteRecords: (recordsToDelete: AcpRecord[]) => Promise<void>;
}

export function DataManagement({
  records,
  facilities,
  currentUserName,
  currentUid,
  isAdmin,
  onRestoreBackup,
  onBulkUpdateStatus,
  onDeleteRecords,
}: DataManagementProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [lastBackup, setLastBackup] = useState<LastBackupMeta | null>(() =>
    readLastBackupMeta()
  );

  const [parsedBundle, setParsedBundle] = useState<SystemBackupBundle | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [restoreMode, setRestoreMode] = useState<'skip-existing' | 'overwrite'>('skip-existing');
  const [restoring, setRestoring] = useState(false);
  const [restoreResult, setRestoreResult] = useState<string | null>(null);

  const [maintenanceFilter, setMaintenanceFilter] = useState<
    'review-due' | 'archived' | 'samples'
  >('review-due');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [processingBatch, setProcessingBatch] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);

  const estimatedSizeKb = useMemo(() => {
    const bytes = new Blob([JSON.stringify(records)]).size;
    return Math.max(1, Math.round(bytes / 1024));
  }, [records]);

  const customFacilityCount = facilities.filter((f) => !f.isDefault).length;
  const archivedRecords = useMemo(
    () => records.filter((r) => r.status === 'archived'),
    [records]
  );
  const sampleRecords = useMemo(
    () => records.filter((r) => r.id.startsWith('sample-acp-')),
    [records]
  );
  const reviewDueRecords = useMemo(() => {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const cutoffIso = sixMonthsAgo.toISOString().slice(0, 10);
    return records.filter(
      (r) => r.status === 'active' && Boolean(r.counselingDate) && r.counselingDate <= cutoffIso
    );
  }, [records]);

  const existingRecordIds = useMemo(() => new Set(records.map((r) => r.id)), [records]);

  const conflictSummary = useMemo(() => {
    if (!parsedBundle) return null;
    let existingCount = 0;
    let newCount = 0;
    parsedBundle.acp_records.forEach((rec) => {
      if (rec.id && existingRecordIds.has(rec.id)) {
        existingCount += 1;
      } else {
        newCount += 1;
      }
    });
    return { existingCount, newCount };
  }, [parsedBundle, existingRecordIds]);

  const handleDownloadBackupJson = () => {
    const bundle = exportSystemBackupJson(records, facilities, currentUserName);
    const meta: LastBackupMeta = {
      exportedAt: bundle.metadata.exportedAt,
      recordCount: bundle.metadata.recordCount,
      facilityCount: bundle.metadata.facilityCount,
    };
    try {
      window.localStorage.setItem(BACKUP_META_STORAGE_KEY, JSON.stringify(meta));
    } catch {
      // ignore storage quota errors
    }
    setLastBackup(meta);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setParseError(null);
    setRestoreResult(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const bundle = parseSystemBackupJson(text);
      setParsedBundle(bundle);
    } catch (err) {
      setParsedBundle(null);
      setParseError(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์สำรองข้อมูลได้');
    } finally {
      e.target.value = '';
    }
  };

  const handleExecuteRestore = async () => {
    if (!parsedBundle) return;
    setRestoring(true);
    setRestoreResult(null);
    try {
      const summary = await onRestoreBackup(parsedBundle, restoreMode);
      setRestoreResult(
        `นำเข้าสำเร็จ: เพิ่มผู้ป่วยใหม่ ${summary.created} ราย, อัปเดต ${summary.updated} ราย, ข้ามข้อมูลซ้ำ ${summary.skipped} ราย` +
          (summary.facilitiesAdded > 0 ? `, เพิ่มหน่วยบริการ ${summary.facilitiesAdded} แห่ง` : '')
      );
      setParsedBundle(null);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างกู้คืนข้อมูล');
    } finally {
      setRestoring(false);
    }
  };

  const visibleMaintenanceList =
    maintenanceFilter === 'review-due'
      ? reviewDueRecords
      : maintenanceFilter === 'archived'
      ? archivedRecords
      : sampleRecords;

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = visibleMaintenanceList.map((r) => r.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  };

  const handleBatchStatus = async (nextStatus: RecordStatus) => {
    if (selectedIds.length === 0) return;
    setProcessingBatch(true);
    try {
      await onBulkUpdateStatus(selectedIds, nextStatus);
      setSelectedIds([]);
    } finally {
      setProcessingBatch(false);
    }
  };

  const handleBatchDelete = async () => {
    const targets = visibleMaintenanceList.filter(
      (r) => selectedIds.includes(r.id) && (isAdmin || r.createdByUid === currentUid)
    );
    if (targets.length === 0) return;
    setProcessingBatch(true);
    try {
      await onDeleteRecords(targets);
      setSelectedIds([]);
      setConfirmPurge(false);
    } finally {
      setProcessingBatch(false);
    }
  };

  const formatTimestampThai = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString('th-TH', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top System Storage Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">ข้อมูลผู้ป่วยในฐานข้อมูล</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono-tabular">
              {records.length}
            </span>
            <span className="text-xs text-slate-500">ระเบียน</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono-tabular">
            ขนาดโดยประมาณ {estimatedSizeKb} KB
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">หน่วยบริการในระบบ</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono-tabular">
              {facilities.length}
            </span>
            <span className="text-xs text-slate-500">แห่ง</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            เพิ่มเติมเอง {customFacilityCount} แห่ง
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">เอกสารเก็บถาวร / ครบกำหนดทบทวน</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-700 font-mono-tabular">
              {archivedRecords.length}
            </span>
            <span className="text-xs text-slate-500">
              ถาวร · {reviewDueRecords.length} รอทบทวน (&gt;6 เดือน)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            ข้อมูลทดสอบ {sampleRecords.length} รายการ
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">การสำรองข้อมูลบนเครื่องนี้ล่าสุด</p>
          <div className="mt-2 text-sm font-semibold text-teal-800">
            {lastBackup ? formatTimestampThai(lastBackup.exportedAt) : 'ยังไม่มีประวัติสำรอง'}
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono-tabular">
            {lastBackup
              ? `ล่าสุด ${lastBackup.recordCount} ระเบียน · ${lastBackup.facilityCount} หน่วยบริการ`
              : 'แนะนำให้สำรองไฟล์ JSON ประจำสัปดาห์'}
          </p>
        </div>
      </div>

      {/* Backup & Restore Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Export Backup */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-3 border-b border-slate-200 pb-4">
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <HardDriveDownload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                สำรองข้อมูลระบบ (System Backup)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ดาวน์โหลดข้อมูลผู้ป่วย ลายมือชื่อดิจิทัล และรายชื่อ รพ.สต. เก็บไว้เป็นไฟล์สำรองความปลอดภัย
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleDownloadBackupJson}
              className="w-full flex items-center justify-between gap-4 px-4 py-3.5 bg-teal-700 hover:bg-teal-800 text-white rounded-lg transition-colors text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileJson className="w-5 h-5 shrink-0" />
                <div>
                  <div className="text-sm font-semibold">
                    ดาวน์โหลดไฟล์สำรองข้อมูลฉบับเต็ม (.json)
                  </div>
                  <div className="text-xs text-teal-100">
                    รวมข้อมูลผู้ป่วย {records.length} ราย + ลายเซ็นดิจิทัล + หน่วยบริการ สำหรับกู้คืนระบบ
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 shrink-0" />
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={records.length === 0}
                onClick={() => exportRecordsToExcel(records, 'donphut-acp-full-backup')}
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                ส่งออกรายงาน Excel (.xls)
              </button>
              <button
                type="button"
                disabled={records.length === 0}
                onClick={() => exportRecordsToCsv(records, 'donphut-acp-full-backup')}
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                ส่งออกตาราง CSV (UTF-8)
              </button>
            </div>
          </div>
        </section>

        {/* Right: Restore / Import Backup */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-3 border-b border-slate-200 pb-4">
            <div className="w-9 h-9 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                กู้คืนและนำเข้าข้อมูลจากไฟล์สำรอง (.json)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                อัปโหลดไฟล์สำรอง .json เพื่อกู้คืนข้อมูลผู้ป่วยหรือย้ายข้อมูลเข้าสู่ระบบเครือข่าย
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-6 px-4 border-2 border-dashed border-slate-300 hover:border-teal-600 hover:bg-slate-50 rounded-xl text-center space-y-1.5 transition-colors cursor-pointer"
          >
            <Upload className="w-5 h-5 text-slate-500 mx-auto" />
            <div className="text-sm font-medium text-slate-800">
              เลือกไฟล์สำรองข้อมูล (.json) จากเครื่องคอมพิวเตอร์
            </div>
            <div className="text-xs text-slate-500">
              ระบบจะตรวจสอบความถูกต้องและแสดงตัวอย่างจำนวนรายการก่อนนำเข้าจริง
            </div>
          </button>

          {parseError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {parseError}
            </div>
          )}

          {restoreResult && (
            <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-teal-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{restoreResult}</span>
            </div>
          )}

          {parsedBundle && conflictSummary && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="text-xs space-y-1">
                <div className="font-semibold text-slate-900">
                  ตรวจสอบไฟล์สำรองเรียบร้อย ({parsedBundle.acp_records.length} รายการ)
                </div>
                <div className="text-slate-600">
                  สำรองเมื่อ:{' '}
                  {parsedBundle.metadata.exportedAt
                    ? formatTimestampThai(parsedBundle.metadata.exportedAt)
                    : 'ไม่ระบุ'}{' '}
                  · โดย {parsedBundle.metadata.exportedBy}
                </div>
                <div className="text-slate-700 font-medium tabular-nums">
                  รายการใหม่ {conflictSummary.newCount} ราย · รหัสตรงกับข้อมูลเดิม{' '}
                  {conflictSummary.existingCount} ราย
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="restoreMode"
                    checked={restoreMode === 'skip-existing'}
                    onChange={() => setRestoreMode('skip-existing')}
                    className="accent-teal-700"
                  />
                  <span className="text-slate-800">
                    นำเข้าเฉพาะรายการใหม่ (ข้ามข้อมูลที่มีรหัสซ้ำ — ปลอดภัยที่สุด)
                  </span>
                </label>
                {isAdmin && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="restoreMode"
                      checked={restoreMode === 'overwrite'}
                      onChange={() => setRestoreMode('overwrite')}
                      className="accent-teal-700"
                    />
                    <span className="text-slate-800">
                      อัปเดตทับข้อมูลเดิมเมื่อรหัสตรงกัน (เฉพาะผู้ดูแลระบบ)
                    </span>
                  </label>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setParsedBundle(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 bg-white rounded-lg"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={restoring}
                  onClick={() => void handleExecuteRestore()}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg"
                >
                  {restoring ? 'กำลังกู้คืนข้อมูล...' : 'ยืนยันนำเข้าข้อมูล'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* System Data Maintenance & Lifecycle Management */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                การจัดการและบำรุงรักษาข้อมูลระบบ (Data Lifecycle Management)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                จัดการเอกสารที่ครบกำหนดทบทวน เอกสารเก็บถาวร และล้างข้อมูลทดสอบแบบกลุ่ม
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'review-due' as const, label: `ครบกำหนดทบทวน (${reviewDueRecords.length})` },
              { id: 'archived' as const, label: `เก็บถาวร (${archivedRecords.length})` },
              { id: 'samples' as const, label: `ข้อมูลทดสอบ (${sampleRecords.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMaintenanceFilter(tab.id);
                  setSelectedIds([]);
                  setConfirmPurge(false);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  maintenanceFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Batch Action Toolbar */}
        {visibleMaintenanceList.length > 0 && (
          <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={
                  visibleMaintenanceList.length > 0 &&
                  visibleMaintenanceList.every((r) => selectedIds.includes(r.id))
                }
                onChange={toggleSelectAllVisible}
                className="w-4 h-4 accent-teal-700 rounded"
              />
              เลือกทั้งหมด ({selectedIds.length}/{visibleMaintenanceList.length})
            </label>

            <div className="flex flex-wrap items-center gap-2">
              {maintenanceFilter === 'review-due' && (
                <>
                  <button
                    type="button"
                    disabled={selectedIds.length === 0 || processingBatch}
                    onClick={() => void handleBatchStatus('revised')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 disabled:opacity-40 rounded-lg"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    ทำเครื่องหมายว่าทบทวนแล้ว
                  </button>
                  <button
                    type="button"
                    disabled={selectedIds.length === 0 || processingBatch}
                    onClick={() => void handleBatchStatus('archived')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-40 rounded-lg"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    ย้ายเข้าเก็บถาวร
                  </button>
                </>
              )}

              {maintenanceFilter === 'archived' && isAdmin && (
                <button
                  type="button"
                  disabled={selectedIds.length === 0 || processingBatch}
                  onClick={() => void handleBatchStatus('active')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 disabled:opacity-40 rounded-lg"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  กู้คืนเป็นแผนปัจจุบัน
                </button>
              )}

              {(maintenanceFilter === 'archived' || maintenanceFilter === 'samples') && (
                <>
                  {confirmPurge ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={processingBatch}
                        onClick={() => void handleBatchDelete()}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                      >
                        {processingBatch ? 'กำลังลบ...' : `ยืนยันลบถาวร (${selectedIds.length})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmPurge(false)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-lg"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={selectedIds.length === 0 || processingBatch}
                      onClick={() => setConfirmPurge(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-40 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      ลบถาวรที่เลือก
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        <div className="divide-y divide-slate-200">
          {visibleMaintenanceList.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {maintenanceFilter === 'review-due'
                ? 'ไม่มีเอกสารที่ให้คำแนะนำเกิน 6 เดือนและรอทบทวน'
                : maintenanceFilter === 'archived'
                ? 'ยังไม่มีเอกสารที่จัดเก็บถาวร'
                : 'ไม่มีข้อมูลทดสอบในระบบ'}
            </div>
          ) : (
            visibleMaintenanceList.map((r) => {
              const checked = selectedIds.includes(r.id);
              return (
                <label
                  key={r.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelectId(r.id)}
                      className="w-4 h-4 accent-teal-700 rounded shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {r.patientFirstName} {r.patientLastName}
                        <span className="ml-2 text-xs font-normal text-slate-500">
                          · {r.facilityName}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 font-mono-tabular">
                        วันที่ให้คำแนะนำ {formatThaiDate(r.counselingDate)} · สถานะ:{' '}
                        {formatStatusLabel(r.status)}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs text-slate-400 font-mono-tabular shrink-0 hidden sm:inline">
                    {r.id}
                  </span>
                </label>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
