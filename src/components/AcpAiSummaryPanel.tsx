import { useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardCopy,
  FilePlus2,
  Loader2,
  Replace,
  Sparkles,
} from 'lucide-react';
import { auth } from '../firebase';
import type { AcpAiSummaryResult, AcpRecordData } from '../types/acp';
import { MAX_LENGTHS } from '../types/acp';

type AcpDraftLike = Omit<
  AcpRecordData,
  'createdByUid' | 'createdByName' | 'createdAt' | 'updatedAt'
>;

interface AcpAiSummaryPanelProps {
  form: AcpDraftLike;
  onApplyNotes: (nextNotes: string) => void;
}

export function AcpAiSummaryPanel({ form, onApplyNotes }: AcpAiSummaryPanelProps) {
  const [symptomHistoryInput, setSymptomHistoryInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<AcpAiSummaryResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [appliedLabel, setAppliedLabel] = useState<string | null>(null);

  const handleGenerate = async () => {
    setErrorMsg(null);
    setAppliedLabel(null);

    const hasData = Boolean(
      form.diagnosis.trim() ||
        (form.underlyingConditions ?? '').trim() ||
        (form.drugAllergies ?? '').trim() ||
        symptomHistoryInput.trim() ||
        form.notes.trim() ||
        form.spiritualNeeds.trim() ||
        form.vitalSigns?.bloodPressure ||
        form.vitalSigns?.heartRate ||
        form.vitalSigns?.oxygenSaturation ||
        form.preferences.cpr !== 'undecided' ||
        form.preferences.intubation !== 'undecided'
    );

    if (!hasData) {
      setErrorMsg(
        'กรุณาระบุโรค/ประวัติอาการ สัญญาณชีพ หรือเลือกความประสงค์การรักษาอย่างน้อยบางส่วนก่อนสรุปด้วย AI'
      );
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setErrorMsg('กรุณาเข้าสู่ระบบใหม่อีกครั้งก่อนใช้งานผู้ช่วย AI');
      return;
    }

    setLoading(true);
    try {
      const idToken = await currentUser.getIdToken();
      // Exclude direct identifiers (nationalId, phone numbers, home address, signatures)
      const payload = {
        formType: form.formType,
        patientAge: form.patientAge,
        facilityName: form.facilityName,
        counselingDate: form.counselingDate,
        healthCoverage: form.healthCoverage,
        attendingPhysician: form.attendingPhysician,
        diagnosis: form.diagnosis,
        underlyingConditions: form.underlyingConditions ?? '',
        drugAllergies: form.drugAllergies ?? '',
        symptomHistoryInput: symptomHistoryInput.trim(),
        vitalSigns: {
          bloodPressure: form.vitalSigns?.bloodPressure ?? '',
          heartRate: form.vitalSigns?.heartRate ?? '',
          oxygenSaturation: form.vitalSigns?.oxygenSaturation ?? '',
        },
        participants: {
          patient: form.participants.patient,
          relativeCaregiver: form.participants.relativeCaregiver,
          physician: form.participants.physician,
          nurse: form.participants.nurse,
        },
        capacityCriteria: form.capacityCriteria,
        surrogateRelation: form.surrogateRelation,
        preferences: form.preferences,
        preferredPlace: form.preferredPlace,
        preferredPlaceOther: form.preferredPlaceOther,
        spiritualNeeds: form.spiritualNeeds,
        notes: form.notes,
      };

      const resp = await fetch('/api/acp/summarize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = (await resp.json().catch(() => null)) as
        | (AcpAiSummaryResult & { error?: string })
        | null;

      if (!resp.ok || !data) {
        setErrorMsg(
          data?.error || 'ไม่สามารถเชื่อมต่อบริการสรุปข้อมูลด้วย AI ได้ในขณะนี้'
        );
        return;
      }

      setSummary({
        clinicalSummary: data.clinicalSummary || '',
        eolPreferencesSummary: data.eolPreferencesSummary || '',
        notesDraft: data.notesDraft || '',
        followUpChecklist: Array.isArray(data.followUpChecklist)
          ? data.followUpChecklist
          : [],
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `เกิดข้อผิดพลาดในการเชื่อมต่อ: ${err.message}`
          : 'ไม่สามารถเชื่อมต่อบริการสรุปข้อมูลด้วย AI ได้'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!summary) return;
    const text = [
      `สรุปอาการและสภาวะผู้ป่วย: ${summary.clinicalSummary}`,
      `ความต้องการดูแลระยะสุดท้าย: ${summary.eolPreferencesSummary}`,
      summary.notesDraft ? `หมายเหตุสรุป: ${summary.notesDraft}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('ไม่สามารถคัดลอกข้อความไปยังคลิปบอร์ดได้');
    }
  };

  const handleAppendNotes = () => {
    if (!summary?.notesDraft) return;
    const existing = form.notes.trim();
    const combined = existing ? `${existing}\n${summary.notesDraft}` : summary.notesDraft;
    onApplyNotes(combined.slice(0, MAX_LENGTHS.notes));
    setAppliedLabel('นำข้อความต่อท้ายในช่องหมายเหตุเพิ่มเติมแล้ว');
  };

  const handleReplaceNotes = () => {
    if (!summary?.notesDraft) return;
    onApplyNotes(summary.notesDraft.slice(0, MAX_LENGTHS.notes));
    setAppliedLabel('นำข้อความไปแทนที่ในช่องหมายเหตุเพิ่มเติมแล้ว');
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
      <div className="border-b border-slate-200 pb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-teal-700 shrink-0" />
            ผู้ช่วยสรุปประวัติอาการและความต้องการดูแลระยะสุดท้าย (AI)
          </h3>
          <p className="text-xs text-slate-500">
            รวบรวมข้อมูลการวินิจฉัย สัญญาณชีพ ความประสงค์ข้อ 1–6 และบันทึกอาการ เพื่อร่างสรุปสำหรับทีมสหวิชาชีพและช่องหมายเหตุ
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {loading ? 'กำลังสรุปข้อมูล...' : 'สรุปด้วย Gemini AI'}
        </button>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-700">
          บันทึกประวัติอาการหรือประเด็นสนทนาเพิ่มเติมสำหรับให้ AI ช่วยเรียบเรียง (ไม่บังคับ)
        </label>
        <textarea
          rows={2}
          maxLength={1500}
          value={symptomHistoryInput}
          onChange={(e) => setSymptomHistoryInput(e.target.value)}
          placeholder="เช่น หอบเหนื่อยมากขึ้น 3 วัน ใช้ O2 ที่บ้าน ญาติและผู้ป่วยเข้าใจพยากรณ์โรคแล้ว ประสงค์เน้นสุขสบายไม่ทรมาน..."
          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
        <p className="text-xs text-slate-500">
          ระบบไม่ส่งเลขบัตรประชาชน เบอร์โทรศัพท์ หรือที่อยู่ไปยังบริการ AI — โปรดหลีกเลี่ยงการกรอกข้อมูลระบุตัวตนในช่องนี้
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2.5 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {summary && (
        <div className="border-t border-slate-200 pt-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1.5">
              <div className="text-xs font-semibold text-slate-900">
                สรุปประวัติอาการและสภาวะผู้ป่วย
              </div>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                {summary.clinicalSummary || '-'}
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-1.5">
              <div className="text-xs font-semibold text-slate-900">
                สรุปความต้องการดูแลระยะสุดท้าย
              </div>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                {summary.eolPreferencesSummary || '-'}
              </p>
            </div>
          </div>

          {summary.followUpChecklist.length > 0 && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-4 space-y-1.5">
              <div className="text-xs font-semibold text-amber-900">
                ประเด็นสำคัญที่ควรทบทวนหรือติดตามต่อ
              </div>
              <ul className="list-disc pl-5 space-y-1 text-xs text-amber-900/90">
                {summary.followUpChecklist.map((item, idx) => (
                  <li key={`${idx}-${item.slice(0, 12)}`}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {summary.notesDraft && (
            <div className="bg-teal-50/60 border border-teal-200 rounded-lg p-4 space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-teal-900">
                    ร่างข้อความสำหรับช่องหมายเหตุเพิ่มเติม
                  </span>
                  <span className="text-xs text-teal-800 font-mono-tabular">
                    {summary.notesDraft.length} / {MAX_LENGTHS.notes} ตัวอักษร
                  </span>
                </div>
                <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
                  {summary.notesDraft}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs text-teal-800 font-medium">
                  {appliedLabel || 'โปรดตรวจสอบความถูกต้องก่อนบันทึกลงเวชระเบียน'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <ClipboardCopy className="w-3.5 h-3.5" />
                    )}
                    {copied ? 'คัดลอกแล้ว' : 'คัดลอกข้อความ'}
                  </button>
                  <button
                    type="button"
                    onClick={handleAppendNotes}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-white hover:bg-teal-50 border border-teal-300 rounded-md transition-colors whitespace-nowrap"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    ต่อท้ายช่องหมายเหตุ
                  </button>
                  <button
                    type="button"
                    onClick={handleReplaceNotes}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Replace className="w-3.5 h-3.5" />
                    ใช้แทนช่องหมายเหตุ
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
