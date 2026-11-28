export type DimensionKey = "interest" | "efficacy" | "outcome" | "values" | "behavior";

export type EvidenceSource = "scene" | "interview" | "task" | "manual" | "agent";

export type Polarity = "support" | "contradict";

export interface FacetDef {
  key: string;
  label: string;
  dimension: DimensionKey;
  hint: string;
}

export interface DimensionDef {
  key: DimensionKey;
  label: string;
  en: string;
  description: string;
  theory: string;
}

export interface IntakeProfile {
  major: string;
  grade: string;
  targetCity: string;
  liked: string;
  disliked: string;
  projects: string;
  practice: string;
  others?: string;
  counterfactual?: string;
  confusion: string;
  completedAt?: string;
}

export interface FollowUpQA {
  question: string;
  answer: string;
}

export interface FollowUpNote {
  question: string;
  answer: string;
  angle?: string;
  createdAt?: string;
}

export interface SceneAnswer {
  id: string;
  sceneId: string;
  nodeId: string;
  instruction: "would" | "should";
  optionId: string;
  optionLabel: string;
  optionIds?: string[];
  optionLabels?: string[];
  customOption?: string;
  note?: string;
  reason: string;
  followups: FollowUpQA[];
  createdAt: string;
}

export interface ProfileNarrative {
  content: string;
  mode: "llm" | "rule";
  generatedAt: string;
  editedAt?: string;
}

export interface CaseItem {
  title: string;
  source: string;
  snippet: string;
  url?: string;
  searchUrl?: string;
  takeaway?: string;
}

export interface JobRole {
  title: string;
  why: string;
  daily: string;
  entry: string;
  caution: string;
  reference?: string;
}

export interface JobStory {
  title: string;
  body: string;
  basedOn: string;
}

export interface JobGuidance {
  summary: string;
  roles: JobRole[];
  stories?: JobStory[];
  cases: CaseItem[];
  mode: "llm" | "rule";
  generatedAt: string;
}

export interface JobPosting {
  title: string;
  site: string;
  url: string;
  snippet: string;
}

export interface TaskArtifact {
  text: string;
  fileName?: string;
  evaluation?: string;
  evaluatedAt?: string;
  mode?: "llm" | "rule";
}

export interface Evidence {
  id: string;
  dimension: DimensionKey;
  facet: string;
  polarity: Polarity;
  strength: 1 | 2 | 3;
  statement: string;
  quote: string;
  source: EvidenceSource;
  sourceLabel: string;
  status: "active" | "rejected";
  createdAt: string;
}

export interface TaskReflection {
  engaged: string;
  drained: string;
  difficulty: string;
  continueIntent: "yes" | "maybe" | "no";
  insight: string;
}

export interface TaskRecord {
  taskId: string;
  startedAt?: string;
  reflection?: TaskReflection;
  completedAt?: string;
}

export interface SkillAnswerRecord {
  questionId: string;
  direction: string;
  optionIndex: number;
  level: number;
  verified: boolean;
  answeredAt: string;
}

export interface ReportPayload {
  headline: string;
  narrative: string;
  nextSteps: string[];
  tensions: string[];
  priorities: { direction: string; judgement: string; next: string }[];
  generatedAt: string;
  engine: "llm" | "rule";
}

import type { Scene } from "./scenes";
import type { PlanStep } from "./interview-plans";

export interface ScenePack {
  majorKey: string;
  major: string;
  scenes: Scene[];
  mode: "llm" | "builtin";
  generatedAt: string;
}

export interface InterviewPlan {
  majorKey: string;
  major: string;
  steps: PlanStep[];
  mode: "llm" | "builtin";
  generatedAt: string;
}

export interface AppState {
  version: number;
  intake: IntakeProfile;
  customAnswers: Record<string, string>;
  interviewPlan: InterviewPlan | null;
  scenePack: ScenePack | null;
  answers: SceneAnswer[];
  evidence: Evidence[];
  tasks: TaskRecord[];
  followups: FollowUpNote[];
  profileText: ProfileNarrative | null;
  jobGuidance: JobGuidance | null;
  taskArtifacts: Record<string, TaskArtifact>;
  skippedTasks: string[];
  selectedDirection: string | null;
  skillAnswers: SkillAnswerRecord[];
  planDone: Record<string, boolean>;
  weeklyHours: number;
  report: ReportPayload | null;
  startedAt?: string;
}

export interface JsonEvidenceCandidate {
  facet: string;
  polarity: Polarity;
  strength: number;
  statement: string;
}

export interface AgentStatus {
  configured: boolean;
  model: string;
  mode: "llm" | "rule";
}
