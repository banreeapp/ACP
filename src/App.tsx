import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  ClipboardList,
  Database,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';
import { DEFAULT_FACILITIES } from './constants/facilities';
import {
  VALID_ID_REGEX,
  type AcpRecord,
  type AcpRecordData,
  type AuditAction,
  type AuditLog,
  type AuditLogData,
  type Facility,
  type FacilityType,
  type FormType,
  type PreferenceChoice,
  type PreferredPlace,
  type RecordStatus,
  type StaffProfile,
  type StaffRole,
  type StaffStatus,
} from './types/acp';
import {
  computeAcpAuditDiff,
  formatStatusLabel,
  sanitizeAcpPayload,
  sanitizeAuditLogPayload,
  sanitizeFacilityId,
  truncateStr,
  type SystemBackupBundle,
} from './utils/formatters';
import { AcpFormEditor } from './components/AcpFormEditor';
import { AcpPrintView } from './components/AcpPrintView';
import { PendingApprovalScreen, SignInScreen } from './components/AuthGate';
import { BedsideSummaryCardPrintView } from './components/BedsideSummaryCardPrintView';
import { DashboardOverview } from './components/DashboardOverview';
import { DataManagement } from './components/DataManagement';
import { ExecutiveReportPrintView } from './components/ExecutiveReportPrintView';
import { FacilityManager } from './components/FacilityManager';
import { HospitalEmblem } from './components/HospitalEmblem';
import { PatientDetailModal } from './components/PatientDetailModal';
import { PatientRegistry } from './components/PatientRegistry';
import { StaffManager } from './components/StaffManager';
import { UiPreferencesModal } from './components/UiPreferencesModal';
import { UserGuide } from './components/UserGuide';
import { UserGuidePrintView } from './components/UserGuidePrintView';
import {
  applyUiPrefsToDom,
  loadUiPrefs,
  saveUiPrefs,
  type UiPreferences,
} from './types/uiPrefs';

