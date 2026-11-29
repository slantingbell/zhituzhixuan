"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { DIMENSION_MAP } from "@/lib/profile-config";
import { type Scene, type SceneNode } from "@/lib/scenes";
import { builtinScenes } from "@/lib/scene-packs";
import { apiUrl } from "@/lib/api";
import { classifyMajor } from "@/lib/major";
import { useStore } from "@/lib/store";
import type { Evidence } from "@/lib/types";
import { Btn, Eyebrow, LinkBtn, Pill, ResetButton, SectionHead } from "@/components/ui";
import { MicButton } from "@/components/voice-input";

export default function ExplorePage() {
  const { state, hydrated, addSceneAnswer, setScenePack, resetScenes } = useStore();
  const discipline = classifyMajor(state.intake.major);
  const storedPack = state.scenePack;
  const scenes: Scene[] =
    storedPack && storedPack.majorKey === discipline.key ? storedPack.scenes : builtinScenes(discipline.key);
  const [activeSceneId, setActiveSceneId] = useState<string>(scenes[0]?.id ?? "");
  const [activeNodeId, setActiveNodeId] = useState<string>(scenes[0]?.nodes[0]?.id ?? "");
  const [initialized, setInitialized] = useState(false);
  const [packBusy, setPackBusy] = useState(false);
  const requestedRef = useRef("");

  const allNodes = useMemo(
    () => scenes.flatMap((s) => s.nodes.map((n) => ({ sceneId: s.id, nodeId: n.id }))),
    [scenes],
  );
  const answered = useMemo(() => new Set(state.answers.map((a) => a.nodeId)), [state.answers]);
  const firstUnanswered = allNodes.find((n) => !answered.has(n.nodeId));

  useEffect(() => {
    if (!hydrated || initialized) return;
    if (firstUnanswered) {
      setActiveSceneId(firstUnanswered.sceneId);
      setActiveNodeId(firstUnanswered.nodeId);
    }
    setInitialized(true);
  }, [hydrated, firstUnanswered, initialized]);

  useEffect(() => {
    const major = state.intake.major.trim();
    if (major.length < 2) return;
    if (storedPack?.major === major && storedPack.majorKey === discipline.key) return;
    const key = `${discipline.key}:${major}`;
    if (requestedRef.current === key) return;
    requestedRef.current = key;
    setPackBusy(true);
    let cancelled = false;
    fetch(apiUrl("/api/agent/scenes"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ major, grade: state.intake.grade }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d?.scenes?.length) {
          const scenesWithOrder = d.scenes.map((s: Scene, i: number) => ({ ...s, order: i + 1 }));
          setScenePack({
            majorKey: discipline.key,
            major,
            scenes: scenesWithOrder,
            mode: "llm",
            generatedAt: new Date().toISOString(),
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPackBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [state.intake.major, state.intake.grade, discipline.key, storedPack, setScenePack]);

  const scene: Scene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0];
  const nodeIndex = Math.max(0, scene.nodes.findIndex((n) => n.id === activeNodeId));
  const node = scene.nodes[nodeIndex] ?? scene.nodes[0];
  const isAnswered = answered.has(node.id);

  const goNext = () => {
    const currentGlobal = allNodes.findIndex((n) => n.nodeId === node.id);
    const next =
      allNodes.slice(currentGlobal + 1).find((n) => !answered.has(n.nodeId)) ??
      allNodes[Math.min(allNodes.length - 1, currentGlobal + 1)];
    if (next) {
      setActiveSceneId(next.sceneId);
      setActiveNodeId(next.nodeId);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const selectScene = (s: Scene) => {
    const target = s.nodes.find((n) => !answered.has(n.id)) ?? s.nodes[s.nodes.length - 1];
    setActiveSceneId(s.id);
    setActiveNodeId(target.id);
  };

  const completed = answered.size;
  const nextScene = scene.nodes[nodeIndex + 1];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHead
          index="STAGE 02 / SITUATION"
          title="真实处境，没有标准答案"
          desc="遇到这种情形，你会怎么做？可以多选，也可以自己写。"
        />
        <div className="flex items-center gap-2 pb-1">
          <Pill tone="teal">{completed} / {allNodes.length} 已记录</Pill>
          <LinkBtn href="/profile" variant="ghost" size="sm">
            查看画像
          </LinkBtn>
          <ResetButton scope="情景" onReset={resetScenes} />
        </div>
      </div>

      <p className="text-[11.5px] text-[var(--muted)] rounded-[8px] border border-[var(--line)] bg-white/35 px-3.5 py-2.5">
        可以放心选：你的选择和补充只保存在本机浏览器，不会存档到服务器。
      </p>

      <div className="card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 text-[11.5px] text-[var(--muted)]">
            <span className="dot text-[var(--teal)]" />
            {discipline.label}
            {storedPack?.majorKey === discipline.key ? " · 按你的专业生成" : " · 内置同领域情景"}
            {packBusy && " · 正在按专业定制…"}
          </div>
          <div className="flex items-center gap-3">
            <button
              className="text-[10.5px] text-[var(--teal-deep)] underline underline-offset-4"
              onClick={() => {
                if (!state.intake.major.trim()) return;
                requestedRef.current = "";
                setScenePack(null);
              }}
              disabled={packBusy || !state.intake.major.trim()}
            >
              按专业重新生成
            </button>
            <span className="mono text-[10.5px] text-[var(--muted)]">{Math.round((completed / allNodes.length) * 100)}%</span>
          </div>
        </div>
        <div className="score-bar">
          <span style={{ width: `${(completed / allNodes.length) * 100}%` }} />
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-2 mt-3">
          {scenes.map((s) => {
            const doneCount = s.nodes.filter((n) => answered.has(n.id)).length;
            const active = s.id === scene.id;
            return (
              <button
                key={s.id}
                onClick={() => selectScene(s)}
                className={`text-left rounded-[8px] border px-3 py-2.5 transition-colors ${
                  active ? "border-[var(--teal)] bg-[var(--teal-wash)]" : "border-[var(--line)] hover:border-[var(--teal)]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="mono text-[10px] text-[var(--muted)]">{s.code}</span>
                  <span className="text-[10px] text-[var(--muted)] mono">{doneCount}/{s.nodes.length}</span>
                </div>
                <div className="text-[12.5px] font-medium mt-0.5">{s.title}</div>
                <div className="text-[10.5px] text-[var(--muted)] mt-0.5 truncate">{s.observation}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid lg:grid-cols-[290px_1fr] gap-6 items-start">
        <aside className="space-y-3 lg:sticky lg:top-6">
          <div className="card p-4">
            <Eyebrow>SCENE {scene.code}</Eyebrow>
            <h2 className="serif text-[19px] mt-1.5">{scene.title}</h2>
            <p className="text-[12px] text-[var(--muted)] mt-1">{scene.subtitle}</p>
            {scene.community && (
              <p className="text-[10.5px] text-[var(--muted)] mt-2 leading-relaxed border-l-2 border-[var(--gold)]/40 pl-2">
                {scene.community}
              </p>
            )}
            <div className="mt-3 space-y-2">
              {scene.nodes.map((n, i) => {
                const done = answered.has(n.id);
                const current = n.id === node.id;
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      setActiveSceneId(scene.id);
                      setActiveNodeId(n.id);
                    }}
                    className={`w-full text-left rounded-[8px] px-2.5 py-2 border transition-colors ${
                      current ? "border-[var(--teal)] bg-[var(--teal-wash)]" : "border-transparent hover:border-[var(--line)]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`mono text-[10px] ${done ? "text-[var(--teal)]" : "text-[var(--muted)]"}`}>
                        {done ? "✓" : `0${i + 1}`}
                      </span>
                      <span className="text-[12.5px] truncate">{n.title}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 pt-3 border-t border-[var(--line)] text-[11.5px] text-[var(--muted)] leading-relaxed">
              <span className="text-[var(--ink)]">本次观察：</span>
              {node.observation}
            </div>
          </div>

          <div className="card-flat p-4">
            <Eyebrow className="!text-[9.5px]">如果已答完</Eyebrow>
            <p className="text-[11.5px] text-[var(--muted)] mt-1.5 leading-relaxed">
              已记录的选择会保留，不会为了“更好看”被覆盖。想验证新的判断，请去做真实任务，而不是重做情景。
            </p>
          </div>
        </aside>

        <div className="card overflow-hidden">
          <div className="px-6 md:px-8 py-4 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 mono text-[10.5px] text-[var(--muted)]">
              <span>{scene.code}</span>
              <span>/</span>
              <span>NODE {nodeIndex + 1} OF {scene.nodes.length}</span>
            </div>
            <Pill>非测评 · 无正确答案</Pill>
          </div>

          <div className="p-6 md:p-8">
            <h2 className="serif text-[24px] md:text-[28px] leading-[1.35]">{node.title}</h2>
            <p className="text-[13.5px] text-[var(--ink-2)] leading-[1.9] mt-4 max-w-[700px]">{node.context}</p>
            <div className="mt-6 pl-4 border-l-2 border-[var(--teal)]">
              <p className="serif text-[19px] md:text-[21px] leading-[1.6]">{node.prompt}</p>
            </div>

            <ScenePlayer
              key={node.id}
              scene={scene}
              node={node}
              isAnswered={isAnswered}
              onComplete={(args) => {
                return addSceneAnswer({ ...args, sceneId: scene.id, sceneTitle: scene.title, node });
              }}
              onNext={goNext}
              hasNext={answered.size < allNodes.length}
              missedNode={nextScene?.title}
            />
          </div>
        </div>
      </div>

      {completed === allNodes.length && (
        <div className="card p-6 md:p-8 border-[var(--teal)] bg-[var(--teal-wash)]/40">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Eyebrow>SCENES COMPLETE</Eyebrow>
              <h3 className="serif text-[22px] mt-1">情景部分已经走完，但结论还没有成立</h3>
              <p className="text-[13px] text-[var(--ink-2)] mt-1.5 max-w-[620px]">
                下一步不是看排名，而是去画像里找出“存在冲突”和“仍然未知”的地方，然后用一个真实任务验证它。
              </p>
            </div>
            <div className="flex gap-2">
              <LinkBtn href="/tasks" variant="clay" size="sm">
                去做真实任务
              </LinkBtn>
              <LinkBtn href="/profile" variant="ghost" size="sm">
                查看证据画像
              </LinkBtn>
            </div>
          </div>
        </div>
      )}

      <p className="text-[11.5px] text-[var(--muted)] max-w-[760px]">
        说明：情景选择不是用户真实行为的直接测量。系统会同时记录“你认为应该怎么做”和“你实际会怎么做”，并结合追问与真实任务提高可信度。
        <Link href="/method" className="underline underline-offset-4 ml-1 hover:text-[var(--teal-deep)]">
          了解方法边界
        </Link>
      </p>
    </div>
  );
}

function ScenePlayer({
  scene,
  node,
  isAnswered,
  onComplete,
  onNext,
  hasNext,
  missedNode,
}: {
  scene: Scene;
  node: SceneNode;
  isAnswered: boolean;
  onComplete: (args: {
    options: SceneNode["options"];
    instruction: "would" | "should";
    reason: string;
    note?: string;
    customOption?: string;
    followups: { question: string; answer: string }[];
  }) => Evidence[];
  onNext: () => void;
  hasNext: boolean;
  missedNode?: string;
}) {
  const { state } = useStore();
  const existing = state.answers.find((a) => a.nodeId === node.id);
  const existingEvidence = state.evidence.filter(
    (e) => e.status === "active" && e.sourceLabel.startsWith(`${scene.title} · ${node.title}`),
  );

  const [instruction, setInstruction] = useState<"would" | "should">("would");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customText, setCustomText] = useState("");
  const [stage, setStage] = useState<"choose" | "reason" | "follow" | "recap">("choose");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [follow1, setFollow1] = useState("");
  const [follow2, setFollow2] = useState("");
  const [created, setCreated] = useState<Evidence[]>([]);

  const selectedOptions = node.options.filter((o) => selectedIds.includes(o.id));
  const customFilled = customText.trim().length >= 4;
  const followupQuestion = selectedOptions[0]?.followup;

  if (isAnswered && stage !== "recap") {
    return (
      <div className="mt-7">
        <div className="rounded-[10px] border border-[var(--line)] bg-white/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <Eyebrow className="!text-[9.5px]">RECORDED</Eyebrow>
            <Pill tone="teal">已记录 · 不做修改</Pill>
          </div>
          <div className="text-[13.5px]">
            <span className="text-[var(--muted)]">你的选择：</span>
            {existing?.optionLabel}
          </div>
          {existing?.reason && (
            <p className="text-[12.5px] text-[var(--ink-2)] mt-2 leading-relaxed">
              <span className="text-[var(--muted)]">理由：</span>
              {existing.reason}
            </p>
          )}
          {existing?.customOption && (
            <p className="text-[12.5px] text-[var(--ink-2)] mt-2 leading-relaxed">
              <span className="text-[var(--muted)]">我的做法：</span>
              {existing.customOption}
            </p>
          )}
          {existing?.note && (
            <p className="text-[12.5px] text-[var(--ink-2)] mt-2 leading-relaxed">
              <span className="text-[var(--muted)]">补充：</span>
              {existing.note}
            </p>
          )}
          {existing?.followups.map((f, i) => (
            <p key={i} className="text-[12.5px] text-[var(--ink-2)] mt-2 leading-relaxed">
              <span className="text-[var(--teal-deep)]">{f.question}</span>
              <br />
              {f.answer}
            </p>
          ))}
          <div className="flex flex-wrap gap-1.5 mt-3">
            {existingEvidence.slice(0, 6).map((e) => (
              <span key={e.id} className={`pill ${e.polarity === "support" ? "pill-teal" : "pill-clay"}`}>
                {DIMENSION_MAP[e.dimension].label} · {e.polarity === "support" ? "支持" : "反向"}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-5 flex items-center justify-between">
          <span className="text-[11.5px] text-[var(--muted)]">
            {hasNext ? `下一个节点：${missedNode ?? "继续"}` : "这一情景已结束"}
          </span>
          <Btn size="sm" onClick={onNext}>
            继续 →
          </Btn>
        </div>
      </div>
    );
  }

  if (stage === "recap") {
    return (
      <div className="mt-7 fade-up">
        <div className="rounded-[10px] border border-[var(--teal)]/40 bg-[var(--teal-wash)]/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Eyebrow className="!text-[9.5px]">EVIDENCE RECORDED</Eyebrow>
            <Pill tone={created.length ? "teal" : "gold"}>{created.length ? "已写入证据库" : "原话已记录"}</Pill>
          </div>
          <p className="text-[13px] text-[var(--ink-2)] mt-2">
            {created.length
              ? `这条回答被拆成 ${created.length} 条线索。它们会参与画像，但不会直接变成职业结论。`
              : "这次自定义回答没有匹配到预设线索，但你的原话已经保存在这次情景记录里。"}
          </p>
          <div className="space-y-2 mt-3">
            {created.map((e) => (
              <div key={e.id} className="flex items-start gap-2.5 rounded-[8px] border border-[var(--line)] bg-white/55 px-3 py-2">
                <span
                  className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ background: e.polarity === "support" ? "var(--teal)" : "var(--clay)" }}
                />
                <div className="min-w-0">
                  <div className="text-[12.5px] leading-snug">{e.statement}</div>
                  <div className="text-[10.5px] text-[var(--muted)] mt-1">
                    {DIMENSION_MAP[e.dimension].label} / {e.polarity === "support" ? "支持证据" : "反向证据"} · 强度{" "}
                    {"●".repeat(e.strength)}
                    {"○".repeat(3 - e.strength)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <Link href="/profile" className="text-[12px] text-[var(--muted)] underline underline-offset-4 hover:text-[var(--teal-deep)]">
            看看它如何影响画像 →
          </Link>
          <Btn onClick={onNext}>
            {hasNext ? "下一个决策点 →" : "看看整体进度 →"}
          </Btn>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-7">
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-[11px] text-[var(--muted)]">回答指令：</span>
        {[
          { key: "would" as const, label: "如果是我，我会…", hint: "行为倾向" },
          { key: "should" as const, label: "我认为最有效的是…", hint: "知识判断" },
        ].map((opt) => (
          <button
            key={opt.key}
            onClick={() => setInstruction(opt.key)}
            className={`px-3 py-1.5 rounded-full border text-[11.5px] transition-colors ${
              instruction === opt.key
                ? "border-[var(--teal)] bg-[var(--teal-wash)] text-[var(--teal-deep)]"
                : "border-[var(--line)] text-[var(--muted)] hover:border-[var(--teal)]"
            }`}
          >
            {opt.label}
            <span className="ml-1.5 opacity-60">· {opt.hint}</span>
          </button>
        ))}
      </div>

      {stage === "choose" && (
        <>
          <p className="text-[11.5px] text-[var(--muted)] mb-3">
            可以多选。真实的决定往往不是单选——如果几个都成立，就都选上。
          </p>
          <div className="space-y-2.5">
            {node.options.map((opt) => {
              const on = selectedIds.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  className="choice"
                  data-selected={on}
                  onClick={() =>
                    setSelectedIds((ids) => (ids.includes(opt.id) ? ids.filter((x) => x !== opt.id) : [...ids, opt.id]))
                  }
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 w-4 h-4 rounded-[4px] border shrink-0 flex items-center justify-center text-[10px] ${
                        on ? "border-[var(--teal)] bg-[var(--teal)] text-white" : "border-[var(--line-strong)] text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                    <span className="text-[13.5px] leading-relaxed">{opt.label}</span>
                  </div>
                </button>
              );
            })}
            <div
              className={`rounded-[10px] border p-3.5 ${
                customFilled ? "border-[var(--teal)] bg-[var(--teal-wash)]/40" : "border-dashed border-[var(--line-strong)]"
              }`}
            >
              <div className="text-[12px] text-[var(--ink-2)] mb-1.5">以上都不完全是我，我想自己写：</div>
              <textarea
                className="field"
                rows={2}
                placeholder="例如：我会先判断这事是不是真的紧急，不紧急就等排期。"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
              />
              <div className="mt-2 flex justify-end">
                <MicButton onText={(t) => setCustomText((v) => (v ? `${v} ${t}` : t))} />
              </div>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11.5px] text-[var(--muted)]">
              {selectedOptions.length || customFilled
                ? "选好之后，我们还想知道你为什么会这样选。"
                : "没有更“正确”的选项，只有更像你的。"}
            </span>
            <Btn
              disabled={selectedOptions.length === 0 && !customFilled}
              onClick={() => {
                setStage("reason");
                window.scrollTo({ top: 120, behavior: "smooth" });
              }}
            >
              确认这个选择 →
            </Btn>
          </div>
        </>
      )}

      {stage === "reason" && (selectedOptions.length > 0 || customFilled) && (
        <div className="fade-up">
          <div className="rounded-[10px] border border-[var(--line)] bg-white/40 p-3.5 text-[12.5px]">
            <span className="text-[var(--muted)]">你的选择：</span>
            <span className="font-medium">
              {[...selectedOptions.map((o) => o.label), customFilled ? customText.trim() : ""].filter(Boolean).join("；")}
            </span>
            {selectedOptions.length > 0 && (
              <div className="text-[11px] text-[var(--muted)] mt-1">
                对应的应对策略：{selectedOptions.map((o) => o.strategy).join("、")}（这只是描述，不评分）
              </div>
            )}
          </div>

          <label className="block mt-4">
            <span className="text-[12.5px] text-[var(--ink-2)]">为什么这样选？</span>
            <textarea
              className="field mt-1.5"
              rows={4}
              placeholder="例如：我怕光看原理会拖太久，先跑个实验至少能知道哪条路有希望。"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <div className="mt-2 flex justify-end">
              <MicButton onText={(t) => setReason((v) => (v ? `${v} ${t}` : t))} />
            </div>
          </label>

          <label className="block mt-3">
            <span className="text-[12.5px] text-[var(--ink-2)]">还有什么想补充的？</span>
            <span className="block text-[11px] text-[var(--muted)] mt-0.5">
              当时的情境、你的顾虑、或者你觉得这些选项都没说到的地方。这段会作为画像的重要依据。
            </span>
            <textarea
              className="field mt-1.5"
              rows={3}
              placeholder="例如：其实我更在意的是没人告诉我做到什么程度算好，而不是任务本身难。"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="mt-2 flex justify-end">
              <MicButton onText={(t) => setNote((v) => (v ? `${v} ${t}` : t))} />
            </div>
          </label>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <button
              className="text-[11.5px] text-[var(--muted)] hover:text-[var(--ink)]"
              onClick={() => setStage("choose")}
            >
              ← 返回修改选择
            </button>
            <div className="flex items-center gap-2">
              <button
                className="text-[11.5px] text-[var(--muted)] hover:text-[var(--ink)]"
                onClick={() => setStage("follow")}
              >
                暂时不想写理由，跳过 →
              </button>
              <Btn
                disabled={reason.trim().length < 4 && note.trim().length < 4}
                onClick={() => {
                  setStage("follow");
                  window.scrollTo({ top: 160, behavior: "smooth" });
                }}
              >
                看看追问 →
              </Btn>
            </div>
          </div>
        </div>
      )}

      {stage === "follow" && (selectedOptions.length > 0 || customFilled) && (
        <div className="fade-up">
          <div className="flex gap-3 rounded-[10px] border border-[var(--line)] bg-white/45 p-4">
            <div className="w-7 h-7 rounded-full bg-[var(--teal-deep)] text-[#f8f4ea] flex items-center justify-center text-[11px] serif shrink-0">
              问
            </div>
            <div>
              <Eyebrow className="!text-[9.5px]">COUNTERFACTUAL</Eyebrow>
              <p className="serif text-[16.5px] leading-[1.75] mt-1">
                {followupQuestion ?? "如果条件变了（比如没人检查、时间更紧），你的做法会变吗？"}
              </p>
            </div>
          </div>
          <label className="block mt-4">
            <span className="text-[12px] text-[var(--muted)]">你的回答</span>
            <textarea
              className="field mt-1.5"
              rows={3}
              placeholder="按真实情况回答，不需要完整"
              value={follow1}
              onChange={(e) => setFollow1(e.target.value)}
            />
          </label>
          <label className="block mt-3">
            <span className="text-[12px] text-[var(--muted)]">这让你想起过去哪次经历？（可选，但更有价值）</span>
            <textarea
              className="field mt-1.5"
              rows={2}
              placeholder="例如：大二做课设时也这样，连续调了两天没结果……"
              value={follow2}
              onChange={(e) => setFollow2(e.target.value)}
            />
          </label>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button className="text-[11.5px] text-[var(--muted)] hover:text-[var(--ink)]" onClick={() => setStage("reason")}>
              ← 返回修改理由
            </button>
            <Btn
              onClick={() => {
                const followups = [
                  { question: followupQuestion ?? "如果条件变了，你的做法会变吗？", answer: follow1.trim() },
                  { question: "这让你想起过去哪次经历？", answer: follow2.trim() },
                ].filter((f) => f.answer);
                const ev = onComplete({
                  options: selectedOptions,
                  instruction,
                  reason: reason.trim(),
                  note: note.trim(),
                  customOption: customText.trim(),
                  followups,
                });
                setCreated(ev);
                setStage("recap");
                window.scrollTo({ top: 120, behavior: "smooth" });
              }}
            >
              记录这条线索
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}
