import {
  getDefaultEnabledModules,
  type EditionScope,
  type EnabledModulesMap,
  type LevelFilter,
} from '@/data/moduleRegistry'
import { getDefaultErpTaxonomy, type ErpTaxonomyConfig } from '@/lib/erpTaxonomy'
import type { AssessmentComponentSchema, GradeScaleBand, GradingPluginId } from '@/lib/gradingEngine'
import type { PromotionPolicy } from '@/lib/promotionEngine'
import {
  getDefaultPoliciesForInstitution,
  type EnrollmentPolicy,
  type StudentIdPolicy,
} from '@/lib/studentLifecycle'

export type CurrencyCode = 'USD' | 'UGX' | 'KES' | 'GBP' | 'EUR' | 'NGN'
export type RadiusStyle = 'sharp' | 'balanced' | 'rounded'
export type ThemeMode = 'github-light' | 'github-dark-dimmed' | 'classic'
export type SessionType = '3 Terms' | '2 Semesters' | '4 Quarters'
export type InstitutionType =
  | 'international-k12'
  | 'early-childhood'
  | 'secondary-school'
  | 'primary-school'
  | 'university-college'
  | 'tvet-vocational'

export interface TerminologyMap {
  learnerSingular: string
  learnerPlural: string
  instructorSingular: string
  instructorPlural: string
  cohortSingular: string
  cohortPlural: string
  unitSingular: string
  unitPlural: string
  guardianLabel: string
  departmentLabel: string
}

export interface CustomFieldDefinition {
  id: string
  label: string
  entity: 'student' | 'applicant'
  fieldType: 'text' | 'select' | 'date'
  options?: string[]
  required: boolean
}

import type { PayrollRulesConfig } from '@/lib/payrollEngine'
import type { StaffAttendancePolicy } from '@/lib/staffAttendanceEngine'

export interface SchoolTenantConfig {
  id: string
  institutionType: InstitutionType
  editionScope: EditionScope
  activeLevelFilter: LevelFilter
  schoolName: string
  shortCode: string
  motto: string
  adminName: string
  adminRole: string
  logoUrl: string
  stampUrl?: string
  accentColor: string
  ctaColor: string
  radiusStyle: RadiusStyle
  currencyCode: CurrencyCode
  paymentMethods: string[]
  sessionType: SessionType
  currentSession: string
  classLevels: string[]
  caWeight: number
  passMark: number
  terminology: TerminologyMap
  gradingPluginId: GradingPluginId
  assessmentSchema: AssessmentComponentSchema[]
  customFields: CustomFieldDefinition[]
  admissionStages: string[]
  roleNames: string[]
  enabledModules: EnabledModulesMap
  rolesMatrix: Record<string, boolean>
  studentIdPolicy: StudentIdPolicy
  enrollmentPolicy: EnrollmentPolicy
  erpTaxonomy: ErpTaxonomyConfig
  customGradeBands?: GradeScaleBand[]
  promotionPolicy?: PromotionPolicy
  staffAttendancePolicy?: StaffAttendancePolicy
  payrollRules?: PayrollRulesConfig
}

export const CURRENCY_CONFIGS: Record<
  CurrencyCode,
  { symbol: string; rate: number; label: string }
> = {
  USD: { symbol: '$', rate: 1, label: 'USD ($) · US Dollar' },
  UGX: { symbol: 'UGX ', rate: 3700, label: 'UGX · Ugandan Shilling' },
  KES: { symbol: 'KSh ', rate: 130, label: 'KES · Kenyan Shilling' },
  GBP: { symbol: '£', rate: 0.8, label: 'GBP (£) · British Pound' },
  EUR: { symbol: '€', rate: 0.92, label: 'EUR (€) · Euro' },
  NGN: { symbol: '₦', rate: 1550, label: 'NGN (₦) · Nigerian Naira' },
}

export interface ThemeModeOption {
  id: ThemeMode
  name: string
  description: string
  isDark: boolean
  canvas: string
  surface: string
  border: string
  ink: string
  accent: string
  cta: string
  chrome: string
}

