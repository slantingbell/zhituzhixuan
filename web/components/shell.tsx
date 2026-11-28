"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useEffect, useState } from "react";
import { apiUrl } from "@/lib/api";
import { overallConfidence } from "@/lib/engine";
import { useStore } from "@/lib/store";
import { AgentDrawer } from "./agent-drawer";
import { Kbd, Pill } from "./ui";

const NAV = [
  {
    group: "探索主线",
    items: [
      { href: "/", label: "工作台", index: "00" },
      { href: "/interview", label: "初始访谈", index: "01" },
      { href: "/explore", label: "情景探索", index: "02" },
      { href: "/profile", label: "证据画像", index: "03" },
      { href: "/tasks", label: "真实任务", index: "04" },
      { href: "/report", label: "探索报告", index: "05" },
    ],
  },
  {
    group: "辅助模块",
    items: [{ href: "/matching", label: "岗位匹配", index: "A1" }],
  },
  {
    group: "说明",
    items: [{ href: "/method", label: "方法论与边界", index: "M" }],
  },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, reset, loadDemo, hydrated } = useStore();
  const [agentOpen, setAgentOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [agentMode, setAgentMode] = useState<{ mode: "llm" | "rule"; model: string } | null>(null);

  useEffect(() => {
    fetch(apiUrl("/api/agent/status"))
      .then((r) => r.json())
      .then((d) => setAgentMode(d))
      .catch(() => setAgentMode({ mode: "rule", model: "本地规则 Agent" }));
  }, []);

  useEffect(() => {
    setMobileNav(false);
  }, [pathname]);

  const conf = overallConfidence(state);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <div className="min-h-screen flex">
        <aside className="hidden lg:flex flex-col w-[252px] shrink-0 border-r border-[var(--line)] bg-[color-mix(in_srgb,var(--paper)_75%,white)] sticky top-0 h-screen">
          <Link href="/" className="px-5 pt-6 pb-5 block group">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[10px] bg-[var(--ink)] text-[#f8f4ea] flex items-center justify-center serif text-[19px] transition-transform group-hover:-rotate-3">
                职
              </div>
              <div>
                <div className="serif text-[18px] leading-tight">职途智选</div>
                <div className="eyebrow !text-[9px] mt-0.5">CAREER COMPASS</div>
              </div>
            </div>
          </Link>

          <nav className="flex-1 overflow-y-auto px-3 pb-4">
            {NAV.map((group) => (
              <div key={group.group} className="mb-5">
                <div className="eyebrow px-3 mb-2 !text-[9.5px]">{group.group}</div>
                <div className="space-y-0.5">
                  {group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="nav-link"
                      data-active={isActive(item.href)}
                    >
                      <span className="flex items-center gap-2">
                        <span className="nav-index">{item.index}</span>
                        {item.label}
                      </span>
                      {item.href === "/report" && state.report && <span className="dot text-[var(--gold)]" />}
                    </Link>
                  ))}
                </div>
              </div>
            ))}

            <div className="mx-2 mt-2 p-3.5 rounded-[10px] border border-[var(--line)] bg-white/35">
              <div className="flex items-center justify-between mb-1.5">
                <span className="eyebrow !text-[9px]">当前置信度</span>
                <span className="mono text-[12px]">{hydrated ? conf.value : 0}%</span>
              </div>
              <div className="score-bar mb-2">
                <span style={{ width: `${hydrated ? conf.value : 0}%` }} />
              </div>
              <div className="text-[11px] text-[var(--muted)] leading-relaxed">
                {conf.label} · {state.evidence.filter((e) => e.status === "active").length} 条证据 ·{" "}
                {new Set(state.answers.map((a) => a.sceneId)).size}/4 情景
              </div>
            </div>
          </nav>

          <div className="px-4 py-3 border-t border-[var(--line)] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className={`dot ${agentMode?.mode === "llm" ? "text-[var(--teal)]" : "text-[var(--gold)]"}`} />
                {agentMode?.mode === "llm" ? "LLM Agent 已接入" : "本地规则 Agent"}
              </span>
              <span className="mono text-[9.5px] max-w-[96px] truncate" title={agentMode?.model}>
                {agentMode?.model}
              </span>
            </div>
            <div className="flex gap-2">
              <button className="btn btn-ghost btn-sm flex-1" onClick={loadDemo} title="载入完整示例">
                示例
              </button>
              <button
                className="btn btn-ghost btn-sm flex-1"
                onClick={() => {
                  if (window.confirm("清空本地全部探索记录？此操作不可撤销。")) reset();
                }}
              >
                重置
              </button>
            </div>
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          <header className="topbar lg:hidden">
            <div className="px-4 h-14 flex items-center justify-between">
              <Link href="/" className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-[8px] bg-[var(--ink)] text-[#f8f4ea] flex items-center justify-center serif text-[15px]">
                  职
                </div>
                <div>
                  <div className="serif text-[15px] leading-tight">职途智选</div>
                  <div className="eyebrow !text-[8px]">CAREER COMPASS</div>
                </div>
              </Link>
              <div className="flex items-center gap-2">
                <button className="btn btn-ghost btn-sm" onClick={() => setAgentOpen(true)}>
                  助手
                </button>
                <button
                  className="w-9 h-9 rounded-full border border-[var(--line)] flex items-center justify-center"
                  onClick={() => setMobileNav((v) => !v)}
                  aria-label="菜单"
                >
                  {mobileNav ? "×" : "≡"}
                </button>
              </div>
            </div>
            {mobileNav && (
              <div className="px-3 pb-3 grid grid-cols-2 gap-1 fade-up">
                {NAV.flatMap((g) => g.items).map((item) => (
                  <Link key={item.href} href={item.href} className="nav-link" data-active={isActive(item.href)}>
                    <span className="flex items-center gap-2">
                      <span className="nav-index">{item.index}</span>
                      {item.label}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </header>

          <main className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-10 py-7 md:py-9">
            {children}
            <footer className="mt-14 pt-6 border-t border-[var(--line)] text-[11.5px] text-[var(--muted)] leading-relaxed">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>职途智选 · 证据驱动的职业探索原型</span>
                <span className="flex items-center gap-2">
                  结果不构成心理测量学结论 <Kbd>MVP</Kbd>
                </span>
              </div>
              <p className="mt-2 max-w-[760px]">
                情景选择只是线索，不等于真实行为。画像保留支持证据、反向证据与不确定性；真实任务也不能完全代表日常工作。
              </p>
            </footer>
          </main>
        </div>
      </div>

      <button
        className="no-print fixed bottom-5 right-5 z-50 btn shadow-lg !px-4 !py-3"
        onClick={() => setAgentOpen(true)}
        aria-label="打开咨询助手"
      >
        <span className="dot text-[var(--gold)]" />
        咨询助手
      </button>

      <AgentDrawer open={agentOpen} onClose={() => setAgentOpen(false)} />
    </>
  );
}
