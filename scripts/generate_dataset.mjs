import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const CLEAN_DIR = path.join(ROOT, 'data', 'processed');
const EXCEL_DIR = path.join(ROOT, 'excel');
const DASHBOARD_DIR = path.join(ROOT, 'dashboard');
const DB_PATH = path.join(ROOT, 'data', 'healthcare.db');

for (const dir of [RAW_DIR, CLEAN_DIR, EXCEL_DIR, DASHBOARD_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// Deterministic PRNG (Mulberry32) so output is 100% reproducible
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20250419);

const rand = (min, max) => min + rng() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

function pickWeighted(items) {
  const total = items.reduce((s, item) => s + item.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

function randNormal(mean, sd) {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * sd;
}

const START_DATE = new Date('2024-01-01T00:00:00Z');
const END_DATE = new Date('2025-12-31T00:00:00Z');
const TOTAL_DAYS = Math.round((END_DATE - START_DATE) / 86400000) + 1; // 731 days

function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function fmtDate(date) {
  return date.toISOString().slice(0, 10);
}

function fmtDateTime(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

function writeCsv(filePath, headers, rows) {
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => csvEscape(row[h])).join(','));
  }
  fs.writeFileSync(filePath, lines.join('\n') + '\n', 'utf8');
}

// ============================================================================
// 1. DEPARTMENTS (52 total staffed beds -> realistic 74%-90% occupancy)
// ============================================================================
const departments = [
  {
    department_id: 'DEPT-01',
    department_name: 'General Medicine',
    floor_number: 2,
    bed_capacity: 12,
    sla_wait_minutes: 35,
    avg_daily_cost: 780,
    head_of_department: 'Dr. Priya Nair',
    target_admissions: 1420,
    los_mean: 4.5,
    los_sd: 1.8,
    los_min: 1,
    los_max: 14,
    wait_mean: 33,
    wait_sd: 12,
    winter_boost: 1.28,
    readmit_base: 0.088,
    age_min: 19,
    age_max: 86,
    female_prob: 0.51,
  },
  {
    department_id: 'DEPT-02',
    department_name: 'Emergency',
    floor_number: 1,
    bed_capacity: 9,
    sla_wait_minutes: 25,
    avg_daily_cost: 1150,
    head_of_department: 'Dr. Marcus Vance',
    target_admissions: 1580,
    los_mean: 3.1,
    los_sd: 1.5,
    los_min: 1,
    los_max: 10,
    wait_mean: 39,
    wait_sd: 16,
    winter_boost: 1.22,
    readmit_base: 0.105,
    age_min: 12,
    age_max: 88,
    female_prob: 0.48,
  },
  {
    department_id: 'DEPT-03',
    department_name: 'Cardiology',
    floor_number: 3,
    bed_capacity: 9,
    sla_wait_minutes: 30,
    avg_daily_cost: 1420,
    head_of_department: 'Dr. Rajesh Kulkarni',
    target_admissions: 860,
    los_mean: 5.5,
    los_sd: 2.0,
    los_min: 2,
    los_max: 16,
    wait_mean: 31,
    wait_sd: 11,
    winter_boost: 1.15,
    readmit_base: 0.145,
    age_min: 38,
    age_max: 89,
    female_prob: 0.44,
  },
  {
    department_id: 'DEPT-04',
    department_name: 'Orthopedics',
    floor_number: 4,
    bed_capacity: 7,
    sla_wait_minutes: 40,
    avg_daily_cost: 1260,
    head_of_department: 'Dr. Hannah Brooks',
    target_admissions: 730,
    los_mean: 5.2,
    los_sd: 1.9,
    los_min: 2,
    los_max: 15,
    wait_mean: 42,
    wait_sd: 14,
    winter_boost: 1.06,
    readmit_base: 0.062,
    age_min: 18,
    age_max: 82,
    female_prob: 0.47,
  },
  {
    department_id: 'DEPT-05',
    department_name: 'Pediatrics',
    floor_number: 2,
    bed_capacity: 5,
    sla_wait_minutes: 25,
    avg_daily_cost: 840,
    head_of_department: 'Dr. Sofia Mendoza',
    target_admissions: 760,
    los_mean: 3.5,
    los_sd: 1.3,
    los_min: 1,
    los_max: 9,
    wait_mean: 22,
    wait_sd: 9,
    winter_boost: 1.35,
    readmit_base: 0.048,
    age_min: 1,
    age_max: 17,
    female_prob: 0.49,
  },
  {
    department_id: 'DEPT-06',
    department_name: 'Neurology',
    floor_number: 5,
    bed_capacity: 6,
    sla_wait_minutes: 35,
    avg_daily_cost: 1490,
    head_of_department: 'Dr. David Chen',
    target_admissions: 510,
    los_mean: 5.8,
    los_sd: 2.1,
    los_min: 2,
    los_max: 18,
    wait_mean: 36,
    wait_sd: 13,
    winter_boost: 1.08,
    readmit_base: 0.125,
    age_min: 28,
    age_max: 86,
    female_prob: 0.50,
  },
  {
    department_id: 'DEPT-07',
    department_name: 'Oncology',
    floor_number: 5,
    bed_capacity: 5,
    sla_wait_minutes: 30,
    avg_daily_cost: 1680,
    head_of_department: 'Dr. Ananya Sharma',
    target_admissions: 420,
    los_mean: 5.4,
    los_sd: 2.0,
    los_min: 2,
    los_max: 16,
    wait_mean: 26,
    wait_sd: 10,
    winter_boost: 1.03,
    readmit_base: 0.168,
    age_min: 30,
    age_max: 84,
    female_prob: 0.53,
  },
  {
    department_id: 'DEPT-08',
    department_name: 'Maternity',
    floor_number: 3,
    bed_capacity: 4,
    sla_wait_minutes: 20,
    avg_daily_cost: 960,
    head_of_department: 'Dr. Claire Bennett',
    target_admissions: 720,
    los_mean: 2.9,
    los_sd: 0.9,
    los_min: 1,
    los_max: 6,
    wait_mean: 16,
    wait_sd: 6,
    winter_boost: 1.02,
    readmit_base: 0.030,
    age_min: 20,
    age_max: 43,
    female_prob: 1.0,
  },
];

// ============================================================================
// 2. DOCTORS (40 doctors, 5 per department)
// ============================================================================
const doctorFirstNames = [
  'Aarav', 'Mei', 'Daniel', 'Priya', 'Lucas', 'Amara', 'Noah', 'Kavya', 'Ethan', 'Elena',
  'Rohan', 'Grace', 'Omar', 'Nadia', 'Liam', 'Sneha', 'Julian', 'Maya', 'Victor', 'Zara',
  'Siddharth', 'Olivia', 'Gabriel', 'Tessa', 'Arjun', 'Layla', 'Samuel', 'Chloe', 'Nikhil', 'Iris',
  'Benjamin', 'Rhea', 'Caleb', 'Diya', 'Isaac', 'Nora', 'Karan', 'Sofia', 'Mateo', 'Hannah',
];
const doctorLastNames = [
  'Patel', 'Nguyen', 'Carter', 'Nair', 'Morales', 'Okafor', 'Bennett', 'Iyer', 'Kim', 'Rostova',
  'Sharma', 'Hughes', 'Al-Mansoor', 'Farooq', 'Wright', 'Menon', 'Hayes', 'Desai', 'Lopez', 'Khan',
  'Verma', 'Collins', 'Rivera', 'Park', 'Reddy', 'Haddad', 'Foster', 'Lin', 'Joshi', 'Grant',
  'Miller', 'Kapoor', 'Torres', 'Bose', 'Reed', 'Sato', 'Malhotra', 'Silva', 'Cruz', 'Brooks',
];

const specialtiesByDept = {
  'DEPT-01': ['Internal Medicine', 'Hospitalist', 'Infectious Disease', 'Geriatric Medicine', 'Pulmonary Care'],
  'DEPT-02': ['Emergency Medicine', 'Trauma Care', 'Acute Stabilization', 'Critical Care EM', 'Toxicology'],
  'DEPT-03': ['Interventional Cardiology', 'Heart Failure', 'Electrophysiology', 'Preventive Cardiology', 'Cardiac ICU'],
  'DEPT-04': ['Joint Replacement', 'Spine Surgery', 'Sports Medicine', 'Trauma Orthopedics', 'Hand & Upper Limb'],
  'DEPT-05': ['General Pediatrics', 'Pediatric Pulmonology', 'Neonatal Care', 'Pediatric Infectious Disease', 'Adolescent Medicine'],
  'DEPT-06': ['Stroke & Cerebrovascular', 'Epilepsy', 'Movement Disorders', 'Neurocritical Care', 'Clinical Neurology'],
  'DEPT-07': ['Medical Oncology', 'Hematology', 'Radiation Oncology', 'Surgical Oncology', 'Palliative Oncology'],
  'DEPT-08': ['Obstetrics', 'Maternal-Fetal Medicine', 'High-Risk Pregnancy', 'Gynecologic Surgery', 'Perinatal Care'],
};

const doctors = [];
const usedDoctorNames = new Set(departments.map((d) => d.head_of_department));
let docIdx = 0;
for (const dept of departments) {
  const specs = specialtiesByDept[dept.department_id];
  for (let i = 0; i < 5; i++) {
    const id = `DOC-${String(docIdx + 1).padStart(3, '0')}`;
    let fullName = dept.head_of_department;
    if (i > 0) {
      let attempt = 0;
      do {
        const f = doctorFirstNames[(docIdx + attempt) % doctorFirstNames.length];
        const l = doctorLastNames[(docIdx + attempt * 3) % doctorLastNames.length];
        fullName = `Dr. ${f} ${l}`;
        attempt++;
      } while (usedDoctorNames.has(fullName));
      usedDoctorNames.add(fullName);
    }
    doctors.push({
      doctor_id: id,
      doctor_name: fullName,
      department_id: dept.department_id,
      specialty: specs[i],
      years_experience: i === 0 ? randInt(14, 24) : randInt(4, 18),
      shift: pick(['Day', 'Day', 'Evening', 'Night']),
    });
    docIdx++;
  }
}

// ============================================================================
// 3. PATIENTS (2,500 unique patients)
// ============================================================================
const firstMale = [
  'James', 'John', 'Robert', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Charles',
  'Arjun', 'Rohan', 'Aditya', 'Vikram', 'Rahul', 'Kabir', 'Karan', 'Mateo', 'Diego', 'Noah',
  'Liam', 'Lucas', 'Henry', 'Owen', 'Caleb', 'Nathan', 'Ryan', 'Aaron', 'Omar', 'Tariq',
];
const firstFemale = [
  'Mary', 'Patricia', 'Jennifer', 'Linda', 'Elizabeth', 'Barbara', 'Susan', 'Jessica', 'Sarah', 'Karen',
  'Ananya', 'Priya', 'Meera', 'Kavya', 'Neha', 'Isha', 'Riya', 'Sofia', 'Camila', 'Emma',
  'Olivia', 'Ava', 'Mia', 'Harper', 'Evelyn', 'Amelia', 'Chloe', 'Grace', 'Layla', 'Nadia',
];
const lastNames = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez',
  'Patel', 'Sharma', 'Gupta', 'Reddy', 'Nair', 'Singh', 'Verma', 'Mehta', 'Kulkarni', 'Iyer',
  'Anderson', 'Taylor', 'Thomas', 'Hernandez', 'Moore', 'Martin', 'Jackson', 'Thompson', 'White', 'Lopez',
  'Lee', 'Gonzalez', 'Harris', 'Clark', 'Lewis', 'Robinson', 'Walker', 'Perez', 'Hall', 'Young',
];
const cities = [
  { city: 'Austin', state: 'TX' },
  { city: 'Dallas', state: 'TX' },
  { city: 'Houston', state: 'TX' },
  { city: 'San Antonio', state: 'TX' },
  { city: 'Round Rock', state: 'TX' },
  { city: 'Plano', state: 'TX' },
  { city: 'Irving', state: 'TX' },
  { city: 'Cedar Park', state: 'TX' },
];
const bloodGroups = [
  { value: 'O+', weight: 37 },
  { value: 'A+', weight: 33 },
  { value: 'B+', weight: 10 },
  { value: 'O-', weight: 6 },
  { value: 'A-', weight: 6 },
  { value: 'AB+', weight: 4 },
  { value: 'B-', weight: 3 },
  { value: 'AB-', weight: 1 },
];
const insuranceTypes = [
  { value: 'Private Insurance', weight: 38 },
  { value: 'Medicare', weight: 26 },
  { value: 'Medicaid', weight: 16 },
  { value: 'Corporate Plan', weight: 13 },
  { value: 'Self-Pay', weight: 7 },
];

