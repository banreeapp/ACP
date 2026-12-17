import { useState } from 'react';
import { Check, Shield, UserCheck, XCircle } from 'lucide-react';
import { PROFESSION_OPTIONS } from '../constants/facilities';
import type { Facility, StaffProfile, StaffRole, StaffStatus } from '../types/acp';

interface StaffManagerProps {
  currentProfile: StaffProfile;
  allStaff: StaffProfile[];
  facilities: Facility[];
  isAdmin: boolean;
  onUpdateOwnProfile: (data: {
    displayName: string;
    facilityId: string;
    facilityName: string;
    profession: string;
  }) => Promise<void>;
  onAdminUpdateStaff: (
    uid: string,
    updates: { role: StaffRole; status: StaffStatus }
  ) => Promise<void>;
}

export function StaffManager({
  currentProfile,
  allStaff,
  facilities,
  isAdmin,
  onUpdateOwnProfile,
  onAdminUpdateStaff,
}: StaffManagerProps) {
  const [displayName, setDisplayName] = useState(currentProfile.displayName);
  const [facilityId, setFacilityId] = useState(currentProfile.facilityId);
  const [profession, setProfession] = useState(currentProfile.profession || PROFESSION_OPTIONS[0]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const handleSaveSelf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    setSavedMsg(false);
    const fac = facilities.find((f) => f.id === facilityId) ?? facilities[0];
    try {
      await onUpdateOwnProfile({
        displayName: displayName.trim(),
        facilityId: fac.id,
        facilityName: fac.name,
        profession,
      });
      setSavedMsg(true);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (uid: string, role: StaffRole, status: StaffStatus) => {
    setUpdatingUid(uid);
    try {
      await onAdminUpdateStaff(uid, { role, status });
    } finally {
      setUpdatingUid(null);
    }
  };

  const pendingCount = allStaff.filter((s) => s.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Personal Profile */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-base font-semibold text-slate-900">ข้อมูลผู้ใช้งานปัจจุบัน</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {currentProfile.email} · บทบาท:{' '}
            {isAdmin ? 'ผู้ดูแลระบบเครือข่าย (Admin)' : 'บุคลากรเครือข่าย (Staff)'}
          </p>
        </div>

        <form onSubmit={(e) => void handleSaveSelf(e)} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">ชื่อ-สกุล</label>
            <input
              type="text"
              required
              maxLength={150}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">หน่วยบริการสังกัด</label>
            <select
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">วิชาชีพ</label>
            <select
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {PROFESSION_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-teal-700 font-medium">
              {savedMsg ? 'บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว' : ''}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์'}
            </button>
          </div>
        </form>
      </div>

      {/* Admin Staff Approval Table */}
      {isAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                จัดการสิทธิ์บุคลากรโรงพยาบาลดอนพุดและ รพ.สต.
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                อนุมัติหรือจัดการสิทธิ์การเข้าถึงเวชระเบียน ACP สำหรับบุคลากรที่ลงชื่อเข้าใช้ด้วย Google
              </p>
            </div>
            {pendingCount > 0 && (
              <span className="text-xs font-semibold text-amber-800">
                รออนุมัติ {pendingCount} ราย
              </span>
            )}
          </div>

          <div className="divide-y divide-slate-200">
            {allStaff.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                ยังไม่มีบุคลากรอื่นลงทะเบียนในระบบ
              </div>
            ) : (
              allStaff.map((staff) => {
                const isSelf = staff.uid === currentProfile.uid;
                const statusText =
                  staff.status === 'approved'
                    ? 'อนุมัติแล้ว'
                    : staff.status === 'pending'
                    ? 'รออนุมัติ'
                    : 'ระงับสิทธิ์';
                const statusColor =
                  staff.status === 'approved'
                    ? 'text-teal-700'
                    : staff.status === 'pending'
                    ? 'text-amber-700'
                    : 'text-red-700';

                return (
                  <div
                    key={staff.uid}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {staff.displayName}
                        </span>
                        <span className={`text-xs font-semibold ${statusColor}`}>
                          {statusText}
                        </span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs text-slate-600">
                          {staff.role === 'admin' ? 'ผู้ดูแลระบบ' : 'เจ้าหน้าที่'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                        <span>{staff.email}</span>
                        <span aria-hidden="true">·</span>
                        <span>{staff.facilityName}</span>
                        {staff.profession && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{staff.profession}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {!isSelf && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {staff.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={updatingUid === staff.uid}
                            onClick={() =>
                              void handleStatusChange(staff.uid, staff.role, 'approved')
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            อนุมัติเข้าใช้งาน
                          </button>
                        )}
                        {staff.status === 'approved' && (
                          <button
                            type="button"
                            disabled={updatingUid === staff.uid}
                            onClick={() =>
                              void handleStatusChange(
                                staff.uid,
                                staff.role === 'admin' ? 'staff' : 'admin',
                                'approved'
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                          >
                            {staff.role === 'admin' ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                ปรับเป็นเจ้าหน้าที่
                              </>
                            ) : (
                              <>
                                <Shield className="w-3.5 h-3.5" />
                                ตั้งเป็นผู้ดูแล
                              </>
                            )}
                          </button>
                        )}
                        {staff.status !== 'revoked' && (
                          <button
                            type="button"
                            disabled={updatingUid === staff.uid}
                            onClick={() =>
                              void handleStatusChange(staff.uid, 'staff', 'revoked')
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            ระงับสิทธิ์
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
