"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Radar } from "@/components/radar";
import { Btn, Eyebrow, LinkBtn, Pill, ResetButton, Ring, ScoreBar, SectionHead } from "@/components/ui";
import { DIRECTION_MAP, SKILL_QUESTIONS, type SkillQuestion } from "@/lib/directions";
import {
  buildPlan,
  gapsOf,
  overallConfidence,
  rankDirections,
  readiness,
  skillLevels,
  weeklyLoad,
} from "@/lib/engine";
import { CITY_MAP } from "@/lib/jobs";
import { useStore } from "@/lib/store";
import type { SkillAnswerRecord } from "@/lib/types";

const TABS = [
  { key: "directions", index: "A1", label: "职业路径" },
  { key: "skills", index: "A2", label: "技能测评" },
  { key: "plan", index: "A3", label: "学习路径" },
] as const;

const RADAR_LABELS = ["研究分析", "创意设计", "技术实现", "组织协调", "人际服务", "事务规范", "交互强度", "团队密度", "自主性", "结构确定性"];

// 把报告里的岗位名归到最近的方向，用于生成阶段路径
const ROLE_RULES: [RegExp, string][] = [
  [/算法|机器学习|深度学习|AI|大模型|数据挖掘|NLP|视觉/, "algorithm"],
  [/数据(分析|工程|开发)|数仓|BI|ETL|商业分析/, "data"],
  [/测试|QA/, "test"],
  [/运维|SRE|DevOps|云原生|云计算/, "ops"],
  [/产品|用户研究|交互|UX|运营|增长/, "product"],
  [/后端|服务端|Java|Go|全栈|软件开发|研发工程师/, "backend"],
];

