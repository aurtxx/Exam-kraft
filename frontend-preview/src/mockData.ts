export type PreviewRoute =
  | 'login'
  | 'admin'
  | 'teacher'
  | 'student'
  | 'cbt'
  | 'result'
  | '403'
  | '404';

export type PreviewRole = 'ADMIN' | 'TEACHER' | 'STUDENT';

export const MOCK_EXAMS = [
  {
    id: 'ex-jee-2026',
    title: 'JEE Main Full Syllabus Mock #14',
    pattern: 'NTA JEE Pattern',
    durationMin: 180,
    totalMarks: 300,
    questionsCount: 75,
    window: 'Live Now • Closes 11:59 PM',
    status: 'LIVE' as const,
    cachedOffline: true,
    vaultUnlocked: false,
  },
  {
    id: 'ex-neet-09',
    title: 'NEET UG Grand Test — Organic & Genetics',
    pattern: 'NTA NEET Pattern',
    durationMin: 200,
    totalMarks: 720,
    questionsCount: 200,
    window: 'Tomorrow • 09:00 AM',
    status: 'UPCOMING' as const,
    cachedOffline: false,
    vaultUnlocked: false,
  },
  {
    id: 'ex-phys-03',
    title: 'Electrostatics & Magnetism Diagnostic',
    pattern: 'Sectional Test',
    durationMin: 60,
    totalMarks: 100,
    questionsCount: 25,
    window: 'Completed • 29 Nov',
    status: 'COMPLETED' as const,
    cachedOffline: true,
    vaultUnlocked: true,
    score: '84 / 100',
    percentile: '97.4%',
  },
];

export const MOCK_QUESTIONS = [
  {
    id: 'Q1',
    section: 'Physics',
    type: 'MCQ_SINGLE',
    marks: '+4 / -1',
    prompt:
      'A uniform conducting ring of radius R carries a steady current I. What is the magnetic field at a point on its axis at distance x = √3 R from the center?',
    hasDiagram: true,
    diagramLabel: 'Axis Ring Diagram (WebP 18 KB • Raw PNG 640 KB)',
    options: [
      { id: 'A', text: 'μ₀I / (16R)' },
      { id: 'B', text: 'μ₀I / (8R)' },
      { id: 'C', text: 'μ₀I / (4R)' },
      { id: 'D', text: 'μ₀I / (32R)' },
    ],
    correct: 'A',
  },
  {
    id: 'Q2',
    section: 'Physics',
    type: 'NUMERICAL',
    marks: '+4 / 0',
    prompt:
      'A particle is projected vertically upward with speed 40 m/s. Find the distance (in meters) travelled during the 5th second of its motion. (Take g = 10 m/s²)',
    hasDiagram: false,
    options: [],
    correct: '5',
  },
  {
    id: 'Q3',
    section: 'Chemistry',
    type: 'MCQ_SINGLE',
    marks: '+4 / -1',
    prompt:
      'Which of the following complexes exhibits geometrical isomerism as well as optical isomerism?',
    hasDiagram: false,
    options: [
      { id: 'A', text: '[Co(en)₂Cl₂]⁺' },
      { id: 'B', text: '[Pt(NH₃)₂Cl₂]' },
      { id: 'C', text: '[Co(NH₃)₄Cl₂]⁺' },
      { id: 'D', text: '[Ni(CO)₄]' },
    ],
    correct: 'A',
  },
  {
    id: 'Q4',
    section: 'Mathematics',
    type: 'MCQ_MULTI',
    marks: '+4 / -2',
    prompt:
      'Let f(x) = x³ - 3x + 1. Select all intervals where f(x) is strictly increasing.',
    hasDiagram: true,
    diagramLabel: 'Cubic Curve Sketch (WebP 14 KB • Raw PNG 490 KB)',
    options: [
      { id: 'A', text: '(-∞, -1)' },
      { id: 'B', text: '(-1, 1)' },
      { id: 'C', text: '(1, ∞)' },
      { id: 'D', text: '(-2, 2)' },
    ],
    correct: 'A, C',
  },
];

export const MOCK_TEACHER_CAPTURES = [
  {
    id: 'CAP-101',
    title: 'q001_physics_electrostatics',
    type: 'MCQ_SINGLE',
    webpSize: '18 KB',
    rawSize: '640 KB',
    keyEncrypted: true,
    status: 'Uploaded & Tmp Wiped',
  },
  {
    id: 'CAP-102',
    title: 'q002_physics_kinematics',
    type: 'NUMERICAL',
    webpSize: '12 KB',
    rawSize: '410 KB',
    keyEncrypted: true,
    status: 'Uploaded & Tmp Wiped',
  },
  {
    id: 'CAP-103',
    title: 'q003_chem_coordination',
    type: 'MCQ_SINGLE',
    webpSize: '21 KB',
    rawSize: '720 KB',
    keyEncrypted: true,
    status: 'Pending Type + Key Gate',
  },
];

export const MOCK_USERS = [
  { name: 'Dr. Ananya Sharma', role: 'FACULTY', batch: 'Physics • JEE Dropper', status: 'Vault Active' },
  { name: 'Prof. Rajesh Verma', role: 'FACULTY', batch: 'Chemistry • NEET Batch A', status: 'Vault Active' },
  { name: 'Aarav Kulkarni', role: 'STUDENT', batch: 'JEE 2026 Alpha', status: 'Exam Live' },
  { name: 'Diya Nair', role: 'STUDENT', batch: 'NEET 2026 Omega', status: 'Offline Synced' },
  { name: 'Vikram Mehta', role: 'ORG_ADMIN', batch: 'Kota Center #1', status: 'Super Key Set' },
];
