import { useMemo, useState } from 'react';
import {
  Check,
  Pencil,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { PROFESSION_OPTIONS } from '../constants/facilities';
import type { Facility, StaffProfile, StaffRole, StaffStatus } from '../types/acp';

const BOOTSTRAP_ADMIN_EMAIL = 'banreeapp@gmail.com';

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
    updates: {
      displayName?: string;
      facilityId?: string;
      facilityName?: string;
      profession?: string;
      role: StaffRole;
      status: StaffStatus;
    }
  ) => Promise<void>;
  onAdminDeleteStaff: (uid: string, displayName: string) => Promise<void>;
}

const ROLE_META: Record<
  StaffRole,
  { label: string; shortLabel: string; description: string; textClass: string }
> = {
  admin: {
    label: 'ผู้ดูแลระบบเครือข่าย (Admin)',
    shortLabel: 'ผู้ดูแลระบบ',
    description: 'จัดการสิทธิ์บุคลากร หน่วยบริการ ข้อมูลสำรอง และเอกสาร ACP ทั้งหมด',
    textClass: 'text-teal-800',
  },
  staff: {
    label: 'เจ้าหน้าที่ผู้บันทึก (Staff)',
    shortLabel: 'เจ้าหน้าที่ผู้บันทึก',
    description: 'บันทึก แก้ไข พิมพ์เอกสาร ACP ใช้ AI สรุป และส่งออกรายงาน',
    textClass: 'text-slate-700',
  },
  viewer: {
    label: 'ผู้ตรวจสอบ / ดูรายงาน (Viewer)',
    shortLabel: 'ผู้ตรวจสอบ',
    description: 'ดูแดชบอร์ด ทะเบียนผู้ป่วย ประวัติการแก้ไข และส่งออกรายงานได้อย่างเดียว',
    textClass: 'text-sky-800',
  },
};

const PERMISSION_MATRIX: Array<{
  feature: string;
  admin: string;
  staff: string;
  viewer: string;
}> = [
  {
    feature: 'ดูแดชบอร์ด รายงาน MOPH และส่งออก PDF / Excel / CSV',
    admin: 'ได้',
    staff: 'ได้',
    viewer: 'ได้',
  },
  {
    feature: 'ดูรายละเอียดผู้ป่วย สัญญาณชีพ และประวัติการแก้ไข (Audit Trail)',
    admin: 'ได้',
    staff: 'ได้',
    viewer: 'ได้',
  },
  {
    feature: 'สร้าง/แก้ไขเอกสาร ACP และใช้ผู้ช่วยสรุปด้วย AI',
    admin: 'ได้',
    staff: 'ได้',
    viewer: 'ไม่อนุญาต',
  },
  {
    feature: 'ลบเอกสาร ACP',
    admin: 'ได้ทุกรายการ',
    staff: 'เฉพาะที่ตนสร้าง',
    viewer: 'ไม่อนุญาต',
  },
  {
    feature: 'แก้ไขเอกสารที่เก็บถาวร และนำเข้าทับไฟล์สำรอง',
    admin: 'ได้',
    staff: 'ไม่อนุญาต',
    viewer: 'ไม่อนุญาต',
  },
  {
    feature: 'เพิ่ม / แก้ไข / ลบหน่วยบริการ รพ.สต.',
    admin: 'เพิ่ม/แก้ไข/ลบ',
    staff: 'เพิ่มได้เท่านั้น',
    viewer: 'ดูอย่างเดียว',
  },
  {
    feature: 'อนุมัติ กำหนดบทบาท แก้ไขสังกัด และระงับสิทธิ์บุคลากร',
    admin: 'ได้',
    staff: 'ไม่อนุญาต',
    viewer: 'ไม่อนุญาต',
  },
];