const patients = [];
const patientsById = new Map();
const usedPatientDept = new Set();

function makePatient(idNum, genderOpt, ageOpt) {
  const id = `PAT-${String(idNum).padStart(5, '0')}`;
  const gender = genderOpt || (rng() < 0.51 ? 'Female' : 'Male');
  const fName = gender === 'Female' ? pick(firstFemale) : pick(firstMale);
  const lName = pick(lastNames);
  const age = ageOpt ?? randInt(1, 88);
  const loc = pick(cities);
  let ins = pickWeighted(insuranceTypes);
  if (age >= 65 && rng() < 0.72) ins = 'Medicare';
  if (age < 18 && ins === 'Medicare') ins = rng() < 0.55 ? 'Private Insurance' : 'Medicaid';
  const chronicProb = age >= 65 ? 0.62 : age >= 45 ? 0.36 : age >= 25 ? 0.14 : 0.05;
  const p = {
    patient_id: id,
    patient_name: `${fName} ${lName}`,
    age,
    gender,
    blood_group: pickWeighted(bloodGroups),
    city: loc.city,
    state: loc.state,
    insurance_type: ins,
    chronic_condition: rng() < chronicProb ? 'Yes' : 'No',
  };
  patients.push(p);
  patientsById.set(id, p);
  return p;
}

