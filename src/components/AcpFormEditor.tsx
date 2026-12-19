import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckSquare,
  Plus,
  Printer,
  RotateCcw,
  Save,
} from 'lucide-react';
import {
  CAPACITY_CRITERIA_ITEMS,
  HEALTH_COVERAGE_OPTIONS,
  PROFESSION_OPTIONS,
  TREATMENT_PREFERENCE_ITEMS,
  createEmptyAcpForm,
} from '../constants/facilities';
import type {
  AcpRecord,
  AcpRecordData,
  Facility,
  FormType,
  PreferenceChoice,
  RecordStatus,
} from '../types/acp';
import { AcpAiSummaryPanel } from './AcpAiSummaryPanel';
import { SignaturePad } from './SignaturePad';

type AcpDraft = Omit<AcpRecordData, 'createdByUid' | 'createdByName' | 'createdAt' | 'updatedAt'>;

interface AcpFormEditorProps {
  initialRecord?: AcpRecord | null;
  initialFormType?: FormType;
  facilities: Facility[];
  clinicianName: string;
  clinicianProfession: string;
  onAddQuickFacility: (name: string) => Promise<Facility>;
  onSave: (draft: AcpDraft, openPrintAfter: boolean) => Promise<void>;
  onCancel: () => void;
}