export const THEME_MODES: readonly ThemeModeOption[] = [
  {
    id: 'github-light',
    name: 'Daylight Crisp',
    description: 'Clean high-contrast light canvas with crisp borders and #0969DA accents.',
    isDark: false,
    canvas: '#f6f8fa',
    surface: '#ffffff',
    border: '#d0d7de',
    ink: '#1f2328',
    accent: '#0969da',
    cta: '#1f883d',
    chrome: '#f6f8fa',
  },
  {
    id: 'github-dark-dimmed',
    name: 'Midnight Dimmed',
    description: 'Low-glare slate-charcoal (#22272E) surfaces with soft #ADBAC7 ink and #539BF5 accents.',
    isDark: true,
    canvas: '#1c2128',
    surface: '#22272e',
    border: '#444c56',
    ink: '#adbac7',
    accent: '#539bf5',
    cta: '#347d39',
    chrome: '#1c2128',
  },
  {
    id: 'classic',
    name: 'Classic Navy',
    description: 'Original light workspace with deep navy (#0F2744) workbench chrome.',
    isDark: false,
    canvas: '#f5f6fa',
    surface: '#ffffff',
    border: '#e5e7eb',
    ink: '#111827',
    accent: '#4c4ae6',
    cta: '#1338be',
    chrome: '#0f2744',
  },
] as const

export const THEME_PRESETS = [
  { name: 'Azure Blue', accentColor: '#0969da', ctaColor: '#1f883d' },
  { name: 'Sky Dimmed', accentColor: '#539bf5', ctaColor: '#347d39' },
  { name: 'Indigo Royal', accentColor: '#4c4ae6', ctaColor: '#1338be' },
  { name: 'Emerald Forest', accentColor: '#059669', ctaColor: '#065f46' },
  { name: 'Ocean Teal', accentColor: '#0284c7', ctaColor: '#0369a1' },
  { name: 'Crimson Maroon', accentColor: '#be123c', ctaColor: '#881337' },
  { name: 'Amber Slate', accentColor: '#d97706', ctaColor: '#b45309' },
  { name: 'Violet Plum', accentColor: '#7c3aed', ctaColor: '#5b21b6' },
] as const

export const CLASS_LEVEL_PRESETS: { label: string; levels: string[] }[] = [
  { label: 'High School (Grade 10–12)', levels: ['Grade 10', 'Grade 11', 'Grade 12'] },
  { label: 'Secondary (S.1–S.6)', levels: ['S.1', 'S.2', 'S.3', 'S.4', 'S.5', 'S.6'] },
  { label: 'Primary (P.1–P.7)', levels: ['P.1', 'P.2', 'P.3', 'P.4', 'P.5', 'P.6', 'P.7'] },
  { label: 'University (Year 1–4)', levels: ['Year 1', 'Year 2', 'Year 3', 'Year 4'] },
  { label: 'TVET (Level 1–3)', levels: ['Level 1', 'Level 2', 'Level 3'] },
]

export const ALL_PAYMENT_METHODS = [
  'Mobile Money',
  'Bank Transfer',
  'Cash',
  'Card / Online Portal',
] as const

export const ATOMIC_CAPABILITIES = [
  { key: 'admissions:approve', label: 'Review & Approve Admissions' },
  { key: 'students:edit', label: 'Edit Learner Profiles & Status' },
  { key: 'grades:enter', label: 'Enter Assessment & Exam Marks' },
  { key: 'grades:moderate', label: 'Moderate & Publish Results' },
  { key: 'fees:collect', label: 'Record & Reconcile Fee Payments' },
  { key: 'medical:access', label: 'Access Health & Sickbay Logs' },
  { key: 'system:configure', label: 'Configure Modules & White-Label' },
] as const

export const DEFAULT_ROLES_MATRIX: Record<string, boolean> = {
  'Admin|admissions:approve': true,
  'Admin|students:edit': true,
  'Admin|grades:enter': true,
  'Admin|grades:moderate': true,
  'Admin|fees:collect': true,
  'Admin|medical:access': true,
  'Admin|system:configure': true,
  'Teacher|grades:enter': true,
  'Lecturer|grades:enter': true,
  'Director of Studies|grades:moderate': true,
  'Dean of Faculty|grades:moderate': true,
  'Registrar|admissions:approve': true,
  'Registrar|students:edit': true,
  'Bursar|fees:collect': true,
  'Finance Officer|fees:collect': true,
  'School Nurse|medical:access': true,
}

