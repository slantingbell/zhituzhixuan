"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { MICRO_TASKS } from "@/lib/tasks";
import { overallConfidence, scenesProgress, taskProgress } from "@/lib/engine";
import { useStore } from "@/lib/store";
import { Btn, Eyebrow, LinkBtn, Pill, Ring, ScoreBar, SectionHead } from "@/components/ui";

const FLOW = [
  { key: "interview", href: "/interview", index: "01", title: "初始访谈", desc: "专业、课程、项目与真实困惑" },
  { key: "explore", href: "/explore", index: "02", title: "情景探索", desc: "四类情景，选择之后继续追问" },
  { key: "profile", href: "/profile", index: "03", title: "证据画像", desc: "五个维度，保留反向证据与未知" },
  { key: "tasks", href: "/tasks", index: "04", title: "真实任务", desc: "用一次微型体验验证假设" },
  { key: "report", href: "/report", index: "05", title: "探索报告", desc: "优先级、冲突与下一步" },
];

export default function HomePage() {
  const { state, hydrated, loadDemo } = useStore();
  const router = useRouter();
  const conf = overallConfidence(state);
  const scenes = scenesProgress(state);
  const tasks = taskProgress(state);
  const activeEvidence = state.evidence.filter((e) => e.status === "active");
  const topEvidence = [...activeEvidence].sort((a, b) => b.strength - a.strength).slice(0, 4);

  const doneMap: Record<string, boolean> = {
    interview: Boolean(state.intake.completedAt),
    explore: scenes.done >= 1,
    profile: activeEvidence.length >= 3,
    tasks: tasks.done > 0,
    report: Boolean(state.report),
  };
  const current =
    FLOW.find((f) => !doneMap[f.key])?.key ?? "report";

  const nextAction = (() => {
    if (!state.intake.completedAt) return { text: "从初始访谈开始：不需要完整，先说说你投入过的一件事。", href: "/interview", label: "开始访谈" };
    if (scenes.done < 1) return { text: "回到一个具体情境：面对陌生任务，你第一反应会怎么做？", href: "/explore", label: "进入情景" };
    if (activeEvidence.length < 6) return { text: "再完成一个情景，让画像中的“未知”减少一点。", href: "/explore", label: "继续探索" };
    if (tasks.done < 1) return { text: "找一个小任务验证：你是喜欢过程，还是只喜欢结果？", href: "/tasks", label: "开始任务" };
    if (!state.report) return { text: "把已有证据整理成一份可修正的探索报告。", href: "/report", label: "生成报告" };
    return { text: "去辅助模块看岗位匹配，或补充一条新的反向证据。", href: "/matching", label: "查看方向" };
  })();

  return (
    <div className="space-y-14">
      <section className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 lg:gap-12 items-start fade-up">
        <div className="pt-2">
          <div className="flex flex-wrap items-center gap-2 mb-5">
            <Pill tone="teal">AI CAREER EXPLORATION</Pill>
            <Pill>MVP v1.0</Pill>
            <Pill tone="gold">情景 + 证据 + 真实体验</Pill>
          </div>
          <h1 className="text-[38px] sm:text-[48px] lg:text-[56px] leading-[1.12] tracking-tight">
            不急着告诉你
            <br />
            <span className="text-[var(--teal-deep)]">适合什么，</span>
            <br />
            先让你看清
            <span className="relative inline-block">
              自己怎么选。
              <span className="absolute left-0 right-0 -bottom-1 h-[2px] bg-[var(--clay)]/60" />
            </span>
          </h1>
          <p className="text-[14.5px] text-[var(--ink-2)] mt-6 max-w-[560px] leading-[1.85]">
            面向已经选定专业、上过一两年课，却还说不清职业方向的大学生。系统不让你给自己打分，而是把你放进具体情境里，
            记录你的选择、理由与反事实反应，再用一次真实任务去验证。
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-7">
            <LinkBtn href={state.intake.completedAt ? "/explore" : "/interview"}>
              {state.intake.completedAt ? "继续探索" : "开始初始访谈"} <span aria-hidden>→</span>
            </LinkBtn>
            <Btn
              variant="ghost"
              onClick={() => {
                loadDemo();
                router.push("/profile");
              }}
            >
              载入完整示例
            </Btn>
            <Link href="/method" className="text-[12.5px] text-[var(--muted)] underline decoration-[var(--line-strong)] underline-offset-4 hover:text-[var(--teal-deep)]">
              先看方法与边界
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-4 mt-9 pt-6 border-t border-[var(--line)] max-w-[520px]">
            {[
              { n: "4", label: "类情景 · 12 个决策点" },
              { n: "5", label: "个画像维度" },
              { n: "23", label: "个画像面向" },
            ].map((s) => (
              <div key={s.label}>
                <div className="serif text-[28px] leading-none mono">{hydrated ? s.n : "—"}</div>
                <div className="text-[11px] text-[var(--muted)] mt-1.5 leading-snug">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5 md:p-6 relative overflow-hidden">
          <div className="absolute inset-0 hero-grid opacity-30 pointer-events-none" />
          <div className="relative">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Eyebrow>YOUR EXPLORATION STATE</Eyebrow>
                <h2 className="serif text-[21px] mt-1">探索进度</h2>
              </div>
              <Ring value={hydrated ? conf.value : 0} size={72} />
            </div>

            <div className="mt-5 space-y-2.5">
              {FLOW.map((f) => {
                const done = doneMap[f.key];
                const isCurrent = current === f.key;
                return (
                  <Link
                    key={f.key}
                    href={f.href}
                    className={`flex items-center justify-between gap-3 rounded-[9px] px-3 py-2.5 border transition-colors ${
                      isCurrent
                        ? "border-[var(--teal)] bg-[var(--teal-wash)]"
                        : "border-transparent hover:border-[var(--line)] hover:bg-white/40"
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="mono text-[10px] text-[var(--muted)]">{f.index}</span>
                      <span className="text-[13.5px] font-medium truncate">{f.title}</span>
                    </span>
                    <span className="text-[10.5px] shrink-0">
                      {done ? (
                        <span className="text-[var(--teal)]">已完成</span>
                      ) : isCurrent ? (
                        <span className="text-[var(--clay)]">进行中</span>
                      ) : (
                        <span className="text-[var(--muted)]">未开始</span>
                      )}
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-[var(--line)]">
              <div className="flex items-center justify-between text-[11px] text-[var(--muted)] mb-1.5">
                <span>证据数量</span>
                <span className="mono">{activeEvidence.length} / 目标 20</span>
              </div>
              <ScoreBar value={Math.min(100, (activeEvidence.length / 20) * 100)} />
              <div className="mt-3 text-[11.5px] text-[var(--muted)]">
                置信度 {hydrated ? conf.value : 0}%（{conf.label}）· 已完成 {scenes.done}/4 个情景 · {tasks.done} 个真实任务
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="fade-up">
        <div className="card p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="mt-1.5 w-2 h-2 rounded-full bg-[var(--clay)] shrink-0" />
            <div>
              <Eyebrow>NEXT BEST ACTION</Eyebrow>
              <p className="text-[14.5px] mt-1">{nextAction.text}</p>
            </div>
          </div>
          <LinkBtn href={nextAction.href} variant="ghost" size="sm" className="shrink-0">
            {nextAction.label} →
          </LinkBtn>
        </div>
      </section>

      <section>
        <SectionHead
          index="HOW IT WORKS"
          title="一条主线，五个阶段"
          desc="每一步都可以跳过。跳过不是失败，只是让结论的置信度更低，并明确标出来。"
          right={<span className="text-[11.5px] text-[var(--muted)]">建议顺序 · 可回退 · 可修正</span>}
        />
        <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-3">
          {FLOW.map((f) => (
            <Link key={f.key} href={f.href} className="card-flat p-4 group hover:border-[var(--teal)] transition-colors">
              <div className="flex items-center justify-between">
                <span className="mono text-[11px] text-[var(--muted)]">{f.index}</span>
                {doneMap[f.key] ? <Pill tone="teal">已完成</Pill> : <span className="dot text-[var(--line-strong)]" />}
              </div>
              <h3 className="serif text-[17px] mt-3 group-hover:text-[var(--teal-deep)]">{f.title}</h3>
              <p className="text-[12px] text-[var(--muted)] mt-1.5 leading-relaxed">{f.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid lg:grid-cols-2 gap-5">
        <div className="card p-6">
          <Eyebrow>BOUNDARIES</Eyebrow>
          <h2 className="serif text-[22px] mt-1.5 mb-4">这个系统不做什么</h2>
          <ul className="space-y-3.5">
            {[
              ["不给你一个“适合职业”的结论", "输出的是探索优先级、支持证据与尚未解决的问题。"],
              ["不把情景选择当成真实行为", "选择只是线索，需要理由、反事实与真实任务交叉验证。"],
              ["不奖励“正确人格”", "没有正确选项、没有人格称号、没有职业等级。"],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="mono text-[10px] text-[var(--clay)] mt-1.5">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <div className="text-[13.5px] font-medium">{t}</div>
                  <div className="text-[12.5px] text-[var(--muted)] mt-0.5 leading-relaxed">{d}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="card p-6">
          <Eyebrow>EVIDENCE LEDGER</Eyebrow>
          <h2 className="serif text-[22px] mt-1.5 mb-1">每条结论都要能追溯</h2>
          <p className="text-[12.5px] text-[var(--muted)] mb-4">下面是最近记录的线索示例，包含支持与反向证据。</p>
          <div className="space-y-2.5">
            {(topEvidence.length ? topEvidence : [
              { id: "s1", statement: "技术情景：选择先写最小实验验证", polarity: "support", sourceLabel: "情景 · 陌生的技术问题", strength: 3 },
              { id: "s2", statement: "团队情景：主动组织分歧收敛", polarity: "support", sourceLabel: "情景 · 团队分歧", strength: 3 },
              { id: "s3", statement: "真实任务：对字段清洗感到消耗", polarity: "contradict", sourceLabel: "任务 · 数据分析", strength: 2 },
              { id: "s4", statement: "访谈：担心项目太浅，缺少实践证据", polarity: "contradict", sourceLabel: "访谈 · 项目经历", strength: 2 },
            ]).map((e) => (
              <div key={e.id} className="flex items-start gap-3 rounded-[8px] border border-[var(--line)] bg-white/35 px-3 py-2.5">
                <span
                  className="mt-1 w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ background: e.polarity === "support" ? "var(--teal)" : "var(--clay)" }}
                />
                <div className="min-w-0">
                  <div className="text-[12.5px] leading-snug">{e.statement}</div>
                  <div className="text-[10.5px] text-[var(--muted)] mt-0.5 flex items-center gap-2">
                    <span className="tag">{e.polarity === "support" ? "支持" : "反向"}</span>
                    <span className="truncate">{e.sourceLabel}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Link href="/profile" className="inline-block mt-4 text-[12px] text-[var(--teal-deep)] underline underline-offset-4">
            打开完整证据库 →
          </Link>
        </div>
      </section>

      <section>
        <SectionHead
          index="THEORY → DESIGN"
          title="理论不是装饰，它决定了观察什么"
          desc="不同理论负责不同的观察目标，不把它们混成一套“人格分数”。"
        />
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">
          {[
            ["SJT", "情景判断", "用决策情境观察判断与应对方式，但只作为线索。"],
            ["CCT", "生涯建构", "通过经历访谈与追问，理解你如何解释自己的选择。"],
            ["SCCT", "社会认知", "把兴趣、自我效能、结果预期分开看，不混为一谈。"],
            ["LIFE DESIGN", "原型体验", "用低成本真实任务验证假设，而不是只靠想象。"],
          ].map(([en, zh, d]) => (
            <div key={en} className="card-flat p-4">
              <Eyebrow className="!text-[9.5px]">{en}</Eyebrow>
              <div className="serif text-[16px] mt-1">{zh}</div>
              <p className="text-[12px] text-[var(--muted)] mt-1.5 leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid md:grid-cols-3 gap-4">
        <Link href="/explore" className="card p-5 group hover:border-[var(--teal)] transition-colors">
          <div className="flex items-center justify-between">
            <Eyebrow>02 / CORE</Eyebrow>
            <span className="text-[var(--muted)] group-hover:text-[var(--teal)]">→</span>
          </div>
          <h3 className="serif text-[19px] mt-3">情景探索</h3>
          <p className="text-[12.5px] text-[var(--muted)] mt-1.5">四类主题，十二个决策点。选择之后，还要回答“为什么”。</p>
        </Link>
        <Link href="/tasks" className="card p-5 group hover:border-[var(--teal)] transition-colors">
          <div className="flex items-center justify-between">
            <Eyebrow>04 / VERIFY</Eyebrow>
            <span className="text-[var(--muted)] group-hover:text-[var(--teal)]">→</span>
          </div>
          <h3 className="serif text-[19px] mt-3">真实任务</h3>
          <p className="text-[12.5px] text-[var(--muted)] mt-1.5">{MICRO_TASKS.length} 个 20–30 分钟的任务，用来验证而不是考试。</p>
        </Link>
        <Link href="/matching" className="card p-5 group hover:border-[var(--clay)] transition-colors">
          <div className="flex items-center justify-between">
            <Eyebrow>A1 / AUXILIARY</Eyebrow>
            <Pill tone="clay">辅助模块</Pill>
          </div>
          <h3 className="serif text-[19px] mt-3">岗位匹配</h3>
          <p className="text-[12.5px] text-[var(--muted)] mt-1.5">方向推荐、技能测评、实习岗位与学习规划，全链路可追溯。</p>
        </Link>
      </section>
    </div>
  );
}
