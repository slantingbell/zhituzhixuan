"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  buildFacetStats,
  demoState,
  emptyState,
  evidenceOfAnswer,
  extractFromText,
  extractTaskEvidence,
  makeId,
  type FacetStat,
} from "@/lib/engine";
import type {
  AppState,
  Evidence,
  FollowUpNote,
  IntakeProfile,
  InterviewPlan,
  JobGuidance,
  ProfileNarrative,
  ReportPayload,
  SceneAnswer,
  ScenePack,
  SkillAnswerRecord,
  TaskArtifact,
  TaskReflection,
} from "@/lib/types";
import { FACET_MAP } from "@/lib/profile-config";
import type { SceneNode, SceneOption } from "@/lib/scenes";

const STORAGE_KEY = "zhitu_v3";

interface StoreValue {
  state: AppState;
  stats: Record<string, FacetStat>;
  hydrated: boolean;
  updateIntake: (patch: Partial<IntakeProfile>) => void;
  completeIntake: () => void;
  addSceneAnswer: (args: {
    sceneId: string;
    sceneTitle: string;
    node: SceneNode;
    options: SceneOption[];
    instruction: "would" | "should";
    reason: string;
    note?: string;
    customOption?: string;
    followups: { question: string; answer: string }[];
  }) => Evidence[];
  addFollowupNote: (note: FollowUpNote) => void;
  setInterviewPlan: (p: InterviewPlan | null) => void;
  setScenePack: (p: ScenePack | null) => void;
  setCustomAnswer: (key: string, value: string) => void;
  setProfileText: (p: ProfileNarrative | null) => void;
  setJobGuidance: (g: JobGuidance | null) => void;
  saveTaskArtifact: (taskId: string, artifact: TaskArtifact) => void;
  skipTask: (taskId: string) => void;
  addEvidence: (items: Evidence[]) => void;
  rejectEvidence: (id: string) => void;
  restoreEvidence: (id: string) => void;
  startTask: (taskId: string) => void;
  submitTask: (taskId: string, reflection: TaskReflection) => Evidence[];
  selectDirection: (id: string) => void;
  saveSkillAnswer: (record: SkillAnswerRecord) => void;
  togglePlanTask: (id: string) => void;
  setWeeklyHours: (v: number) => void;
  setReport: (r: ReportPayload | null) => void;
  resetInterview: () => void;
  resetScenes: () => void;
  resetProfile: () => void;
  resetTasks: () => void;
  resetReport: () => void;
  resetMatching: () => void;
  reset: () => void;
  loadDemo: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(emptyState);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppState;
        setState({ ...emptyState(), ...parsed, intake: { ...emptyState().intake, ...parsed.intake } });
      }
    } catch {
      /* corrupted storage is ignored */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* quota errors are non-fatal for the prototype */
    }
  }, [state, hydrated]);

  const stats = useMemo(() => buildFacetStats(state.evidence), [state.evidence]);

  const updateIntake = useCallback((patch: Partial<IntakeProfile>) => {
    setState((s) => ({ ...s, intake: { ...s.intake, ...patch } }));
  }, []);

  const completeIntake = useCallback(() => {
    setState((s) => ({
      ...s,
      intake: { ...s.intake, completedAt: new Date().toISOString() },
      startedAt: s.startedAt ?? new Date().toISOString(),
    }));
  }, []);

  const addSceneAnswer = useCallback<StoreValue["addSceneAnswer"]>((args) => {
    const labels = args.options.map((o) => o.label);
    const answer: SceneAnswer = {
      id: makeId("ans"),
      sceneId: args.sceneId,
      nodeId: args.node.id,
      instruction: args.instruction,
      optionId: args.options[0]?.id ?? "custom",
      optionLabel: [...labels, args.customOption].filter(Boolean).join(" + "),
      optionIds: args.options.map((o) => o.id),
      optionLabels: labels,
      customOption: args.customOption?.trim() || undefined,
      note: args.note?.trim() || undefined,
      reason: args.reason,
      followups: args.followups,
      createdAt: new Date().toISOString(),
    };
    const base = evidenceOfAnswer(answer, args.options, args.node, args.sceneTitle);
    const hitFacets = new Set(base.map((e) => e.facet));
    const extraText = [args.reason, args.note, args.customOption, ...args.followups.map((f) => f.answer)]
      .filter(Boolean)
      .join("。");
    const extra: Evidence[] = extractFromText(extraText, "scene", args.sceneTitle)
      .filter((c) => !hitFacets.has(c.facet))
      .slice(0, 2)
      .map((c) => ({
        id: makeId("ev"),
        dimension: FACET_MAP[c.facet].dimension,
        facet: c.facet,
        polarity: c.polarity,
        strength: 2,
        statement: `原话补充：${c.statement}`,
        quote: extraText,
        source: "scene",
        sourceLabel: `${args.sceneTitle} · ${args.node.title} · 追问`,
        status: "active",
        createdAt: new Date().toISOString(),
      }));
    const created = [...base, ...extra];
    setState((s) => ({
      ...s,
      answers: [...s.answers, answer],
      evidence: [...s.evidence, ...created],
      startedAt: s.startedAt ?? new Date().toISOString(),
    }));
    return created;
  }, []);

  const addFollowupNote = useCallback((note: FollowUpNote) => {
    setState((s) => ({
      ...s,
      followups: [...s.followups, { ...note, createdAt: note.createdAt ?? new Date().toISOString() }],
      startedAt: s.startedAt ?? new Date().toISOString(),
    }));
  }, []);

  const setProfileText = useCallback((p: ProfileNarrative | null) => {
    setState((s) => ({ ...s, profileText: p }));
  }, []);

  const setInterviewPlan = useCallback((p: InterviewPlan | null) => {
    setState((s) => {
      const majorChanged = Boolean(p && s.interviewPlan && s.interviewPlan.major !== p.major);
      return { ...s, interviewPlan: p, customAnswers: majorChanged ? {} : s.customAnswers };
    });
  }, []);

  const setScenePack = useCallback((p: ScenePack | null) => {
    setState((s) => ({ ...s, scenePack: p }));
  }, []);

  const setCustomAnswer = useCallback((key: string, value: string) => {
    setState((s) => ({ ...s, customAnswers: { ...s.customAnswers, [key]: value } }));
  }, []);

  const setJobGuidance = useCallback((g: JobGuidance | null) => {
    setState((s) => ({ ...s, jobGuidance: g }));
  }, []);

  const saveTaskArtifact = useCallback((taskId: string, artifact: TaskArtifact) => {
    setState((s) => ({ ...s, taskArtifacts: { ...s.taskArtifacts, [taskId]: artifact } }));
  }, []);

  const skipTask = useCallback((taskId: string) => {
    setState((s) => ({
      ...s,
      skippedTasks: Array.from(new Set([...s.skippedTasks, taskId])),
    }));
  }, []);

  const addEvidence = useCallback((items: Evidence[]) => {
    setState((s) => ({ ...s, evidence: [...s.evidence, ...items] }));
  }, []);

  const rejectEvidence = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      evidence: s.evidence.map((e) => (e.id === id ? { ...e, status: "rejected" } : e)),
    }));
  }, []);

  const restoreEvidence = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      evidence: s.evidence.map((e) => (e.id === id ? { ...e, status: "active" } : e)),
    }));
  }, []);

  const startTask = useCallback((taskId: string) => {
    setState((s) => {
      if (s.tasks.some((t) => t.taskId === taskId)) return s;
      return {
        ...s,
        tasks: [...s.tasks, { taskId, startedAt: new Date().toISOString() }],
      };
    });
  }, []);

  const submitTask = useCallback<StoreValue["submitTask"]>((taskId, reflection) => {
    const record = {
      taskId,
      reflection,
      completedAt: new Date().toISOString(),
    };
    const { evidence } = extractTaskEvidence(record);
    setState((s) => {
      const others = s.tasks.filter((t) => t.taskId !== taskId);
      return {
        ...s,
        tasks: [...others, record],
        evidence: [...s.evidence, ...evidence],
      };
    });
    return evidence;
  }, []);

  const selectDirection = useCallback((id: string) => {
    setState((s) => ({ ...s, selectedDirection: id }));
  }, []);

  const saveSkillAnswer = useCallback((record: SkillAnswerRecord) => {
    setState((s) => ({
      ...s,
      skillAnswers: [...s.skillAnswers.filter((r) => r.questionId !== record.questionId), record],
    }));
  }, []);

  const togglePlanTask = useCallback((id: string) => {
    setState((s) => ({ ...s, planDone: { ...s.planDone, [id]: !s.planDone[id] } }));
  }, []);

  const setWeeklyHours = useCallback((v: number) => {
    setState((s) => ({ ...s, weeklyHours: v }));
  }, []);

  const setReport = useCallback((r: ReportPayload | null) => {
    setState((s) => ({ ...s, report: r }));
  }, []);

  const resetInterview = useCallback(() => {
    setState((s) => ({
      ...s,
      intake: emptyState().intake,
      interviewPlan: null,
      followups: [],
      customAnswers: {},
      evidence: s.evidence.filter((e) => e.source !== "interview"),
      profileText: null,
      report: null,
      jobGuidance: null,
    }));
  }, []);

  const resetScenes = useCallback(() => {
    setState((s) => ({
      ...s,
      answers: [],
      evidence: s.evidence.filter((e) => e.source !== "scene"),
      profileText: null,
      report: null,
      jobGuidance: null,
    }));
  }, []);

  const resetProfile = useCallback(() => {
    setState((s) => ({ ...s, profileText: null, report: null, jobGuidance: null }));
  }, []);

  const resetTasks = useCallback(() => {
    setState((s) => ({
      ...s,
      tasks: [],
      taskArtifacts: {},
      skippedTasks: [],
      evidence: s.evidence.filter((e) => e.source !== "task"),
      profileText: null,
      report: null,
      jobGuidance: null,
    }));
  }, []);

  const resetReport = useCallback(() => {
    setState((s) => ({ ...s, report: null }));
  }, []);

  const resetMatching = useCallback(() => {
    setState((s) => ({
      ...s,
      selectedDirection: null,
      skillAnswers: [],
      planDone: {},
      weeklyHours: 10,
      jobGuidance: null,
    }));
  }, []);

  const reset = useCallback(() => {
    setState(emptyState());
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const loadDemo = useCallback(() => {
    setState(demoState());
  }, []);

  const value: StoreValue = {
    state,
    stats,
    hydrated,
    updateIntake,
    completeIntake,
    addSceneAnswer,
    addFollowupNote,
    setInterviewPlan,
    setScenePack,
    setCustomAnswer,
    setProfileText,
    setJobGuidance,
    saveTaskArtifact,
    skipTask,
    addEvidence,
    rejectEvidence,
    restoreEvidence,
    startTask,
    submitTask,
    selectDirection,
    saveSkillAnswer,
    togglePlanTask,
    setWeeklyHours,
    setReport,
    resetInterview,
    resetScenes,
    resetProfile,
    resetTasks,
    resetReport,
    resetMatching,
    reset,
    loadDemo,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