type ActiveView = 'dashboard' | 'registry' | 'form' | 'facilities' | 'data' | 'staff' | 'guide';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [records, setRecords] = useState<AcpRecord[]>([]);
  const [customFacilities, setCustomFacilities] = useState<Facility[]>([]);
  const [allStaff, setAllStaff] = useState<StaffProfile[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [facilityFilter, setFacilityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RecordStatus>('all');
  const [fiscalYearFilter, setFiscalYearFilter] = useState<string>('all');

  const [editingRecord, setEditingRecord] = useState<AcpRecord | null>(null);
  const [newFormType, setNewFormType] = useState<FormType>('patient');
  const [detailRecord, setDetailRecord] = useState<AcpRecord | null>(null);
  const [printingRecord, setPrintingRecord] = useState<AcpRecord | null>(null);
  const [printingSummaryCard, setPrintingSummaryCard] = useState<AcpRecord | null>(null);
  const [printingExecutiveReport, setPrintingExecutiveReport] = useState(false);
  const [printingGuide, setPrintingGuide] = useState(false);
  const [uiPrefs, setUiPrefs] = useState<UiPreferences>(() => loadUiPrefs());
  const [uiModalOpen, setUiModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    applyUiPrefsToDom(uiPrefs);
    saveUiPrefs(uiPrefs);
  }, [uiPrefs]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const isBootstrapAdmin =
    Boolean(user?.emailVerified) && user?.email === BOOTSTRAP_ADMIN_EMAIL;
  const isAdmin =
    isBootstrapAdmin ||
    (staffProfile?.role === 'admin' && staffProfile?.status === 'approved');
  const isApproved =
    isBootstrapAdmin || staffProfile?.status === 'approved';
  const isEditor =
    isAdmin ||
    (staffProfile?.status === 'approved' && staffProfile?.role === 'staff');

  const facilities = useMemo(() => {
    const merged = new Map<string, Facility>();
    DEFAULT_FACILITIES.forEach((f) => merged.set(f.id, f));
    customFacilities.forEach((f) => merged.set(f.id, f));
    return Array.from(merged.values());
  }, [customFacilities]);

  const loadOrBootstrapProfile = useCallback(async (firebaseUser: User) => {
    setProfileLoading(true);
    const profilePath = `staff_profiles/${firebaseUser.uid}`;
    try {
      const ref = doc(db, 'staff_profiles', firebaseUser.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        setStaffProfile(snap.data() as StaffProfile);
      } else {
        const isBoot =
          firebaseUser.emailVerified && firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL;
        const newProfile = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: truncateStr(
            firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'บุคลากร',
            150
          ),
          role: (isBoot ? 'admin' : 'staff') as StaffRole,
          status: (isBoot ? 'approved' : 'pending') as StaffStatus,
          facilityId: DEFAULT_FACILITIES[0].id,
          facilityName: DEFAULT_FACILITIES[0].name,
          profession: 'พยาบาลวิชาชีพ',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(ref, newProfile);
        const createdSnap = await getDoc(ref);
        setStaffProfile(
          (createdSnap.data() as StaffProfile) ?? {
            ...newProfile,
            createdAt: undefined,
            updatedAt: undefined,
          }
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, profilePath);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const fetchNetworkData = useCallback(async () => {
    if (!user || !isApproved) return;
    setDataLoading(true);
    try {
      const recordsQ = query(
        collection(db, 'acp_records'),
        where('status', 'in', ['active', 'revised', 'archived']),
        limit(200)
      );
      let recordsSnap;
      try {
        recordsSnap = await getDocs(recordsQ);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'acp_records');
      }
      const loadedRecords: AcpRecord[] = recordsSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as AcpRecordData),
        }))
        .sort((a, b) => {
          const tA = a.updatedAt?.toMillis?.() ?? 0;
          const tB = b.updatedAt?.toMillis?.() ?? 0;
          return tB - tA;
        });
      setRecords(loadedRecords);

      const facQ = query(
        collection(db, 'facilities'),
        where('type', 'in', ['hospital', 'pcu', 'other']),
        limit(50)
      );
      let facSnap;
      try {
        facSnap = await getDocs(facQ);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'facilities');
      }
      const loadedFacs: Facility[] = facSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Facility, 'id'>),
      }));
      setCustomFacilities(loadedFacs);

      if (isAdmin) {
        const staffQ = query(
          collection(db, 'staff_profiles'),
          where('role', 'in', ['admin', 'staff', 'viewer']),
          limit(100)
        );
        try {
          const staffSnap = await getDocs(staffQ);
          const list = staffSnap.docs.map((d) => d.data() as StaffProfile);
          list.sort((a, b) => {
            if (a.status === 'pending' && b.status !== 'pending') return -1;
            if (a.status !== 'pending' && b.status === 'pending') return 1;
            return a.displayName.localeCompare(b.displayName, 'th');
          });
          setAllStaff(list);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'staff_profiles');
        }
      }
    } finally {
      setDataLoading(false);
    }
  }, [user, isApproved, isAdmin]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadOrBootstrapProfile(nextUser);
      } else {
        setStaffProfile(null);
        setRecords([]);
        setCustomFacilities([]);
        setAllStaff([]);
      }
    });
    return unsubscribe;
  }, [loadOrBootstrapProfile]);

  useEffect(() => {
    if (authReady && user && isApproved) {
      void fetchNetworkData();
    }
  }, [authReady, user, isApproved, fetchNetworkData]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? `ไม่สามารถเข้าสู่ระบบได้: ${error.message}`
          : 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleUpdateOwnProfile = async (updates: {
    displayName: string;
    facilityId: string;
    facilityName: string;
    profession: string;
  }) => {
    if (!user) return;
    const path = `staff_profiles/${user.uid}`;
    try {
      await updateDoc(doc(db, 'staff_profiles', user.uid), {
        displayName: truncateStr(updates.displayName, 150),
        facilityId: sanitizeFacilityId(updates.facilityId),
        facilityName: truncateStr(updates.facilityName, 150),
        profession: truncateStr(updates.profession, 100),
        updatedAt: serverTimestamp(),
      });
      await loadOrBootstrapProfile(user);
      showToast('อัปเดตข้อมูลบุคลากรเรียบร้อยแล้ว');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAdminUpdateStaff = async (
    uid: string,
    updates: {
      displayName?: string;
      facilityId?: string;
      facilityName?: string;
      profession?: string;
      role: StaffRole;
      status: StaffStatus;
    }
  ) => {
    const path = `staff_profiles/${uid}`;
    const payload: Record<string, unknown> = {
      role: updates.role,
      status: updates.status,
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      payload.displayName = truncateStr(updates.displayName, 150);
    }
    if (updates.facilityId !== undefined) {
      payload.facilityId = sanitizeFacilityId(updates.facilityId);
    }
    if (updates.facilityName !== undefined) {
      payload.facilityName = truncateStr(updates.facilityName, 150);
    }
    if (updates.profession !== undefined) {
      payload.profession = truncateStr(updates.profession, 100);
    }
    try {
      await updateDoc(doc(db, 'staff_profiles', uid), payload);
      await fetchNetworkData();
      showToast('อัปเดตข้อมูลและสิทธิ์บุคลากรเรียบร้อยแล้ว');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleAdminDeleteStaff = async (uid: string, displayName: string) => {
    const path = `staff_profiles/${uid}`;
    try {
      await deleteDoc(doc(db, 'staff_profiles', uid));
      setAllStaff((prev) => prev.filter((s) => s.uid !== uid));
      showToast(`ลบบัญชีบุคลากร "${displayName}" ออกจากระบบแล้ว`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleAddFacility = async (input: {
    name: string;
    type: FacilityType;
    subdistrict: string;
    phone: string;
  }): Promise<Facility> => {
    if (!user) throw new Error('Not signed in');
    const facId = sanitizeFacilityId(`fac-${Date.now()}`);
    const payload = {
      name: truncateStr(input.name, 150),
      type: input.type,
      subdistrict: truncateStr(input.subdistrict, 100),
      phone: truncateStr(input.phone, 40),
      isDefault: false,
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
    };
    const path = `facilities/${facId}`;
    try {
      await setDoc(doc(db, 'facilities', facId), payload);
      const created: Facility = {
        id: facId,
        name: payload.name,
        type: payload.type,
        subdistrict: payload.subdistrict,
        phone: payload.phone,
        isDefault: false,
        createdByUid: user.uid,
      };
      setCustomFacilities((prev) => [...prev, created]);
      showToast(`เพิ่มหน่วยบริการ "${created.name}" แล้ว`);
      return created;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleUpdateFacility = async (
    facilityId: string,
    input: {
      name: string;
      type: FacilityType;
      subdistrict: string;
      phone: string;
    }
  ) => {
    if (!user) throw new Error('Not signed in');
    const existingCustom = customFacilities.find((f) => f.id === facilityId);
    const existingDefault = DEFAULT_FACILITIES.find((f) => f.id === facilityId);
    const isDefault = existingCustom?.isDefault ?? existingDefault?.isDefault ?? false;
    const payloadFields = {
      name: truncateStr(input.name, 150),
      type: input.type,
      subdistrict: truncateStr(input.subdistrict, 100),
      phone: truncateStr(input.phone, 40),
    };
    const path = `facilities/${facilityId}`;
    try {
      if (existingCustom) {
        await updateDoc(doc(db, 'facilities', facilityId), payloadFields);
        setCustomFacilities((prev) =>
          prev.map((f) => (f.id === facilityId ? { ...f, ...payloadFields } : f))
        );
      } else {
        await setDoc(doc(db, 'facilities', facilityId), {
          ...payloadFields,
          isDefault,
          createdByUid: user.uid,
          createdAt: serverTimestamp(),
        });
        setCustomFacilities((prev) => [
          ...prev,
          {
            id: facilityId,
            ...payloadFields,
            isDefault,
            createdByUid: user.uid,
          },
        ]);
      }
      showToast(`อัปเดตข้อมูล "${payloadFields.name}" แล้ว`);
    } catch (err) {
      handleFirestoreError(
        err,
        existingCustom ? OperationType.UPDATE : OperationType.CREATE,
        path
      );
    }
  };

  const handleDeleteFacility = async (facilityId: string) => {
    const path = `facilities/${facilityId}`;
    try {
      await deleteDoc(doc(db, 'facilities', facilityId));
      setCustomFacilities((prev) => prev.filter((f) => f.id !== facilityId));
      showToast('ลบหน่วยบริการแล้ว');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const writeAuditLog = useCallback(
    async (
      recordId: string,
      params: {
        action: AuditAction;
        changedSections: string;
        summary: string;
        statusSnapshot: RecordStatus;
      }
    ) => {
      if (!user) return;
      const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const logPath = `acp_records/${recordId}/audit_logs/${logId}`;
      const actorName =
        staffProfile?.displayName || user.displayName || user.email || 'เจ้าหน้าที่';
      const actorProfession = staffProfile?.profession || 'บุคลากรทางการแพทย์';
      const actorFacility = staffProfile?.facilityName || 'โรงพยาบาลดอนพุด';
      const sanitizedLog = sanitizeAuditLogPayload({
        action: params.action,
        actorUid: user.uid,
        actorName,
        actorProfession,
        actorFacility,
        changedSections: params.changedSections,
        summary: params.summary,
        statusSnapshot: params.statusSnapshot,
      });
      try {
        await setDoc(doc(db, 'acp_records', recordId, 'audit_logs', logId), {
          ...sanitizedLog,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, logPath);
      }
    },
    [user, staffProfile]
  );

  const fetchAuditLogs = useCallback(
    async (recordId: string): Promise<AuditLog[]> => {
      const logCollectionPath = `acp_records/${recordId}/audit_logs`;
      const q = query(
        collection(db, 'acp_records', recordId, 'audit_logs'),
        where('action', 'in', ['create', 'update', 'status_change', 'restore']),
        limit(50)
      );
      try {
        const snap = await getDocs(q);
        return snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as AuditLogData),
          }))
          .sort((a, b) => {
            const tA = a.createdAt?.toMillis?.() ?? 0;
            const tB = b.createdAt?.toMillis?.() ?? 0;
            return tB - tA;
          });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, logCollectionPath);
      }
    },
    []
  );

  const handleSaveRecord = async (
    draft: Omit<AcpRecordData, 'createdByUid' | 'createdByName' | 'createdAt' | 'updatedAt'>,
    openPrintAfter: boolean
  ) => {
    if (!user) return;
    const sanitized = sanitizeAcpPayload(
      draft,
      editingRecord ? editingRecord.createdByUid : user.uid,
      editingRecord ? editingRecord.createdByName : staffProfile?.displayName || user.displayName || 'เจ้าหน้าที่'
    );

    if (editingRecord) {
      const path = `acp_records/${editingRecord.id}`;
      try {
        await updateDoc(doc(db, 'acp_records', editingRecord.id), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        const diff = computeAcpAuditDiff(editingRecord, sanitized);
        await writeAuditLog(editingRecord.id, {
          action:
            editingRecord.status !== sanitized.status &&
            diff.changedSections.startsWith('สถานะ') &&
            !diff.changedSections.includes(',')
              ? 'status_change'
              : 'update',
          changedSections: diff.changedSections,
          summary: diff.summary,
          statusSnapshot: sanitized.status,
        });
        await fetchNetworkData();
        const updatedObj: AcpRecord = {
          id: editingRecord.id,
          ...sanitized,
        };
        setEditingRecord(null);
        setActiveView('registry');
        showToast('บันทึกการแก้ไขข้อมูลผู้ป่วยเรียบร้อยแล้ว');
        if (openPrintAfter) {
          setPrintingRecord(updatedObj);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      const newId = `acp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const path = `acp_records/${newId}`;
      try {
        await setDoc(doc(db, 'acp_records', newId), {
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog(newId, {
          action: 'create',
          changedSections: 'สร้างเอกสาร ACP ฉบับใหม่',
          summary: `สร้างเอกสาร ACP ${sanitized.formType === 'patient' ? 'สำหรับผู้ป่วย' : 'สำหรับผู้ตัดสินใจแทน'} (${sanitized.patientFirstName} ${sanitized.patientLastName})`,
          statusSnapshot: sanitized.status,
        });
        await fetchNetworkData();
        const createdObj: AcpRecord = {
          id: newId,
          ...sanitized,
        };
        setActiveView('registry');
        showToast('บันทึกข้อมูล ACP ใหม่เรียบร้อยแล้ว');
        if (openPrintAfter) {
          setPrintingRecord(createdObj);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleDeleteRecord = async (record: AcpRecord) => {
    const path = `acp_records/${record.id}`;
    try {
      await deleteDoc(doc(db, 'acp_records', record.id));
      setRecords((prev) => prev.filter((r) => r.id !== record.id));
      showToast(`ลบข้อมูล ${record.patientFirstName} ${record.patientLastName} แล้ว`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleRestoreBackup = async (
    bundle: SystemBackupBundle,
    mode: 'skip-existing' | 'overwrite'
  ): Promise<{ created: number; updated: number; skipped: number; facilitiesAdded: number }> => {
    if (!user) throw new Error('Not signed in');
    const currentUserName =
      staffProfile?.displayName || user.displayName || 'เจ้าหน้าที่';

    let facilitiesAdded = 0;
    const knownFacilityIds = new Set(facilities.map((f) => f.id));

    for (const f of bundle.facilities || []) {
      if (!f || !f.name?.trim()) continue;
      const facId = sanitizeFacilityId(f.id || `fac-${Date.now()}`);
      if (knownFacilityIds.has(facId) || f.isDefault) continue;
      const safeType: FacilityType =
        f.type === 'hospital' || f.type === 'pcu' || f.type === 'other' ? f.type : 'pcu';
      const path = `facilities/${facId}`;
      try {
        await setDoc(doc(db, 'facilities', facId), {
          name: truncateStr(f.name, 150),
          type: safeType,
          subdistrict: truncateStr(f.subdistrict || 'อ.ดอนพุด', 100),
          phone: truncateStr(f.phone || '', 40),
          isDefault: false,
          createdByUid: user.uid,
          createdAt: serverTimestamp(),
        });
        knownFacilityIds.add(facId);
        facilitiesAdded += 1;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }

    const existingMap = new Map(records.map((r) => [r.id, r]));
    let created = 0;
    let updated = 0;
    let skipped = 0;

    const toChoice = (val: unknown): PreferenceChoice =>
      val === 'decline' || val === 'accept' ? val : 'undecided';
    const toPlace = (val: unknown): PreferredPlace =>
      val === 'home' || val === 'hospital' || val === 'other' ? val : '';

    for (let idx = 0; idx < bundle.acp_records.length; idx += 1) {
      const rec = bundle.acp_records[idx];
      if (!rec.patientFirstName?.trim() || !rec.patientLastName?.trim()) {
        skipped += 1;
        continue;
      }

      const rawId = typeof rec.id === 'string' ? rec.id.trim() : '';
      const docId =
        rawId && VALID_ID_REGEX.test(rawId)
          ? rawId.slice(0, 128)
          : `acp-restored-${Date.now()}-${idx}`;

      const normalizedDraft: Omit<
        AcpRecordData,
        'createdByUid' | 'createdByName' | 'createdAt' | 'updatedAt'
      > = {
        formType: rec.formType === 'surrogate' ? 'surrogate' : 'patient',
        status:
          rec.status === 'revised' || rec.status === 'archived' ? rec.status : 'active',
        facilityId: rec.facilityId || 'donphut-hospital',
        facilityName: rec.facilityName || 'โรงพยาบาลดอนพุด',
        patientFirstName: rec.patientFirstName,
        patientLastName: rec.patientLastName,
        patientAge: Number(rec.patientAge) || 0,
        nationalId: rec.nationalId || '',
        address: rec.address || '',
        phone: rec.phone || '',
        secondaryContactPhone: rec.secondaryContactPhone || '',
        diagnosis: rec.diagnosis || '',
        underlyingConditions: rec.underlyingConditions || '',
        drugAllergies: rec.drugAllergies || '',
        attendingPhysician: rec.attendingPhysician || '',
        healthCoverage: rec.healthCoverage || '',
        vitalSigns: {
          bloodPressure: rec.vitalSigns?.bloodPressure || '',
          heartRate: rec.vitalSigns?.heartRate || '',
          oxygenSaturation: rec.vitalSigns?.oxygenSaturation || '',
        },
        counselingDate: rec.counselingDate || '',
        participants: {
          patient: Boolean(rec.participants?.patient),
          relativeCaregiver: Boolean(rec.participants?.relativeCaregiver),
          relativeCaregiverName: rec.participants?.relativeCaregiverName || '',
          physician: Boolean(rec.participants?.physician),
          physicianName: rec.participants?.physicianName || '',
          nurse: Boolean(rec.participants?.nurse),
          nurseName: rec.participants?.nurseName || '',
        },
        capacityCriteria: {
          notUnderstand: Boolean(rec.capacityCriteria?.notUnderstand),
          cannotRemember: Boolean(rec.capacityCriteria?.cannotRemember),
          cannotChoose: Boolean(rec.capacityCriteria?.cannotChoose),
          cannotReason: Boolean(rec.capacityCriteria?.cannotReason),
        },
        surrogateName: rec.surrogateName || '',
        surrogateRelation: rec.surrogateRelation || '',
        surrogatePhone: rec.surrogatePhone || '',
        preferences: {
          cpr: toChoice(rec.preferences?.cpr),
          intubation: toChoice(rec.preferences?.intubation),
          referral: toChoice(rec.preferences?.referral),
          vasopressors: toChoice(rec.preferences?.vasopressors),
          dyspneaMedication: toChoice(rec.preferences?.dyspneaMedication),
          otherText: rec.preferences?.otherText || '',
          tubeFeeding: toChoice(rec.preferences?.tubeFeeding),
          tracheostomy: toChoice(rec.preferences?.tracheostomy),
          surgery: toChoice(rec.preferences?.surgery),
          dialysis: toChoice(rec.preferences?.dialysis),
        },
        preferredPlace: toPlace(rec.preferredPlace),
        preferredPlaceOther: rec.preferredPlaceOther || '',
        spiritualNeeds: rec.spiritualNeeds || '',
        notes: rec.notes || '',
        primarySignerSignature: rec.primarySignerSignature || '',
        primarySignerPrintedName: rec.primarySignerPrintedName || '',
        witnessSignature: rec.witnessSignature || '',
        witnessName: rec.witnessName || '',
        witnessRelation: rec.witnessRelation || '',
        clinicianName: rec.clinicianName || '',
        clinicianProfession: rec.clinicianProfession || '',
      };

      const existing = existingMap.get(docId);
      const path = `acp_records/${docId}`;
      if (existing) {
        if (mode === 'skip-existing' || !isAdmin) {
          skipped += 1;
          continue;
        }
        try {
          const sanitized = sanitizeAcpPayload(
            normalizedDraft,
            existing.createdByUid,
            existing.createdByName
          );
          await updateDoc(doc(db, 'acp_records', docId), {
            ...sanitized,
            updatedAt: serverTimestamp(),
          });
          await writeAuditLog(docId, {
            action: 'restore',
            changedSections: 'กู้คืนและเขียนทับจากไฟล์สำรอง',
            summary: `นำเข้าข้อมูลทับจากไฟล์สำรองระบบ (${bundle.metadata.exportedAt ? bundle.metadata.exportedAt.slice(0, 10) : 'JSON'})`,
            statusSnapshot: sanitized.status,
          });
          updated += 1;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        try {
          const sanitized = sanitizeAcpPayload(normalizedDraft, user.uid, currentUserName);
          await setDoc(doc(db, 'acp_records', docId), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await writeAuditLog(docId, {
            action: 'restore',
            changedSections: 'นำเข้าข้อมูลใหม่จากไฟล์สำรอง',
            summary: `นำเข้าข้อมูลผู้ป่วยใหม่จากไฟล์สำรองระบบ (${sanitized.patientFirstName} ${sanitized.patientLastName})`,
            statusSnapshot: sanitized.status,
          });
          created += 1;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    }

    await fetchNetworkData();
    showToast(`นำเข้าข้อมูลสำรองแล้ว (เพิ่มใหม่ ${created} ราย, อัปเดต ${updated} ราย)`);
    return { created, updated, skipped, facilitiesAdded };
  };

  const handleBulkUpdateStatus = async (
    recordIds: string[],
    nextStatus: RecordStatus
  ) => {
    const byId = new Map(records.map((r) => [r.id, r]));
    let count = 0;
    for (const id of recordIds) {
      const existing = byId.get(id);
      if (!existing) continue;
      if (!isAdmin && existing.status === 'archived') continue;
      const path = `acp_records/${id}`;
      try {
        await updateDoc(doc(db, 'acp_records', id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog(id, {
          action: 'status_change',
          changedSections: `สถานะ (${formatStatusLabel(existing.status)} → ${formatStatusLabel(nextStatus)})`,
          summary: `ปรับปรุงสถานะเอกสารแบบกลุ่มจาก "${formatStatusLabel(existing.status)}" เป็น "${formatStatusLabel(nextStatus)}"`,
          statusSnapshot: nextStatus,
        });
        count += 1;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
    await fetchNetworkData();
    showToast(`ปรับปรุงสถานะเอกสารจำนวน ${count} รายการแล้ว`);
  };

  const handleBatchDeleteRecords = async (recordsToDelete: AcpRecord[]) => {
    if (!user) return;
    let deletedCount = 0;
    for (const rec of recordsToDelete) {
      if (!isAdmin && rec.createdByUid !== user.uid) continue;
      const path = `acp_records/${rec.id}`;
      try {
        await deleteDoc(doc(db, 'acp_records', rec.id));
        deletedCount += 1;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
    await fetchNetworkData();
    showToast(`ลบข้อมูลถาวรจำนวน ${deletedCount} รายการแล้ว`);
  };

  const handleSeedSampleData = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      const creatorName = staffProfile?.displayName || user.displayName || 'เจ้าหน้าที่';
      const samples: Array<
        Omit<AcpRecordData, 'createdByUid' | 'createdByName' | 'createdAt' | 'updatedAt'>
      > = [
        {
          formType: 'patient',
          status: 'active',
          facilityId: 'donphut-hospital',
          facilityName: 'โรงพยาบาลดอนพุด',
          patientFirstName: 'สมชาย',
          patientLastName: 'รักษ์ดอนพุด',
          patientAge: 74,
          nationalId: '3190400123456',
          address: '45 หมู่ 3 ต.ดอนพุด อ.ดอนพุด จ.สระบุรี',
          phone: '081-456-7890',
          diagnosis: 'End-stage COPD with cor pulmonale',
          underlyingConditions: 'ความดันโลหิตสูง (HT), เบาหวานชนิดที่ 2 (DM)',
          drugAllergies: 'ไม่แพ้ยา (NKDA)',
          attendingPhysician: 'นพ.กิตติศักดิ์ แพทย์ดอนพุด',
          healthCoverage: 'บัตรทอง (UC)',
          vitalSigns: {
            bloodPressure: '134/82',
            heartRate: '92',
            oxygenSaturation: '91',
          },
          counselingDate: new Date().toISOString().slice(0, 10),
          participants: {
            patient: true,
            relativeCaregiver: true,
            relativeCaregiverName: 'นางสุดา รักษ์ดอนพุด',
            physician: true,
            physicianName: 'นพ.กิตติศักดิ์ แพทย์ดอนพุด',
            nurse: true,
            nurseName: creatorName,
          },
          capacityCriteria: {
            notUnderstand: false,
            cannotRemember: false,
            cannotChoose: false,
            cannotReason: false,
          },
          surrogateName: 'นางสุดา รักษ์ดอนพุด',
          surrogateRelation: 'บุตรสาว',
          surrogatePhone: '089-111-2233',
          preferences: {
            cpr: 'decline',
            intubation: 'decline',
            referral: 'decline',
            vasopressors: 'decline',
            dyspneaMedication: 'accept',
            otherText: 'ขอรับออกซิเจนประคับประคองที่บ้าน',
            tubeFeeding: 'decline',
            tracheostomy: 'decline',
            surgery: 'decline',
            dialysis: 'decline',
          },
          preferredPlace: 'home',
          preferredPlaceOther: '',
          spiritualNeeds: 'ต้องการให้ลูกหลานอยู่พร้อมหน้าและเปิดเสียงสวดมนต์เบาๆ',
          notes: 'ประสานทีมดูแลประคับประคอง รพ.ดอนพุด และ รพ.สต.ดอนพุด เยี่ยมบ้านต่อเนื่อง',
          primarySignerSignature: '',
          primarySignerPrintedName: 'นายสมชาย รักษ์ดอนพุด',
          witnessSignature: '',
          witnessName: 'นางสุดา รักษ์ดอนพุด',
          witnessRelation: 'บุตรสาว',
          clinicianName: creatorName,
          clinicianProfession: 'พยาบาลวิชาชีพ',
        },
        {
          formType: 'surrogate',
          status: 'active',
          facilityId: 'pcu-phailio',
          facilityName: 'รพ.สต.ไผ่หลิ่ว',
          patientFirstName: 'ละมุน',
          patientLastName: 'แสงสว่าง',
          patientAge: 83,
          nationalId: '3190400654321',
          address: '112 หมู่ 2 ต.ไผ่หลิ่ว อ.ดอนพุด จ.สระบุรี',
          phone: '086-777-8899',
          diagnosis: 'Advanced Dementia / Post-stroke bedridden',
          underlyingConditions: 'ความดันโลหิตสูง (HT), ไขมันในเลือดสูง (DLP), CKD stage 3',
          drugAllergies: 'Penicillin (ผื่นลมพิษ)',
          attendingPhysician: 'พญ.ศิริพร เมตตาจิต',
          healthCoverage: 'ผู้สูงอายุ / ผู้พิการ (ท.74)',
          vitalSigns: {
            bloodPressure: '118/74',
            heartRate: '76',
            oxygenSaturation: '97',
          },
          counselingDate: new Date().toISOString().slice(0, 10),
          participants: {
            patient: false,
            relativeCaregiver: true,
            relativeCaregiverName: 'นายประเสริฐ แสงสว่าง',
            physician: true,
            physicianName: 'พญ.ศิริพร เมตตาจิต',
            nurse: true,
            nurseName: creatorName,
          },
          capacityCriteria: {
            notUnderstand: true,
            cannotRemember: true,
            cannotChoose: true,
            cannotReason: true,
          },
          surrogateName: 'นายประเสริฐ แสงสว่าง',
          surrogateRelation: 'บุตรชาย',
          surrogatePhone: '086-777-8899',
          preferences: {
            cpr: 'decline',
            intubation: 'decline',
            referral: 'decline',
            vasopressors: 'decline',
            dyspneaMedication: 'accept',
            otherText: '',
            tubeFeeding: 'accept',
            tracheostomy: 'decline',
            surgery: 'decline',
            dialysis: 'decline',
          },
          preferredPlace: 'home',
          preferredPlaceOther: '',
          spiritualNeeds: 'นิมนต์พระสงฆ์วัดใกล้บ้านมาสวดเจริญพระพุทธมนต์',
          notes: 'ครอบครัวเข้าใจภาวะโรคและต้องการดูแลแบบประคับประคองที่บ้าน',
          primarySignerSignature: '',
          primarySignerPrintedName: 'นายประเสริฐ แสงสว่าง',
          witnessSignature: '',
          witnessName: 'นางสาวมาลี ใจงาม',
          witnessRelation: 'หลานสาว',
          clinicianName: creatorName,
          clinicianProfession: 'พยาบาลวิชาชีพ',
        },
        {
          formType: 'patient',
          status: 'revised',
          facilityId: 'pcu-dongtangao',
          facilityName: 'รพ.สต.ดงตะงาว',
          patientFirstName: 'วิชัย',
          patientLastName: 'สุขอารมณ์',
          patientAge: 68,
          nationalId: '3190400987654',
          address: '28 หมู่ 4 ต.ดงตะงาว อ.ดอนพุด จ.สระบุรี',
          phone: '084-321-5566',
          diagnosis: 'CA Colon Stage IV',
          underlyingConditions: 'เบาหวานชนิดที่ 2 (DM), โรคกระเพาะอาหารเรื้อรัง',
          drugAllergies: 'ไม่แพ้ยา (NKDA)',
          attendingPhysician: 'นพ.กิตติศักดิ์ แพทย์ดอนพุด',
          healthCoverage: 'บัตรทอง (UC)',
          vitalSigns: {
            bloodPressure: '112/68',
            heartRate: '84',
            oxygenSaturation: '96',
          },
          counselingDate: new Date().toISOString().slice(0, 10),
          participants: {
            patient: true,
            relativeCaregiver: true,
            relativeCaregiverName: 'นางสมพร สุขอารมณ์',
            physician: false,
            physicianName: '',
            nurse: true,
            nurseName: creatorName,
          },
          capacityCriteria: {
            notUnderstand: false,
            cannotRemember: false,
            cannotChoose: false,
            cannotReason: false,
          },
          surrogateName: 'นางสมพร สุขอารมณ์',
          surrogateRelation: 'คู่สมรส',
          surrogatePhone: '084-321-5567',
          preferences: {
            cpr: 'decline',
            intubation: 'decline',
            referral: 'accept',
            vasopressors: 'decline',
            dyspneaMedication: 'accept',
            otherText: 'เน้นการลดปวดอย่างเต็มที่',
            tubeFeeding: 'decline',
            tracheostomy: 'decline',
            surgery: 'decline',
            dialysis: 'decline',
          },
          preferredPlace: 'hospital',
          preferredPlaceOther: '',
          spiritualNeeds: 'สวดมนต์ภาวนา',
          notes: 'ทบทวนความต้องการล่าสุดพร้อมทีม รพ.สต.ดงตะงาว',
          primarySignerSignature: '',
          primarySignerPrintedName: 'นายวิชัย สุขอารมณ์',
          witnessSignature: '',
          witnessName: 'นางสมพร สุขอารมณ์',
          witnessRelation: 'คู่สมรส',
          clinicianName: creatorName,
          clinicianProfession: 'นักวิชาการสาธารณสุข',
        },
      ];

      for (let i = 0; i < samples.length; i += 1) {
        const id = `sample-acp-${Date.now()}-${i}`;
        const sanitized = sanitizeAcpPayload(samples[i], user.uid, creatorName);
        await setDoc(doc(db, 'acp_records', id), {
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog(id, {
          action: 'create',
          changedSections: 'สร้างข้อมูลตัวอย่าง ACP',
          summary: `สร้างข้อมูลตัวอย่าง ${sanitized.patientFirstName} ${sanitized.patientLastName}`,
          statusSnapshot: sanitized.status,
        });
      }
      await fetchNetworkData();
      showToast('เพิ่มข้อมูลตัวอย่าง 3 รายเรียบร้อยแล้ว');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'acp_records');
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady || (user && profileLoading && !staffProfile)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">กำลังเชื่อมต่อระบบฐานข้อมูลโรงพยาบาลดอนพุด...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInScreen
        onSignIn={handleSignIn}
        signingIn={signingIn}
        errorMsg={authError}
      />
    );
  }

  if (!isApproved) {
    return (
      <PendingApprovalScreen
        profile={staffProfile}
        email={user.email || ''}
        defaultDisplayName={user.displayName || ''}
        onSubmitProfile={handleUpdateOwnProfile}
        onSignOut={handleSignOut}
      />
    );
  }

  const openNewForm = (type: FormType = 'patient') => {
    setEditingRecord(null);
    setNewFormType(type);
    setActiveView('form');
    setMobileMenuOpen(false);
  };

  const openEditRecord = (record: AcpRecord) => {
    setPrintingRecord(null);
    setEditingRecord(record);
    setNewFormType(record.formType);
    setActiveView('form');
  };

  const viewTitleMap: Record<ActiveView, string> = {
    dashboard: 'ภาพรวมเครือข่ายอำเภอดอนพุด',
    registry: 'ทะเบียนผู้ป่วยวางแผนดูแลล่วงหน้า (ACP)',
    form: editingRecord ? 'แก้ไขเอกสาร ACP' : 'บันทึกเอกสาร ACP ใหม่',
    facilities: 'หน่วยบริการเครือข่าย (รพ.ดอนพุด และ รพ.สต.)',
    data: 'สำรองข้อมูลและการจัดการข้อมูลระบบ',
    staff: 'บุคลากรและสิทธิ์การใช้งาน',
    guide: 'คู่มือการใช้งานและแนวทางขยายผล',
  };

  const pendingStaffCount = allStaff.filter((s) => s.status === 'pending').length;

  const navItems: Array<{
    id: ActiveView;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'ภาพรวมเครือข่าย', icon: LayoutDashboard },
    { id: 'registry', label: 'ทะเบียนผู้ป่วย ACP', icon: ClipboardList },
    ...(isEditor ? [{ id: 'form' as ActiveView, label: 'บันทึกแบบฟอร์มใหม่', icon: FilePlus2 }] : []),
    { id: 'facilities', label: 'หน่วยบริการ / รพ.สต.', icon: Building2 },
    ...(isEditor ? [{ id: 'data' as ActiveView, label: 'สำรอง/จัดการข้อมูล', icon: Database }] : []),
    {
      id: 'staff',
      label: isAdmin ? 'บุคลากรและสิทธิ์' : 'ข้อมูลผู้ใช้งาน',
      icon: Users,
      badge: isAdmin && pendingStaffCount > 0 ? pendingStaffCount : undefined,
    },
    { id: 'guide', label: 'คู่มือและขยายผล', icon: BookOpen },
  ];

  const isCompactSidebar = uiPrefs.sidebarMode === 'compact';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex lg:flex-col lg:shrink-0 bg-white border-r border-slate-200 transition-all ${
          isCompactSidebar ? 'lg:w-20' : 'lg:w-64'
        }`}
      >
        <div
          className={`border-b border-slate-200 flex items-center ${
            isCompactSidebar ? 'p-4 justify-center' : 'p-5 gap-3'
          }`}
        >
          <HospitalEmblem className="w-10 h-10 shrink-0" />
          {!isCompactSidebar && (
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">Donphut ACP</div>
              <div className="text-xs text-slate-500 truncate">รพ.ดอนพุด · จ.สระบุรี</div>
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => {
                  if (item.id === 'form') {
                    openNewForm('patient');
                  } else {
                    setEditingRecord(null);
                    setActiveView(item.id);
                  }
                }}
                className={`w-full flex items-center ${
                  isCompactSidebar ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-3 py-2.5'
                } text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!isCompactSidebar && <span className="truncate">{item.label}</span>}
                </span>
                {!isCompactSidebar && item.badge !== undefined && (
                  <span className="text-xs font-semibold text-amber-700 font-mono-tabular">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className={`border-t border-slate-200 space-y-2 ${isCompactSidebar ? 'p-3' : 'p-4'}`}>
          {!isCompactSidebar && (
            <div className="min-w-0 pb-1">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {staffProfile?.displayName || user.displayName || 'บุคลากร'}
              </div>
              <div className="text-xs text-slate-500 truncate">
                {staffProfile?.facilityName || 'โรงพยาบาลดอนพุด'}
              </div>
            </div>
          )}
          <button
            type="button"
            title="ตั้งค่าการแสดงผลและ UX/UI"
            onClick={() => setUiModalOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-300 hover:bg-teal-50/60 rounded-lg transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            {!isCompactSidebar && <span>ตั้งค่า UX/UI</span>}
          </button>
          <button
            type="button"
            title="ออกจากระบบ"
            onClick={() => void handleSignOut()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!isCompactSidebar && <span>ออกจากระบบ</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[80vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <HospitalEmblem className="w-9 h-9" />
                <div>
                  <div className="text-sm font-bold text-slate-900">Donphut ACP</div>
                  <div className="text-xs text-slate-500">รพ.ดอนพุด · จ.สระบุรี</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'form') {
                        openNewForm('patient');
                      } else {
                        setEditingRecord(null);
                        setActiveView(item.id);
                        setMobileMenuOpen(false);
                      }
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-teal-50 text-teal-800' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="text-xs font-semibold text-amber-700 font-mono-tabular">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setUiModalOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                ตั้งค่า UX/UI
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                ออกจากระบบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb/title on left, single primary CTA on right */}
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {viewTitleMap[activeView]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchNetworkData()}
              disabled={dataLoading}
              title="รีเฟรชข้อมูล"
              className="p-2 text-slate-500 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${dataLoading ? 'animate-spin' : ''}`} />
            </button>
            {isEditor && activeView !== 'form' && (
              <button
                type="button"
                onClick={() => openNewForm('patient')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-4 h-4" />
                บันทึก ACP ใหม่
              </button>
            )}
          </div>
        </header>

        <main className="no-print flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {activeView === 'dashboard' && (
            <DashboardOverview
              records={records}
              facilities={facilities}
              loading={dataLoading}
              selectedFiscalYear={fiscalYearFilter}
              onFiscalYearChange={setFiscalYearFilter}
              onNewForm={openNewForm}
              onViewDetail={(rec) => setDetailRecord(rec)}
              onOpenPrint={(rec) => setPrintingRecord(rec)}
              onOpenExecutiveReport={() => setPrintingExecutiveReport(true)}
              onEditRecord={openEditRecord}
              onFilterByFacility={(facId) => {
                setFacilityFilter(facId);
                setStatusFilter('all');
                setActiveView('registry');
              }}
              onFilterByStatus={(status) => {
                setFacilityFilter('all');
                setStatusFilter(status);
                setActiveView('registry');
              }}
              onViewRegistry={() => {
                setFacilityFilter('all');
                setStatusFilter('all');
                setActiveView('registry');
              }}
              onSeedSampleData={handleSeedSampleData}
              seeding={seeding}
            />
          )}

          {activeView === 'registry' && (
            <PatientRegistry
              records={records}
              facilities={facilities}
              selectedFacilityFilter={facilityFilter}
              onFacilityFilterChange={setFacilityFilter}
              selectedStatusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              selectedFiscalYear={fiscalYearFilter}
              onFiscalYearChange={setFiscalYearFilter}
              onNewForm={openNewForm}
              onViewDetail={(rec) => setDetailRecord(rec)}
              onEdit={openEditRecord}
              onPrint={(rec) => setPrintingRecord(rec)}
              onPrintSummaryCard={(rec) => setPrintingSummaryCard(rec)}
              onDelete={handleDeleteRecord}
              currentUid={user.uid}
              isAdmin={isAdmin}
              canEdit={isEditor}
              exporterName={staffProfile?.displayName || user.displayName || 'เจ้าหน้าที่'}
              onNotify={showToast}
            />
          )}

          {activeView === 'form' && isEditor && (
            <AcpFormEditor
              initialRecord={editingRecord}
              initialFormType={newFormType}
              facilities={facilities}
              clinicianName={staffProfile?.displayName || user.displayName || ''}
              clinicianProfession={staffProfile?.profession || 'พยาบาลวิชาชีพ'}
              onAddQuickFacility={async (name) =>
                handleAddFacility({ name, type: 'pcu', subdistrict: 'อ.ดอนพุด', phone: '' })
              }
              onSave={handleSaveRecord}
              onCancel={() => {
                setEditingRecord(null);
                setActiveView('registry');
              }}
            />
          )}

          {activeView === 'facilities' && (
            <FacilityManager
              facilities={facilities}
              records={records}
              isAdmin={isAdmin}
              canEdit={isEditor}
              onAddFacility={async (input) => {
                await handleAddFacility(input);
              }}
              onUpdateFacility={handleUpdateFacility}
              onDeleteFacility={handleDeleteFacility}
              onSelectFacilityRecords={(facId) => {
                setFacilityFilter(facId);
                setActiveView('registry');
              }}
            />
          )}

          {activeView === 'data' && (
            <DataManagement
              records={records}
              facilities={facilities}
              currentUserName={staffProfile?.displayName || user.displayName || 'เจ้าหน้าที่'}
              currentUid={user.uid}
              isAdmin={isAdmin}
              onRestoreBackup={handleRestoreBackup}
              onBulkUpdateStatus={handleBulkUpdateStatus}
              onDeleteRecords={handleBatchDeleteRecords}
            />
          )}

          {activeView === 'staff' && staffProfile && (
            <StaffManager
              currentProfile={staffProfile}
              allStaff={allStaff}
              facilities={facilities}
              isAdmin={isAdmin}
              onUpdateOwnProfile={handleUpdateOwnProfile}
              onAdminUpdateStaff={handleAdminUpdateStaff}
              onAdminDeleteStaff={handleAdminDeleteStaff}
            />
          )}

          {activeView === 'guide' && (
            <UserGuide onPrintGuide={() => setPrintingGuide(true)} />
          )}
        </main>
      </div>

      {/* Patient Detail & Audit Trail Modal */}
      {detailRecord && (
        <PatientDetailModal
          record={detailRecord}
          fetchAuditLogs={fetchAuditLogs}
          canEdit={isEditor}
          onClose={() => setDetailRecord(null)}
          onEdit={(rec) => {
            setDetailRecord(null);
            openEditRecord(rec);
          }}
          onPrint={(rec) => {
            setDetailRecord(null);
            setPrintingRecord(rec);
          }}
          onPrintSummaryCard={(rec) => {
            setDetailRecord(null);
            setPrintingSummaryCard(rec);
          }}
        />
      )}

      {/* Print A4 Preview Modal */}
      {printingRecord && (
        <AcpPrintView
          record={printingRecord}
          canEdit={isEditor}
          onClose={() => setPrintingRecord(null)}
          onEdit={openEditRecord}
          onOpenSummaryCard={(rec) => {
            setPrintingRecord(null);
            setPrintingSummaryCard(rec);
          }}
        />
      )}

      {/* Printable Bedside ACP Summary Card Modal */}
      {printingSummaryCard && (
        <BedsideSummaryCardPrintView
          record={printingSummaryCard}
          canEdit={isEditor}
          onClose={() => setPrintingSummaryCard(null)}
          onEdit={(rec) => {
            setPrintingSummaryCard(null);
            openEditRecord(rec);
          }}
          onOpenFullA4={(rec) => {
            setPrintingSummaryCard(null);
            setPrintingRecord(rec);
          }}
        />
      )}

      {/* MOPH A4 Landscape Executive Report Preview */}
      {printingExecutiveReport && (
        <ExecutiveReportPrintView
          records={records}
          facilities={facilities}
          initialFiscalYear={fiscalYearFilter}
          presenterName={staffProfile?.displayName || user.displayName || 'เจ้าหน้าที่'}
          presenterProfession={staffProfile?.profession || 'บุคลากรผู้รับผิดชอบ'}
          presenterFacility={staffProfile?.facilityName || 'โรงพยาบาลดอนพุด'}
          onClose={() => setPrintingExecutiveReport(false)}
        />
      )}

      {/* Printable User Guide Modal */}
      {printingGuide && (
        <UserGuidePrintView onClose={() => setPrintingGuide(false)} />
      )}

      {/* UX/UI Preferences Modal */}
      {uiModalOpen && (
        <UiPreferencesModal
          prefs={uiPrefs}
          onChange={setUiPrefs}
          onClose={() => setUiModalOpen(false)}
        />
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="no-print fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-sm font-medium px-4 py-3 rounded-lg shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