// Create balanced demographic cohorts across 4,200 patients
for (let i = 1; i <= 4200; i++) {
  if (i <= 480) {
    makePatient(i, rng() < 0.49 ? 'Female' : 'Male', randInt(1, 17));
  } else if (i <= 940) {
    makePatient(i, 'Female', randInt(21, 42));
  } else if (i <= 2400) {
    makePatient(i, rng() < 0.5 ? 'Female' : 'Male', randInt(18, 54));
  } else {
    makePatient(i, rng() < 0.48 ? 'Female' : 'Male', randInt(55, 89));
  }
}

const patientsByDeptEligible = new Map();
for (const dept of departments) {
  patientsByDeptEligible.set(
    dept.department_id,
    patients.filter((p) => {
      if (p.age < dept.age_min || p.age > dept.age_max) return false;
      if (dept.department_id === 'DEPT-08' && p.gender !== 'Female') return false;
      return true;
    }),
  );
}

// ============================================================================
// 4. DIAGNOSES, TREATMENTS, ADMISSION TYPES, OUTCOMES
// ============================================================================
const diagnosesByDept = {
  'DEPT-01': ['Pneumonia', 'Hypertension Crisis', 'Diabetes Complications', 'Urinary Tract Infection', 'Gastroenteritis', 'COPD Exacerbation'],
  'DEPT-02': ['Acute Trauma', 'Chest Pain Evaluation', 'Severe Dehydration', 'Respiratory Distress', 'Anaphylaxis', 'Acute Abdominal Pain'],
  'DEPT-03': ['Coronary Artery Disease', 'Congestive Heart Failure', 'Atrial Fibrillation', 'Acute Myocardial Infarction', 'Cardiac Arrhythmia'],
  'DEPT-04': ['Hip Fracture', 'Knee Osteoarthritis', 'Lumbar Disc Herniation', 'ACL Tear', 'Shoulder Dislocation'],
  'DEPT-05': ['Pediatric Asthma', 'Acute Bronchiolitis', 'Febrile Seizure', 'Viral Gastroenteritis', 'Ear Infection Complications'],
  'DEPT-06': ['Ischemic Stroke', 'Epilepsy / Seizure', 'Migraine Status', 'Parkinson Progression', 'Peripheral Neuropathy'],
  'DEPT-07': ['Breast Cancer Care', 'Lung Carcinoma', 'Colorectal Cancer', 'Lymphoma Treatment', 'Leukemia Management'],
  'DEPT-08': ['Normal Delivery', 'Cesarean Section', 'Pre-Eclampsia Monitoring', 'Gestational Diabetes Care', 'Preterm Labor'],
};

const treatmentByDept = {
  'DEPT-01': ['Medication Management', 'Observation & Monitoring', 'IV Therapy & Fluids', 'Diagnostic Workup'],
  'DEPT-02': ['Critical Care Stabilization', 'Emergency Procedure', 'Observation & Monitoring', 'Diagnostic Workup'],
  'DEPT-03': ['Cardiac Catheterization', 'Medication Management', 'Angioplasty / Stent', 'Telemetry Monitoring'],
  'DEPT-04': ['Surgical Procedure', 'Physical Therapy', 'Fracture Fixation', 'Joint Replacement'],
  'DEPT-05': ['Medication Management', 'Respiratory Therapy', 'IV Therapy & Fluids', 'Observation & Monitoring'],
  'DEPT-06': ['Diagnostic Workup', 'Medication Management', 'Neuro Rehabilitation', 'Thrombolytic Therapy'],
  'DEPT-07': ['Chemotherapy / Infusion', 'Radiation Therapy', 'Surgical Procedure', 'Palliative Care'],
  'DEPT-08': ['Obstetric Care', 'Cesarean Procedure', 'Maternal Monitoring', 'Postnatal Recovery'],
};

