"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { overallConfidence, scenesProgress, taskProgress } from "@/lib/engine";
import { useStore } from "@/lib/store";
import { Btn, LinkBtn, Pill, ResetButton, Ring } from "@/components/ui";

const STEPS = [
  {
    index: "01",
    title: "聊聊你的经历",
    desc: "5 个问题，关于专业、课程和做过的事。不用准备，想到什么写什么。",
    href: "/interview",
    action: "开始访谈",
    time: "约 5 分钟",
  },
  {
    index: "02",
    title: "做几个情景选择",
    desc: "如果遇到这种情况，你会怎么做？选完补一句理由。",
    href: "/explore",
    action: "进入情景",
    time: "约 8 分钟",
  },
  {
    index: "03",
    title: "拿到画像和建议",
    desc: "一份可以修改的文字画像，以及值得先试的几个方向。",
    href: "/profile",
    action: "查看画像",
    time: "自动生成",
  },
];

export default function HomePage() {
  const { state, hydrated, loadDemo, reset } = useStore();
  const router = useRouter();
  const conf = overallConfidence(state);
  const scenes = scenesProgress(state);
  const tasks = taskProgress(state);
  const evidence = state.evidence.filter((e) => e.status === "active");

  const started = Boolean(state.intake.completedAt) || evidence.length > 0 || state.answers.length > 0;

  const next = (() => {
    if (!state.intake.completedAt) {
      return { href: "/interview", label: "开始访谈", hint: "先说说你投入过的一件事" };
    }
    if (scenes.done < 1) {
      return { href: "/explore", label: "做第一个情景", hint: "看看你在具体处境里怎么选" };
    }
    if (!state.profileText && !state.report) {
      return { href: "/profile", label: "生成画像", hint: "把已有回答整理成一段文字" };
    }
    if (tasks.done < 1) {
      return { href: "/tasks", label: "试一个小任务", hint: "用半小时验证一个假设" };
    }
    if (!state.report) {
      return { href: "/report", label: "生成报告", hint: "整理成一份可以修改的结论" };
    }
    return { href: "/report", label: "查看报告", hint: "补充新的证据，或去看具体岗位" };
  })();

  return (
    <div className="space-y-12">
      <section className="pt-4 md:pt-8 fade-up">
        <Pill tone="teal">给大学生的职业探索工具</Pill>
        <h1 className="text-[36px] sm:text-[46px] lg:text-[54px] leading-[1.15] tracking-tight mt-5 max-w-[760px]">
          选方向之前，
          <br />
          先看清<span className="text-[var(--teal-deep)]">自己怎么选。</span>
        </h1>
        <p className="text-[15px] text-[var(--ink-2)] mt-5 max-w-[560px] leading-[1.9]">
          用一次访谈、几组情景和一个小任务，分清三件事：
          <br className="hidden sm:block" />
          你愿意花时间做什么，能做好什么，又愿意忍受什么。
        </p>

        <div className="flex flex-wrap items-center gap-3 mt-7">
          <LinkBtn href={started ? next.href : "/interview"} className="!px-5 !py-3">
            {started ? next.label : "开始探索"} <span aria-hidden>→</span>
          </LinkBtn>
          <Btn
            variant="ghost"
            onClick={() => {
              loadDemo();
              router.push("/profile");
            }}
          >
            先看一份示例
          </Btn>
        </div>
        <p className="text-[12.5px] text-[var(--ink-2)] mt-4 max-w-[520px]">
          认真花 15 分钟，比刷十篇经验帖更接近答案。
        </p>
        <p className="text-[11.5px] text-[var(--muted)] mt-1.5">
          约 15 分钟 · 可以随时中断 · 回答只保存在你的浏览器
        </p>
        <div className="mt-5 max-w-[560px] rounded-[9px] border border-[var(--line)] bg-white/35 px-4 py-3 text-[12px] leading-relaxed">
          <span className="text-[var(--teal-deep)] font-medium">可以放心写真实想法。</span>{" "}
          没有账号，记录只保存在这台设备的浏览器里，不会存到服务器，也没有数据库。
        </div>
      </section>

      <section className="border-y border-[var(--line)] py-9 md:py-11 fade-up">
        <p className="serif text-[24px] sm:text-[30px] leading-[1.55] max-w-[720px]">
          你的人生，值得被认真对待。
        </p>
        <div className="mt-4 space-y-2.5 max-w-[660px] text-[13px] text-[var(--ink-2)] leading-[1.95]">
          <p>
            确定一条职业道路，本来就需要时间。这不是做题，也不是心理测试，而更像一次和职业规划师的深谈：
            把你说过、做过、犹豫过的事，认真梳理一遍。
          </p>
          <p>
            你写下的每一句都会进入判断依据，不会被浪费。整个流程约 15 分钟，可以分几次完成。
            <span className="text-[var(--teal-deep)]"> 我们不评价你，只帮你看清自己。</span>
          </p>
        </div>
      </section>

      {started && (
        <section className="card p-5 md:p-6 fade-up">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="eyebrow">继续上次</div>
              <h2 className="serif text-[20px] mt-1">{next.hint}</h2>
              <p className="text-[12px] text-[var(--muted)] mt-1.5">
                {hydrated ? conf.value : 0}% 置信度 · {scenes.done}/4 个情景 · {tasks.done} 个任务 ·{" "}
                {evidence.length} 条证据
              </p>
            </div>
            <div className="flex items-center gap-4">
              <Ring value={hydrated ? conf.value : 0} size={56} />
              <LinkBtn href={next.href} size="sm">
                {next.label} →
              </LinkBtn>
            </div>
          </div>
        </section>
      )}

      <section>
        <div className="flex items-end justify-between gap-4 mb-4">
          <h2 className="serif text-[22px]">三步就够</h2>
          <span className="text-[11.5px] text-[var(--muted)]">不用一次做完</span>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {STEPS.map((s) => (
            <Link
              key={s.index}
              href={s.href}
              className="card p-5 group hover:border-[var(--teal)] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="mono text-[11px] text-[var(--muted)]">{s.index}</span>
                <span className="text-[10.5px] text-[var(--muted)]">{s.time}</span>
              </div>
              <h3 className="serif text-[19px] mt-3 group-hover:text-[var(--teal-deep)]">{s.title}</h3>
              <p className="text-[12.5px] text-[var(--ink-2)] mt-1.5 leading-relaxed">{s.desc}</p>
              <span className="inline-block text-[11.5px] text-[var(--teal-deep)] mt-3">
                {s.action} →
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-[var(--line)]">
        <p className="text-[11.5px] text-[var(--muted)] max-w-[620px] leading-relaxed">
          结果不构成心理测评结论。画像会保留反向证据和不确定的地方，你可以随时修改。
        </p>
        <Link
          href="/method"
          className="text-[11.5px] text-[var(--muted)] underline decoration-[var(--line-strong)] underline-offset-4 hover:text-[var(--teal-deep)]"
        >
          方法与边界 →
        </Link>
        <ResetButton scope="全部数据" onReset={reset} />
      </section>
    </div>
  );
}
