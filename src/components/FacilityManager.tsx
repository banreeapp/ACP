import { useRef, useState } from 'react';
import { Building2, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import type { AcpRecord, Facility, FacilityType } from '../types/acp';

interface FacilityManagerProps {
  facilities: Facility[];
  records: AcpRecord[];
  isAdmin: boolean;
  canEdit?: boolean;
  onAddFacility: (input: {
    name: string;
    type: FacilityType;
    subdistrict: string;
    phone: string;
  }) => Promise<void>;
  onUpdateFacility: (
    facilityId: string,
    input: {
      name: string;
      type: FacilityType;
      subdistrict: string;
      phone: string;
    }
  ) => Promise<void>;
  onDeleteFacility: (facilityId: string) => Promise<void>;
  onSelectFacilityRecords: (facilityId: string) => void;
}

export function FacilityManager({
  facilities,
  records,
  isAdmin,
  canEdit = true,
  onAddFacility,
  onUpdateFacility,
  onDeleteFacility,
  onSelectFacilityRecords,
}: FacilityManagerProps) {
  const formRef = useRef<HTMLDivElement | null>(null);
  const [editingFacility, setEditingFacility] = useState<Facility | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<FacilityType>('pcu');
  const [subdistrict, setSubdistrict] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const countByFacility = new Map<string, number>();
  records.forEach((r) => {
    countByFacility.set(r.facilityId, (countByFacility.get(r.facilityId) ?? 0) + 1);
  });

  const resetForm = () => {
    setEditingFacility(null);
    setName('');
    setType('pcu');
    setSubdistrict('');
    setPhone('');
  };

  const startEdit = (fac: Facility) => {
    setEditingFacility(fac);
    setName(fac.name);
    setType(fac.type);
    setSubdistrict(fac.subdistrict);
    setPhone(fac.phone);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        type,
        subdistrict: subdistrict.trim(),
        phone: phone.trim(),
      };
      if (editingFacility) {
        await onUpdateFacility(editingFacility.id, payload);
      } else {
        await onAddFacility(payload);
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Facility List */}
      <div
        className={`${
          canEdit ? 'lg:col-span-7' : 'lg:col-span-12'
        } bg-white border border-slate-200 rounded-xl overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            หน่วยบริการเครือข่าย อำเภอดอนพุด จังหวัดสระบุรี
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            โรงพยาบาลแม่ข่าย และโรงพยาบาลส่งเสริมสุขภาพตำบล (รพ.สต.) ในเครือข่าย
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {facilities.map((fac) => {
            const patientCount = countByFacility.get(fac.id) ?? 0;
            const isBeingEdited = editingFacility?.id === fac.id;
            const typeLabel =
              fac.type === 'hospital'
                ? 'โรงพยาบาลแม่ข่าย'
                : fac.type === 'pcu'
                ? 'รพ.สต. เครือข่าย'
                : 'หน่วยบริการอื่นๆ';
            return (
              <div
                key={fac.id}
                className={`px-6 py-4 flex items-center justify-between gap-4 transition-colors ${
                  isBeingEdited ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">{fac.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                      <span>{typeLabel}</span>
                      {fac.subdistrict && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{fac.subdistrict}</span>
                        </>
                      )}
                      {fac.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{fac.phone}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectFacilityRecords(fac.id)}
                    className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors tabular-nums whitespace-nowrap"
                  >
                    {patientCount} ราย
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => startEdit(fac)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        isBeingEdited
                          ? 'text-teal-800 bg-white border-teal-300'
                          : 'text-slate-600 bg-white border-slate-200 hover:text-teal-800 hover:border-teal-300'
                      }`}
                      title="แก้ไขหน่วยบริการ"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      แก้ไข
                    </button>
                  )}
                  {isAdmin && !fac.isDefault && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isBeingEdited) resetForm();
                        void onDeleteFacility(fac.id);
                      }}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                      title="ลบหน่วยบริการ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add / Edit Facility Form */}
      {canEdit && (
      <div
        ref={formRef}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="border-b border-slate-200 pb-3 flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {editingFacility
                ? 'แก้ไขข้อมูลหน่วยบริการเครือข่าย'
                : 'เพิ่มหน่วยบริการ / รพ.สต. ใหม่'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {editingFacility
                ? `กำลังแก้ไข: ${editingFacility.name}`
                : 'เพิ่มรายชื่อสถานที่ให้คำแนะนำเพื่อให้เลือกใช้ได้ทันทีในแบบฟอร์ม ACP'}
            </p>
          </div>
          {editingFacility && (
            <button
              type="button"
              onClick={resetForm}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              title="ยกเลิกการแก้ไข"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              ชื่อหน่วยบริการ <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น รพ.สต.บ้านหนอง..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">ประเภทหน่วยบริการ</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as FacilityType)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="pcu">รพ.สต. ในเครือข่าย</option>
              <option value="hospital">โรงพยาบาล</option>
              <option value="other">คลินิก / ศูนย์สุขภาพชุมชน / อื่นๆ</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">ตำบล / พื้นที่</label>
            <input
              type="text"
              maxLength={100}
              value={subdistrict}
              onChange={(e) => setSubdistrict(e.target.value)}
              placeholder="เช่น ต.ไผ่หลิ่ว อ.ดอนพุด"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">เบอร์โทรติดต่อ</label>
            <input
              type="tel"
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="036-XXX-XXX"
              className="w-full px-3.5 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center gap-2">
            {editingFacility && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                ยกเลิก
              </button>
            )}
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {editingFacility ? (
                <>
                  <Save className="w-4 h-4" />
                  {saving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  {saving ? 'กำลังเพิ่มหน่วยบริการ...' : 'เพิ่มหน่วยบริการเข้าสู่ระบบ'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
      )}
    </div>
  );
}