const admissionTypesByDept = {
  'DEPT-01': [{ value: 'Emergency', weight: 42 }, { value: 'Elective', weight: 28 }, { value: 'Urgent', weight: 22 }, { value: 'Transfer', weight: 8 }],
  'DEPT-02': [{ value: 'Emergency', weight: 88 }, { value: 'Urgent', weight: 10 }, { value: 'Transfer', weight: 2 }],
  'DEPT-03': [{ value: 'Emergency', weight: 38 }, { value: 'Urgent', weight: 26 }, { value: 'Elective', weight: 26 }, { value: 'Transfer', weight: 10 }],
  'DEPT-04': [{ value: 'Elective', weight: 58 }, { value: 'Emergency', weight: 22 }, { value: 'Urgent', weight: 16 }, { value: 'Transfer', weight: 4 }],
  'DEPT-05': [{ value: 'Emergency', weight: 46 }, { value: 'Urgent', weight: 32 }, { value: 'Elective', weight: 18 }, { value: 'Transfer', weight: 4 }],
  'DEPT-06': [{ value: 'Emergency', weight: 44 }, { value: 'Transfer', weight: 20 }, { value: 'Urgent', weight: 22 }, { value: 'Elective', weight: 14 }],
  'DEPT-07': [{ value: 'Elective', weight: 62 }, { value: 'Urgent', weight: 24 }, { value: 'Emergency', weight: 10 }, { value: 'Transfer', weight: 4 }],
  'DEPT-08': [{ value: 'Urgent', weight: 45 }, { value: 'Elective', weight: 34 }, { value: 'Emergency', weight: 21 }],
};

// Build seasonal date picker for a department
function pickAdmissionDate(dept) {
  const weights = [];
  for (let i = 0; i < TOTAL_DAYS; i++) {
    const d = addDays(START_DATE, i);
    const m = d.getUTCMonth(); // 0..11
    const dow = d.getUTCDay(); // 0=Sun..6=Sat
    let w = 1.0;
    // Subtle YoY growth (+6% in 2025)
    if (d.getUTCFullYear() === 2025) w *= 1.06;
    // Winter surge in Nov, Dec, Jan, Feb
    if (m === 0 || m === 1 || m === 10 || m === 11) w *= dept.winter_boost;
    // Mild summer dip for elective departments
    if ((m === 6 || m === 7) && dept.department_id === 'DEPT-05') w *= 0.85;
    // Weekend boost for Emergency, slight dip for Elective-heavy depts
    if (dow === 0 || dow === 6) {
      w *= dept.department_id === 'DEPT-02' ? 1.24 : dept.department_id === 'DEPT-04' || dept.department_id === 'DEPT-07' ? 0.68 : 0.90;
    }
    weights.push(w);
  }
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return addDays(START_DATE, i);
  }
  return END_DATE;
}

// Track admissions per patient so we can accurately compute 30-day readmissions
const rawGeneratedAdmissions = [];
const doctorsByDept = new Map();
for (const d of departments) {
  doctorsByDept.set(d.department_id, doctors.filter((doc) => doc.department_id === d.department_id));
}

function buildAdmissionRecord(dept, patient, admitDate, isPlannedReadmit = false, prevDiagnosis = null) {
  const dow = admitDate.getUTCDay();
  const isWeekend = dow === 0 || dow === 6;
  const month = admitDate.getUTCMonth();
  const isWinter = month === 0 || month === 1 || month === 10 || month === 11;

  const admitType = isPlannedReadmit
    ? pickWeighted([{ value: 'Emergency', weight: 52 }, { value: 'Urgent', weight: 32 }, { value: 'Elective', weight: 16 }])
    : pickWeighted(admissionTypesByDept[dept.department_id]);

  // Severity correlates with age, chronic status, and admission type
  const sevScore =
    (patient.age >= 65 ? 1.1 : patient.age >= 45 ? 0.45 : 0) +
    (patient.chronic_condition === 'Yes' ? 0.8 : 0) +
    (admitType === 'Emergency' || admitType === 'Transfer' ? 0.65 : 0) +
    (isPlannedReadmit ? 0.55 : 0) +
    rng() * 1.4;
  const severity = sevScore >= 2.75 ? 'Critical' : sevScore >= 1.9 ? 'High' : sevScore >= 1.05 ? 'Moderate' : 'Low';

  const severityLosMult = severity === 'Critical' ? 1.38 : severity === 'High' ? 1.15 : severity === 'Low' ? 0.82 : 1.0;
  let los = Math.round(randNormal(dept.los_mean * severityLosMult, dept.los_sd));
  los = clamp(los, dept.los_min, dept.los_max);

  const dischargeDate = addDays(admitDate, los);

  // Waiting time correlates with admission type, winter surge, weekend, dept baseline
  let waitMult = 1.0;
  if (isWinter) waitMult *= 1.14;
  if (isWeekend && dept.department_id === 'DEPT-02') waitMult *= 1.22;
  if (admitType === 'Emergency') waitMult *= dept.department_id === 'DEPT-02' ? 1.12 : 0.92;
  if (admitType === 'Elective') waitMult *= 0.85;
  if (severity === 'Critical') waitMult *= 0.55; // triage priority!
  let waitMin = Math.round(randNormal(dept.wait_mean * waitMult, dept.wait_sd));
  waitMin = clamp(waitMin, 5, 118);

  const diagnosis = prevDiagnosis && rng() < 0.72 ? prevDiagnosis : pick(diagnosesByDept[dept.department_id]);
  const treatment = pick(treatmentByDept[dept.department_id]);
  const doctor = pick(doctorsByDept.get(dept.department_id));

  // Total bill = daily rate * LOS * severity factor * slight noise
  const sevCostMult = severity === 'Critical' ? 1.48 : severity === 'High' ? 1.18 : severity === 'Low' ? 0.86 : 1.0;
  const procAddon = treatment.includes('Surgical') || treatment.includes('Replacement') || treatment.includes('Catheterization') || treatment.includes('Stent')
    ? rand(2800, 7400)
    : treatment.includes('Chemotherapy') || treatment.includes('Cesarean')
      ? rand(1800, 4200)
      : rand(250, 950);
  const totalCost = Math.round((dept.avg_daily_cost * los * sevCostMult + procAddon) * rand(0.92, 1.09));

  // Outcome
  const mortalityRisk =
    dept.department_id === 'DEPT-08' || dept.department_id === 'DEPT-05'
      ? 0.002
      : severity === 'Critical' && patient.age >= 68
        ? 0.055
        : severity === 'Critical'
          ? 0.025
          : severity === 'High'
            ? 0.011
            : 0.002;
  let outcome;
  const rOut = rng();
  if (rOut < mortalityRisk) {
    outcome = 'Deceased';
  } else if (rOut < mortalityRisk + 0.032) {
    outcome = 'AMA';
  } else if (rOut < mortalityRisk + 0.095) {
    outcome = 'Transferred';
  } else if (rOut < mortalityRisk + 0.34) {
    outcome = 'Improved';
  } else {
    outcome = 'Recovered';
  }

  // Insurance satisfaction score (1.0 - 5.0), inversely related to wait time
  const baseSat = 4.65 - (waitMin / dept.sla_wait_minutes) * 0.65 - (outcome === 'AMA' ? 0.8 : 0);
  const satisfaction = Number(clamp(randNormal(baseSat, 0.42), 1.4, 5.0).toFixed(1));

  // Keep realistic admit hours
  const admitHour = dept.department_id === 'DEPT-02' ? randInt(0, 23) : admitType === 'Elective' ? randInt(7, 15) : randInt(6, 22);
  const admitMin = randInt(0, 59);
  const admitTs = new Date(Date.UTC(admitDate.getUTCFullYear(), admitDate.getUTCMonth(), admitDate.getUTCDate(), admitHour, admitMin, 0));

  return {
    patient_id: patient.patient_id,
    department_id: dept.department_id,
    doctor_id: doctor.doctor_id,
    admission_date: fmtDate(admitDate),
    admission_timestamp: fmtDateTime(admitTs),
    discharge_date: fmtDate(dischargeDate),
    admission_type: admitType,
    severity_level: severity,
    diagnosis,
    treatment_category: treatment,
    waiting_time_minutes: waitMin,
    length_of_stay_days: los,
    total_cost_usd: totalCost,
    insurance_type: patient.insurance_type,
    discharge_outcome: outcome,
    patient_satisfaction: satisfaction,
    _admitObj: admitDate,
    _dischargeObj: dischargeDate,
  };
}