export interface InstitutionBlueprint {
  id: InstitutionType
  editionScope: EditionScope
  name: string
  tagline: string
  sessionType: SessionType
  classLevels: string[]
  terminology: TerminologyMap
  gradingPluginId: GradingPluginId
  assessmentSchema: AssessmentComponentSchema[]
  passMark: number
  admissionStages: string[]
  roleNames: string[]
  customFields: CustomFieldDefinition[]
  enabledModules: EnabledModulesMap
}

export const INSTITUTION_BLUEPRINTS: InstitutionBlueprint[] = [
  {
    id: 'international-k12',
    editionScope: 'institution_suite',
    name: 'Institution Suite (Multi-Level)',
    tagline: 'Early Childhood to Higher Ed · Multi-Edition Campus',
    sessionType: '3 Terms',
    classLevels: ['Grade 10', 'Grade 11', 'Grade 12'],
    terminology: {
      learnerSingular: 'Student',
      learnerPlural: 'Students',
      instructorSingular: 'Teacher',
      instructorPlural: 'Teachers',
      cohortSingular: 'Grade',
      cohortPlural: 'Classes',
      unitSingular: 'Subject',
      unitPlural: 'Subjects',
      guardianLabel: 'Parent / Guardian',
      departmentLabel: 'Department',
    },
    gradingPluginId: 'letter-gpa-4',
    assessmentSchema: [
      { id: 'test1', label: 'Test 1', maxMarks: 15 },
      { id: 'assignment', label: 'Assignment', maxMarks: 15 },
      { id: 'exam', label: 'Final Exam', maxMarks: 70, isExam: true },
    ],
    passMark: 65,
    admissionStages: ['Pending Review', 'Documents Verified', 'Approved', 'Enrolled'],
    roleNames: ['Admin', 'Teacher', 'Bursar', 'School Nurse', 'Parent'],
    customFields: [
      { id: 'cf-house', label: 'School House', entity: 'student', fieldType: 'select', options: ['Blue Jays', 'Red Hawks', 'Gold Lions'], required: false },
    ],
    enabledModules: getDefaultEnabledModules(),
  },
  {
    id: 'early-childhood',
    editionScope: 'early_childhood',
    name: 'Early Childhood Edition',
    tagline: 'Baby–Top Class · Pickup Gate · Milestones & Daily Care',
    sessionType: '3 Terms',
    classLevels: ['Baby Class', 'Middle Class', 'Top Class'],
    terminology: {
      learnerSingular: 'Child',
      learnerPlural: 'Children',
      instructorSingular: 'Caregiver',
      instructorPlural: 'Caregivers',
      cohortSingular: 'Playgroup',
      cohortPlural: 'Playgroups',
      unitSingular: 'Developmental Domain',
      unitPlural: 'Developmental Domains',
      guardianLabel: 'Parent / Authorised Pickup',
      departmentLabel: 'Early Years Wing',
    },
    gradingPluginId: 'competency-cbc',
    assessmentSchema: [
      { id: 'obs', label: 'Observation Rubric', maxMarks: 50 },
      { id: 'care', label: 'Play & Motor Portfolio', maxMarks: 50, isExam: true },
    ],
    passMark: 50,
    admissionStages: ['Inquiry', 'Allergy & Pickup Verified', 'Approved', 'Enrolled'],
    roleNames: ['Admin', 'Caregiver', 'Bursar', 'School Nurse', 'Parent'],
    customFields: [
      { id: 'cf-pickup', label: 'Authorized Pickup Code', entity: 'student', fieldType: 'text', required: false },
      { id: 'cf-nap', label: 'Dietary / Nap Preference', entity: 'student', fieldType: 'text', required: false },
    ],
    enabledModules: {
      ...getDefaultEnabledModules(),
      homework: false,
      timetable: false,
    },
  },
  {
    id: 'secondary-school',
    editionScope: 'secondary',
    name: 'Secondary Boarding (O & A-Level)',
    tagline: 'S.1–S.6 · 3 Terms · UNEB CBC / Divisions',
    sessionType: '3 Terms',
    classLevels: ['S.1', 'S.2', 'S.3', 'S.4', 'S.5', 'S.6'],
    terminology: {
      learnerSingular: 'Student',
      learnerPlural: 'Students',
      instructorSingular: 'Teacher',
      instructorPlural: 'Teachers',
      cohortSingular: 'Class',
      cohortPlural: 'Classes & Streams',
      unitSingular: 'Subject',
      unitPlural: 'Subjects',
      guardianLabel: 'Parent / Guardian',
      departmentLabel: 'Department',
    },
    gradingPluginId: 'uneb-division',
    assessmentSchema: [
      { id: 'bot', label: 'BOT Test', maxMarks: 10 },
      { id: 'mot', label: 'MOT Test', maxMarks: 10 },
      { id: 'eot', label: 'EOT Exam', maxMarks: 80, isExam: true },
    ],
    passMark: 50,
    admissionStages: ['Pending Review', 'Documents Verified', 'Interviewed', 'Approved', 'Enrolled'],
    roleNames: ['Admin', 'Director of Studies', 'Teacher', 'Bursar', 'School Nurse'],
    customFields: [
      { id: 'cf-lin', label: 'LIN Number', entity: 'student', fieldType: 'text', required: false },
      { id: 'cf-boarding', label: 'Boarding Status', entity: 'student', fieldType: 'select', options: ['Boarding', 'Day Scholar'], required: true },
      { id: 'cf-dorm', label: 'Dormitory / Wing', entity: 'student', fieldType: 'text', required: false },
    ],
    enabledModules: getDefaultEnabledModules(),
  },
  {
    id: 'primary-school',
    editionScope: 'primary',
    name: 'Primary School Edition',
    tagline: 'P.1–P.7 · Pupils · UG PLE & CBC Rubric',
    sessionType: '3 Terms',
    classLevels: ['P.1', 'P.2', 'P.3', 'P.4', 'P.5', 'P.6', 'P.7'],
    terminology: {
      learnerSingular: 'Pupil',
      learnerPlural: 'Pupils',
      instructorSingular: 'Teacher',
      instructorPlural: 'Teachers',
      cohortSingular: 'Class',
      cohortPlural: 'Classes',
      unitSingular: 'Learning Area',
      unitPlural: 'Learning Areas',
      guardianLabel: 'Parent',
      departmentLabel: 'Section',
    },
    gradingPluginId: 'competency-cbc',
    assessmentSchema: [
      { id: 'portfolio', label: 'Portfolio', maxMarks: 20 },
      { id: 'project', label: 'Project Work', maxMarks: 20 },
      { id: 'termcheck', label: 'Term Assessment', maxMarks: 60, isExam: true },
    ],
    passMark: 60,
    admissionStages: ['Pending Review', 'Documents Verified', 'Approved', 'Enrolled'],
    roleNames: ['Admin', 'Teacher', 'Bursar', 'School Nurse', 'Parent'],
    customFields: [
      { id: 'cf-bus', label: 'School Bus Route', entity: 'student', fieldType: 'select', options: ['Route A - North', 'Route B - Central', 'Parent Drop-off'], required: false },
    ],
    enabledModules: {
      ...getDefaultEnabledModules(),
      timetable: false,
    },
  },
  {
    id: 'university-college',
    editionScope: 'higher_ed',
    name: 'Higher Education (University / College)',
    tagline: 'Semesters · Faculties · Credit Units · 5.0 CGPA',
    sessionType: '2 Semesters',
    classLevels: ['Year 1', 'Year 2', 'Year 3', 'Year 4'],
    terminology: {
      learnerSingular: 'Student',
      learnerPlural: 'Students',
      instructorSingular: 'Lecturer',
      instructorPlural: 'Lecturers',
      cohortSingular: 'Programme Year',
      cohortPlural: 'Programmes',
      unitSingular: 'Course Unit',
      unitPlural: 'Course Units',
      guardianLabel: 'Sponsor / Next of Kin',
      departmentLabel: 'Faculty',
    },
    gradingPluginId: 'university-cgpa-5',
    assessmentSchema: [
      { id: 'cw', label: 'Coursework', maxMarks: 20 },
      { id: 'midsem', label: 'Mid-Sem', maxMarks: 20 },
      { id: 'final', label: 'Final Exam', maxMarks: 60, isExam: true },
    ],
    passMark: 50,
    admissionStages: ['Pending Review', 'Documents Verified', 'Faculty Clearance', 'Senate Approved', 'Approved', 'Enrolled'],
    roleNames: ['Admin', 'Registrar', 'Dean of Faculty', 'Lecturer', 'Finance Officer'],
    customFields: [
      { id: 'cf-nid', label: 'National ID / Passport', entity: 'applicant', fieldType: 'text', required: true },
      { id: 'cf-sponsor', label: 'Sponsorship Type', entity: 'student', fieldType: 'select', options: ['Private', 'Government Scholarship', 'Corporate Sponsor'], required: true },
      { id: 'cf-hall', label: 'Hall of Residence', entity: 'student', fieldType: 'text', required: false },
    ],
    enabledModules: {
      ...getDefaultEnabledModules(),
      'health-sickbay': false,
      homework: false,
    },
  },
  {
    id: 'tvet-vocational',
    editionScope: 'higher_ed',
    name: 'TVET / Vocational',
    tagline: 'Trades & Intakes · Trainees · Competency',
    sessionType: '3 Terms',
    classLevels: ['Level 1', 'Level 2', 'Level 3'],
    terminology: {
      learnerSingular: 'Trainee',
      learnerPlural: 'Trainees',
      instructorSingular: 'Instructor',
      instructorPlural: 'Instructors',
      cohortSingular: 'Intake',
      cohortPlural: 'Trades & Intakes',
      unitSingular: 'Module',
      unitPlural: 'Modules',
      guardianLabel: 'Sponsor / Guardian',
      departmentLabel: 'Trade Wing',
    },
    gradingPluginId: 'competency-cbc',
    assessmentSchema: [
      { id: 'practical', label: 'Workshop Practical', maxMarks: 50 },
      { id: 'theory', label: 'Theory Exam', maxMarks: 50, isExam: true },
    ],
    passMark: 60,
    admissionStages: ['Pending Review', 'Documents Verified', 'Approved', 'Enrolled'],
    roleNames: ['Admin', 'Instructor', 'Bursar', 'Registrar'],
    customFields: [
      { id: 'cf-ppe', label: 'PPE Kit Size', entity: 'student', fieldType: 'select', options: ['Small', 'Medium', 'Large', 'XL'], required: false },
    ],
    enabledModules: {
      ...getDefaultEnabledModules(),
      homework: false,
    },
  },
]