export function AcpFormEditor({
  initialRecord,
  initialFormType = 'patient',
  facilities,
  clinicianName,
  clinicianProfession,
  onAddQuickFacility,
  onSave,
  onCancel,
}: AcpFormEditorProps) {
  const [form, setForm] = useState<AcpDraft>(() => {
    if (initialRecord) {
      return {
        formType: initialRecord.formType,
        status: initialRecord.status,
        facilityId: initialRecord.facilityId,
        facilityName: initialRecord.facilityName,
        patientFirstName: initialRecord.patientFirstName,
        patientLastName: initialRecord.patientLastName,
        patientAge: initialRecord.patientAge,
        nationalId: initialRecord.nationalId,
        address: initialRecord.address,
        phone: initialRecord.phone,
        secondaryContactPhone: initialRecord.secondaryContactPhone ?? '',
        diagnosis: initialRecord.diagnosis,
        underlyingConditions: initialRecord.underlyingConditions ?? '',
        drugAllergies: initialRecord.drugAllergies ?? '',
        attendingPhysician: initialRecord.attendingPhysician,
        healthCoverage: initialRecord.healthCoverage,
        vitalSigns: {
          bloodPressure: initialRecord.vitalSigns?.bloodPressure ?? '',
          heartRate: initialRecord.vitalSigns?.heartRate ?? '',
          oxygenSaturation: initialRecord.vitalSigns?.oxygenSaturation ?? '',
        },
        counselingDate: initialRecord.counselingDate,
        participants: { ...initialRecord.participants },
        capacityCriteria: { ...initialRecord.capacityCriteria },
        surrogateName: initialRecord.surrogateName,
        surrogateRelation: initialRecord.surrogateRelation,
        surrogatePhone: initialRecord.surrogatePhone,
        preferences: { ...initialRecord.preferences },
        preferredPlace: initialRecord.preferredPlace,
        preferredPlaceOther: initialRecord.preferredPlaceOther,
        spiritualNeeds: initialRecord.spiritualNeeds,
        notes: initialRecord.notes,
        primarySignerSignature: initialRecord.primarySignerSignature,
        primarySignerPrintedName: initialRecord.primarySignerPrintedName,
        witnessSignature: initialRecord.witnessSignature,
        witnessName: initialRecord.witnessName,
        witnessRelation: initialRecord.witnessRelation,
        clinicianName: initialRecord.clinicianName,
        clinicianProfession: initialRecord.clinicianProfession,
      };
    }
    return createEmptyAcpForm(
      initialFormType,
      facilities[0],
      clinicianName,
      clinicianProfession || 'พยาบาลวิชาชีพ'
    );
  });

  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showQuickFacility, setShowQuickFacility] = useState(false);
  const [quickFacilityName, setQuickFacilityName] = useState('');
  const [addingFacility, setAddingFacility] = useState(false);

  const handleFormTypeSwitch = (nextType: FormType) => {
    setForm((prev) => ({
      ...prev,
      formType: nextType,
      participants: {
        ...prev.participants,
        patient: nextType === 'patient' ? true : prev.participants.patient,
        relativeCaregiver: nextType === 'surrogate' ? true : prev.participants.relativeCaregiver,
      },
    }));
  };

  const handleFacilityChange = (facilityId: string) => {
    const found = facilities.find((f) => f.id === facilityId);
    if (found) {
      setForm((prev) => ({
        ...prev,
        facilityId: found.id,
        facilityName: found.name,
      }));
    }
  };

  const handleCreateQuickFacility = async () => {
    const trimmed = quickFacilityName.trim();
    if (!trimmed) return;
    setAddingFacility(true);
    try {
      const created = await onAddQuickFacility(trimmed);
      setForm((prev) => ({
        ...prev,
        facilityId: created.id,
        facilityName: created.name,
      }));
      setQuickFacilityName('');
      setShowQuickFacility(false);
    } finally {
      setAddingFacility(false);
    }
  };

  const setPreference = (
    key: keyof Omit<AcpDraft['preferences'], 'otherText'>,
    value: PreferenceChoice
  ) => {
    setForm((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        [key]: prev.preferences[key] === value ? 'undecided' : value,
      },
    }));
  };

  const applyAllPreferences = (value: PreferenceChoice) => {
    setForm((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        cpr: value,
        intubation: value,
        referral: value,
        vasopressors: value,
        dyspneaMedication: value,
        tubeFeeding: value,
        tracheostomy: value,
        surgery: value,
        dialysis: value,
      },
    }));
  };

  const handleSubmit = async (openPrintAfter: boolean) => {
    setValidationError(null);
    if (!form.patientFirstName.trim() || !form.patientLastName.trim()) {
      setValidationError('กรุณากรอกชื่อและนามสกุลผู้ป่วย');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!form.facilityName.trim()) {
      setValidationError('กรุณาเลือกสถานที่ให้คำแนะนำ');
      return;
    }

    setSaving(true);
    try {
      const autoSignerName =
        form.primarySignerPrintedName.trim() ||
        (form.formType === 'patient'
          ? `${form.patientFirstName.trim()} ${form.patientLastName.trim()}`
          : form.surrogateName.trim());

      await onSave(
        {
          ...form,
          primarySignerPrintedName: autoSignerName,
        },
        openPrintAfter
      );
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setSaving(false);
    }
  };

  const isPatientForm = form.formType === 'patient';

  return (
    <div className="max-w-5xl mx-auto pb-24 space-y-6">
      {/* Top Back & Form Type Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              กลับหน้าทะเบียน
            </button>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {initialRecord ? 'แก้ไขบันทึกแผนการดูแลล่วงหน้า (ACP)' : 'บันทึกแผนการดูแลล่วงหน้า (ACP) ใหม่'}
              </h2>
              <p className="text-xs text-slate-500">
                โรงพยาบาลดอนพุด และเครือข่าย รพ.สต. อำเภอดอนพุด จังหวัดสระบุรี
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => handleFormTypeSwitch('patient')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isPatientForm
                  ? 'bg-[#659333] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ฉบับที่ 1 · สำหรับผู้ป่วย
            </button>
            <button
              type="button"
              onClick={() => handleFormTypeSwitch('surrogate')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                !isPatientForm
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ฉบับที่ 2 · สำหรับผู้ตัดสินใจแทนผู้ป่วย
            </button>
          </div>
        </div>

        {validationError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {validationError}
          </div>
        )}

        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            isPatientForm
              ? 'border-[#659333]/30 bg-[#659333]/5 text-slate-800'
              : 'border-sky-200 bg-sky-50 text-slate-800'
          }`}
        >
          <span className="font-semibold">
            {isPatientForm ? 'แบบสำหรับผู้ป่วย (Living Will): ' : 'แบบสำหรับผู้ตัดสินใจแทนผู้ป่วย: '}
          </span>
          {isPatientForm
            ? 'ใช้เมื่อผู้ป่วยมีสติสัมปชัญญะสมบูรณ์ สามารถแสดงเจตนาและตัดสินใจเลือกการรักษาด้วยตนเอง'
            : 'ใช้เมื่อผู้ป่วยไม่เคยทำ Living Will มาก่อน และแพทย์ประเมินแล้วว่าสูญเสียความสามารถในการตัดสินใจเลือกการรักษา'}
        </div>
      </div>

      {/* Section 1: Patient Info & Counseling Context */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900">
            01. ข้อมูลผู้ป่วยและสถานที่ให้คำแนะนำ
          </h3>
          {initialRecord && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-500">สถานะเอกสาร:</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, status: e.target.value as RecordStatus }))
                }
                className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded-md bg-white"
              >
                <option value="active">แผนปัจจุบัน</option>
                <option value="revised">ทบทวนแล้ว</option>
                <option value="archived">เก็บถาวร</option>
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {isPatientForm ? 'ข้าพเจ้าชื่อ' : 'ชื่อผู้ป่วย'}{' '}
              <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={form.patientFirstName}
              onChange={(e) => setForm((p) => ({ ...p, patientFirstName: e.target.value }))}
              placeholder="ระบุชื่อ"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              นามสกุล <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={form.patientLastName}
              onChange={(e) => setForm((p) => ({ ...p, patientLastName: e.target.value }))}
              placeholder="ระบุนามสกุล"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">อายุ (ปี)</label>
            <input
              type="number"
              min={0}
              max={150}
              value={form.patientAge}
              onChange={(e) =>
                setForm((p) => ({ ...p, patientAge: parseInt(e.target.value, 10) || 0 }))
              }
              className="w-full px-3.5 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">วันที่ให้คำแนะนำ</label>
            <input
              type="date"
              value={form.counselingDate}
              onChange={(e) => setForm((p) => ({ ...p, counselingDate: e.target.value }))}
              className="w-full px-3 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              เลขประจำตัวประชาชน (13 หลัก)
            </label>
            <input
              type="text"
              maxLength={20}
              value={form.nationalId}
              onChange={(e) => setForm((p) => ({ ...p, nationalId: e.target.value }))}
              placeholder="1-XXXX-XXXXX-XX-X"
              className="w-full px-3.5 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              เบอร์โทรศัพท์หลัก
            </label>
            <input
              type="tel"
              maxLength={40}
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="08X-XXX-XXXX"
              className="w-full px-3.5 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              เบอร์ผู้ติดต่อสำรอง (คนที่ 2)
            </label>
            <input
              type="tel"
              maxLength={40}
              value={form.secondaryContactPhone ?? ''}
              onChange={(e) =>
                setForm((p) => ({ ...p, secondaryContactPhone: e.target.value }))
              }
              placeholder="เบอร์ฉุกเฉินสำรอง 08X-XXX-XXXX"
              className="w-full px-3.5 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">สิทธิการรักษา</label>
            <select
              value={
                HEALTH_COVERAGE_OPTIONS.includes(form.healthCoverage)
                  ? form.healthCoverage
                  : 'อื่นๆ'
              }
              onChange={(e) => setForm((p) => ({ ...p, healthCoverage: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {HEALTH_COVERAGE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-8">
            <label className="block text-sm font-medium text-slate-700 mb-1">ที่อยู่ที่ติดต่อได้</label>
            <input
              type="text"
              maxLength={400}
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="บ้านเลขที่ หมู่ ตำบล อำเภอดอนพุด จังหวัดสระบุรี"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              โรคหรือภาวะเจ็บป่วย
            </label>
            <input
              type="text"
              maxLength={400}
              value={form.diagnosis}
              onChange={(e) => setForm((p) => ({ ...p, diagnosis: e.target.value }))}
              placeholder="เช่น End-stage renal disease, CA lung"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">แพทย์เจ้าของไข้</label>
            <input
              type="text"
              maxLength={150}
              value={form.attendingPhysician}
              onChange={(e) => setForm((p) => ({ ...p, attendingPhysician: e.target.value }))}
              placeholder="ระบุชื่อแพทย์"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-4">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-slate-700">
                สถานที่ให้คำแนะนำ (รพ. / รพ.สต.)
              </label>
              <button
                type="button"
                onClick={() => setShowQuickFacility((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                เพิ่มหน่วยบริการ
              </button>
            </div>
            <select
              value={form.facilityId}
              onChange={(e) => handleFacilityChange(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.name}
                </option>
              ))}
            </select>
            {showQuickFacility && (
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  value={quickFacilityName}
                  onChange={(e) => setQuickFacilityName(e.target.value)}
                  placeholder="ชื่อ รพ.สต. / สถานที่ใหม่"
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
                <button
                  type="button"
                  disabled={addingFacility || !quickFacilityName.trim()}
                  onClick={() => void handleCreateQuickFacility()}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md whitespace-nowrap"
                >
                  {addingFacility ? 'กำลังเพิ่ม...' : 'เพิ่ม'}
                </button>
              </div>
            )}
          </div>

          <div className="md:col-span-6">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              โรคประจำตัวเพิ่มเติม (Comorbidities)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={form.underlyingConditions ?? ''}
              onChange={(e) =>
                setForm((p) => ({ ...p, underlyingConditions: e.target.value }))
              }
              placeholder="เช่น เบาหวาน (DM), ความดันโลหิตสูง (HT), โรคไตเรื้อรัง (CKD)"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-6">
            {(() => {
              const allergyText = (form.drugAllergies ?? '').trim();
              const hasRealAllergy =
                allergyText.length > 0 &&
                !/^(nkda|none|no\b|ไม่แพ้|ไม่มี|-+$|ปฏิเสธการแพ้)/i.test(allergyText);
              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <label className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
                      {hasRealAllergy && (
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span>ประวัติการแพ้ยา (Drug Allergies)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({ ...p, drugAllergies: 'ไม่แพ้ยา (NKDA)' }))
                      }
                      className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
                    >
                      ไม่แพ้ยา (NKDA)
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={form.drugAllergies ?? ''}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, drugAllergies: e.target.value }))
                    }
                    placeholder="ระบุชื่อยาและอาการแพ้ หรือกดปุ่มไม่แพ้ยา (NKDA)"
                    className={`w-full px-3.5 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${
                      hasRealAllergy
                        ? 'border-rose-300 bg-rose-50/40 text-rose-950 focus:ring-rose-500'
                        : 'border-slate-300 focus:ring-teal-600'
                    }`}
                  />
                  {hasRealAllergy && (
                    <p className="mt-1 text-xs font-medium text-rose-700">
                      มีประวัติแพ้ยา โปรดตรวจสอบก่อนสั่งใช้ยาประคับประคอง
                    </p>
                  )}
                </>
              );
            })()}
          </div>
        </div>

        {/* Vital Signs */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-teal-700 shrink-0" />
              <span className="text-sm font-semibold text-slate-900">
                สัญญาณชีพล่าสุด (Vital Signs)
              </span>
            </div>
            <span className="text-xs text-slate-500">
              บันทึกค่าแรกรับหรือขณะให้คำแนะนำ (ไม่บังคับ)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ความดันโลหิต (BP)
              </label>
              <div className="relative">
                <input
                  type="text"
                  maxLength={20}
                  value={form.vitalSigns?.bloodPressure ?? ''}
                  onChange={(e) => {
                    const sanitized = e.target.value.replace(/[^0-9/]/g, '');
                    setForm((p) => ({
                      ...p,
                      vitalSigns: {
                        bloodPressure: sanitized,
                        heartRate: p.vitalSigns?.heartRate ?? '',
                        oxygenSaturation: p.vitalSigns?.oxygenSaturation ?? '',
                      },
                    }));
                  }}
                  placeholder="เช่น 120/80"
                  className="w-full pl-3.5 pr-14 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                  mmHg
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                อัตราการเต้นของหัวใจ (HR)
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={form.vitalSigns?.heartRate ?? ''}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setForm((p) => ({
                      ...p,
                      vitalSigns: {
                        bloodPressure: p.vitalSigns?.bloodPressure ?? '',
                        heartRate: digits,
                        oxygenSaturation: p.vitalSigns?.oxygenSaturation ?? '',
                      },
                    }));
                  }}
                  placeholder="เช่น 78"
                  className="w-full pl-3.5 pr-12 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                  bpm
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ความอิ่มตัวของออกซิเจน (SpO₂)
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={form.vitalSigns?.oxygenSaturation ?? ''}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    const clamped =
                      digits !== '' && Number(digits) > 100 ? '100' : digits;
                    setForm((p) => ({
                      ...p,
                      vitalSigns: {
                        bloodPressure: p.vitalSigns?.bloodPressure ?? '',
                        heartRate: p.vitalSigns?.heartRate ?? '',
                        oxygenSaturation: clamped,
                      },
                    }));
                  }}
                  placeholder="เช่น 98"
                  className="w-full pl-3.5 pr-10 py-2 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                  %
                </span>
              </div>
              {form.vitalSigns?.oxygenSaturation &&
                Number(form.vitalSigns.oxygenSaturation) < 94 && (
                  <p className="mt-1 text-xs font-medium text-amber-700">
                    ค่า SpO₂ ต่ำกว่าเกณฑ์ปกติ (&lt; 94%)
                  </p>
                )}
            </div>
          </div>
        </div>

        {/* Participants */}
        <div className="pt-2 space-y-3">
          <span className="block text-sm font-medium text-slate-700">ผู้เข้าร่วมการสนทนา</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={form.participants.patient}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    participants: { ...p.participants, patient: e.target.checked },
                  }))
                }
                className="w-4 h-4 accent-teal-700 rounded"
              />
              <span className="text-sm text-slate-800">ผู้ป่วย</span>
            </label>

            <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 space-y-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.participants.relativeCaregiver}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      participants: { ...p.participants, relativeCaregiver: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                <span className="text-sm text-slate-800">ญาติ-ผู้ดูแลผู้ป่วย</span>
              </label>
              {form.participants.relativeCaregiver && (
                <input
                  type="text"
                  value={form.participants.relativeCaregiverName}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      participants: { ...p.participants, relativeCaregiverName: e.target.value },
                    }))
                  }
                  placeholder="ระบุชื่อญาติ/ผู้ดูแล"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              )}
            </div>

            <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 space-y-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.participants.physician}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      participants: { ...p.participants, physician: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                <span className="text-sm text-slate-800">แพทย์</span>
              </label>
              {form.participants.physician && (
                <input
                  type="text"
                  value={form.participants.physicianName}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      participants: { ...p.participants, physicianName: e.target.value },
                    }))
                  }
                  placeholder="ระบุชื่อแพทย์"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              )}
            </div>

            <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 space-y-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.participants.nurse}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      participants: { ...p.participants, nurse: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                <span className="text-sm text-slate-800">พยาบาล</span>
              </label>
              {form.participants.nurse && (
                <input
                  type="text"
                  value={form.participants.nurseName}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      participants: { ...p.participants, nurseName: e.target.value },
                    }))
                  }
                  placeholder="ระบุชื่อพยาบาล"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Capacity Evaluation (Surrogate) OR Proxy Assignment (Patient) */}
      {!isPatientForm ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              02. การประเมินความสามารถในการตัดสินใจ (Decision-Making Capacity) และผู้ตัดสินใจแทน
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              เนื่องจากผู้ป่วยไม่เคยทำหนังสือแสดงเจตนา (Living Will) และแพทย์ประเมินแล้วว่าผู้ป่วยสูญเสียความสามารถในการตัดสินใจเลือกการรักษา ดังนี้
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {CAPACITY_CRITERIA_ITEMS.map((item) => (
              <label
                key={item.key}
                className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={form.capacityCriteria[item.key]}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      capacityCriteria: { ...p.capacityCriteria, [item.key]: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 mt-0.5 accent-sky-600 rounded shrink-0"
                />
                <span className="text-sm text-slate-800 leading-snug">{item.label}</span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ข้าพเจ้าผู้ตัดสินใจแทน (ชื่อ-สกุล)
              </label>
              <input
                type="text"
                maxLength={150}
                value={form.surrogateName}
                onChange={(e) => setForm((p) => ({ ...p, surrogateName: e.target.value }))}
                placeholder="ชื่อ-นามสกุล ผู้ตัดสินใจแทน"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ความสัมพันธ์กับผู้ป่วย
              </label>
              <input
                type="text"
                maxLength={100}
                value={form.surrogateRelation}
                onChange={(e) => setForm((p) => ({ ...p, surrogateRelation: e.target.value }))}
                placeholder="เช่น บุตร, คู่สมรส, พี่/น้อง"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                เบอร์โทรศัพท์ผู้ตัดสินใจแทน
              </label>
              <input
                type="tel"
                maxLength={40}
                value={form.surrogatePhone}
                onChange={(e) => setForm((p) => ({ ...p, surrogatePhone: e.target.value }))}
                placeholder="08X-XXX-XXXX"
                className="w-full px-3.5 py-2.5 text-sm font-mono-tabular border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              02. การมอบหมายบุคคลใกล้ชิดเป็นผู้แสดงเจตนาแทน (กรณีไม่สามารถสื่อสารได้ในอนาคต)
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ชื่อ-สกุล บุคคลใกล้ชิดที่มอบหมาย
              </label>
              <input
                type="text"
                maxLength={150}
                value={form.surrogateName}
                onChange={(e) => setForm((p) => ({ ...p, surrogateName: e.target.value }))}
                placeholder="ระบุชื่อ-นามสกุล บุคคลใกล้ชิด"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ความสัมพันธ์ / เบอร์ติดต่อ (ถ้ามี)
              </label>
              <input
                type="text"
                maxLength={100}
                value={form.surrogateRelation}
                onChange={(e) => setForm((p) => ({ ...p, surrogateRelation: e.target.value }))}
                placeholder="เช่น บุตรสาว / คู่สมรส"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>
        </section>
      )}

      {/* Section 3: Treatment Preferences */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              03. ความประสงค์การรับบริการสาธารณสุขในวาระสุดท้ายของชีวิต (ข้อ 1–6)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              โปรดเลือกระบุความต้องการสำหรับหัตถการแต่ละรายการ (คลิกซ้ำเพื่อยกเลิกการเลือก)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyAllPreferences('decline')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              เลือกไม่ต้องการทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => applyAllPreferences('undecided')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ล้างตัวเลือก
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-200">
          {TREATMENT_PREFERENCE_ITEMS.slice(0, 5).map((item) => {
            const val = form.preferences[item.key];
            return (
              <div
                key={item.key}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="text-sm text-slate-800 font-medium">
                  <span className="inline-block w-7 text-slate-500 font-mono-tabular">
                    {item.numberLabel}
                  </span>
                  {item.label}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreference(item.key, 'decline')}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      val === 'decline'
                        ? 'bg-rose-700 text-white border-rose-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    ไม่ต้องการ
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreference(item.key, 'accept')}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      val === 'accept'
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    ต้องการ
                  </button>
                </div>
              </div>
            );
          })}

          {/* Item 6 header + other text */}
          <div className="py-3.5 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <span className="text-sm font-medium text-slate-800 shrink-0">
                <span className="inline-block w-7 text-slate-500 font-mono-tabular">6.</span>
                อื่นๆ
              </span>
              <input
                type="text"
                maxLength={200}
                value={form.preferences.otherText}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    preferences: { ...p.preferences, otherText: e.target.value },
                  }))
                }
                placeholder="ระบุการรักษาอื่นๆ เพิ่มเติม (ถ้ามี)"
                className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {TREATMENT_PREFERENCE_ITEMS.slice(5).map((item) => {
            const val = form.preferences[item.key];
            return (
              <div
                key={item.key}
                className="py-3 pl-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60"
              >
                <div className="text-sm text-slate-800">
                  <span className="inline-block w-5 text-slate-400">{item.numberLabel}</span>
                  {item.label}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreference(item.key, 'decline')}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      val === 'decline'
                        ? 'bg-rose-700 text-white border-rose-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    ไม่ต้องการ
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreference(item.key, 'accept')}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      val === 'accept'
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    ต้องการ
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 4: Preferred Place, Spiritual Needs, Notes */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-base font-semibold text-slate-900">
            04. สถานที่ช่วงเวลาสุดท้าย ความต้องการทางด้านจิตวิญญาณ และหมายเหตุ (ข้อ 7–8)
          </h3>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700">
            7. สถานที่ที่ต้องการอยู่ในช่วงเวลาสุดท้าย
          </label>
          <div className="flex flex-wrap items-center gap-3">
            {[
              { id: 'home' as const, label: 'บ้าน' },
              { id: 'hospital' as const, label: 'โรงพยาบาล' },
              { id: 'other' as const, label: 'อื่นๆ' },
            ].map((place) => (
              <button
                key={place.id}
                type="button"
                onClick={() => setForm((p) => ({ ...p, preferredPlace: place.id }))}
                className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  form.preferredPlace === place.id
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {place.label}
              </button>
            ))}
            {form.preferredPlace === 'other' && (
              <input
                type="text"
                maxLength={150}
                value={form.preferredPlaceOther}
                onChange={(e) => setForm((p) => ({ ...p, preferredPlaceOther: e.target.value }))}
                placeholder="ระบุสถานที่อื่นๆ"
                className="flex-1 min-w-[200px] px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            8. ความต้องการทางด้านจิตวิญญาณ
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={form.spiritualNeeds}
            onChange={(e) => setForm((p) => ({ ...p, spiritualNeeds: e.target.value }))}
            placeholder="เช่น การนิมนต์พระสงฆ์ การสวดมนต์ พิธีกรรมทางศาสนา หรือการอยู่พร้อมหน้าครอบครัว"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">หมายเหตุเพิ่มเติม</label>
          <textarea
            rows={2}
            maxLength={1000}
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="บันทึกข้อมูลสำคัญเพิ่มเติมจากการสนทนา"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
      </section>

      {/* AI Clinical & End-of-Life Summary Assistant */}
      <AcpAiSummaryPanel
        form={form}
        onApplyNotes={(nextNotes) => setForm((p) => ({ ...p, notes: nextNotes }))}
      />

      {/* Section 5: Digital Signatures & Clinician */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-base font-semibold text-slate-900">
            05. ลายมือชื่อผู้เข้าร่วมการปรึกษาและบุคลากรด้านสุขภาพ
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            ผู้ป่วย ผู้ตัดสินใจแทน และพยาน สามารถลงลายมือชื่อบนหน้าจอสัมผัสหรือกด &ldquo;ขยายเพื่อเซ็น&rdquo; เพื่อความสะดวกขณะสนทนา
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <SignaturePad
              label={
                isPatientForm
                  ? 'ลายมือชื่อผู้ป่วย'
                  : 'ลายมือชื่อผู้ตัดสินใจหรือแสดงเจตนาแทนผู้ป่วย'
              }
              value={form.primarySignerSignature}
              onChange={(sig) => setForm((p) => ({ ...p, primarySignerSignature: sig }))}
            />
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-medium text-slate-700">
                  ชื่อ-สกุล (ตัวบรรจง)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      primarySignerPrintedName: isPatientForm
                        ? `${p.patientFirstName} ${p.patientLastName}`.trim()
                        : p.surrogateName.trim(),
                    }))
                  }
                  className="text-xs font-medium text-teal-700 hover:underline"
                >
                  ดึงชื่ออัตโนมัติ
                </button>
              </div>
              <input
                type="text"
                maxLength={150}
                value={form.primarySignerPrintedName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, primarySignerPrintedName: e.target.value }))
                }
                placeholder="ชื่อ-นามสกุล ในวงเล็บ"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="space-y-4">
            <SignaturePad
              label="ลายมือชื่อพยาน"
              value={form.witnessSignature}
              onChange={(sig) => setForm((p) => ({ ...p, witnessSignature: sig }))}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  ชื่อ-สกุล พยาน
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={form.witnessName}
                  onChange={(e) => setForm((p) => ({ ...p, witnessName: e.target.value }))}
                  placeholder="ชื่อ-นามสกุล พยาน"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  ความสัมพันธ์กับผู้ป่วย
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={form.witnessRelation}
                  onChange={(e) => setForm((p) => ({ ...p, witnessRelation: e.target.value }))}
                  placeholder="เช่น บุตร, เจ้าหน้าที่"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              บุคลากรด้านสุขภาพที่ร่วมวางแผนการดูแลล่วงหน้า (ชื่อ-สกุล)
            </label>
            <input
              type="text"
              maxLength={150}
              value={form.clinicianName}
              onChange={(e) => setForm((p) => ({ ...p, clinicianName: e.target.value }))}
              placeholder="ระบุชื่อ-นามสกุล บุคลากร"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">วิชาชีพ</label>
            <select
              value={
                PROFESSION_OPTIONS.includes(form.clinicianProfession)
                  ? form.clinicianProfession
                  : 'อื่นๆ'
              }
              onChange={(e) => setForm((p) => ({ ...p, clinicianProfession: e.target.value }))}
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
      </section>

      {/* Bottom Action Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-6 py-3.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500 hidden sm:inline">
            ข้อมูลจะถูกซิงค์เข้าสู่ฐานข้อมูลเครือข่าย อ.ดอนพุด ทันทีหลังบันทึก
          </span>
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit(false)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSubmit(true)}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกและพิมพ์ A4'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
