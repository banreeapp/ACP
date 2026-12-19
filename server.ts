import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PROD = NODE_ENV === 'production';

function loadFirebaseProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: unknown };
    return typeof parsed.projectId === 'string' ? parsed.projectId : '';
  } catch {
    return process.env.FIREBASE_PROJECT_ID || '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }
  const resp = await fetch(SECURETOKEN_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase token verification certificates');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  certCache = { certs, expiresAt: now + Math.max(60_000, maxAgeMs) };
  return certs;
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseToken> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase project configuration is missing on server');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid authentication token format');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid authentication token header');
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown token signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isValidSig = verifier.verify(cert, base64UrlDecode(sigB64));
  if (!isValidSig) {
    throw new Error('Invalid authentication token signature');
  }

  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload.iss !== expectedIssuer) throw new Error('Token issuer mismatch');
  if (payload.aud !== FIREBASE_PROJECT_ID) throw new Error('Token audience mismatch');
  if (!payload.sub || typeof payload.sub !== 'string') throw new Error('Token subject missing');
  if (!payload.exp || payload.exp <= nowSec) throw new Error('Authentication token expired');
  if (payload.iat && payload.iat > nowSec + 300) throw new Error('Token issued in the future');
  if (payload.email_verified !== true) throw new Error('Email must be verified');

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
    emailVerified: true,
  };
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function choiceToThai(val: unknown): string {
  if (val === 'accept') return 'ต้องการ';
  if (val === 'decline') return 'ไม่ต้องการ';
  return 'ยังไม่ระบุ';
}

function placeToThai(val: unknown, otherText: string): string {
  if (val === 'home') return 'บ้าน';
  if (val === 'hospital') return 'โรงพยาบาล';
  if (val === 'other') return otherText ? `อื่นๆ (${otherText})` : 'อื่นๆ';
  return 'ยังไม่ระบุ';
}

const SUMMARY_SCHEMA = {
  type: 'object',
  properties: {
    clinicalSummary: {
      type: 'string',
      description: 'สรุปประวัติอาการ โรคประจำตัว สัญญาณชีพ และความสามารถในการตัดสินใจ (ภาษาไทย กระชับ อ่านง่ายสำหรับทีมแพทย์/พยาบาล)',
    },
    eolPreferencesSummary: {
      type: 'string',
      description: 'สรุปความต้องการการดูแลระยะสุดท้าย การตัดสินใจข้อ 1-6 สถานที่ช่วงสุดท้าย และความต้องการด้านจิตวิญญาณ',
    },
    notesDraft: {
      type: 'string',
      description: 'ข้อความสรุปทางการแพทย์ความยาว 2-4 ประโยค พร้อมนำไปวางในช่องหมายเหตุเพิ่มเติมของแบบฟอร์ม ACP (ไม่เกิน 900 ตัวอักษร)',
    },
    followUpChecklist: {
      type: 'array',
      items: { type: 'string' },
      description: 'รายการประเด็นสำคัญที่ทีมควรทบทวนหรือติดตามต่อ 2-5 ข้อ (เช่น รายการที่ยังไม่ระบุ หรือการดูแลต่อเนื่องที่บ้าน/สัญญาณชีพที่ผิดปกติ)',
    },
  },
  required: ['clinicalSummary', 'eolPreferencesSummary', 'notesDraft', 'followUpChecklist'],
};

const SYSTEM_INSTRUCTION = [
  'คุณเป็นผู้ช่วยสรุปเวชระเบียนด้านการวางแผนการดูแลรักษาล่วงหน้า (Advance Care Planning: ACP) สำหรับทีมสหวิชาชีพโรงพยาบาลดอนพุด และเครือข่าย รพ.สต. จังหวัดสระบุรี',
  'ใช้ภาษาไทยทางการแพทย์ที่สุภาพ กระชับ ชัดเจน และยึดถือข้อเท็จจริงจากข้อมูลที่ได้รับเท่านั้น ห้ามแต่งเติมการวินิจฉัย โรค หรือค่าสัญญาณชีพที่ไม่ได้ระบุ',
  'ห้ามระบุเลขบัตรประชาชน เบอร์โทรศัพท์ หรือข้อมูลส่วนบุคคลที่ระบุตัวตนเกินจำเป็น',
  'หากมีค่าสัญญาณชีพ SpO2 ต่ำกว่า 94% หรือมีหัวข้อความประสงค์การรักษาที่ยังไม่ระบุ ให้แจ้งเตือนอย่างสุภาพใน followUpChecklist',
  'หากมีประวัติแพ้ยา (ที่ไม่ใช่ NKDA หรือไม่แพ้ยา) ให้ระบุเตือนไว้ใน clinicalSummary และ followUpChecklist เพื่อความปลอดภัยในการสั่งใช้ยาประคับประคอง',
  'notesDraft ต้องเป็นข้อความต่อเนื่องที่พร้อมคัดลอกลงช่องหมายเหตุเพิ่มเติมของแบบฟอร์ม ACP โดยมีความยาวไม่เกิน 900 ตัวอักษร',
].join('\n');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