// First generate primary admissions (~88% of target so readmission events push us right to target)
for (const dept of departments) {
  const pool = patientsByDeptEligible.get(dept.department_id);
  const primaryCount = Math.round(dept.target_admissions / (1 + dept.readmit_base * 0.88));
  for (let i = 0; i < primaryCount; i++) {
    const patient = pick(pool);
    const admitDate = pickAdmissionDate(dept);
    const rec = buildAdmissionRecord(dept, patient, admitDate, false, null);
    rawGeneratedAdmissions.push(rec);
    usedPatientDept.add(`${patient.patient_id}|${dept.department_id}`);

    // Decide if this encounter triggers a genuine 30-day readmission
    if (rec.discharge_outcome !== 'Deceased' && rec.discharge_outcome !== 'Transferred') {
      let readmitProb = dept.readmit_base;
      if (patient.age >= 65) readmitProb *= 1.32;
      if (patient.chronic_condition === 'Yes') readmitProb *= 1.28;
      if (rec.severity_level === 'Critical') readmitProb *= 1.25;
      else if (rec.severity_level === 'High') readmitProb *= 1.12;
      if (rec.discharge_outcome === 'AMA') readmitProb *= 1.55;
      if (rng() < Math.min(readmitProb, 0.52)) {
        const gapDays = randInt(3, 28);
        const readmitDate = addDays(rec._dischargeObj, gapDays);
        if (readmitDate <= END_DATE) {
          const reRec = buildAdmissionRecord(dept, patient, readmitDate, true, rec.diagnosis);
          rawGeneratedAdmissions.push(reRec);
        }
      }
    }
  }
}

// Sort chronologically, remove exact accidental overlaps for the same patient
rawGeneratedAdmissions.sort((a, b) => a.admission_timestamp.localeCompare(b.admission_timestamp));

const cleanAdmissions = [];
const lastDischargeByPatient = new Map();
const deceasedPatients = new Set();
for (const rec of rawGeneratedAdmissions) {
  if (deceasedPatients.has(rec.patient_id)) {
    // A deceased patient cannot have a subsequent admission
    continue;
  }
  const prev = lastDischargeByPatient.get(rec.patient_id);
  if (prev && rec._admitObj <= prev._dischargeObj) {
    // Skip overlapping hospital stay for the exact same patient (realistic integrity!)
    continue;
  }
  const isReadmitted30d =
    prev && Math.round((rec._admitObj - prev._dischargeObj) / 86400000) <= 30 ? 1 : 0;
  const daysSincePrev = prev ? Math.round((rec._admitObj - prev._dischargeObj) / 86400000) : null;

  cleanAdmissions.push({
    admission_id: `ADM-${String(cleanAdmissions.length + 1).padStart(6, '0')}`,
    patient_id: rec.patient_id,
    department_id: rec.department_id,
    doctor_id: rec.doctor_id,
    admission_date: rec.admission_date,
    discharge_date: rec.discharge_date,
    admission_type: rec.admission_type,
    severity_level: rec.severity_level,
    diagnosis: rec.diagnosis,
    treatment_category: rec.treatment_category,
    waiting_time_minutes: rec.waiting_time_minutes,
    length_of_stay_days: rec.length_of_stay_days,
    total_cost_usd: rec.total_cost_usd,
    insurance_type: rec.insurance_type,
    discharge_outcome: rec.discharge_outcome,
    patient_satisfaction: rec.patient_satisfaction,
    days_since_last_discharge: daysSincePrev === null ? '' : daysSincePrev,
    readmitted_30d: isReadmitted30d,
    is_discharged_in_period: rec.discharge_date <= '2025-12-31' ? 1 : 0,
  });
  lastDischargeByPatient.set(rec.patient_id, rec);
  if (rec.discharge_outcome === 'Deceased') {
    deceasedPatients.add(rec.patient_id);
  }
}

// ============================================================================
// 5. WRITE CLEAN CSVs
// ============================================================================
const deptExportHeaders = ['department_id', 'department_name', 'floor_number', 'bed_capacity', 'sla_wait_minutes', 'avg_daily_cost', 'head_of_department'];
const doctorHeaders = ['doctor_id', 'doctor_name', 'department_id', 'specialty', 'years_experience', 'shift'];
const patientHeaders = ['patient_id', 'patient_name', 'age', 'gender', 'blood_group', 'city', 'state', 'insurance_type', 'chronic_condition'];
const admissionHeaders = [
  'admission_id', 'patient_id', 'department_id', 'doctor_id',
  'admission_date', 'discharge_date', 'admission_type', 'severity_level',
  'diagnosis', 'treatment_category', 'waiting_time_minutes', 'length_of_stay_days',
  'total_cost_usd', 'insurance_type', 'discharge_outcome', 'patient_satisfaction',
  'days_since_last_discharge', 'readmitted_30d', 'is_discharged_in_period',
];