export function StaffManager({
  currentProfile,
  allStaff,
  facilities,
  isAdmin,
  onUpdateOwnProfile,
  onAdminUpdateStaff,
  onAdminDeleteStaff,
}: StaffManagerProps) {
  const [displayName, setDisplayName] = useState(currentProfile.displayName);
  const [facilityId, setFacilityId] = useState(currentProfile.facilityId);
  const [profession, setProfession] = useState(currentProfile.profession || PROFESSION_OPTIONS[0]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StaffStatus>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | StaffRole>('all');
  const [facilityFilter, setFacilityFilter] = useState<string>('all');

  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);
  const [editingStaff, setEditingStaff] = useState<StaffProfile | null>(null);
  const [editDraft, setEditDraft] = useState<{
    displayName: string;
    facilityId: string;
    profession: string;
    role: StaffRole;
    status: StaffStatus;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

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

  const handleQuickUpdate = async (uid: string, role: StaffRole, status: StaffStatus) => {
    setUpdatingUid(uid);
    try {
      await onAdminUpdateStaff(uid, { role, status });
    } finally {
      setUpdatingUid(null);
    }
  };

  const openEditModal = (staff: StaffProfile) => {
    setEditingStaff(staff);
    setEditDraft({
      displayName: staff.displayName,
      facilityId: staff.facilityId || facilities[0]?.id || '',
      profession: staff.profession || PROFESSION_OPTIONS[0],
      role: staff.role,
      status: staff.status,
    });
  };

  const handleSaveStaffEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff || !editDraft || !editDraft.displayName.trim()) return;
    const fac = facilities.find((f) => f.id === editDraft.facilityId) ?? facilities[0];
    const isProtectedSelf = editingStaff.uid === currentProfile.uid;
    setSavingEdit(true);
    try {
      await onAdminUpdateStaff(editingStaff.uid, {
        displayName: editDraft.displayName.trim(),
        facilityId: fac.id,
        facilityName: fac.name,
        profession: editDraft.profession,
        role: isProtectedSelf ? editingStaff.role : editDraft.role,
        status: isProtectedSelf ? editingStaff.status : editDraft.status,
      });
      setEditingStaff(null);
      setEditDraft(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async (staff: StaffProfile) => {
    setDeletingUid(staff.uid);
    try {
      await onAdminDeleteStaff(staff.uid, staff.displayName);
      setConfirmDeleteUid(null);
    } finally {
      setDeletingUid(null);
    }
  };

  const stats = useMemo(() => {
    const pending = allStaff.filter((s) => s.status === 'pending').length;
    const approved = allStaff.filter((s) => s.status === 'approved').length;
    const revoked = allStaff.filter((s) => s.status === 'revoked').length;
    const admins = allStaff.filter((s) => s.role === 'admin' && s.status === 'approved').length;
    return { total: allStaff.length, pending, approved, revoked, admins };
  }, [allStaff]);

  const filteredStaff = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allStaff.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (roleFilter !== 'all' && s.role !== roleFilter) return false;
      if (facilityFilter !== 'all' && s.facilityId !== facilityFilter) return false;
      if (!q) return true;
      return [s.displayName, s.email, s.facilityName, s.profession]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [allStaff, searchTerm, statusFilter, roleFilter, facilityFilter]);

  const currentRoleInfo = ROLE_META[currentProfile.role] ?? ROLE_META.staff;

  return (
    <div className="space-y-6">
      {/* Personal Profile */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-4xl space-y-4">
        <div className="border-b border-slate-200 pb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">ข้อมูลผู้ใช้งานปัจจุบัน</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentProfile.email} · บทบาท: {currentRoleInfo.label}
            </p>
          </div>
          <span className="text-xs text-slate-500">{currentRoleInfo.description}</span>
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

      {/* Admin Staff Roles & Permissions Console */}
      {isAdmin && (
        <>
          {/* Summary Stats Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
            <div className="p-4 sm:p-5">
              <div className="text-xs text-slate-500">บุคลากรทั้งหมดในระบบ</div>
              <div className="mt-1 text-2xl font-bold text-slate-900 font-mono-tabular">
                {stats.total}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
                ผู้ดูแลระบบ {stats.admins} ราย
              </div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="text-xs text-slate-500">รออนุมัติสิทธิ์</div>
              <div
                className={`mt-1 text-2xl font-bold font-mono-tabular ${
                  stats.pending > 0 ? 'text-amber-700' : 'text-slate-900'
                }`}
              >
                {stats.pending}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">รอการตรวจสอบจากผู้ดูแล</div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="text-xs text-slate-500">อนุมัติใช้งานแล้ว</div>
              <div className="mt-1 text-2xl font-bold text-teal-800 font-mono-tabular">
                {stats.approved}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">เข้าถึงระบบตามบทบาทได้</div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="text-xs text-slate-500">ระงับสิทธิ์</div>
              <div className="mt-1 text-2xl font-bold text-slate-900 font-mono-tabular">
                {stats.revoked}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">ไม่สามารถเข้าถึงเวชระเบียนได้</div>
            </div>
          </div>

          {/* Role Management Directory */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                    จัดการบทบาทและสิทธิ์บุคลากรเครือข่าย
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    อนุมัติ กำหนดบทบาท (ผู้ดูแลระบบ / เจ้าหน้าที่ผู้บันทึก / ผู้ตรวจสอบ) ปรับหน่วยบริการสังกัด หรือระงับสิทธิ์รายบุคคล
                  </p>
                </div>
                <span className="text-xs text-slate-500 font-mono-tabular">
                  แสดง {filteredStaff.length} / {allStaff.length} ราย
                </span>
              </div>

              {/* Filter & Search Toolbar */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <div className="md:col-span-5 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="ค้นหาชื่อ-สกุล, อีเมล, หน่วยบริการ หรือวิชาชีพ..."
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="md:col-span-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | StaffStatus)}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="all">ทุกสถานะ</option>
                    <option value="pending">รออนุมัติ</option>
                    <option value="approved">อนุมัติแล้ว</option>
                    <option value="revoked">ระงับสิทธิ์</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as 'all' | StaffRole)}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="all">ทุกบทบาท</option>
                    <option value="admin">ผู้ดูแลระบบ</option>
                    <option value="staff">เจ้าหน้าที่ผู้บันทึก</option>
                    <option value="viewer">ผู้ตรวจสอบ</option>
                  </select>
                </div>
                <div className="md:col-span-3">
                  <select
                    value={facilityFilter}
                    onChange={(e) => setFacilityFilter(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="all">ทุกหน่วยบริการ</option>
                    {facilities.map((fac) => (
                      <option key={fac.id} value={fac.id}>
                        {fac.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-5 whitespace-nowrap">บุคลากร / อีเมล</th>
                    <th className="py-3 px-4 whitespace-nowrap">หน่วยบริการ / วิชาชีพ</th>
                    <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                    <th className="py-3 px-4 whitespace-nowrap">บทบาทการใช้งาน</th>
                    <th className="py-3 px-5 text-right whitespace-nowrap">การจัดการสิทธิ์</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredStaff.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-6 text-center text-sm text-slate-500">
                        ไม่พบรายชื่อบุคลากรตามเงื่อนไขที่ค้นหา
                      </td>
                    </tr>
                  ) : (
                    filteredStaff.map((staff) => {
                      const isSelf = staff.uid === currentProfile.uid;
                      const isBootstrap = staff.email === BOOTSTRAP_ADMIN_EMAIL;
                      const roleMeta = ROLE_META[staff.role] ?? ROLE_META.staff;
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
                      const busy = updatingUid === staff.uid || deletingUid === staff.uid;

                      return (
                        <tr key={staff.uid} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-5 align-middle">
                            <div className="font-semibold text-sm text-slate-900">
                              {staff.displayName}
                              {isSelf && (
                                <span className="ml-2 text-xs font-normal text-slate-500">
                                  (บัญชีของคุณ)
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {staff.email}
                              {isBootstrap && ' · ผู้ดูแลหลักของระบบ'}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 align-middle">
                            <div className="text-slate-800 font-medium">{staff.facilityName}</div>
                            <div className="text-slate-500 mt-0.5">{staff.profession || '-'}</div>
                          </td>

                          <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                            <span className={`font-semibold ${statusColor}`}>{statusText}</span>
                          </td>

                          <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                            {isSelf || isBootstrap ? (
                              <span className={`font-semibold ${roleMeta.textClass}`}>
                                {roleMeta.shortLabel}
                              </span>
                            ) : (
                              <select
                                aria-label={`กำหนดบทบาทให้ ${staff.displayName}`}
                                disabled={busy}
                                value={staff.role}
                                onChange={(e) =>
                                  void handleQuickUpdate(
                                    staff.uid,
                                    e.target.value as StaffRole,
                                    staff.status
                                  )
                                }
                                className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:opacity-50"
                              >
                                <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                                <option value="staff">เจ้าหน้าที่ผู้บันทึก (Staff)</option>
                                <option value="viewer">ผู้ตรวจสอบ/ดูรายงาน (Viewer)</option>
                              </select>
                            )}
                          </td>

                          <td className="py-3.5 px-5 align-middle text-right whitespace-nowrap">
                            {confirmDeleteUid === staff.uid ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleConfirmDelete(staff)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
                                >
                                  {deletingUid === staff.uid ? 'กำลังลบ...' : 'ยืนยันลบ'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUid(null)}
                                  className="px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-300 rounded-md hover:bg-slate-50"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                {!isSelf && !isBootstrap && staff.status === 'pending' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleQuickUpdate(staff.uid, staff.role, 'approved')
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    อนุมัติ
                                  </button>
                                )}

                                {!isSelf && !isBootstrap && staff.status === 'revoked' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleQuickUpdate(staff.uid, staff.role, 'approved')
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    คืนสิทธิ์
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => openEditModal(staff)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  แก้ไข
                                </button>

                                {!isSelf && !isBootstrap && staff.status !== 'revoked' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void handleQuickUpdate(staff.uid, 'viewer', 'revoked')
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 border border-amber-200 hover:bg-amber-50 rounded-md transition-colors whitespace-nowrap"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    ระงับ
                                  </button>
                                )}

                                {!isSelf && !isBootstrap && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => setConfirmDeleteUid(staff.uid)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                    title="ลบบัญชีบุคลากรออกจากระบบ"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Role Permission Matrix */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                ตารางเปรียบเทียบสิทธิ์การใช้งานตามบทบาท
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ใช้บังคับทั้งในหน้าจอแอปพลิเคชันและกฎความปลอดภัยฐานข้อมูล Firestore
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-700">
                    <th className="py-2.5 px-6">ความสามารถ / การดำเนินการ</th>
                    <th className="py-2.5 px-4 text-center whitespace-nowrap">ผู้ดูแลระบบ (Admin)</th>
                    <th className="py-2.5 px-4 text-center whitespace-nowrap">เจ้าหน้าที่ผู้บันทึก (Staff)</th>
                    <th className="py-2.5 px-4 text-center whitespace-nowrap">ผู้ตรวจสอบ (Viewer)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {PERMISSION_MATRIX.map((row) => (
                    <tr key={row.feature}>
                      <td className="py-2.5 px-6 text-slate-800">{row.feature}</td>
                      <td className="py-2.5 px-4 text-center font-medium text-teal-800 whitespace-nowrap">
                        {row.admin}
                      </td>
                      <td className="py-2.5 px-4 text-center text-slate-700 whitespace-nowrap">
                        {row.staff}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-center whitespace-nowrap ${
                          row.viewer === 'ไม่อนุญาต' ? 'text-slate-400' : 'text-sky-800 font-medium'
                        }`}
                      >
                        {row.viewer}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Edit Staff Details Modal */}
      {editingStaff && editDraft && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900">
                  แก้ไขข้อมูลและสิทธิ์บุคลากร
                </h4>
                <p className="text-xs text-slate-500 truncate">{editingStaff.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingStaff(null);
                  setEditDraft(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveStaffEdit(e)} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ชื่อ-สกุล บุคลากร
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={editDraft.displayName}
                  onChange={(e) =>
                    setEditDraft((prev) =>
                      prev ? { ...prev, displayName: e.target.value } : prev
                    )
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    หน่วยบริการสังกัด
                  </label>
                  <select
                    value={editDraft.facilityId}
                    onChange={(e) =>
                      setEditDraft((prev) =>
                        prev ? { ...prev, facilityId: e.target.value } : prev
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {facilities.map((fac) => (
                      <option key={fac.id} value={fac.id}>
                        {fac.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">วิชาชีพ</label>
                  <select
                    value={editDraft.profession}
                    onChange={(e) =>
                      setEditDraft((prev) =>
                        prev ? { ...prev, profession: e.target.value } : prev
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {PROFESSION_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">บทบาท</label>
                  <select
                    disabled={
                      editingStaff.uid === currentProfile.uid ||
                      editingStaff.email === BOOTSTRAP_ADMIN_EMAIL
                    }
                    value={editDraft.role}
                    onChange={(e) =>
                      setEditDraft((prev) =>
                        prev ? { ...prev, role: e.target.value as StaffRole } : prev
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                    <option value="staff">เจ้าหน้าที่ผู้บันทึก (Staff)</option>
                    <option value="viewer">ผู้ตรวจสอบ / ดูรายงาน (Viewer)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    สถานะการเข้าถึง
                  </label>
                  <select
                    disabled={
                      editingStaff.uid === currentProfile.uid ||
                      editingStaff.email === BOOTSTRAP_ADMIN_EMAIL
                    }
                    value={editDraft.status}
                    onChange={(e) =>
                      setEditDraft((prev) =>
                        prev ? { ...prev, status: e.target.value as StaffStatus } : prev
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="approved">อนุมัติใช้งาน</option>
                    <option value="pending">รออนุมัติ</option>
                    <option value="revoked">ระงับสิทธิ์</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingStaff(null);
                    setEditDraft(null);
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {savingEdit ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
