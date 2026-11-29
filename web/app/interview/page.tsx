"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FACET_MAP } from "@/lib/profile-config";
import { apiUrl } from "@/lib/api";
import { extractFromText, makeId } from "@/lib/engine";
import { classifyMajor } from "@/lib/major";
import { fallbackSteps } from "@/lib/interview-plans";
import { useStore } from "@/lib/store";
import type { Evidence } from "@/lib/types";
import { Btn, Eyebrow, Pill, ResetButton, SectionHead } from "@/components/ui";
import { MicButton } from "@/components/voice-input";

interface StepDef {
  key: string;
  index: string;
  title: string;
  angle: string;
  agentPrompt: string;
  helper: string;
  examples: string[];
}

const STEPS: StepDef[] = [
  {
    key: "basics",
    index: "01",
    title: "基本信息",
    angle: "经历",
    agentPrompt:
      "先认识一下你。你现在读什么专业、几年级？如果心里已经有想去的城市，也可以先写上，不用很确定。",
    helper: "这些信息只用于让后续问题更贴近你的处境，不作为评价依据。",
    examples: [],
  },
  {
    key: "courses",
    index: "02",
    title: "课程里的投入与逃离",
    angle: "经历",
    agentPrompt:
      "过去两年，有没有哪门课或哪次作业，让你愿意在课后多花时间？反过来，哪门课让你坐不住？尽量说具体一点。",
    helper: "不要只写课程名，写清楚“哪个环节”让你投入或坐不住。",
    examples: ["数据库课程设计，为了优化查询自己在宿舍折腾了两晚", "编译原理理论推导，能听懂但坐不住"],
  },
  {
    key: "projects",
    index: "03",
    title: "你实际做过的东西",
    angle: "经历",
    agentPrompt:
      "有没有一个你自己做过的东西——课程设计、竞赛、科研、小程序都算。你在里面具体做了什么？哪一部分是你主动加的？",
    helper: "系统更关心“你实际做了什么”，而不是项目名字听起来多厉害。",
    examples: ["校园二手交易小程序，我负责后端接口和数据表", "比赛里主要做数据清洗，图谱是队友搭的"],
  },
  {
    key: "practice",
    index: "04",
    title: "真实环境里的体验",
    angle: "经历",
    agentPrompt:
      "有没有实习、兼职、社团、实验室助理这类经历？真实体验和你想的一样吗？如果没有，也可以说说你旁听到的。",
    helper: "这里最容易出现与想象不一致的信息，通常比自评更有价值。",
    examples: ["实验室助理两个月，发现大部分时间在整理数据", "没有正式实习，只在社团做过活动执行"],
  },
  {
    key: "others",
    index: "05",
    title: "别人眼里的你",
    angle: "他人视角",
    agentPrompt:
      "换一个角度。老师、队友或家人，有没有说过你什么？可能是夸的，也可能是抱怨。你自己认同哪部分？",
    helper: "他人的说法不一定对，但能照出你自己不容易注意到的部分。",
    examples: ["队友说我较真，交之前会反复检查", "老师说我上课不发言，但私下问的问题很具体", "我妈说我太轴，决定的事谁说都没用"],
  },
  {
    key: "counterfactual",
    index: "06",
    title: "如果没有要求和回报",
    angle: "反事实",
    agentPrompt:
      "假设那件事既不计成绩，也没人检查，更不会写进简历。你还会不会主动去做？为什么？",
    helper: "这题最难，也最能区分“喜欢这件事”和“喜欢它带来的结果”。",
    examples: ["应该还是会做完，卡着很难受", "不会，我要的是结果被认可，过程本身没意思", "看心情，有人一起就会做"],
  },
  {
    key: "confusion",
    index: "07",
    title: "你现在卡在哪",
    angle: "现实约束",
    agentPrompt:
      "现在最让你卡住的是什么？是不知道选什么、选项太多，还是钱、城市、家里的意见这些现实条件？",
    helper: "把限制说出来，后续建议才不会建立在假设你毫无约束的前提上。",
    examples: ["后端、数据、算法之间选不出来", "家里希望我考编，但我想去大城市", "担心项目太浅，简历没有竞争力"],
  },
];

const BASIC_STEP: StepDef = STEPS[0];

const ANGLE_CYCLE = ["经历", "他人视角", "反事实", "现实约束"] as const;
const SOFT_LIMIT = 3;
const MAX_FOLLOWUPS = 4;