export default function MatchingPage() {
  const { state, stats, selectDirection, togglePlanTask, setWeeklyHours, resetMatching } = useStore();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("directions");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [anchorRole, setAnchorRole] = useState<{ title: string; directionId: string | null } | null>(null);
  const [openPhase, setOpenPhase] = useState<string[]>(["A"]);

  const ranked = useMemo(() => rankDirections(state, stats), [state, stats]);
  const selectedId = state.selectedDirection;
  const selected = selectedId ? DIRECTION_MAP[selectedId] : null;
  const levels = skillLevels(state);
  const conf = overallConfidence(state);
  const ready = selectedId ? readiness(state, selectedId) : 0;
  const gaps = selectedId ? gapsOf(state, selectedId) : [];
  const plan = selectedId ? buildPlan(state, selectedId) : [];
  const answeredQuestions = selectedId ? state.skillAnswers.filter((r) => r.direction === selectedId).length : 0;
  const totalQuestions = selectedId ? (SKILL_QUESTIONS[selectedId]?.length ?? 0) : 0;
  const planTasks = plan.flatMap((p) => p.tasks);
  const planDone = planTasks.filter((t) => state.planDone[t.id]).length;
  const reportRoles = state.jobGuidance?.roles?.slice(0, 3) ?? [];

  const pickRole = (title: string) => {
    const hit = ROLE_RULES.find(([re]) => re.test(title));
    const directionId = hit?.[1] ?? ranked[0]?.direction.id ?? null;
    setAnchorRole({ title, directionId });
    if (directionId) selectDirection(directionId);
    setTab("plan");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const userRadar = [
    stats.research?.score ?? 45,
    stats.design?.score ?? 45,
    stats.build?.score ?? 45,
    stats.organize?.score ?? 45,
    stats.people?.score ?? 45,
    stats.delivery?.score ?? 50,
    stats.expression?.score ?? 45,
    stats.collaborate?.score ?? 50,
    stats.v_autonomy?.score ?? 50,
    stats.decision?.score ?? 50,
  ];

  const directionRadar = (id: string) => {
    const d = DIRECTION_MAP[id];
    const w = d.contentWants;
    const norm = (v?: number) => Math.round(30 + (v ?? 0.12) * 260);
    return [norm(w.research), norm(w.design), norm(w.build), norm(w.organize), norm(w.people), 58, 52, 62, 58, 54];
  };

  const goTab = (key: (typeof TABS)[number]["key"]) => {
    setTab(key);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHead
          index="LEARNING ASSIST / CAREER & PLAN"
          title="学习辅助：把推荐岗位接到阶段上"
          desc="岗位以探索报告里的 2–3 个推荐为准，不再使用模拟岗位；这里只回答两件事：这个岗位怎么成长，下一步先学什么。"
        />
        <div className="flex items-center gap-2 pb-1">
          <Pill tone="clay">学习辅助</Pill>
          <Pill>置信度 {conf.value}%</Pill>
          <ResetButton scope="匹配" onReset={resetMatching} />
        </div>
      </div>

      <div className="card p-4 md:p-5">
        <div className="grid grid-cols-3 gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => goTab(t.key)}
              className={`text-left rounded-[8px] border px-3 py-2.5 transition-colors ${
                tab === t.key ? "border-[var(--teal)] bg-[var(--teal-wash)]" : "border-[var(--line)] hover:border-[var(--teal)]"
              }`}
            >
              <div className="mono text-[10px] text-[var(--muted)]">{t.index}</div>
              <div className="text-[12.5px] font-medium mt-0.5">{t.label}</div>
            </button>
          ))}
        </div>
        <div className="mt-3 pt-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[var(--muted)]">
          <span>
            当前方向：<span className="text-[var(--ink)] font-medium">{selected?.name ?? "尚未选择"}</span>
            {selected && (
              <>
                {" · "}准备度 <span className="mono text-[var(--ink)]">{ready}%</span>
                {" · "}测评 {answeredQuestions}/{totalQuestions}
              </>
            )}
          </span>
          <span>目标城市：{state.intake.targetCity || "未设置"} {state.intake.targetCity && `· ${CITY_MAP[state.intake.targetCity]?.note ?? ""}`}</span>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Eyebrow>FROM YOUR REPORT</Eyebrow>
            <h3 className="serif text-[19px] mt-1">按探索报告里的岗位做规划</h3>
            <p className="text-[12.5px] text-[var(--muted)] mt-1.5">
              {reportRoles.length > 0
                ? "只用你报告里被推荐的 2–3 个岗位，不再参考通用模拟岗位。选一个作为当前目标，下面的阶段与学习任务都围绕它。"
                : "还没有可用的岗位推荐。先去探索报告生成岗位建议，这里会自动接上。"}
            </p>
          </div>
          <Link href="/report" className="text-[12.5px] text-[var(--teal-deep)] underline decoration-[var(--line-strong)] underline-offset-4">
            回报告看推荐与依据 →
          </Link>
        </div>
        {reportRoles.length > 0 && (
          <div className="grid md:grid-cols-3 gap-2.5 mt-4">
            {reportRoles.map((r, i) => (
              <button key={r.title} type="button" onClick={() => pickRole(r.title)} className="choice !p-4">
                <div className="flex items-center gap-2">
                  <span className="mono text-[10.5px] text-[var(--muted)]">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-[14px] font-medium">{r.title}</span>
                  {anchorRole?.title === r.title && <Pill tone="teal">当前目标</Pill>}
                </div>
                <p className="text-[12.5px] text-[var(--muted)] mt-1.5 leading-relaxed line-clamp-2">{r.why}</p>
                <span className="text-[12.5px] text-[var(--teal-deep)] mt-2 inline-block">按它做学习路径 →</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === "directions" && (
        <div className="space-y-4">
          <div className="grid md:grid-cols-3 gap-3">
            {ranked.slice(0, 3).map((r, i) => {
              const active = selectedId === r.direction.id;
              return (
                <div
                  key={r.direction.id}
                  className={`card p-5 transition-colors ${active ? "border-[var(--teal)] bg-[var(--teal-wash)]/40" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        {i === 0 && <Pill tone="teal">优先级 1</Pill>}
                        <span className="mono text-[10px] text-[var(--muted)]">{r.direction.en}</span>
                      </div>
                      <h3 className="serif text-[19px] mt-1.5">{r.direction.name}</h3>
                    </div>
                    <div className="text-right max-w-[96px]">
                      <div className="text-[12px] leading-tight">{r.strength}</div>
                      <div className="text-[10px] text-[var(--muted)] mt-1">证据判断</div>
                    </div>
                  </div>
                  <p className="text-[12.5px] text-[var(--muted)] mt-2 leading-relaxed min-h-[36px]">{r.direction.tagline}</p>
                  <div className="space-y-1.5 mt-3 text-[12.5px]">
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--muted)]">入门门槛</span>
                      <span>{r.direction.entry}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--muted)]">主要缺口</span>
                      <span className="truncate">{r.gap || "—"}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    <Btn
                      size="sm"
                      variant={active ? "solid" : "ghost"}
                      className="flex-1"
                      onClick={() => {
                        selectDirection(r.direction.id);
                        setExpanded(r.direction.id);
                      }}
                    >
                      {active ? "已选定" : "选定这个方向"}
                    </Btn>
                    <button
                      className="text-[10.5px] text-[var(--muted)] underline underline-offset-4"
                      onClick={() => setExpanded(expanded === r.direction.id ? null : r.direction.id)}
                    >
                      看依据
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {ranked.slice(3).map((r) => (
            <div key={r.direction.id} className="card-flat px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="mono text-[10px] text-[var(--muted)]">{r.direction.en}</span>
                <span className="text-[13px] font-medium">{r.direction.name}</span>
                <span className="text-[11px] text-[var(--muted)]">{r.direction.tagline}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-[var(--muted)]">{r.strength}</span>
                <Btn size="sm" variant="ghost" onClick={() => selectDirection(r.direction.id)}>
                  选定
                </Btn>
              </div>
            </div>
          ))}

          {expanded && (
            <div className="card p-5 md:p-6 fade-up">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <Eyebrow>WHY THIS DIRECTION</Eyebrow>
                  <h3 className="serif text-[20px] mt-1">{DIRECTION_MAP[expanded]?.name} · 依据</h3>
                </div>
                <Pill tone="gold">示意画像，非 O*NET 正式分数</Pill>
              </div>
              <div className="grid lg:grid-cols-[1fr_1fr] gap-6 items-center">
                <Radar
                  labels={RADAR_LABELS}
                  size={340}
                  series={[
                    { name: "你的证据画像", color: "#0f5c53", values: userRadar },
                    { name: "方向内容要求（示意）", color: "#a9532e", values: directionRadar(expanded), dashed: true, fill: false },
                  ]}
                />
                <div>
                  <div className="text-[12.5px] text-[var(--ink-2)] leading-relaxed">{DIRECTION_MAP[expanded]?.intro}</div>
                  <div className="mt-3 space-y-2">
                    {Object.entries(DIRECTION_MAP[expanded]?.contentWants ?? {})
                      .sort((a, b) => b[1] - a[1])
                      .map(([facet, w]) => (
                        <div key={facet} className="grid grid-cols-[86px_1fr_64px] items-center gap-2">
                          <span className="text-[12.5px] text-[var(--muted)]">
                            {stats[facet]?.facet.label ?? facet}
                          </span>
                          <ScoreBar value={(stats[facet]?.score ?? 45)} />
                          <span className="text-[10.5px] text-[var(--muted)] text-right">
                            {Math.round(w * 100)}% 权重
                          </span>
                        </div>
                      ))}
                  </div>
                  <div className="mt-4 rounded-[8px] border border-dashed border-[var(--line-strong)] p-3 text-[11px] text-[var(--muted)] leading-relaxed">
                    匹配度 = Σ(面向分数 × 方向权重)。未知面向按 50 参与，因此当“未知”很多时，分数会向中间靠拢，并降低置信度。
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Btn
                      size="sm"
                      onClick={() => {
                        selectDirection(expanded);
                        goTab("skills");
                      }}
                    >
                      去测这个方向 →
                    </Btn>
                    <Link href="/tasks" className="btn btn-ghost btn-sm">
                      先做任务验证
                    </Link>
                  </div>
                </div>
              </div>

              <div className="mt-6 border-t border-[var(--line)] pt-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <Eyebrow>CAREER PATH</Eyebrow>
                    <h4 className="serif text-[19px] mt-1">
                      {anchorRole && anchorRole.directionId === expanded
                        ? `从「${anchorRole.title}」出发，通常怎么走`
                        : "这个方向通常怎么往前走"}
                    </h4>
                  </div>
                  <span className="text-[11px] text-[var(--muted)]">按公开岗位职责归纳，是参考不是承诺</span>
                </div>
                <div className="grid md:grid-cols-3 gap-3 mt-4">
                  {[
                    {
                      stage: "0–1 年 · 入门",
                      role: "先把基础动作做稳",
                      body: `围绕 ${
                        DIRECTION_MAP[expanded]?.skills
                          .slice(0, 3)
                          .map((s) => s.name)
                          .join(" / ") || "核心技能"
                      } 完成可交付的小任务，能说清自己每一步在做什么。`,
                      signal: "做完一件事后，你愿不愿意再做第二遍。",
                    },
                    {
                      stage: "1–3 年 · 独立",
                      role: "独立负责一类事",
                      body: "从“完成步骤”变成“对结果负责”：自己拆任务、找资源、处理返工，开始积累可复用的方法。",
                      signal: "没有人盯着时，你还会不会主动把问题追到底。",
                    },
                    {
                      stage: "3–5 年 · 分叉",
                      role: "专精、带人或转岗",
                      body: `往深处做专家，或带 1–3 人小组；也可以迁到 ${
                        ranked
                          .filter((r) => r.direction.id !== expanded)
                          .slice(0, 2)
                          .map((r) => r.direction.name)
                          .join(" / ")
                      }。`,
                      signal: "你更享受把事做深，还是把人带顺。",
                    },
                  ].map((s) => (
                    <div key={s.stage} className="rounded-[8px] border border-[var(--line)] bg-white/35 p-4">
                      <div className="mono text-[10.5px] text-[var(--teal-deep)]">{s.stage}</div>
                      <div className="text-[13.5px] font-medium mt-1">{s.role}</div>
                      <p className="text-[12.5px] text-[var(--ink-2)] mt-1.5 leading-relaxed">{s.body}</p>
                      <p className="text-[10.5px] text-[var(--muted)] mt-2">判断信号：{s.signal}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {ranked.every((r) => r.unknownCount >= 3) && (
            <div className="card-flat p-4 text-[12.5px] text-[var(--muted)]">
              提示：多数面向仍是“未知”，当前匹配度主要来自很少的证据，只能作为探索顺序参考。
              <Link href="/explore" className="ml-1 underline underline-offset-4 hover:text-[var(--teal-deep)]">继续做情景 →</Link>
            </div>
          )}
        </div>
      )}

      {tab === "skills" && (
        <div className="space-y-4">
          {!selected ? (
            <div className="card p-8 text-center">
              <h3 className="serif text-[21px]">先选一个方向</h3>
              <p className="text-[12.5px] text-[var(--muted)] mt-1.5 mb-4">技能测评按方向加载不同题组，避免所有人做同一套题。</p>
              <Btn size="sm" onClick={() => goTab("directions")}>去选方向</Btn>
            </div>
          ) : (
            <div className="grid lg:grid-cols-[1fr_310px] gap-5 items-start">
              <div className="card overflow-hidden">
                <div className="px-5 md:px-6 py-4 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Eyebrow>A2 / SKILL CHECK</Eyebrow>
                    <h3 className="serif text-[19px] mt-1">{selected.name} · 行为锚定测评</h3>
                  </div>
                  <Pill tone="teal">{answeredQuestions}/{totalQuestions} 已答</Pill>
                </div>
                <SkillQuiz directionId={selectedId!} onDone={() => setTab("plan")} />
              </div>

              <aside className="space-y-3">
                <div className="card p-5 text-center">
                  <Eyebrow>READINESS</Eyebrow>
                  <div className="mt-3 flex justify-center">
                    <Ring value={ready} size={104} />
                  </div>
                  <p className="text-[12.5px] text-[var(--muted)] mt-2">
                    按方向要求等级加权。未测技能按 L1 估算，会拉低准备度。
                  </p>
                  <button
                    className="text-[11px] text-[var(--muted)] underline underline-offset-4 mt-2"
                    onClick={() => goTab("plan")}
                  >
                    看学习路径 →
                  </button>
                </div>

                <div className="card p-4">
                  <Eyebrow>SKILL LEVELS</Eyebrow>
                  <div className="mt-2 space-y-2.5">
                    {selected.skills.map((s) => {
                      const cur = levels[s.id];
                      return (
                        <div key={s.id}>
                          <div className="flex items-center justify-between text-[12.5px]">
                            <span>{s.name}</span>
                            <span className="mono text-[10.5px] text-[var(--muted)]">
                              L{cur?.level ?? "—"} / 需 L{s.requiredLevel}
                              {cur?.verified ? " · 已验证" : ""}
                            </span>
                          </div>
                          <div className="score-bar mt-1">
                            <span style={{ width: `${((cur?.level ?? 0) / 4) * 100}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[10.5px] text-[var(--muted)] mt-3 leading-relaxed">
                    等级来自选项的行为锚点，不是自我评价。标注“已验证”表示你在真实项目/实习中用过。
                  </p>
                </div>
              </aside>
            </div>
          )}
        </div>
      )}

      {tab === "plan" && (
        <div className="space-y-4">
          {!selected ? (
            <div className="card p-8 text-center">
              <h3 className="serif text-[21px]">先选一个方向</h3>
              <p className="text-[12.5px] text-[var(--muted)] mt-1.5 mb-4">规划只详细展开当前阶段，长期路径折叠为参考。</p>
              <Btn size="sm" onClick={() => goTab("directions")}>去选方向</Btn>
            </div>
          ) : (
            <>
              <div className="card p-5">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <Eyebrow>A3 / LEARNING PATH</Eyebrow>
                    <h3 className="serif text-[20px] mt-1">{selected.name} · 学习路径</h3>
                    {anchorRole && (
                      <p className="text-[12.5px] text-[var(--muted)] mt-1">
                        目标岗位：{anchorRole.title}（来自探索报告）
                      </p>
                    )}
                    <p className="text-[12.5px] text-[var(--muted)] mt-1">当前等级 vs 方向要求，补齐成本按 L0→1 10h、L1→2 25h、L2→3 50h、L3→4 80h 估算。</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="mono text-[24px] leading-none">{ready}%</div>
                      <div className="text-[10px] text-[var(--muted)] mt-1">准备度</div>
                    </div>
                    <Ring value={ready} size={62} />
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {gaps.map((g) => (
                    <div key={g.skillId} className="flex flex-wrap items-center gap-3 rounded-[8px] border border-[var(--line)] bg-white/35 px-3 py-2.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ background: g.status === "ok" ? "var(--teal)" : g.status === "near" ? "var(--gold)" : "var(--clay)" }}
                      />
                      <span className="w-[150px] text-[12.5px]">{g.name}</span>
                      <span className="mono text-[11px] text-[var(--muted)]">L{g.current} → L{g.required}</span>
                      <span className="text-[10.5px] text-[var(--muted)] w-[52px] text-right">
                        {g.status === "ok" ? "已达标" : g.status === "near" ? "差 1 级" : "需补齐"}
                      </span>
                      <span className="text-[10.5px] text-[var(--muted)] ml-auto mono">{g.hours ? `${g.hours}h` : "—"}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Eyebrow>WEEKLY CAPACITY</Eyebrow>
                    <div className="text-[12.5px] mt-1">
                      每周可投入 <span className="mono text-[16px]">{state.weeklyHours}</span> 小时
                    </div>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={30}
                    step={2}
                    value={state.weeklyHours}
                    onChange={(e) => setWeeklyHours(Number(e.target.value))}
                    className="w-full sm:w-[280px] accent-[var(--teal)]"
                  />
                  <div className="text-[12.5px] text-[var(--muted)]">
                    阶段 A 约需 {weeklyLoad(plan, state.weeklyHours).weeks} 周 · 共 {weeklyLoad(plan, state.weeklyHours).total} 小时
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {plan.map((phase) => {
                  const isOpen = openPhase.includes(phase.id);
                  const doneCount = phase.tasks.filter((t) => state.planDone[t.id]).length;
                  return (
                    <div key={phase.id} className={`card overflow-hidden ${phase.id === "A" ? "border-[var(--teal)]" : ""}`}>
                      <button
                        className="w-full text-left px-5 py-4 flex flex-wrap items-center justify-between gap-3"
                        onClick={() =>
                          setOpenPhase((prev) => (prev.includes(phase.id) ? prev.filter((p) => p !== phase.id) : [...prev, phase.id]))
                        }
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center serif text-[14px] ${
                              phase.id === "A" ? "bg-[var(--teal)] text-[#f8f4ea]" : "border border-[var(--line-strong)] text-[var(--muted)]"
                            }`}
                          >
                            {phase.id}
                          </span>
                          <div>
                            <div className="text-[14px] font-medium">
                              {phase.name}
                              {phase.id === "A" && <span className="ml-2 text-[10.5px] text-[var(--teal-deep)]">当前阶段 · 详细展开</span>}
                            </div>
                            <div className="text-[11px] text-[var(--muted)]">
                              {phase.window} · {phase.goal}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-[var(--muted)]">
                          <span className="mono">{doneCount}/{phase.tasks.length}</span>
                          <span className="mono">{phase.totalHours}h</span>
                          <span>{isOpen ? "−" : "+"}</span>
                        </div>
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-4 fade-up">
                          <div className="overflow-x-auto rounded-[8px] border border-[var(--line)]">
                            <table className="table-clean">
                              <thead>
                                <tr>
                                  <th className="w-8">✓</th>
                                  <th>时间</th>
                                  <th>任务</th>
                                  <th>产出</th>
                                  <th className="w-16">工时</th>
                                </tr>
                              </thead>
                              <tbody>
                                {phase.tasks.map((t) => (
                                  <tr key={t.id}>
                                    <td>
                                      <input
                                        type="checkbox"
                                        checked={Boolean(state.planDone[t.id])}
                                        onChange={() => togglePlanTask(t.id)}
                                        className="accent-[var(--teal)]"
                                      />
                                    </td>
                                    <td className="whitespace-nowrap text-[12.5px] text-[var(--muted)]">{t.week}</td>
                                    <td>
                                      <div className={`text-[12.5px] ${state.planDone[t.id] ? "line-through text-[var(--muted)]" : ""}`}>
                                        {t.title}
                                      </div>
                                      <div className="text-[10px] text-[var(--muted)] mt-0.5">
                                        {t.type === "tech" ? "技术线" : t.type === "soft" ? "软技能" : "整合产出"}
                                      </div>
                                    </td>
                                    <td className="text-[12.5px] text-[var(--ink-2)]">{t.deliverable}</td>
                                    <td className="mono text-[12.5px]">{t.hours}h</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {phase.id === "A" && (
                            <p className="text-[10.5px] text-[var(--muted)] mt-2">
                              勾选任务后，准备度与后续阶段会重新计算。阶段 B/C 默认折叠，只作参考，不提前制造焦虑。
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="card-flat p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-[12.5px] text-[var(--muted)]">
                  已勾选 {planDone} / {planTasks.length} 个任务 · 规划只覆盖“达到目标岗位门槛”，不代表能力上限。
                </div>
                <LinkBtn href="/report" variant="ghost" size="sm">
                  回到探索报告
                </LinkBtn>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SkillQuiz({ directionId, onDone }: { directionId: string; onDone: () => void }) {
  const { state, saveSkillAnswer } = useStore();
  const questions = SKILL_QUESTIONS[directionId] ?? [];
  const answered = new Map(state.skillAnswers.map((r) => [r.questionId, r]));
  const firstUnanswered = questions.findIndex((q) => !answered.has(q.id));
  const [index, setIndex] = useState(firstUnanswered === -1 ? 0 : firstUnanswered);
  const q = questions[index];

  if (!q) {
    return (
      <div className="p-8 text-center">
        <h3 className="serif text-[20px]">这个方向暂时没有题组</h3>
        <p className="text-[12px] text-[var(--muted)] mt-1.5">MVP 只为部分方向提供了精简题组。</p>
      </div>
    );
  }

  const record = answered.get(q.id);
  const allDone = questions.every((item) => answered.has(item.id));

  return (
    <div className="p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="text-[12.5px] text-[var(--muted)]">
          {q.stage} · {q.skillName} · 第 {index + 1} / {questions.length} 题
        </div>
        <div className="flex items-center gap-1.5">
          {questions.map((item, i) => (
            <button
              key={item.id}
              onClick={() => setIndex(i)}
              className={`w-5 h-1.5 rounded-full ${answered.has(item.id) ? "bg-[var(--teal)]" : i === index ? "bg-[var(--clay)]" : "bg-[var(--line)]"}`}
              aria-label={`第 ${i + 1} 题`}
            />
          ))}
        </div>
      </div>

      <QuestionCard
        key={q.id}
        question={q}
        initialIndex={record?.optionIndex ?? null}
        initialVerified={record?.verified ?? false}
        onSave={(optionIndex, level, verified) => {
          const rec: SkillAnswerRecord = {
            questionId: q.id,
            direction: directionId,
            optionIndex,
            level,
            verified,
            answeredAt: new Date().toISOString(),
          };
          saveSkillAnswer(rec);
        }}
      />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--line)]">
        <button
          className="text-[12.5px] text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-40"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
        >
          ← 上一题
        </button>
        <div className="flex items-center gap-2">
          <button
            className="text-[12.5px] text-[var(--muted)] hover:text-[var(--ink)]"
            onClick={() => {
              if (index < questions.length - 1) setIndex(index + 1);
              else onDone();
            }}
          >
            跳过这题
          </button>
          <Btn
            size="sm"
            onClick={() => {
              if (index < questions.length - 1) setIndex(index + 1);
              else onDone();
            }}
          >
            {index === questions.length - 1 ? "完成测评 →" : "下一题 →"}
          </Btn>
        </div>
      </div>

      {allDone && (
        <div className="mt-4 rounded-[8px] border border-[var(--teal)]/40 bg-[var(--teal-wash)]/50 px-3.5 py-2.5 text-[12.5px] text-[var(--teal-deep)]">
          这个方向的题组已完成。准备度已更新，可以去「学习路径」看先补哪一项，或回「职业路径」看阶段目标。
        </div>
      )}
    </div>
  );
}

function QuestionCard({
  question,
  initialIndex,
  initialVerified,
  onSave,
}: {
  question: SkillQuestion;
  initialIndex: number | null;
  initialVerified: boolean;
  onSave: (optionIndex: number, level: number, verified: boolean) => void;
}) {
  const [picked, setPicked] = useState<number | null>(initialIndex);
  const [verified, setVerified] = useState(initialVerified);

  return (
    <div className="fade-up">
      <h4 className="serif text-[19px] leading-[1.5]">{question.title}</h4>
      <p className="text-[13px] text-[var(--ink-2)] mt-2 leading-relaxed">{question.prompt}</p>
      <div className="space-y-2 mt-4">
        {question.options.map((opt, i) => (
          <button
            key={opt.label}
            onClick={() => {
              setPicked(i);
              onSave(i, opt.level, verified);
            }}
            className={`w-full text-left rounded-[8px] border px-3.5 py-2.5 text-[12.5px] leading-relaxed transition-colors ${
              picked === i
                ? "border-[var(--teal)] bg-[var(--teal-wash)]"
                : "border-[var(--line)] bg-white/30 hover:border-[var(--teal)]"
            }`}
          >
            <span className="mono text-[10px] text-[var(--muted)] mr-2">{String.fromCharCode(65 + i)}</span>
            {opt.label}
          </button>
        ))}
      </div>
      <label className="inline-flex items-center gap-2 mt-3 text-[12.5px] text-[var(--muted)] cursor-pointer">
        <input
          type="checkbox"
          checked={verified}
          onChange={(e) => {
            setVerified(e.target.checked);
            if (picked != null) onSave(picked, question.options[picked].level, e.target.checked);
          }}
          className="accent-[var(--teal)]"
        />
        这项我在实际项目 / 实习中用过（未用过会标记“待验证”）
      </label>
    </div>
  );
}