app.post('/api/acp/summarize', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearerToken) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งานผู้ช่วยสรุปข้อมูลด้วย AI' });
    return;
  }

  try {
    await verifyFirebaseIdToken(bearerToken);
  } catch (err) {
    res.status(401).json({
      error:
        err instanceof Error
          ? `ไม่สามารถยืนยันตัวตนได้: ${err.message}`
          : 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง',
    });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error: 'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ กรุณาตรวจสอบที่ Settings > Secrets',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const formType = body.formType === 'surrogate' ? 'surrogate' : 'patient';
  const patientAgeRaw = Number(body.patientAge);
  const patientAge =
    Number.isFinite(patientAgeRaw) && patientAgeRaw >= 0 && patientAgeRaw <= 150
      ? Math.round(patientAgeRaw)
      : null;

  const facilityName = cleanStr(body.facilityName, 150);
  const diagnosis = cleanStr(body.diagnosis, 400);
  const underlyingConditions = cleanStr(body.underlyingConditions, 500);
  const drugAllergies = cleanStr(body.drugAllergies, 500);
  const attendingPhysician = cleanStr(body.attendingPhysician, 150);
  const healthCoverage = cleanStr(body.healthCoverage, 100);
  const counselingDate = cleanStr(body.counselingDate, 20);
  const symptomHistoryInput = cleanStr(body.symptomHistoryInput, 1500);
  const spiritualNeeds = cleanStr(body.spiritualNeeds, 500);
  const existingNotes = cleanStr(body.notes, 1000);
  const surrogateRelation = cleanStr(body.surrogateRelation, 100);
  const preferredPlaceOther = cleanStr(body.preferredPlaceOther, 150);

  const vitalRaw = (body.vitalSigns ?? {}) as Record<string, unknown>;
  const bloodPressure = cleanStr(vitalRaw.bloodPressure, 20);
  const heartRate = cleanStr(vitalRaw.heartRate, 10);
  const oxygenSaturation = cleanStr(vitalRaw.oxygenSaturation, 10);

  const participantsRaw = (body.participants ?? {}) as Record<string, unknown>;
  const participantsList: string[] = [];
  if (participantsRaw.patient === true) participantsList.push('ผู้ป่วย');
  if (participantsRaw.relativeCaregiver === true) participantsList.push('ญาติ/ผู้ดูแล');
  if (participantsRaw.physician === true) participantsList.push('แพทย์');
  if (participantsRaw.nurse === true) participantsList.push('พยาบาล');

  const capacityRaw = (body.capacityCriteria ?? {}) as Record<string, unknown>;
  const capacityIssues: string[] = [];
  if (capacityRaw.notUnderstand === true) capacityIssues.push('ไม่เข้าใจข้อมูลความเจ็บป่วยและการรักษา');
  if (capacityRaw.cannotRemember === true) capacityIssues.push('ไม่สามารถจดจำข้อมูลเพื่อการตัดสินใจ');
  if (capacityRaw.cannotChoose === true) capacityIssues.push('ไม่สามารถเลือกแนวทางการรักษาได้');
  if (capacityRaw.cannotReason === true) capacityIssues.push('ไม่สามารถให้เหตุผลประกอบการตัดสินใจได้');

  const prefRaw = (body.preferences ?? {}) as Record<string, unknown>;
  const otherPrefText = cleanStr(prefRaw.otherText, 200);

  const hasEnoughInput = Boolean(
    diagnosis ||
      underlyingConditions ||
      drugAllergies ||
      symptomHistoryInput ||
      existingNotes ||
      spiritualNeeds ||
      bloodPressure ||
      heartRate ||
      oxygenSaturation ||
      prefRaw.cpr === 'accept' ||
      prefRaw.cpr === 'decline' ||
      prefRaw.intubation === 'accept' ||
      prefRaw.intubation === 'decline'
  );

  if (!hasEnoughInput) {
    res.status(400).json({
      error:
        'กรุณาระบุโรค/ประวัติอาการ สัญญาณชีพ หรือเลือกความประสงค์การรักษาอย่างน้อยบางส่วนก่อนสรุปด้วย AI',
    });
    return;
  }

  const promptLines = [
    `ประเภทแบบฟอร์ม: ${formType === 'patient' ? 'ฉบับที่ 1 สำหรับผู้ป่วยแสดงเจตนาด้วยตนเอง' : 'ฉบับที่ 2 สำหรับผู้ตัดสินใจแทนผู้ป่วย'}`,
    patientAge !== null ? `อายุผู้ป่วย: ${patientAge} ปี` : 'อายุผู้ป่วย: ไม่ระบุ',
    facilityName ? `หน่วยบริการที่ให้คำแนะนำ: ${facilityName}` : '',
    counselingDate ? `วันที่ให้คำแนะนำ: ${counselingDate}` : '',
    healthCoverage ? `สิทธิการรักษา: ${healthCoverage}` : '',
    attendingPhysician ? `แพทย์เจ้าของไข้: ${attendingPhysician}` : '',
    `โรคหรือภาวะเจ็บป่วยหลัก: ${diagnosis || 'ไม่ระบุ'}`,
    underlyingConditions ? `โรคประจำตัวเพิ่มเติม: ${underlyingConditions}` : 'โรคประจำตัวเพิ่มเติม: ไม่ระบุ',
    drugAllergies ? `ประวัติการแพ้ยา: ${drugAllergies}` : 'ประวัติการแพ้ยา: ไม่ระบุ',
    symptomHistoryInput ? `ประวัติอาการ/บันทึกเพิ่มเติมจากเจ้าหน้าที่สำหรับให้ AI สรุป:\n${symptomHistoryInput}` : '',
    bloodPressure || heartRate || oxygenSaturation
      ? `สัญญาณชีพล่าสุด: BP ${bloodPressure || '-'} mmHg | HR ${heartRate || '-'} bpm | SpO2 ${oxygenSaturation || '-'} %`
      : 'สัญญาณชีพล่าสุด: ไม่ได้บันทึก',
    `ผู้เข้าร่วมสนทนา: ${participantsList.length > 0 ? participantsList.join(', ') : 'ยังไม่ระบุ'}`,
    formType === 'surrogate'
      ? `เกณฑ์ประเมินความสามารถในการตัดสินใจ (พบข้อจำกัด): ${capacityIssues.length > 0 ? capacityIssues.join('; ') : 'ไม่ได้ระบุ'}`
      : '',
    surrogateRelation ? `ความสัมพันธ์ของผู้ตัดสินใจแทน: ${surrogateRelation}` : '',
    'ความประสงค์การรักษา (ข้อ 1–6):',
    `- 1. การนวดหัวใจกู้ชีพ (CPR): ${choiceToThai(prefRaw.cpr)}`,
    `- 2. การใส่ท่อช่วยหายใจ (ETT): ${choiceToThai(prefRaw.intubation)}`,
    `- 3. การส่งต่อไปโรงพยาบาลอื่น: ${choiceToThai(prefRaw.referral)}`,
    `- 4. ยากระตุ้นความดันโลหิต: ${choiceToThai(prefRaw.vasopressors)}`,
    `- 5. ยาลดอาการเหนื่อยหอบ/ประคับประคอง: ${choiceToThai(prefRaw.dyspneaMedication)}`,
    `- 6.1 การให้อาหารทางสายยาง: ${choiceToThai(prefRaw.tubeFeeding)}`,
    `- 6.2 การเจาะคอ: ${choiceToThai(prefRaw.tracheostomy)}`,
    `- 6.3 การผ่าตัด: ${choiceToThai(prefRaw.surgery)}`,
    `- 6.4 การฟอกไต: ${choiceToThai(prefRaw.dialysis)}`,
    otherPrefText ? `- การรักษาอื่นๆ: ${otherPrefText}` : '',
    `สถานที่ที่ต้องการอยู่ในช่วงเวลาสุดท้าย: ${placeToThai(body.preferredPlace, preferredPlaceOther)}`,
    `ความต้องการทางด้านจิตวิญญาณ: ${spiritualNeeds || 'ยังไม่ระบุ'}`,
    existingNotes ? `หมายเหตุที่บันทึกไว้เดิม: ${existingNotes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptLines,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SUMMARY_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini AI ไม่ส่งข้อความสรุปกลับมา กรุณาลองใหม่อีกครั้ง' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      clinicalSummary?: unknown;
      eolPreferencesSummary?: unknown;
      notesDraft?: unknown;
      followUpChecklist?: unknown;
    };

    const result = {
      clinicalSummary: cleanStr(parsed.clinicalSummary, 1500),
      eolPreferencesSummary: cleanStr(parsed.eolPreferencesSummary, 1500),
      notesDraft: cleanStr(parsed.notesDraft, 950),
      followUpChecklist: Array.isArray(parsed.followUpChecklist)
        ? parsed.followUpChecklist
            .map((item) => cleanStr(item, 300))
            .filter(Boolean)
            .slice(0, 6)
        : [],
    };

    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const status = (err as { status?: number })?.status;
    if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(message)) {
      res.status(429).json({
        error:
          'โควตาการใช้งาน Gemini AI เต็มชั่วคราว สามารถตรวจสอบหรือเลือกคีย์แบบมี billing ได้ที่ Settings > Secrets',
      });
      return;
    }
    if (status === 403 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(message)) {
      res.status(502).json({
        error: 'คีย์ API ของ Gemini ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งาน กรุณาตรวจสอบที่ Settings > Secrets',
      });
      return;
    }
    console.error('[ACP AI Summarize Error]', message);
    res.status(502).json({
      error: 'ไม่สามารถประมวลผลคำขอสรุปข้อมูลจาก Gemini AI ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
    });
  }
});

async function startServer() {
  const distDir = path.resolve(process.cwd(), 'dist');
  const shouldServeStatic = IS_PROD && fs.existsSync(path.join(distDir, 'index.html'));

  if (shouldServeStatic) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Donphut ACP server listening on http://localhost:${PORT}`);
  });
}

void startServer();