writeCsv(path.join(CLEAN_DIR, 'departments.csv'), deptExportHeaders, departments);
writeCsv(path.join(CLEAN_DIR, 'doctors.csv'), doctorHeaders, doctors);
writeCsv(path.join(CLEAN_DIR, 'patients_clean.csv'), patientHeaders, patients);
writeCsv(path.join(CLEAN_DIR, 'admissions_clean.csv'), admissionHeaders, cleanAdmissions);

// ============================================================================
// 6. GENERATE MESSY RAW CSVs (so Python cleaning script has real defects to fix!)
// ============================================================================
const rawPatients = patients.map((p) => ({ ...p }));
for (let i = 0; i < 65; i++) {
  const idx = randInt(0, rawPatients.length - 1);
  if (i < 22) rawPatients[idx].insurance_type = ''; // missing insurance
  else if (i < 38) rawPatients[idx].patient_name = `  ${rawPatients[idx].patient_name.toLowerCase()} `; // whitespace + casing
  else if (i < 50) rawPatients[idx].gender = rawPatients[idx].gender === 'Female' ? 'f ' : 'MALE';
  else rawPatients[idx].city = rawPatients[idx].city.toUpperCase();
}
// Append 40 duplicate patient rows
for (let i = 0; i < 40; i++) {
  rawPatients.push({ ...pick(patients) });
}

const rawAdmissions = cleanAdmissions.map((a) => ({
  admission_id: a.admission_id,
  patient_id: a.patient_id,
  department_id: a.department_id,
  doctor_id: a.doctor_id,
  admission_date: a.admission_date,
  discharge_date: a.discharge_date,
  admission_type: a.admission_type,
  severity_level: a.severity_level,
  diagnosis: a.diagnosis,
  treatment_category: a.treatment_category,
  waiting_time_minutes: a.waiting_time_minutes,
  length_of_stay_days: a.length_of_stay_days,
  total_cost_usd: a.total_cost_usd,
  insurance_type: a.insurance_type,
  discharge_outcome: a.discharge_outcome,
  patient_satisfaction: a.patient_satisfaction,
}));

for (let i = 0; i < rawAdmissions.length; i++) {
  const r = rng();
  if (r < 0.014) rawAdmissions[i].waiting_time_minutes = ''; // missing wait time
  else if (r < 0.021) rawAdmissions[i].waiting_time_minutes = -randInt(2, 15); // invalid negative wait
  else if (r < 0.032) rawAdmissions[i].total_cost_usd = ''; // missing billing
  else if (r < 0.044) rawAdmissions[i].admission_type = ` ${rawAdmissions[i].admission_type.toLowerCase()} `;
  else if (r < 0.054) rawAdmissions[i].discharge_outcome = rawAdmissions[i].discharge_outcome.toUpperCase();
  else if (r < 0.062) rawAdmissions[i].patient_satisfaction = '';
}
// Inject 115 duplicate admission rows
for (let i = 0; i < 115; i++) {
  rawAdmissions.push({ ...rawAdmissions[randInt(0, cleanAdmissions.length - 1)] });
}

writeCsv(path.join(RAW_DIR, 'raw_departments.csv'), deptExportHeaders, departments);
writeCsv(path.join(RAW_DIR, 'raw_doctors.csv'), doctorHeaders, doctors);
writeCsv(path.join(RAW_DIR, 'raw_patients.csv'), patientHeaders, rawPatients);
writeCsv(path.join(RAW_DIR, 'raw_admissions.csv'), Object.keys(rawAdmissions[0]), rawAdmissions);

// ============================================================================
// 7. COMPUTE VERIFIED BED-DAYS & EXCEL SUMMARY CSVs
// ============================================================================
function overlapDays(startA, endA, startB, endB) {
  const s = startA > startB ? startA : startB;
  const e = endA < endB ? endA : endB;
  return e > s ? Math.round((e - s) / 86400000) : 0;
}

const deptMap = new Map(departments.map((d) => [d.department_id, d]));

const deptStats = departments.map((dept) => {
  const rows = cleanAdmissions.filter((a) => a.department_id === dept.department_id);
  const bedDays = rows.reduce((sum, a) => {
    return sum + overlapDays(
      new Date(a.admission_date + 'T00:00:00Z'),
      new Date(a.discharge_date + 'T00:00:00Z'),
      START_DATE,
      new Date('2026-01-01T00:00:00Z'),
    );
  }, 0);
  const capacityBedDays = dept.bed_capacity * TOTAL_DAYS;
  const avgWait = rows.reduce((s, a) => s + a.waiting_time_minutes, 0) / rows.length;
  const avgLos = rows.reduce((s, a) => s + a.length_of_stay_days, 0) / rows.length;
  const readmits = rows.reduce((s, a) => s + a.readmitted_30d, 0);
  const slaMet = rows.filter((a) => a.waiting_time_minutes <= dept.sla_wait_minutes).length;
  const revenue = rows.reduce((s, a) => s + a.total_cost_usd, 0);
  const avgSat = rows.reduce((s, a) => s + a.patient_satisfaction, 0) / rows.length;
  return {
    department_id: dept.department_id,
    department_name: dept.department_name,
    bed_capacity: dept.bed_capacity,
    sla_wait_minutes: dept.sla_wait_minutes,
    total_admissions: rows.length,
    total_discharges: rows.filter((a) => a.is_discharged_in_period === 1).length,
    patient_bed_days: bedDays,
    available_bed_days: capacityBedDays,
    bed_occupancy_pct: Number(((bedDays / capacityBedDays) * 100).toFixed(2)),
    avg_waiting_time_min: Number(avgWait.toFixed(1)),
    sla_compliance_pct: Number(((slaMet / rows.length) * 100).toFixed(1)),
    avg_length_of_stay_days: Number(avgLos.toFixed(2)),
    readmissions_30d: readmits,
    readmission_rate_pct: Number(((readmits / rows.length) * 100).toFixed(2)),
    avg_satisfaction: Number(avgSat.toFixed(2)),
    total_revenue_usd: revenue,
  };
});

writeCsv(path.join(EXCEL_DIR, 'department_kpi_summary.csv'), Object.keys(deptStats[0]), deptStats);

