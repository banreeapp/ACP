import { useState } from 'react';
import { Clock, LogOut, ShieldCheck } from 'lucide-react';
import { DEFAULT_FACILITIES, PROFESSION_OPTIONS } from '../constants/facilities';
import type { StaffProfile } from '../types/acp';
import { HospitalEmblem } from './HospitalEmblem';

interface SignInScreenProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  errorMsg: string | null;
}

export function SignInScreen({ onSignIn, signingIn, errorMsg }: SignInScreenProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-6 py-12">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 md:p-10 space-y-8">
        <div className="flex items-center gap-4">
          <HospitalEmblem className="w-14 h-14 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-teal-700 tracking-wide">
              DONPHUT HOSPITAL SARABURI
            </p>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 leading-snug text-balance">
              ระบบวางแผนดูแลรักษาล่วงหน้า (ACP)
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              เครือข่ายโรงพยาบาลดอนพุด และ รพ.สต. อำเภอดอนพุด จังหวัดสระบุรี
            </p>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-6 space-y-4">
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900">
              เข้าสู่ระบบสำหรับบุคลากรทางการแพทย์และสาธารณสุข
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              รองรับการบันทึกหนังสือแสดงเจตนา (Living Will) ทั้งฉบับสำหรับผู้ป่วยและฉบับสำหรับผู้ตัดสินใจแทนผู้ป่วย พร้อมซิงค์ข้อมูลข้ามหน่วยบริการ พิมพ์ A4 และส่งออกรายงานเครือข่าย
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            onClick={() => void onSignIn()}
            disabled={signingIn}
            className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            {signingIn ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วยบัญชี Google'}
          </button>
        </div>

        <div className="border-t border-slate-200 pt-5 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>โรงพยาบาลดอนพุด · จ.สระบุรี</span>
          <span>แบบบันทึกปรับปรุงครั้งที่ 3 (11/02/2567)</span>
        </div>
      </div>
    </div>
  );
}

interface PendingApprovalScreenProps {
  profile: StaffProfile | null;
  email: string;
  defaultDisplayName: string;
  onSubmitProfile: (data: {
    displayName: string;
    facilityId: string;
    facilityName: string;
    profession: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function PendingApprovalScreen({
  profile,
  email,
  defaultDisplayName,
  onSubmitProfile,
  onSignOut,
}: PendingApprovalScreenProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || defaultDisplayName);
  const [facilityId, setFacilityId] = useState(profile?.facilityId || DEFAULT_FACILITIES[0].id);
  const [profession, setProfession] = useState(profile?.profession || PROFESSION_OPTIONS[0]);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const selectedFacility =
    DEFAULT_FACILITIES.find((f) => f.id === facilityId) ?? DEFAULT_FACILITIES[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSubmitProfile({
        displayName: displayName.trim(),
        facilityId: selectedFacility.id,
        facilityName: selectedFacility.name,
        profession,
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  const isRevoked = profile?.status === 'revoked';

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <HospitalEmblem className="w-11 h-11 shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {isRevoked ? 'สิทธิ์การเข้าใช้งานถูกระงับ' : 'รออนุมัติสิทธิ์เข้าใช้งานเครือข่าย'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">{email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            ออกจากระบบ
          </button>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3 text-sm text-amber-900">
          <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {isRevoked
              ? 'บัญชีของท่านยังไม่ได้รับอนุญาตให้เข้าถึงเวชระเบียนผู้ป่วย กรุณาติดต่อผู้ดูแลระบบโรงพยาบาลดอนพุด'
              : 'เพื่อความปลอดภัยของข้อมูลผู้ป่วย กรุณาระบุชื่อ-สกุลและหน่วยบริการของท่าน ระบบได้ส่งคำขอไปยังผู้ดูแลเครือข่ายโรงพยาบาลดอนพุดแล้ว'}
          </p>
        </div>

        {!isRevoked && (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ชื่อ-สกุล บุคลากร
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                placeholder="เช่น พว.สมหญิง ใจดี"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  หน่วยบริการที่สังกัด
                </label>
                <select
                  value={facilityId}
                  onChange={(e) => setFacilityId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {DEFAULT_FACILITIES.map((fac) => (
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
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {PROFESSION_OPTIONS.map((prof) => (
                    <option key={prof} value={prof}>
                      {prof}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {savedNotice && (
              <p className="text-xs text-teal-700 font-medium">
                บันทึกข้อมูลคำขอสิทธิ์เรียบร้อยแล้ว กรุณารอผู้ดูแลระบบอนุมัติ
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {saving ? 'กำลังบันทึก...' : 'อัปเดตข้อมูลคำขอสิทธิ์'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