export default function InterviewPage() {
  const { state, updateIntake, completeIntake, addEvidence, addFollowupNote, setInterviewPlan, setCustomAnswer, resetInterview } =
    useStore();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const discipline = classifyMajor(state.intake.major);
  const storedPlan = state.interviewPlan;
  const rawPlan =
    storedPlan && storedPlan.majorKey === discipline.key
      ? storedPlan.steps
      : discipline.key === "tech"
        ? STEPS.slice(1).map((s) => ({
            key: s.key,
            title: s.title,
            angle: s.angle as "经历" | "他人视角" | "反事实" | "现实约束",
            prompt: s.agentPrompt,
            helper: s.helper,
            examples: [],
          }))
        : fallbackSteps(discipline.key).map((s) => ({ ...s, examples: [] }));
  const planSteps: StepDef[] = rawPlan.map((s, i) => ({
    key: s.key,
    index: String(i + 2).padStart(2, "0"),
    title: s.title,
    angle: s.angle,
    agentPrompt: s.prompt,
    helper: s.helper,
    examples: s.examples,
  }));
  const steps: StepDef[] = [BASIC_STEP, ...planSteps];
  const requestedRef = useRef("");
  const [question, setQuestion] = useState("");
  const [followup, setFollowup] = useState("");
  const [followupLoading, setFollowupLoading] = useState(false);
  const [followupAnswer, setFollowupAnswer] = useState("");
  const [round, setRound] = useState(0);
  const [notes, setNotes] = useState<{ question: string; answer: string; angle?: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [generatedExamples, setGeneratedExamples] = useState<Record<string, string[]>>({});
  const [exampleLoading, setExampleLoading] = useState(false);
  const [followupExample, setFollowupExample] = useState("");
  const requestedExamples = useRef<Set<string>>(new Set());
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const major = state.intake.major.trim();
    if (major.length < 2) return;
    if (storedPlan?.major === major && storedPlan.majorKey === discipline.key) return;
    const reqKey = `${discipline.key}:${major}`;
    if (requestedRef.current === reqKey) return;
    requestedRef.current = reqKey;
    let cancelled = false;
    fetch(apiUrl("/api/agent/interview-plan"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ major, grade: state.intake.grade }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d?.steps?.length) {
          setInterviewPlan({
            majorKey: discipline.key,
            major,
            steps: d.steps,
            mode: "llm",
            generatedAt: new Date().toISOString(),
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [state.intake.major, state.intake.grade, discipline.key, storedPlan, setInterviewPlan]);

  // 示例按“这道题 + 当前专业”现场生成，不用固定文案；大模型计划已带示例时直接复用
  const loadQuestionExamples = async (input: { title: string; prompt: string; angle: string }) => {
    const major = state.intake.major.trim();
    if (major.length < 2) return [] as string[];
    try {
      const res = await fetch(apiUrl("/api/agent/interview-examples"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ major, grade: state.intake.grade, ...input }),
      });
      const data = await res.json();
      return Array.isArray(data?.examples) ? (data.examples as string[]).slice(0, 3) : [];
    } catch {
      return [] as string[];
    }
  };

  useEffect(() => {
    const cur = steps[step];
    if (!cur || cur.key === "basics" || cur.examples.length > 0) return;
    const major = state.intake.major.trim();
    if (major.length < 2) return;
    const cacheKey = `${major}|${cur.key}|${cur.agentPrompt.slice(0, 16)}`;
    if (requestedExamples.current.has(cacheKey)) return;
    requestedExamples.current.add(cacheKey);
    let cancelled = false;
    setExampleLoading(true);
    void loadQuestionExamples({ title: cur.title, prompt: cur.agentPrompt, angle: cur.angle })
      .then((ex) => {
        if (!cancelled && ex.length) setGeneratedExamples((prev) => ({ ...prev, [cacheKey]: ex }));
      })
      .finally(() => {
        if (!cancelled) setExampleLoading(false);
      });
    return () => {
      cancelled = true;
      requestedExamples.current.delete(cacheKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, state.intake.major, state.intake.grade, storedPlan]);

  const askFollowup = async (nextRound = round) => {
    setFollowupLoading(true);
    setFollowup("");
    setQuestion("");
    setFollowupExample("");
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const angle = ANGLE_CYCLE[nextRound % ANGLE_CYCLE.length];
      const res = await fetch(apiUrl("/api/agent/interview"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: state.intake,
          round: nextRound,
          angle,
          priorAnswers: [...notes.map((n) => n.answer), followupAnswer.trim()].filter(Boolean),
          previousQuestions: notes.map((n) => n.question),
        }),
        signal: ctrl.signal,
      });
      if (!res.body) {
        const text = await res.text();
        setFollowup(text);
        setQuestion(text);
        void loadQuestionExamples({ title: "动态追问", prompt: text, angle }).then((ex) =>
          setFollowupExample(ex[0] ?? ""),
        );
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setFollowup(acc);
      }
      setQuestion(acc.trim());
      if (acc.trim()) {
        void loadQuestionExamples({ title: "动态追问", prompt: acc.trim(), angle }).then((ex) =>
          setFollowupExample(ex[0] ?? ""),
        );
      }
    } catch {
      if (!ctrl.signal.aborted) setFollowup("暂时无法连接 Agent。你可以跳过追问，直接进入情景探索。");
    } finally {
      setFollowupLoading(false);
    }
  };

  const saveNotes = () => {
    if (!followupAnswer.trim()) return;
    const currentAngle = ANGLE_CYCLE[round % ANGLE_CYCLE.length];
    const record = { question: question || followup, answer: followupAnswer.trim(), angle: currentAngle };
    setNotes((n) => [...n, record]);
    addFollowupNote(record);
    setFollowupAnswer("");
    setFollowup("");
    setQuestion("");
    const nextRound = round + 1;
    setRound(nextRound);
    if (nextRound < MAX_FOLLOWUPS) {
      window.setTimeout(() => askFollowup(nextRound), 200);
    }
  };

  const finish = () => {
    setSaving(true);
    const created: Evidence[] = [];
    const fields: { text: string; label: string }[] = [
      { text: state.intake.liked, label: "访谈 · 喜欢的课程" },
      { text: state.intake.disliked, label: "访谈 · 不喜欢的课程" },
      { text: state.intake.projects, label: "访谈 · 项目经历" },
      { text: state.intake.practice, label: "访谈 · 实践经历" },
      { text: state.intake.others ?? "", label: "访谈 · 他人视角" },
      { text: state.intake.counterfactual ?? "", label: "访谈 · 反事实" },
      { text: state.intake.confusion, label: "访谈 · 当前困惑" },
      ...steps.slice(1).map((s) => ({ text: state.customAnswers[s.key] ?? "", label: `访谈 · ${s.title}` })),
      ...notes.map((n) => ({ text: n.answer, label: "访谈 · 动态追问" })),
    ];
    const seen = new Set<string>();
    for (const field of fields) {
      if (!field.text?.trim()) continue;
      const found = extractFromText(field.text, "interview", field.label);
      for (const c of found) {
        const key = `${c.facet}-${c.polarity}`;
        if (seen.has(key)) continue;
        seen.add(key);
        created.push({
          id: makeId("ev"),
          dimension: FACET_MAP[c.facet].dimension,
          facet: c.facet,
          polarity: c.polarity,
          strength: 2,
          statement: `${field.label}：${c.statement.replace("访谈中提到", "提到")}`,
          quote: field.text,
          source: "interview",
          sourceLabel: field.label,
          status: "active",
          createdAt: new Date().toISOString(),
        });
      }
      if (created.length >= 8) break;
    }
    addEvidence(created);
    completeIntake();
    setTimeout(() => router.push("/explore"), 380);
  };

  const current = steps[step];
  const exKey = `${state.intake.major.trim()}|${current.key}|${current.agentPrompt.slice(0, 16)}`;
  const examples = current.examples.length > 0 ? current.examples : generatedExamples[exKey] ?? [];
  const stepFilled = (key: string) => {
    if (key === "basics") return Boolean(state.intake.major.trim());
    return Boolean(state.customAnswers[key]?.trim());
  };
  const filledCount = steps.filter((s) => stepFilled(s.key)).length;
  const allFilled = Boolean(state.intake.major.trim());
  const done = Boolean(state.intake.completedAt);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHead
          index="STAGE 01 / INTAKE"
          title="先聊清楚你已经经历过什么"
          desc="5 个问题，关于你的课程、项目和困惑。没有标准答案。"
        />
        <div className="flex items-center gap-2 pb-1">
          {done && <Pill tone="teal">已完成访谈</Pill>}
          <Pill tone="gold">约 5 分钟 · 可跳过</Pill>
          <ResetButton scope="访谈" onReset={resetInterview} />
        </div>
      </div>

      <p className="text-[11.5px] text-[var(--muted)] rounded-[8px] border border-[var(--line)] bg-white/35 px-3.5 py-2.5">
        可以放心写：回答只保存在本机浏览器，不会存档到服务器，也没有人能看到或评价你的回答。
      </p>

      <div className="grid lg:grid-cols-[270px_1fr] gap-6 items-start">
        <aside className="lg:sticky lg:top-6 space-y-3">
          <div className="card p-4">
            <Eyebrow>INTERVIEW MAP</Eyebrow>
            <div className="mt-3 space-y-1">
              {steps.map((s, i) => (
                <button
                  key={s.key}
                  onClick={() => setStep(i)}
                  className={`w-full text-left flex items-center gap-3 rounded-[8px] px-2.5 py-2 transition-colors ${
                    i === step ? "bg-[var(--ink)] text-[#f8f4ea]" : "hover:bg-white/50 text-[var(--ink-2)]"
                  }`}
                >
                  <span className={`mono text-[10px] ${i === step ? "text-[#f8f4ea]/55" : "text-[var(--muted)]"}`}>
                    {s.index}
                  </span>
                  <span className="text-[13px]">{s.title}</span>
                </button>
              ))}
              <button
                onClick={() => setStep(steps.length)}
                className={`w-full text-left flex items-center gap-3 rounded-[8px] px-2.5 py-2 transition-colors ${
                  step === steps.length ? "bg-[var(--ink)] text-[#f8f4ea]" : "hover:bg-white/50 text-[var(--ink-2)]"
                }`}
              >
                <span className={`mono text-[10px] ${step === steps.length ? "text-[#f8f4ea]/55" : "text-[var(--muted)]"}`}>
                  {String(steps.length + 1).padStart(2, "0")}
                </span>
                <span className="text-[13px]">追问与收尾</span>
              </button>
            </div>
            <div className="mt-4 pt-3 border-t border-[var(--line)]">
              <div className="text-[11px] text-[var(--muted)] mb-1.5">
                已填写 {filledCount} / {steps.length} 步
              </div>
              <div className="score-bar">
                <span style={{ width: `${(filledCount / steps.length) * 100}%` }} />
              </div>
            </div>
          </div>
          <div className="card-flat p-4 text-[11.5px] text-[var(--muted)] leading-relaxed">
            <span className="text-[var(--teal-deep)] font-medium">提示：</span>
            不想回答可以直接跳过。系统会把缺失项标为“未知”，而不是用平均值替你补上。
          </div>
        </aside>

        <div className="card overflow-hidden">
          <div className="h-[3px] bg-[var(--line)]">
            <div
              className="h-full bg-[var(--teal)] transition-all duration-500"
              style={{ width: `${(Math.min(step, steps.length) / steps.length) * 100}%` }}
            />
          </div>

          {step < steps.length ? (
            <div className="p-6 md:p-8 fade-up" key={current.key}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <Eyebrow>
                  {current.index} / {String(steps.length).padStart(2, "0")} · {current.title}
                </Eyebrow>
                <Pill>{current.angle} · 非量表</Pill>
              </div>

              <div className="flex gap-3 mb-6">
                <div className="w-8 h-8 rounded-full bg-[var(--teal-deep)] text-[#f8f4ea] flex items-center justify-center text-[12px] serif shrink-0">
                  问
                </div>
                <p className="serif text-[18px] md:text-[20px] leading-[1.7] pt-1">{current.agentPrompt}</p>
              </div>

              {current.key === "basics" && (
                <div className="grid sm:grid-cols-3 gap-4">
                  <label className="block">
                    <span className="text-[12px] text-[var(--muted)]">专业</span>
                    <input
                      className="field mt-1.5"
                      placeholder="例如：计算机科学与技术"
                      value={state.intake.major}
                      onChange={(e) => updateIntake({ major: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[12px] text-[var(--muted)]">年级</span>
                    <input
                      className="field mt-1.5"
                      placeholder="例如：大三"
                      value={state.intake.grade}
                      onChange={(e) => updateIntake({ grade: e.target.value })}
                    />
                  </label>
                  <label className="block">
                    <span className="text-[12px] text-[var(--muted)]">目标城市（可选）</span>
                    <input
                      className="field mt-1.5"
                      placeholder="例如：杭州"
                      value={state.intake.targetCity}
                      onChange={(e) => updateIntake({ targetCity: e.target.value })}
                    />
                  </label>
                </div>
              )}

              {current.key !== "basics" && (
                <label className="block">
                  <span className="text-[12px] text-[var(--muted)]">用你自己的话回答，具体到某一次经历</span>
                  <textarea
                    className="field mt-1.5"
                    rows={7}
                    placeholder={examples[0] ? `例如：${examples[0]}` : "写下当时的情况、你做了什么、后来怎么想"}
                    value={state.customAnswers[current.key] ?? ""}
                    onChange={(e) => setCustomAnswer(current.key, e.target.value)}
                  />
                  <div className="mt-2 flex justify-end">
                    <MicButton
                      onText={(t) => {
                        const old = state.customAnswers[current.key] ?? "";
                        setCustomAnswer(current.key, old ? `${old} ${t}` : t);
                      }}
                    />
                  </div>
                </label>
              )}

              {examples.length > 0 && (
                <div className="mt-4">
                  <div className="text-[11px] text-[var(--muted)] mb-2">没有头绪？可以点一个示例，再改成你自己的：</div>
                  <div className="flex flex-wrap gap-2">
                    {examples.map((ex) => (
                      <button
                        key={ex}
                        className="text-[11.5px] px-2.5 py-1 rounded-full border border-[var(--line)] text-[var(--muted)] hover:border-[var(--teal)] hover:text-[var(--teal-deep)]"
                        onClick={() => {
                          const prev = state.customAnswers[current.key] ?? "";
                          setCustomAnswer(current.key, prev ? `${prev}；${ex}` : ex);
                        }}
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {examples.length === 0 && exampleLoading && (
                <p className="text-[11px] text-[var(--muted)] mt-4">正在根据这道题生成示例…</p>
              )}

              <p className="text-[11.5px] text-[var(--muted)] mt-5">{current.helper}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 mt-7 pt-5 border-t border-[var(--line)]">
                <button
                  className="text-[12px] text-[var(--muted)] hover:text-[var(--ink)]"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0}
                >
                  ← 上一步
                </button>
                <div className="flex items-center gap-2">
                  <Btn variant="ghost" size="sm" onClick={() => setStep(steps.length)}>
                    跳到追问
                  </Btn>
                  <Btn onClick={() => setStep((s) => Math.min(steps.length, s + 1))}>
                    {step === steps.length - 1 ? "去追问" : "下一步"} →
                  </Btn>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 md:p-8 fade-up">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <Eyebrow>06 / DYNAMIC FOLLOW-UP</Eyebrow>
                <Pill tone="teal">
                  <span className="dot" /> Agent 追问
                </Pill>
              </div>
              <h3 className="serif text-[22px]">还差一步：把回答再往下追一层</h3>
              <p className="text-[13px] text-[var(--muted)] mt-1.5 max-w-[620px]">
                追问不是重复提问，而是区分“你以为自己会做”和“你实际做过”。没有真实经历时，回答“没有”本身就是有用的信息。
              </p>

              {notes.length >= SOFT_LIMIT && (
                <div className="mt-5 rounded-[10px] border border-[var(--gold)]/50 bg-[var(--gold-wash,#f6eeda)]/40 px-4 py-3">
                  <div className="text-[12.5px] text-[var(--ink-2)]">
                    已经问得差不多了。再问下去，回答质量通常会下降。
                  </div>
                  <div className="text-[11.5px] text-[var(--muted)] mt-1">
                    现在进入情景探索，会比继续追问更有用。
                    {round < MAX_FOLLOWUPS ? "如果你想补一句，还可以再问最后一轮。" : ""}
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    <Btn size="sm" onClick={finish} disabled={saving || !allFilled}>
                      {saving ? "正在整理证据…" : "结束追问，进入情景 →"}
                    </Btn>
                    {round < MAX_FOLLOWUPS && !followup && (
                      <Btn size="sm" variant="ghost" onClick={() => askFollowup(round)}>
                        再问最后一轮
                      </Btn>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-6 rounded-[10px] border border-[var(--line)] bg-white/45 p-4 min-h-[92px]">
                {followupLoading && !followup ? (
                  <div className="text-[12.5px] text-[var(--muted)]">
                    <span className="streaming">正在根据你的回答生成追问</span>
                  </div>
                ) : followup ? (
                  <div>
                    <div className="mono text-[9.5px] text-[var(--muted)] mb-1.5">
                      {ANGLE_CYCLE[round % ANGLE_CYCLE.length]} · 第 {round + 1} 轮
                    </div>
                    <p className={`serif text-[17px] leading-[1.8] ${followupLoading ? "streaming" : ""}`}>{followup}</p>
                  </div>
                ) : round >= MAX_FOLLOWUPS ? (
                  <p className="text-[13px] text-[var(--muted)]">
                    追问到此为止。你的回答已经足够整理出一份初步画像，接下来去情景里验证。
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[13px] text-[var(--muted)]">
                      基于你填写的内容，生成一个更有针对性的问题。
                      {notes.length >= SOFT_LIMIT && "（这是最后一轮）"}
                    </p>
                    <Btn size="sm" onClick={() => askFollowup(round)}>
                      让 Agent 追问
                    </Btn>
                  </div>
                )}
              </div>

              {followup && !followupLoading && (
                <div className="mt-4 fade-up">
                  <textarea
                    className="field"
                    rows={3}
                    placeholder={followupExample ? `例如：${followupExample}` : "写下具体场景、你做了什么、后来怎么想"}
                    value={followupAnswer}
                    onChange={(e) => setFollowupAnswer(e.target.value)}
                  />
                  <div className="mt-2 flex justify-end">
                    <MicButton onText={(t) => setFollowupAnswer((v) => (v ? `${v} ${t}` : t))} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    <Btn size="sm" onClick={saveNotes} disabled={!followupAnswer.trim()}>
                      {round + 1 >= MAX_FOLLOWUPS ? "记录这条，结束追问" : "记录并继续追问"}
                    </Btn>
                    <Btn size="sm" variant="ghost" onClick={() => askFollowup(round)}>
                      换一个问题
                    </Btn>
                    <button
                      className="text-[11.5px] text-[var(--muted)] hover:text-[var(--ink)] ml-auto"
                      onClick={() => {
                        setFollowup("");
                        setQuestion("");
                        setFollowupAnswer("");
                      }}
                    >
                      跳过这一问
                    </button>
                  </div>
                </div>
              )}

              {notes.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[var(--line)]">
                  <div className="eyebrow mb-2">已记录的追问</div>
                  <div className="space-y-2">
                    {notes.map((n, i) => (
                      <div key={i} className="rounded-[8px] border border-[var(--line)] bg-white/35 p-3">
                        <div className="text-[10px] text-[var(--muted)] mb-1">{n.angle ?? "追问"} · 第 {i + 1} 轮</div>
                        <div className="text-[12px] text-[var(--teal-deep)]">{n.question}</div>
                        <div className="text-[12.5px] mt-1 text-[var(--ink-2)]">{n.answer}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-7 pt-5 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-3">
                <button className="text-[12px] text-[var(--muted)] hover:text-[var(--ink)]" onClick={() => setStep(4)}>
                  ← 返回修改
                </button>
                <div className="flex items-center gap-2">
                  {done && <Pill tone="teal">已完成</Pill>}
                  <Btn variant="ghost" size="sm" onClick={() => router.push("/profile")}>
                    先看画像
                  </Btn>
                  <Btn onClick={finish} disabled={saving || !allFilled}>
                    {saving ? "正在整理证据…" : "完成访谈，进入情景 →"}
                  </Btn>
                </div>
              </div>
              {!allFilled && (
                <p className="text-[11px] text-[var(--clay)] mt-2 text-right">
                  至少填写专业，以及一段喜欢的课程或项目经历，才能生成有依据的画像。
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 text-[12px] text-[var(--muted)]">
        <span>访谈内容只保存在你的浏览器 localStorage，不会自动上传。</span>
        <div className="flex gap-3">
          <Link href="/explore" className="underline underline-offset-4 hover:text-[var(--teal-deep)]">
            直接去情景探索
          </Link>
          <Link href="/profile" className="underline underline-offset-4 hover:text-[var(--teal-deep)]">
            查看已有画像
          </Link>
        </div>
      </div>
    </div>
  );
}