export function getSessionOptions(sessionType: SessionType): string[] {
  if (sessionType === '2 Semesters') {
    return ['2025 - Semester 1', '2025 - Semester 2']
  }
  if (sessionType === '4 Quarters') {
    return ['2025 - Quarter 1', '2025 - Quarter 2', '2025 - Quarter 3', '2025 - Quarter 4']
  }
  return ['2025 - Term 1', '2025 - Term 2', '2025 - Term 3']
}

export const INITIAL_SCHOOL_TENANTS: SchoolTenantConfig[] = [
  {
    id: 'lmstick-academy',
    institutionType: 'international-k12',
    editionScope: 'institution_suite',
    activeLevelFilter: 'secondary',
    schoolName: 'LMSTICK Academy',
    shortCode: 'LM',
    motto: 'Excellence Through Knowledge & Discipline',
    adminName: 'Stevne Zone',
    adminRole: 'Admin',
    logoUrl: '',
    accentColor: '#4c4ae6',
    ctaColor: '#1338be',
    radiusStyle: 'balanced',
    currencyCode: 'USD',
    paymentMethods: ['Mobile Money', 'Bank Transfer', 'Cash'],
    sessionType: '3 Terms',
    currentSession: '2025 - Term 2',
    classLevels: INSTITUTION_BLUEPRINTS[0]!.classLevels,
    caWeight: 30,
    passMark: INSTITUTION_BLUEPRINTS[0]!.passMark,
    terminology: INSTITUTION_BLUEPRINTS[0]!.terminology,
    gradingPluginId: INSTITUTION_BLUEPRINTS[0]!.gradingPluginId,
    assessmentSchema: INSTITUTION_BLUEPRINTS[0]!.assessmentSchema,
    customFields: INSTITUTION_BLUEPRINTS[0]!.customFields,
    admissionStages: INSTITUTION_BLUEPRINTS[0]!.admissionStages,
    roleNames: INSTITUTION_BLUEPRINTS[0]!.roleNames,
    enabledModules: INSTITUTION_BLUEPRINTS[0]!.enabledModules,
    rolesMatrix: { ...DEFAULT_ROLES_MATRIX },
    ...getDefaultPoliciesForInstitution('international-k12'),
    erpTaxonomy: getDefaultErpTaxonomy('international-k12', '3 Terms'),
  },
  {
    id: 'little-sprouts-ec',
    institutionType: 'early-childhood',
    editionScope: 'early_childhood',
    activeLevelFilter: 'early_childhood',
    schoolName: 'Little Sprouts Kindergarten',
    shortCode: 'LSK',
    motto: 'Nurture. Track. Grow.',
    adminName: 'Sarah Namukasa',
    adminRole: 'Center Director',
    logoUrl: '',
    accentColor: '#0284c7',
    ctaColor: '#0369a1',
    radiusStyle: 'rounded',
    currencyCode: 'UGX',
    paymentMethods: ['Mobile Money', 'Bank Transfer', 'Cash'],
    sessionType: '3 Terms',
    currentSession: '2025 - Term 2',
    classLevels: INSTITUTION_BLUEPRINTS[1]!.classLevels,
    caWeight: 50,
    passMark: INSTITUTION_BLUEPRINTS[1]!.passMark,
    terminology: INSTITUTION_BLUEPRINTS[1]!.terminology,
    gradingPluginId: INSTITUTION_BLUEPRINTS[1]!.gradingPluginId,
    assessmentSchema: INSTITUTION_BLUEPRINTS[1]!.assessmentSchema,
    customFields: INSTITUTION_BLUEPRINTS[1]!.customFields,
    admissionStages: INSTITUTION_BLUEPRINTS[1]!.admissionStages,
    roleNames: INSTITUTION_BLUEPRINTS[1]!.roleNames,
    enabledModules: INSTITUTION_BLUEPRINTS[1]!.enabledModules,
    rolesMatrix: { ...DEFAULT_ROLES_MATRIX },
    ...getDefaultPoliciesForInstitution('early-childhood'),
    erpTaxonomy: getDefaultErpTaxonomy('early-childhood', '3 Terms'),
  },
  {
    id: 'kampala-heritage',
    institutionType: 'secondary-school',
    editionScope: 'secondary',
    activeLevelFilter: 'secondary',
    schoolName: 'Kampala Heritage Secondary',
    shortCode: 'KHS',
    motto: 'Integrity, Science & Leadership',
    adminName: 'Grace Namukasa',
    adminRole: 'Head Teacher',
    logoUrl: '',
    accentColor: '#059669',
    ctaColor: '#065f46',
    radiusStyle: 'balanced',
    currencyCode: 'UGX',
    paymentMethods: ['Mobile Money', 'Bank Transfer', 'Cash'],
    sessionType: '3 Terms',
    currentSession: '2025 - Term 2',
    classLevels: INSTITUTION_BLUEPRINTS[2]!.classLevels,
    caWeight: 20,
    passMark: INSTITUTION_BLUEPRINTS[2]!.passMark,
    terminology: INSTITUTION_BLUEPRINTS[2]!.terminology,
    gradingPluginId: 'ug-uce-cbc-draft',
    assessmentSchema: [
      { id: 'bot', label: 'BOT Test', maxMarks: 10 },
      { id: 'mot', label: 'MOT Test', maxMarks: 10 },
      { id: 'eot', label: 'EOT Exam', maxMarks: 80, isExam: true },
    ],
    customFields: INSTITUTION_BLUEPRINTS[2]!.customFields,
    admissionStages: INSTITUTION_BLUEPRINTS[2]!.admissionStages,
    roleNames: INSTITUTION_BLUEPRINTS[2]!.roleNames,
    enabledModules: INSTITUTION_BLUEPRINTS[2]!.enabledModules,
    rolesMatrix: { ...DEFAULT_ROLES_MATRIX },
    ...getDefaultPoliciesForInstitution('secondary-school'),
    erpTaxonomy: getDefaultErpTaxonomy('secondary-school', '3 Terms'),
  },
  {
    id: 'sunrise-junior',
    institutionType: 'primary-school',
    editionScope: 'primary',
    activeLevelFilter: 'primary',
    schoolName: 'Sunrise Junior Academy',
    shortCode: 'SJA',
    motto: 'Nurturing Every Bright Mind',
    adminName: 'Peter Ochieng',
    adminRole: 'Director',
    logoUrl: '',
    accentColor: '#4c4ae6',
    ctaColor: '#1338be',
    radiusStyle: 'rounded',
    currencyCode: 'UGX',
    paymentMethods: ['Mobile Money', 'Bank Transfer', 'Card / Online Portal'],
    sessionType: '3 Terms',
    currentSession: '2025 - Term 2',
    classLevels: INSTITUTION_BLUEPRINTS[3]!.classLevels,
    caWeight: 40,
    passMark: INSTITUTION_BLUEPRINTS[3]!.passMark,
    terminology: INSTITUTION_BLUEPRINTS[3]!.terminology,
    gradingPluginId: 'ug-ple-draft',
    assessmentSchema: INSTITUTION_BLUEPRINTS[3]!.assessmentSchema,
    customFields: INSTITUTION_BLUEPRINTS[3]!.customFields,
    admissionStages: INSTITUTION_BLUEPRINTS[3]!.admissionStages,
    roleNames: INSTITUTION_BLUEPRINTS[3]!.roleNames,
    enabledModules: INSTITUTION_BLUEPRINTS[3]!.enabledModules,
    rolesMatrix: { ...DEFAULT_ROLES_MATRIX },
    ...getDefaultPoliciesForInstitution('primary-school'),
    erpTaxonomy: getDefaultErpTaxonomy('primary-school', '3 Terms'),
  },
  {
    id: 'makerere-crest',
    institutionType: 'university-college',
    editionScope: 'higher_ed',
    activeLevelFilter: 'higher_ed',
    schoolName: 'Crestline University',
    shortCode: 'CU',
    motto: 'Research, Innovation & Scholarship',
    adminName: 'Prof. Samuel Kigozi',
    adminRole: 'Academic Registrar',
    logoUrl: '',
    accentColor: '#7c3aed',
    ctaColor: '#5b21b6',
    radiusStyle: 'balanced',
    currencyCode: 'UGX',
    paymentMethods: ['Bank Transfer', 'Mobile Money', 'Card / Online Portal'],
    sessionType: '2 Semesters',
    currentSession: '2025 - Semester 1',
    classLevels: INSTITUTION_BLUEPRINTS[4]!.classLevels,
    caWeight: 40,
    passMark: INSTITUTION_BLUEPRINTS[4]!.passMark,
    terminology: INSTITUTION_BLUEPRINTS[4]!.terminology,
    gradingPluginId: 'ug-he-gpa-draft',
    assessmentSchema: INSTITUTION_BLUEPRINTS[4]!.assessmentSchema,
    customFields: INSTITUTION_BLUEPRINTS[4]!.customFields,
    admissionStages: INSTITUTION_BLUEPRINTS[4]!.admissionStages,
    roleNames: INSTITUTION_BLUEPRINTS[4]!.roleNames,
    enabledModules: INSTITUTION_BLUEPRINTS[4]!.enabledModules,
    rolesMatrix: { ...DEFAULT_ROLES_MATRIX },
    ...getDefaultPoliciesForInstitution('university-college'),
    erpTaxonomy: getDefaultErpTaxonomy('university-college', '2 Semesters'),
  },
]