// Monthly trends CSV
const months = [];
for (let y = 2024; y <= 2025; y++) {
  for (let m = 1; m <= 12; m++) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    const mStart = new Date(Date.UTC(y, m - 1, 1));
    const mEnd = new Date(Date.UTC(y, m, 1));
    const daysInMonth = Math.round((mEnd - mStart) / 86400000);
    const admRows = cleanAdmissions.filter((a) => a.admission_date.startsWith(key));
    const disRows = cleanAdmissions.filter((a) => a.discharge_date.startsWith(key));
    const bedDays = cleanAdmissions.reduce((sum, a) => {
      return sum + overlapDays(
        new Date(a.admission_date + 'T00:00:00Z'),
        new Date(a.discharge_date + 'T00:00:00Z'),
        mStart,
        mEnd,
      );
    }, 0);
    const totalBeds = departments.reduce((s, d) => s + d.bed_capacity, 0);
    const availBedDays = totalBeds * daysInMonth;
    const readmits = admRows.reduce((s, a) => s + a.readmitted_30d, 0);
    months.push({
      month: key,
      admissions: admRows.length,
      discharges: disRows.length,
      net_flow: admRows.length - disRows.length,
      patient_bed_days: bedDays,
      bed_occupancy_pct: Number(((bedDays / availBedDays) * 100).toFixed(2)),
      avg_waiting_time_min: Number((admRows.reduce((s, a) => s + a.waiting_time_minutes, 0) / admRows.length).toFixed(1)),
      avg_los_days: Number((admRows.reduce((s, a) => s + a.length_of_stay_days, 0) / admRows.length).toFixed(2)),
      readmissions_30d: readmits,
      readmission_rate_pct: Number(((readmits / admRows.length) * 100).toFixed(2)),
      total_revenue_usd: admRows.reduce((s, a) => s + a.total_cost_usd, 0),
    });
  }
}
writeCsv(path.join(EXCEL_DIR, 'monthly_trends.csv'), Object.keys(months[0]), months);

// Age cohort x Department readmission matrix CSV
const ageGroups = [
  { label: '0-17 (Pediatric)', test: (age) => age <= 17 },
  { label: '18-39 (Young Adult)', test: (age) => age >= 18 && age <= 39 },
  { label: '40-59 (Middle Age)', test: (age) => age >= 40 && age <= 59 },
  { label: '60-74 (Senior)', test: (age) => age >= 60 && age <= 74 },
  { label: '75+ (Elderly)', test: (age) => age >= 75 },
];
const cohortRows = [];
for (const dept of departments) {
  for (const ag of ageGroups) {
    const matched = cleanAdmissions.filter((a) => {
      if (a.department_id !== dept.department_id) return false;
      const p = patientsById.get(a.patient_id);
      return ag.test(p.age);
    });
    if (matched.length === 0) continue;
    const readmits = matched.reduce((s, a) => s + a.readmitted_30d, 0);
    cohortRows.push({
      department_name: dept.department_name,
      age_group: ag.label,
      admissions: matched.length,
      readmissions_30d: readmits,
      readmission_rate_pct: Number(((readmits / matched.length) * 100).toFixed(2)),
      avg_los_days: Number((matched.reduce((s, a) => s + a.length_of_stay_days, 0) / matched.length).toFixed(2)),
      avg_cost_usd: Math.round(matched.reduce((s, a) => s + a.total_cost_usd, 0) / matched.length),
    });
  }
}
writeCsv(path.join(EXCEL_DIR, 'readmission_by_cohort.csv'), Object.keys(cohortRows[0]), cohortRows);

// ============================================================================
// 8. BUILD SQLITE DATABASE (data/healthcare.db)
// ============================================================================
if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);
const db = new DatabaseSync(DB_PATH);
const schemaSql = fs.readFileSync(path.join(ROOT, 'sql', '01_schema.sql'), 'utf8');
db.exec(schemaSql);

