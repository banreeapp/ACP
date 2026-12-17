import { useMemo, useState } from 'react';
import {
  Download,
  FilePlus2,
  Pencil,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import type { AcpRecord, Facility, FormType, RecordStatus } from '../types/acp';
import {
  exportRecordsToCsv,
  exportRecordsToExcel,
  formatNationalId,
  formatPreferenceLabel,
  formatPreferredPlace,
  formatStatusLabel,
  formatThaiDate,
  getRecordCompleteness,
} from '../utils/formatters';

interface PatientRegistryProps {
  records: AcpRecord[];
  facilities: Facility[];
  selectedFacilityFilter: string;
  onFacilityFilterChange: (facilityId: string) => void;
  selectedStatusFilter: 'all' | RecordStatus;
  onStatusFilterChange: (status: 'all' | RecordStatus) => void;
  onNewForm: (formType: FormType) => void;
  onEdit: (record: AcpRecord) => void;
  onPrint: (record: AcpRecord) => void;
  onDelete: (record: AcpRecord) => Promise<void>;
  currentUid: string;
  isAdmin: boolean;
}

export function PatientRegistry({
  records,
  facilities,
  selectedFacilityFilter,
  onFacilityFilterChange,
  selectedStatusFilter,
  onStatusFilterChange,
  onNewForm,
  onEdit,
  onPrint,
  onDelete,
  currentUid,
  isAdmin,
}: PatientRegistryProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [formTypeFilter, setFormTypeFilter] = useState<'all' | FormType>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((r) => {
      if (selectedFacilityFilter !== 'all' && r.facilityId !== selectedFacilityFilter) {
        return false;
      }
      if (formTypeFilter !== 'all' && r.formType !== formTypeFilter) {
        return false;
      }
      if (selectedStatusFilter !== 'all' && r.status !== selectedStatusFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        r.patientFirstName,
        r.patientLastName,
        r.nationalId,
        r.diagnosis,
        r.attendingPhysician,
        r.facilityName,
        r.surrogateName,
        r.phone,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [records, selectedFacilityFilter, formTypeFilter, selectedStatusFilter, searchTerm]);

  const handleConfirmDelete = async (record: AcpRecord) => {
    setDeletingId(record.id);
    try {
      await onDelete(record);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter & Export Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ค้นหาชื่อ-สกุล, เลขบัตรประชาชน, โรค, แพทย์ หรือผู้ตัดสินใจแทน..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedFacilityFilter}
              onChange={(e) => onFacilityFilterChange(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">ทุกหน่วยบริการ ({records.length})</option>
              {facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.name}
                </option>
              ))}
            </select>

            <select
              value={selectedStatusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value as 'all' | RecordStatus)}
              className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="all">ทุกสถานะ</option>
              <option value="active">แผนปัจจุบัน</option>
              <option value="revised">ทบทวนแล้ว</option>
              <option value="archived">เก็บถาวร</option>
            </select>

            <button
              type="button"
              onClick={() => exportRecordsToCsv(filteredRecords)}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              title="ส่งออกไฟล์ CSV (UTF-8)"
            >
              <Download className="w-3.5 h-3.5" />
              ส่งออก CSV
            </button>

            <button
              type="button"
              onClick={() => exportRecordsToExcel(filteredRecords)}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              title="ส่งออกไฟล์ Excel (.xls) สำหรับรายงานโรงพยาบาล"
            >
              <Download className="w-3.5 h-3.5" />
              ส่งออก Excel (.xls)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'all' as const, label: 'ทั้งหมด' },
              { id: 'patient' as const, label: 'สำหรับผู้ป่วย' },
              { id: 'surrogate' as const, label: 'สำหรับผู้ตัดสินใจแทน' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFormTypeFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  formTypeFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-500 tabular-nums">
            แสดงผล {filteredRecords.length} จากทั้งหมด {records.length} รายการ
          </span>
        </div>
      </div>

      {/* Patient Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredRecords.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700">
              ไม่พบข้อมูลผู้ป่วยตามเงื่อนไขที่ค้นหา
            </p>
            <div className="flex items-center justify-center gap-2">
              {(searchTerm || selectedFacilityFilter !== 'all' || formTypeFilter !== 'all' || selectedStatusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    onFacilityFilterChange('all');
                    setFormTypeFilter('all');
                    onStatusFilterChange('all');
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  ล้างตัวกรอง
                </button>
              )}
              <button
                type="button"
                onClick={() => onNewForm('patient')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                บันทึกผู้ป่วยใหม่
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">ชื่อ-สกุลผู้ป่วย / เลขบัตร</th>
                  <th className="py-3 px-4 whitespace-nowrap">ประเภทเอกสาร</th>
                  <th className="py-3 px-4 whitespace-nowrap">หน่วยบริการ / วันที่</th>
                  <th className="py-3 px-4 whitespace-nowrap">การวินิจฉัย / ความประสงค์หลัก</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRecords.map((r) => {
                  const canDelete = isAdmin || r.createdByUid === currentUid;
                  const completeness = getRecordCompleteness(r);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-semibold text-slate-900">
                          {r.patientFirstName} {r.patientLastName}
                          <span className="ml-2 text-xs font-normal text-slate-500 font-mono-tabular">
                            ({r.patientAge} ปี)
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                          {r.nationalId ? formatNationalId(r.nationalId) : 'ไม่ระบุเลขบัตร'}
                          {r.phone ? ` · ${r.phone}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div
                          className={`text-xs font-semibold ${
                            r.formType === 'patient' ? 'text-[#4d7c0f]' : 'text-sky-700'
                          }`}
                        >
                          {r.formType === 'patient'
                            ? 'สำหรับผู้ป่วย'
                            : 'สำหรับผู้ตัดสินใจแทน'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {formatStatusLabel(r.status)}
                          {' · '}
                          <span className={completeness.isComplete ? 'text-teal-700' : 'text-amber-700'}>
                            {completeness.isComplete ? 'ครบถ้วน' : `ขาด ${completeness.missingItems[0]}`}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <div className="text-xs font-medium text-slate-800">{r.facilityName}</div>
                        <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                          {formatThaiDate(r.counselingDate)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top max-w-xs">
                        <div className="text-xs text-slate-800 truncate">
                          {r.diagnosis || 'ไม่ระบุโรค/ภาวะเจ็บป่วย'}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          CPR: {formatPreferenceLabel(r.preferences.cpr)} · ETT:{' '}
                          {formatPreferenceLabel(r.preferences.intubation)} ·{' '}
                          {formatPreferredPlace(r.preferredPlace, r.preferredPlaceOther)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        {confirmDeleteId === r.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === r.id}
                              onClick={() => void handleConfirmDelete(r)}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
                            >
                              {deletingId === r.id ? 'กำลังลบ...' : 'ยืนยันลบ'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onPrint(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors"
                              title="พิมพ์ A4 / บันทึก PDF"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              พิมพ์ A4
                            </button>
                            <button
                              type="button"
                              onClick={() => onEdit(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors"
                              title="แก้ไขข้อมูล"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              แก้ไข
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(r.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                title="ลบรายการ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
