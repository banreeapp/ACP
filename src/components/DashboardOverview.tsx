import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FilePlus2,
  History,
  Home,
  Pencil,
  Printer,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AcpRecord, Facility, RecordStatus } from '../types/acp';
import {
  exportExecutiveSummaryExcel,
  exportRecordsToCsv,
  exportRecordsToExcel,
  formatFiscalYearRange,
  formatPreferredPlace,
  formatThaiDate,
  getAvailableFiscalYears,
  getRecordCompleteness,
  getThaiFiscalYear,
} from '../utils/formatters';

interface DashboardOverviewProps {
  records: AcpRecord[];
  facilities: Facility[];
  loading: boolean;
  selectedFiscalYear: string;
  onFiscalYearChange: (fiscalYear: string) => void;
  onNewForm: (formType: 'patient' | 'surrogate') => void;
  onViewDetail: (record: AcpRecord) => void;
  onOpenPrint: (record: AcpRecord) => void;
  onOpenExecutiveReport: () => void;
  onEditRecord: (record: AcpRecord) => void;
  onFilterByFacility: (facilityId: string) => void;
  onFilterByStatus: (status: 'all' | RecordStatus) => void;
  onViewRegistry: () => void;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
}

export function DashboardOverview({
  records,
  facilities,
  loading,
  selectedFiscalYear,
  onFiscalYearChange,
  onNewForm,
  onViewDetail,
  onOpenPrint,
  onOpenExecutiveReport,
  onEditRecord,
  onFilterByFacility,
  onFilterByStatus,
  onViewRegistry,
  onSeedSampleData,
  seeding,
}: DashboardOverviewProps) {
  const [showAllAnnualDue, setShowAllAnnualDue] = useState(false);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-2xl mx-auto mt-6 space-y-5">
        <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
          <Users className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-slate-900">
            ยังไม่มีข้อมูลผู้ป่วยวางแผนดูแลล่วงหน้า (ACP) ในเครือข่าย
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            เริ่มต้นบันทึกหนังสือแสดงเจตนา (Living Will) สำหรับผู้ป่วยหรือผู้ตัดสินใจแทนผู้ป่วยของโรงพยาบาลดอนพุดและ รพ.สต. ในเครือข่าย หรือเพิ่มข้อมูลตัวอย่างเพื่อทดลองพิมพ์เอกสาร A4
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNewForm('patient')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            บันทึกแบบสำหรับผู้ป่วย
          </button>
          <button
            type="button"
            onClick={() => onNewForm('surrogate')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            บันทึกแบบสำหรับผู้ตัดสินใจแทน
          </button>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void onSeedSampleData()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            {seeding ? 'กำลังสร้างตัวอย่าง...' : 'เพิ่มข้อมูลตัวอย่าง 3 ราย'}
          </button>
        </div>
      </div>
    );
  }

  const fiscalYears = getAvailableFiscalYears(records);
  const fyCounts = new Map<string, number>();
  records.forEach((r) => {
    const fy = getThaiFiscalYear(r.counselingDate);
    if (fy !== null) {
      const key = String(fy);
      fyCounts.set(key, (fyCounts.get(key) ?? 0) + 1);
    }
  });

  const scopedRecords =
    selectedFiscalYear === 'all'
      ? records
      : records.filter(
          (r) => String(getThaiFiscalYear(r.counselingDate) ?? '') === selectedFiscalYear
        );

  const totalCount = scopedRecords.length;
  const safeDenom = Math.max(1, totalCount);
  const reportPrefix =
    selectedFiscalYear === 'all'
      ? 'donphut-acp-report'
      : `donphut-acp-report-fy${selectedFiscalYear}`;

  // Form type counts
  const patientFormCount = scopedRecords.filter((r) => r.formType === 'patient').length;
  const surrogateFormCount = scopedRecords.filter((r) => r.formType === 'surrogate').length;

  // Document lifecycle status counts
  const activeStatusCount = scopedRecords.filter((r) => r.status === 'active').length;
  const revisedStatusCount = scopedRecords.filter((r) => r.status === 'revised').length;
  const archivedStatusCount = scopedRecords.filter((r) => r.status === 'archived').length;

  // Clinical documentation completeness audit
  const evaluated = scopedRecords.map((r) => ({
    record: r,
    completeness: getRecordCompleteness(r),
  }));
  const completeCount = evaluated.filter((e) => e.completeness.isComplete).length;
  const incompleteList = evaluated.filter((e) => !e.completeness.isComplete);
  const completeRate = totalCount === 0 ? 0 : Math.round((completeCount / safeDenom) * 100);

  const corePrefsCount = evaluated.filter((e) => e.completeness.hasCorePreferences).length;
  const preferredPlaceSetCount = evaluated.filter((e) => e.completeness.hasPreferredPlace).length;
  const primarySigCount = evaluated.filter((e) => e.completeness.hasPrimarySignature).length;
  const witnessSigCount = evaluated.filter((e) => e.completeness.hasWitnessSignature).length;
  const surrogateDesignatedCount = evaluated.filter((e) => e.completeness.hasSurrogateName).length;

  // Preferred place & life-sustaining treatment decisions
  const homePlaceCount = scopedRecords.filter((r) => r.preferredPlace === 'home').length;
  const hospitalPlaceCount = scopedRecords.filter((r) => r.preferredPlace === 'hospital').length;
  const declineCprCount = scopedRecords.filter((r) => r.preferences.cpr === 'decline').length;
  const declineIntubationCount = scopedRecords.filter(
    (r) => r.preferences.intubation === 'decline'
  ).length;

  // Facility breakdown (Donphut Hospital vs Sub-district Health Posts รพ.สต.)
  const facilityMap = new Map<
    string,
    {
      id: string;
      name: string;
      subdistrict: string;
      type: Facility['type'];
      total: number;
      patient: number;
      surrogate: number;
      complete: number;
    }
  >();

  facilities.forEach((f) => {
    facilityMap.set(f.id, {
      id: f.id,
      name: f.name,
      subdistrict: f.subdistrict,
      type: f.type,
      total: 0,
      patient: 0,
      surrogate: 0,
      complete: 0,
    });
  });

  evaluated.forEach(({ record: r, completeness }) => {
    const existing = facilityMap.get(r.facilityId);
    if (existing) {
      existing.total += 1;
      if (r.formType === 'patient') existing.patient += 1;
      else existing.surrogate += 1;
      if (completeness.isComplete) existing.complete += 1;
    } else {
      facilityMap.set(r.facilityId, {
        id: r.facilityId,
        name: r.facilityName,
        subdistrict: '',
        type: 'other',
        total: 1,
        patient: r.formType === 'patient' ? 1 : 0,
        surrogate: r.formType === 'surrogate' ? 1 : 0,
        complete: completeness.isComplete ? 1 : 0,
      });
    }
  });

  const facilityStats = Array.from(facilityMap.values()).sort((a, b) => b.total - a.total);
  const maxFacilityTotal = Math.max(1, ...facilityStats.map((s) => s.total));
  const hospitalTotal = facilityStats
    .filter((f) => f.type === 'hospital')
    .reduce((sum, f) => sum + f.total, 0);
  const pcuTotal = facilityStats
    .filter((f) => f.type !== 'hospital')
    .reduce((sum, f) => sum + f.total, 0);
  const activeFacilityCount = facilityStats.filter((f) => f.total > 0).length;

  const statusChartData: Array<{
    status: RecordStatus;
    name: string;
    value: number;
    color: string;
  }> = [
    {
      status: 'active' as const,
      name: 'แผนปัจจุบัน',
      value: activeStatusCount,
      color: 'var(--color-teal-700, #0f766e)',
    },
    { status: 'revised' as const, name: 'ทบทวนแล้ว', value: revisedStatusCount, color: '#d97706' },
    { status: 'archived' as const, name: 'เก็บถาวร', value: archivedStatusCount, color: '#64748b' },
  ].filter((d) => d.value > 0);

  const facilityChartData = facilityStats.map((f) => ({
    id: f.id,
    shortName: f.name.replace('โรงพยาบาลดอนพุด', 'รพ.ดอนพุด'),
    fullName: f.name,
    สำหรับผู้ป่วย: f.patient,
    สำหรับผู้ตัดสินใจแทน: f.surrogate,
    total: f.total,
    complete: f.complete,
  }));

  // Annual Re-counseling Queue (> 1 year since counselingDate, excluding archived)
  const nowDate = new Date();
  const oneYearAgo = new Date(nowDate);
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const oneYearCutoffIso = oneYearAgo.toISOString().slice(0, 10);

  const elevenMonthsAgo = new Date(nowDate);
  elevenMonthsAgo.setMonth(elevenMonthsAgo.getMonth() - 11);
  const elevenMonthCutoffIso = elevenMonthsAgo.toISOString().slice(0, 10);

  const formatElapsedSince = (isoDate: string): string => {
    const start = new Date(`${isoDate}T00:00:00`);
    const diffMs = nowDate.getTime() - start.getTime();
    const totalDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    const years = Math.floor(totalDays / 365);
    const months = Math.floor((totalDays % 365) / 30);
    if (years >= 1 && months > 0) return `${years} ปี ${months} เดือน`;
    if (years >= 1) return `${years} ปี`;
    return `${totalDays} วัน`;
  };

  const annualReviewDueRecords = records
    .filter(
      (r) =>
        r.status !== 'archived' &&
        Boolean(r.counselingDate) &&
        r.counselingDate <= oneYearCutoffIso
    )
    .sort((a, b) => a.counselingDate.localeCompare(b.counselingDate));

  const approachingAnnualCount = records.filter(
    (r) =>
      r.status !== 'archived' &&
      Boolean(r.counselingDate) &&
      r.counselingDate > oneYearCutoffIso &&
      r.counselingDate <= elevenMonthCutoffIso
  ).length;

  const visibleAnnualDueRecords = showAllAnnualDue
    ? annualReviewDueRecords
    : annualReviewDueRecords.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Fiscal Year Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="dashboard-fy-select"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700"
          >
            <Calendar className="w-4 h-4 text-teal-700" />
            ปีงบประมาณ
          </label>
          <select
            id="dashboard-fy-select"
            value={selectedFiscalYear}
            onChange={(e) => onFiscalYearChange(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="all">ทุกปีงบประมาณ ({records.length} ราย)</option>
            {fiscalYears.map((fy) => {
              const fyStr = String(fy);
              const count = fyCounts.get(fyStr) ?? 0;
              return (
                <option key={fy} value={fyStr}>
                  ปีงบประมาณ {fy} ({formatFiscalYearRange(fy)}) · {count} ราย
                </option>
              );
            })}
          </select>
          {selectedFiscalYear !== 'all' && (
            <button
              type="button"
              onClick={() => onFiscalYearChange('all')}
              className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
            >
              ดูทั้งหมด
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-500 font-mono-tabular">
            {selectedFiscalYear === 'all'
              ? `แสดงข้อมูลสะสมทั้งหมด ${records.length} ระเบียน`
              : `ช่วงเวลา ${formatFiscalYearRange(Number(selectedFiscalYear))} · ${totalCount} ระเบียน`}
          </span>
          <button
            type="button"
            onClick={onOpenExecutiveReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            title="พิมพ์หรือส่งออกรายงานสรุปภาพรวมกระทรวงสาธารณสุข (A4 แนวนอน)"
          >
            <Printer className="w-3.5 h-3.5" />
            รายงานภาพรวม สธ. (A4 แนวนอน)
          </button>
        </div>
      </div>

      {totalCount === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">
            ยังไม่มีข้อมูลบันทึก ACP ในปีงบประมาณ {selectedFiscalYear}
          </p>
          <p className="text-xs text-slate-500">
            ช่วงเวลา {formatFiscalYearRange(Number(selectedFiscalYear))} ยังไม่มีรายการที่บันทึกไว้
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onFiscalYearChange('all')}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              แสดงทุกปีงบประมาณ
            </button>
            <button
              type="button"
              onClick={() => onNewForm('patient')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              บันทึก ACP ใหม่
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* 1. Key Summary KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">ผู้ป่วยที่มีเอกสาร ACP ทั้งหมด</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900 font-mono-tabular">
                  {totalCount}
                </span>
                <span className="text-xs text-slate-500">ราย</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                รพ.ดอนพุด {hospitalTotal} ราย · รพ.สต. เครือข่าย {pcuTotal} ราย ({activeFacilityCount} แห่ง)
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">ฉบับสำหรับผู้ป่วย (Living Will)</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#4d7c0f] font-mono-tabular">
                  {patientFormCount}
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  ({Math.round((patientFormCount / safeDenom) * 100)}%)
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">ผู้ป่วยแสดงเจตนาด้วยตนเอง</p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">ฉบับสำหรับผู้ตัดสินใจแทนผู้ป่วย</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-sky-700 font-mono-tabular">
                  {surrogateFormCount}
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  ({Math.round((surrogateFormCount / safeDenom) * 100)}%)
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">ผ่านเกณฑ์ประเมิน 4 ข้อโดยแพทย์</p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">ความสมบูรณ์ของเอกสารทั้งหมด</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-teal-700 font-mono-tabular">
                  {completeRate}%
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  ({completeCount}/{totalCount} ราย)
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {incompleteList.length > 0
                  ? `รอเติมข้อมูล/ลายเซ็น ${incompleteList.length} ราย`
                  : 'เอกสารครบถ้วนสมบูรณ์ทุกราย'}
              </p>
            </div>
          </div>

          {/* 2. Completion Status Overview & Documentation Audit */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
                  <ClipboardCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    ภาพรวมสถานะและความครบถ้วนของเอกสาร (Completion Status Overview)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ติดตามสถานะแผนการดูแลและตรวจสอบองค์ประกอบสำคัญก่อนพิมพ์ลงนามฉบับจริง
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportRecordsToCsv(scopedRecords, reportPrefix)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  ส่งออก CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportRecordsToExcel(scopedRecords, reportPrefix)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  ส่งออก Excel
                </button>
            <button
              type="button"
              onClick={onViewRegistry}
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline whitespace-nowrap ml-1"
            >
              ดูทะเบียนผู้ป่วยทั้งหมด
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Document Lifecycle Status Donut Chart */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">สถานะแผนการดูแล (Document Status)</h3>
              <span className="text-xs text-slate-500 font-mono-tabular">รวม {totalCount} ฉบับ</span>
            </div>

            <div className="relative h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={2}
                    onClick={(_, index) => {
                      const clicked = statusChartData[index];
                      if (clicked?.status) onFilterByStatus(clicked.status);
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {statusChartData.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val, name) => [`${String(val ?? 0)} ฉบับ`, String(name ?? '')]}
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold text-slate-900 font-mono-tabular">{totalCount}</span>
                <span className="text-[11px] text-slate-500">เอกสารทั้งหมด</span>
              </div>
            </div>

            <div className="divide-y divide-slate-100 text-sm">
              <button
                type="button"
                onClick={() => onFilterByStatus('active')}
                className="w-full py-2 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 -mx-2 rounded-lg transition-colors text-left"
              >
                <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                  <span className="w-2.5 h-2.5 rounded-sm bg-teal-700 shrink-0" />
                  แผนปัจจุบัน (Active)
                </span>
                <span className="font-mono-tabular text-slate-900 font-semibold">
                  {activeStatusCount} ราย ({Math.round((activeStatusCount / totalCount) * 100)}%)
                </span>
              </button>
              <button
                type="button"
                onClick={() => onFilterByStatus('revised')}
                className="w-full py-2 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 -mx-2 rounded-lg transition-colors text-left"
              >
                <span className="inline-flex items-center gap-2 text-amber-800 font-medium">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#d97706] shrink-0" />
                  ทบทวนแล้ว (Revised)
                </span>
                <span className="font-mono-tabular text-slate-900 font-semibold">
                  {revisedStatusCount} ราย ({Math.round((revisedStatusCount / totalCount) * 100)}%)
                </span>
              </button>
              <button
                type="button"
                onClick={() => onFilterByStatus('archived')}
                className="w-full py-2 flex items-center justify-between gap-3 hover:bg-slate-50 px-2 -mx-2 rounded-lg transition-colors text-left"
              >
                <span className="inline-flex items-center gap-2 text-slate-500 font-medium">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#64748b] shrink-0" />
                  เก็บถาวร (Archived)
                </span>
                <span className="font-mono-tabular text-slate-900 font-semibold">
                  {archivedStatusCount} ราย ({Math.round((archivedStatusCount / totalCount) * 100)}%)
                </span>
              </button>
            </div>
          </div>

          {/* Right: Completeness Checklist Breakdown */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">
                ความครบถ้วนขององค์ประกอบทางคลินิก
              </h3>
              <span className="text-xs font-medium text-teal-700 tabular-nums">
                พร้อมพิมพ์สมบูรณ์ {completeCount} จาก {totalCount} ราย
              </span>
            </div>

            <div className="space-y-3">
              {[
                {
                  label: 'ระบุความประสงค์การรักษาหลักครบ (ข้อ 1–5)',
                  count: corePrefsCount,
                  barColor: 'bg-teal-700',
                },
                {
                  label: 'ระบุสถานที่ที่ต้องการช่วงวาระสุดท้าย (ข้อ 7)',
                  count: preferredPlaceSetCount,
                  barColor: 'bg-teal-700',
                },
                {
                  label: 'ระบุชื่อผู้แสดงเจตนาแทน / บุคคลใกล้ชิด',
                  count: surrogateDesignatedCount,
                  barColor: 'bg-sky-600',
                },
                {
                  label: 'ลงลายมือชื่อดิจิทัลผู้ป่วย / ผู้ตัดสินใจแทนแล้ว',
                  count: primarySigCount,
                  barColor: 'bg-emerald-600',
                },
                {
                  label: 'ลงลายมือชื่อดิจิทัลพยานแล้ว',
                  count: witnessSigCount,
                  barColor: 'bg-emerald-600',
                },
              ].map((metric) => {
                const pct = Math.round((metric.count / totalCount) * 100);
                return (
                  <div key={metric.label} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-700">{metric.label}</span>
                      <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
                        {metric.count}/{totalCount} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${metric.barColor} rounded-full transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Actionable Pending/Incomplete Records Strip */}
        {incompleteList.length > 0 && (
          <div className="border-t border-slate-200 pt-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>รายการที่รอลงนามหรือข้อมูลยังไม่ครบถ้วน ({incompleteList.length} ราย)</span>
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {incompleteList.slice(0, 4).map(({ record: r, completeness }) => (
                <div
                  key={r.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="text-xs min-w-0">
                    <span className="font-semibold text-slate-900">
                      {r.patientFirstName} {r.patientLastName}
                    </span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-slate-600">{r.facilityName}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-amber-800">
                      ขาด: {completeness.missingItems.join(', ')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditRecord(r)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    <Pencil className="w-3 h-3" />
                    เติมข้อมูลให้ครบ
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. Main Split: Sub-District Health Post (รพ.สต.) Breakdown + Clinical Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Facility Breakdown */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                สถิติผู้ป่วยแยกตาม รพ.ดอนพุด และ รพ.สต. ในเครือข่าย อ.ดอนพุด
              </h3>
              <p className="text-xs text-slate-500">
                แสดงสัดส่วนเอกสารสำหรับผู้ป่วยและผู้ตัดสินใจแทน คลิกที่แท่งกราฟหรือชื่อหน่วยบริการเพื่อดูรายชื่อ
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs text-slate-500 font-mono-tabular">
                {facilityStats.length} หน่วยบริการ
              </span>
              <button
                type="button"
                onClick={() =>
                  exportExecutiveSummaryExcel(
                    scopedRecords,
                    facilities,
                    selectedFiscalYear === 'all'
                      ? 'ข้อมูลสะสมทั้งหมด'
                      : `ปีงบประมาณ พ.ศ. ${selectedFiscalYear} (${formatFiscalYearRange(Number(selectedFiscalYear))})`,
                    selectedFiscalYear === 'all'
                      ? 'donphut-moph-executive-summary'
                      : `donphut-moph-executive-fy${selectedFiscalYear}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                สรุปราย รพ.สต. (Excel)
              </button>
            </div>
          </div>

          {/* Stacked Bar Chart across Amphoe Donphut Facilities */}
          <div className="h-64 w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={facilityChartData}
                margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                onClick={(state) => {
                  const activePayload = (
                    state as unknown as {
                      activePayload?: Array<{ payload?: { id?: string } }>;
                    }
                  )?.activePayload;
                  const clickedId = activePayload?.[0]?.payload?.id;
                  if (clickedId) onFilterByFacility(clickedId);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  formatter={(val, name) => [`${String(val ?? 0)} ราย`, String(name ?? '')]}
                  labelFormatter={(_, payload) => {
                    const item = payload?.[0]?.payload as
                      | { fullName?: string; total?: number }
                      | undefined;
                    return item?.fullName ? `${item.fullName} (รวม ${item.total ?? 0} ราย)` : '';
                  }}
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }}
                  iconType="square"
                />
                <Bar
                  dataKey="สำหรับผู้ป่วย"
                  stackId="acp"
                  fill="#659333"
                  radius={[0, 0, 0, 0]}
                  className="cursor-pointer"
                />
                <Bar
                  dataKey="สำหรับผู้ตัดสินใจแทน"
                  stackId="acp"
                  fill="#0284c7"
                  radius={[4, 4, 0, 0]}
                  className="cursor-pointer"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {facilityStats.map((fac) => {
              const barWidth = Math.round((fac.total / maxFacilityTotal) * 100);
              const sharePct = Math.round((fac.total / totalCount) * 100);
              return (
                <div key={fac.id} className="py-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onFilterByFacility(fac.id)}
                        className="text-sm font-semibold text-slate-800 hover:text-teal-700 text-left transition-colors truncate"
                      >
                        {fac.name}
                      </button>
                      {fac.subdistrict && (
                        <span className="ml-2 text-xs text-slate-400">{fac.subdistrict}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 text-xs text-slate-500 shrink-0 tabular-nums">
                      <span>ผู้ป่วย {fac.patient}</span>
                      <span aria-hidden="true">·</span>
                      <span>ผู้แทน {fac.surrogate}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-teal-700">สมบูรณ์ {fac.complete}/{fac.total}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-900 font-mono-tabular">
                        รวม {fac.total} ({sharePct}%)
                      </span>
                    </div>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-700 rounded-full transition-all"
                      style={{ width: `${fac.total > 0 ? Math.max(4, barWidth) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Treatment Summary */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              สรุปการตัดสินใจดูแลรักษาล่วงหน้า
            </h3>
            <p className="text-xs text-slate-500">
              ภาพรวมความประสงค์การรักษาและสถานที่ช่วงวาระสุดท้าย
            </p>
          </div>

          <div className="divide-y divide-slate-100 text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-slate-700">ไม่ต้องการนวดหัวใจกู้ชีพ (No CPR)</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {declineCprCount} / {totalCount} ราย
              </span>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-slate-700">ไม่ต้องการใส่ท่อช่วยหายใจ (No ETT)</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {declineIntubationCount} / {totalCount} ราย
              </span>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-slate-700 flex items-center gap-1.5">
                <Home className="w-4 h-4 text-slate-400" />
                ต้องการกลับไปดูแลที่บ้าน
              </span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {homePlaceCount} ราย
              </span>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-slate-700">ต้องการดูแลที่โรงพยาบาล</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {hospitalPlaceCount} ราย
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNewForm('patient')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              บันทึกฉบับผู้ป่วย
            </button>
            <button
              type="button"
              onClick={() => onNewForm('surrogate')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              บันทึกฉบับผู้แทน
            </button>
          </div>
        </div>
      </div>
        </>
      )}

      {/* 4. Annual Re-counseling (> 1 Year) Widget */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900">
                ผู้ป่วยที่บันทึก ACP เกิน 1 ปี (นัดทบทวนแผนประจำปี / Re-counseling)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                ครบกำหนดทบทวนรอบ 1 ปี {annualReviewDueRecords.length} ราย
                {approachingAnnualCount > 0
                  ? ` · ใกล้ครบกำหนดใน 1 เดือน ${approachingAnnualCount} ราย`
                  : ''}
                {selectedFiscalYear !== 'all' ? ' · ตรวจจากทะเบียนทั้งหมดในเครือข่าย' : ''}
              </p>
            </div>
          </div>

          {annualReviewDueRecords.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  exportRecordsToExcel(annualReviewDueRecords, 'donphut-acp-annual-review')
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                ส่งออกรายชื่อนัดทบทวน (Excel)
              </button>
              {annualReviewDueRecords.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllAnnualDue((prev) => !prev)}
                  className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
                >
                  {showAllAnnualDue
                    ? 'ย่อรายการ'
                    : `ดูทั้งหมด (${annualReviewDueRecords.length} ราย)`}
                </button>
              )}
            </div>
          )}
        </div>

        {annualReviewDueRecords.length === 0 ? (
          <div className="px-6 py-8 text-center space-y-1">
            <div className="text-sm font-medium text-slate-800">
              ยังไม่มีผู้ป่วยที่บันทึก ACP เกิน 1 ปี
            </div>
            <p className="text-xs text-slate-500">
              เอกสารผู้ป่วยที่ยังไม่ถูกเก็บถาวรทั้งหมดยังคงอยู่ในรอบระยะเวลา 1 ปีล่าสุด
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {visibleAnnualDueRecords.map((r) => {
              const contactPhone = r.phone || r.surrogatePhone;
              return (
                <div
                  key={r.id}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {r.patientFirstName} {r.patientLastName}
                      </span>
                      <span className="text-xs text-slate-500 font-mono-tabular">
                        อายุ {r.patientAge} ปี
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-xs font-semibold text-amber-800 font-mono-tabular">
                        ผ่านมาแล้ว {formatElapsedSince(r.counselingDate)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                      <span>{r.facilityName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        บันทึกเมื่อ {formatThaiDate(r.counselingDate)}
                      </span>
                      {contactPhone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">โทร {contactPhone}</span>
                        </>
                      )}
                      {r.secondaryContactPhone && r.secondaryContactPhone !== contactPhone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            สำรอง {r.secondaryContactPhone}
                          </span>
                        </>
                      )}
                      {r.diagnosis && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-xs">{r.diagnosis}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => onViewDetail(r)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-white rounded-lg transition-colors whitespace-nowrap"
                    >
                      <History className="w-3.5 h-3.5" />
                      ประวัติ
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditRecord(r)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      ทบทวนแผน (Re-counsel)
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPrint(r)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-white rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      พิมพ์ A4
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Recent Records */}
      {totalCount > 0 && (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-slate-900">
            บันทึกการวางแผนดูแลล่วงหน้าล่าสุด
          </h3>
          <button
            type="button"
            onClick={onViewRegistry}
            className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
          >
            ดูทั้งหมด
          </button>
        </div>
        <div className="divide-y divide-slate-200">
          {scopedRecords.slice(0, 5).map((r) => {
            const comp = getRecordCompleteness(r);
            return (
              <div
                key={r.id}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {r.patientFirstName} {r.patientLastName}
                    </span>
                    <span className="text-xs text-slate-500 font-mono-tabular">
                      อายุ {r.patientAge} ปี
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        r.formType === 'patient' ? 'text-[#4d7c0f]' : 'text-sky-700'
                      }`}
                    >
                      {r.formType === 'patient' ? 'สำหรับผู้ป่วย' : 'สำหรับผู้ตัดสินใจแทน'}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        comp.isComplete ? 'text-teal-700' : 'text-amber-700'
                      }`}
                    >
                      {comp.isComplete ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          ข้อมูลครบถ้วน
                        </>
                      ) : (
                        <>รอเติมข้อมูล ({comp.missingItems[0]})</>
                      )}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                    <span>{r.facilityName}</span>
                    <span aria-hidden="true">·</span>
                    <span>วันที่ {formatThaiDate(r.counselingDate)}</span>
                    {r.diagnosis && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-xs">{r.diagnosis}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      สถานที่ช่วงสุดท้าย:{' '}
                      {formatPreferredPlace(r.preferredPlace, r.preferredPlaceOther)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => onViewDetail(r)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-white rounded-lg transition-colors whitespace-nowrap"
                  >
                    <History className="w-3.5 h-3.5" />
                    ประวัติ
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditRecord(r)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-white rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    แก้ไข
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPrint(r)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    พิมพ์ A4
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}
    </div>
  );
}