const insDept = db.prepare(`INSERT INTO departments VALUES (?, ?, ?, ?, ?, ?, ?)`);
const insDoc = db.prepare(`INSERT INTO doctors VALUES (?, ?, ?, ?, ?, ?)`);
const insPat = db.prepare(`INSERT INTO patients VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
const insAdm = db.prepare(`INSERT INTO admissions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

db.exec('BEGIN TRANSACTION');
for (const d of departments) {
  insDept.run(d.department_id, d.department_name, d.floor_number, d.bed_capacity, d.sla_wait_minutes, d.avg_daily_cost, d.head_of_department);
}
for (const doc of doctors) {
  insDoc.run(doc.doctor_id, doc.doctor_name, doc.department_id, doc.specialty, doc.years_experience, doc.shift);
}
for (const p of patients) {
  insPat.run(p.patient_id, p.patient_name, p.age, p.gender, p.blood_group, p.city, p.state, p.insurance_type, p.chronic_condition);
}
for (const a of cleanAdmissions) {
  insAdm.run(
    a.admission_id, a.patient_id, a.department_id, a.doctor_id,
    a.admission_date, a.discharge_date, a.admission_type, a.severity_level,
    a.diagnosis, a.treatment_category, a.waiting_time_minutes, a.length_of_stay_days,
    a.total_cost_usd, a.insurance_type, a.discharge_outcome, a.patient_satisfaction,
    a.days_since_last_discharge === '' ? null : a.days_since_last_discharge,
    a.readmitted_30d, a.is_discharged_in_period,
  );
}
db.exec('COMMIT');
db.close();

// ============================================================================
// 9. BUILD COMPACT DASHBOARD PAYLOAD (dashboard/data.js)
// ============================================================================
const docMap = new Map(doctors.map((d) => [d.doctor_id, d]));
const admitTypeList = ['Emergency', 'Elective', 'Urgent', 'Transfer'];
const severityList = ['Low', 'Moderate', 'High', 'Critical'];
const insuranceList = ['Private Insurance', 'Medicare', 'Medicaid', 'Corporate Plan', 'Self-Pay'];
const outcomeList = ['Recovered', 'Improved', 'Transferred', 'AMA', 'Deceased'];
const genderList = ['Female', 'Male'];
const treatmentList = [...new Set(cleanAdmissions.map((a) => a.treatment_category))].sort();
const diagnosisList = [...new Set(cleanAdmissions.map((a) => a.diagnosis))].sort();

const deptIndex = new Map(departments.map((d, i) => [d.department_id, i]));
const typeIndex = new Map(admitTypeList.map((v, i) => [v, i]));
const sevIndex = new Map(severityList.map((v, i) => [v, i]));
const insIndex = new Map(insuranceList.map((v, i) => [v, i]));
const outIndex = new Map(outcomeList.map((v, i) => [v, i]));
const genIndex = new Map(genderList.map((v, i) => [v, i]));
const trtIndex = new Map(treatmentList.map((v, i) => [v, i]));
const diagIndex = new Map(diagnosisList.map((v, i) => [v, i]));

// Compact row tuple for instant browser filtering across all ~6,800 records:
// [id, patId, patAge, genderIdx, chronicFlag, deptIdx, docName, admitDate, dischargeDate,
//  typeIdx, sevIdx, diagIdx, trtIdx, waitMin, losDays, costUsd, insIdx, outIdx, sat, readmit30d]
const compactRecords = cleanAdmissions.map((a) => {
  const p = patientsById.get(a.patient_id);
  const doc = docMap.get(a.doctor_id);
  return [
    a.admission_id,
    a.patient_id,
    p.age,
    genIndex.get(p.gender),
    p.chronic_condition === 'Yes' ? 1 : 0,
    deptIndex.get(a.department_id),
    doc.doctor_name,
    a.admission_date,
    a.discharge_date,
    typeIndex.get(a.admission_type),
    sevIndex.get(a.severity_level),
    diagIndex.get(a.diagnosis),
    trtIndex.get(a.treatment_category),
    a.waiting_time_minutes,
    a.length_of_stay_days,
    a.total_cost_usd,
    insIndex.get(a.insurance_type),
    outIndex.get(a.discharge_outcome),
    a.patient_satisfaction,
    a.readmitted_30d,
  ];
});

const payload = {
  meta: {
    title: 'MetroCare Regional Hospital — Analytics Dataset',
    generatedAt: '2026-01-15',
    dateRange: { start: '2024-01-01', end: '2025-12-31' },
    totalDays: TOTAL_DAYS,
    totalBeds: departments.reduce((s, d) => s + d.bed_capacity, 0),
    uniquePatients: patients.length,
    totalDoctors: doctors.length,
    rawAdmissionsRows: rawAdmissions.length,
    rawPatientsRows: rawPatients.length,
    cleanAdmissionsRows: cleanAdmissions.length,
  },
  departments: departments.map((d) => ({
    id: d.department_id,
    name: d.department_name,
    floor: d.floor_number,
    beds: d.bed_capacity,
    slaWait: d.sla_wait_minutes,
    dailyCost: d.avg_daily_cost,
    hod: d.head_of_department,
  })),
  lookups: {
    admissionTypes: admitTypeList,
    severities: severityList,
    insurances: insuranceList,
    outcomes: outcomeList,
    genders: genderList,
    treatments: treatmentList,
    diagnoses: diagnosisList,
  },
  records: compactRecords,
};

fs.writeFileSync(
  path.join(DASHBOARD_DIR, 'data.js'),
  `window.HEALTHCARE_DATA = ${JSON.stringify(payload)};\n`,
  'utf8',
);

// Print summary stats for documentation verification
const totalBedDays = deptStats.reduce((s, d) => s + d.patient_bed_days, 0);
const totalAvailBedDays = deptStats.reduce((s, d) => s + d.available_bed_days, 0);
const totalReadmits = cleanAdmissions.reduce((s, a) => s + a.readmitted_30d, 0);
const totalRevenue = cleanAdmissions.reduce((s, a) => s + a.total_cost_usd, 0);
const avgWaitAll = cleanAdmissions.reduce((s, a) => s + a.waiting_time_minutes, 0) / cleanAdmissions.length;
const avgLosAll = cleanAdmissions.reduce((s, a) => s + a.length_of_stay_days, 0) / cleanAdmissions.length;
const avgSatAll = cleanAdmissions.reduce((s, a) => s + a.patient_satisfaction, 0) / cleanAdmissions.length;
const totalSlaMet = deptStats.reduce((s, d) => s + Math.round((d.sla_compliance_pct / 100) * d.total_admissions), 0);

console.log('=== DATASET GENERATION SUMMARY ===');
console.log(`Clean Admissions: ${cleanAdmissions.length} (Raw: ${rawAdmissions.length})`);
console.log(`Unique Patients:  ${patients.length} (Raw: ${rawPatients.length})`);
console.log(`Departments:      ${departments.length} (${payload.meta.totalBeds} staffed beds)`);
console.log(`Doctors:          ${doctors.length}`);
console.log(`Discharges (in period): ${cleanAdmissions.filter((a) => a.is_discharged_in_period === 1).length}`);
console.log(`Avg Waiting Time: ${avgWaitAll.toFixed(1)} min (SLA met: ${((totalSlaMet / cleanAdmissions.length) * 100).toFixed(1)}%)`);
console.log(`Avg LOS:          ${avgLosAll.toFixed(2)} days`);
console.log(`Bed Occupancy:    ${((totalBedDays / totalAvailBedDays) * 100).toFixed(2)}% (${totalBedDays} / ${totalAvailBedDays} bed-days)`);
console.log(`30-Day Readmit:   ${((totalReadmits / cleanAdmissions.length) * 100).toFixed(2)}% (${totalReadmits} encounters)`);
console.log(`Avg Satisfaction: ${avgSatAll.toFixed(2)} / 5.0`);
console.log(`Total Revenue:    $${totalRevenue.toLocaleString('en-US')}`);
console.log('\n--- Department Breakdown ---');
for (const d of deptStats) {
  console.log(
    `${d.department_name.padEnd(18)} | Adm:${String(d.total_admissions).padStart(4)} | Occ:${String(d.bed_occupancy_pct).padStart(5)}% | Wait:${String(d.avg_waiting_time_min).padStart(4)}m (SLA ${d.sla_wait_minutes}m: ${String(d.sla_compliance_pct).padStart(4)}%) | Readmit:${String(d.readmission_rate_pct).padStart(5)}% | LOS:${d.avg_length_of_stay_days}d`,
  );
}
