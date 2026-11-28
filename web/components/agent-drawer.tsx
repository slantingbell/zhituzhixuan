"use client";

import React, { useEffect, useRef, useState } from "react";
import { CITIES } from "@/lib/jobs";
import { FACET_MAP } from "@/lib/profile-config";
import { DIRECTIONS } from "@/lib/directions";
import { extractFromText, makeId, rankDirections } from "@/lib/engine";
import { useStore } from "@/lib/store";
import { Eyebrow, Kbd, Pill } from "./ui";

interface Msg {
  role: "agent" | "user";
  text: string;
}

const QUICK = ["我下一步做什么？", "为什么这样推荐？", "我更想去上海", "别太加班"];

export function AgentDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, stats, updateIntake, addEvidence, selectDirection } = useStore();
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "agent",
      text: "我是你的探索助手。你可以用一句话补充偏好，比如“我更想去上海”“别太加班”，或者问我“为什么这样推荐”。我会把可核验的部分记成新证据，不会直接改写结论。",
    },
  ]);
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const reply = (text: string) => setMessages((m) => [...m, { role: "agent", text }]);

  const send = (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text) return;
    setMessages((m) => [...m, { role: "user", text }]);
    setInput("");
    window.setTimeout(() => handle(text), 220);
  };

  const handle = (text: string) => {
    const city = CITIES.find((c) => text.includes(c.name));
    const dir = DIRECTIONS.find((d) => text.includes(d.name.replace("开发", "")) || text.includes(d.name));
    const wantsReason = /为什么|依据|理由|怎么推荐/.test(text);
    const wantsNext = /下一步|接下来|做什么|怎么办/.test(text);
    const extra: string[] = [];

    if (city) {
      updateIntake({ targetCity: city.name });
      extra.push(`已把目标城市更新为「${city.name}」，岗位数量与城市契合会同步重算。`);
    }
    if (dir) {
      selectDirection(dir.id);
      extra.push(`已把探索方向切到「${dir.name}」，测评与规划会锚定这个方向。`);
    }
    if (/加班|996|平衡|强度/.test(text) && !/不加班|别太|少/.test(text)) {
      extra.push("记下你对工作强度的关注，但这需要和“成长/收入”的取舍一起看，先标为待验证。");
    }
    if (/不加班|别太加班|平衡|生活/.test(text)) {
      addEvidence([
        {
          id: makeId("ev"),
          dimension: "values",
          facet: "v_balance",
          polarity: "support",
          strength: 2,
          statement: "通过对话补充：更看重工作与生活的边界",
          quote: text,
          source: "manual",
          sourceLabel: "咨询助手 · 补充偏好",
          status: "active",
          createdAt: new Date().toISOString(),
        },
      ]);
      extra.push("已记录一条新证据：工作生活平衡的优先级（来源：你的补充，尚未经过真实任务验证）。");
    }
    if (/薪|收入|工资|钱/.test(text) && !/不看重/.test(text)) {
      addEvidence([
        {
          id: makeId("ev"),
          dimension: "values",
          facet: "v_income",
          polarity: "support",
          strength: 2,
          statement: "通过对话补充：收入是重要考量",
          quote: text,
          source: "manual",
          sourceLabel: "咨询助手 · 补充偏好",
          status: "active",
          createdAt: new Date().toISOString(),
        },
      ]);
      extra.push("已记录一条关于收入的证据，会同时影响职业价值与岗位排序。");
    }

    if (wantsReason) {
      const ranked = rankDirections(state, stats).slice(0, 3);
      const known = Object.values(stats)
        .filter((s) => s.score != null)
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
        .slice(0, 3);
      reply(
        `当前方向排序来自你已有的 ${state.evidence.filter((e) => e.status === "active").length} 条证据，而不是岗位热度：\n\n${ranked
          .map((r, i) => `${i + 1}. ${r.direction.name}：${r.match} 分，${r.strength}`)
          .join("\n")}\n\n最明显的线索是：${known.map((k) => k.facet.label).join("、") || "证据仍不足"}。点开任意方向卡可以看它对应哪些证据。`,
      );
      return;
    }

    if (wantsNext) {
      const unknown = Object.values(stats).filter((s) => s.status === "unknown").slice(0, 2);
      reply(
        `建议按这个顺序推进：\n\n1. ${
          new Set(state.answers.map((a) => a.sceneId)).size < 4
            ? "先完成剩下的情景，至少让四类场景各留下一次选择"
            : "回到画像，挑一个“存在冲突”的维度"
        }\n2. ${
          state.tasks.some((t) => t.completedAt)
            ? "在岗位匹配里完成一次技能测评，校准准备度"
            : "完成一个真实微型任务，用它检验虚拟情景里的判断"
        }\n3. ${
          unknown.length ? `针对「${unknown[0].facet.label}」设计一次反向验证` : "找一个从业者聊 20 分钟，问日常而不是前景"
        }`,
      );
      return;
    }

    if (extra.length) {
      reply(extra.join("\n\n"));
      return;
    }

    const candidates = extractFromText(text, "agent", "对话补充").slice(0, 2);
    if (candidates.length) {
      addEvidence(
        candidates.map((c) => ({
          id: makeId("ev"),
          dimension: FACET_MAP[c.facet].dimension,
          facet: c.facet,
          polarity: c.polarity,
          strength: 1,
          statement: `对话中提及：${c.statement}`,
          quote: text,
          source: "agent",
          sourceLabel: "咨询助手 · 自由输入",
          status: "active",
          createdAt: new Date().toISOString(),
        })),
      );
      reply(
        `我先把它记成 ${candidates.length} 条弱证据（${candidates
          .map((c) => FACET_MAP[c.facet]?.label)
          .filter(Boolean)
          .join("、")}），不会直接改变结论。如果你能补充一个具体经历，证据强度会更高。`,
      );
      return;
    }

    reply(
      "这句话里还没有可核验的行为细节。可以试着补充：什么时候、和谁、你实际做了什么、结果如何。或者直接说“我更想去上海”“别太加班”，我会更新对应偏好。",
    );
  };

  if (!open) return null;

  return (
    <>
      <div className="drawer-backdrop no-print" onClick={onClose} />
      <aside className="drawer no-print" role="dialog" aria-label="咨询助手">
        <header className="px-5 py-4 border-b border-[var(--line)] flex items-center justify-between gap-3">
          <div>
            <Eyebrow>EXPLORATION ASSISTANT</Eyebrow>
            <div className="serif text-[18px] mt-0.5">咨询助手</div>
          </div>
          <div className="flex items-center gap-2">
            <Pill tone="teal">
              <span className="dot" /> 本地意图解析
            </Pill>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--ink)]"
              aria-label="关闭"
            >
              ×
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`max-w-[92%] rounded-[12px] px-3.5 py-2.5 text-[13px] leading-[1.7] whitespace-pre-wrap ${
                m.role === "user"
                  ? "ml-auto bg-[var(--ink)] text-[#f8f4ea]"
                  : "bg-white/55 border border-[var(--line)] text-[var(--ink-2)]"
              }`}
            >
              {m.text}
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <div className="px-5 py-3 border-t border-[var(--line)]">
          <div className="flex flex-wrap gap-2 mb-2.5">
            {QUICK.map((q) => (
              <button
                key={q}
                onClick={() => send(q)}
                className="text-[11.5px] px-2.5 py-1 rounded-full border border-[var(--line)] text-[var(--muted)] hover:border-[var(--teal)] hover:text-[var(--teal-deep)]"
              >
                {q}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="用一句话补充你的偏好…"
              className="field !py-2.5 !text-[13px]"
            />
            <button className="btn btn-sm shrink-0" onClick={() => send()}>
              发送
            </button>
          </div>
          <p className="text-[10.5px] text-[var(--muted)] mt-2 flex items-center gap-1.5">
            <Kbd>↵</Kbd> 发送 · 所有补充都会标注来源，可在画像中撤回
          </p>
        </div>
      </aside>
    </>
  );
}
