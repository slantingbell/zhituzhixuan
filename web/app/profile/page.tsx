"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DIMENSIONS, DIMENSION_MAP, FACETS, FACET_MAP, facetsOf } from "@/lib/profile-config";
import { answerDigest, dimensionSummary, evidenceDigest, makeId, overallConfidence } from "@/lib/engine";
import { apiUrl } from "@/lib/api";
import { useStore } from "@/lib/store";
import type { DimensionKey, Polarity } from "@/lib/types";
import { Btn, Empty, Eyebrow, LinkBtn, Pill, ResetButton, ScoreBar, SectionHead, StatusBadge } from "@/components/ui";
import { MicButton } from "@/components/voice-input";

const SOURCE_LABEL: Record<string, string> = {
  scene: "情景",
  interview: "访谈",
  task: "真实任务",
  manual: "手动补充",
  agent: "咨询助手",
};

export default function ProfilePage() {
  const { state, stats, rejectEvidence, restoreEvidence, addEvidence, setProfileText, resetProfile } = useStore();
  const [openFacet, setOpenFacet] = useState<string | null>(null);
  const [tab, setTab] = useState<"active" | "rejected">("active");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [adding, setAdding] = useState(false);
  const [newFacet, setNewFacet] = useState("research");
  const [newPolarity, setNewPolarity] = useState<Polarity>("support");
  const [newStatement, setNewStatement] = useState("");
  const [profileLoading, setProfileLoading] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [profileError, setProfileError] = useState("");

  const narrative = state.profileText;

  const generateProfile = async () => {
    setProfileLoading(true);
    setProfileError("");
    try {
      const res = await fetch(apiUrl("/api/agent/profile"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          digest: answerDigest(state),
          evidence: evidenceDigest(state, stats),
          meta: { major: state.intake.major, grade: state.intake.grade, targetCity: state.intake.targetCity },
        }),
      });
      const data = await res.json();
      if (!data?.content) {
        setProfileError("回答还太少，先完成访谈或至少两个情景。");
        return;
      }
      setProfileText({ content: data.content, mode: data.mode === "llm" ? "llm" : "rule", generatedAt: new Date().toISOString() });
      setDraft(null);
    } catch {
      setProfileError("暂时连不上 Agent，稍后再试。");
    } finally {
      setProfileLoading(false);
    }
  };

  const dims = useMemo(() => dimensionSummary(state.evidence, stats), [state.evidence, stats]);
  const active = state.evidence.filter((e) => e.status === "active");
  const rejected = state.evidence.filter((e) => e.status === "rejected");
  const conflicts = FACETS.filter((f) => stats[f.key]?.status === "conflict");
  const unknown = FACETS.filter((f) => stats[f.key]?.status === "unknown");
  const conf = overallConfidence(state);

  const visibleEvidence = (tab === "active" ? active : rejected)
    .filter((e) => sourceFilter === "all" || e.source === sourceFilter)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHead
          index="STAGE 03 / EVIDENCE PROFILE"
          title="你的画像，不是一个总分"
          desc="有证据的写出来，没证据的标为未知。"
        />
        <div className="flex flex-wrap items-center gap-2 pb-1">
          <Pill tone={conf.level === "high" ? "teal" : conf.level === "mid" ? "gold" : "clay"}>
            置信度 {conf.value}% · {conf.label}
          </Pill>
          <LinkBtn href="/report" size="sm" variant="ghost">
            生成报告
          </LinkBtn>
          <ResetButton scope="画像" onReset={resetProfile} />
        </div>
      </div>

      {active.length === 0 ? (
        <Empty
          title="还没有足够证据形成画像"
          desc="先完成初始访谈或至少一个情景。系统不会用平均值替你补全，也不会先给你一个看起来完整的结论。"
          action={
            <div className="flex gap-2">
              <LinkBtn href="/interview" size="sm">开始访谈</LinkBtn>
              <LinkBtn href="/explore" size="sm" variant="ghost">进入情景</LinkBtn>
            </div>
          }
        />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-3">
            {dims.map((d) => {
              const def = DIMENSION_MAP[d.dimension as DimensionKey];
              return (
                <div key={d.dimension} className="card p-4">
                  <div className="flex items-center justify-between">
                    <Eyebrow className="!text-[9.5px]">{def.en}</Eyebrow>
                    <span className="mono text-[10px] text-[var(--muted)]">{d.count} 条</span>
                  </div>
                  <div className="serif text-[17px] mt-1">{def.label}</div>
                  <div className="flex items-end gap-2 mt-3">
                    <span className="mono text-[25px] leading-none">{d.score ?? "—"}</span>
                    <span className="text-[10.5px] text-[var(--muted)] mb-1">
                      {d.score == null ? "证据不足" : `/ 100 · ${d.known}/${d.total} 个面向`}
                    </span>
                  </div>
                  <div className="mt-3">
                    <ScoreBar value={d.score ?? 0} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid md:grid-cols-3 gap-3">
            <div className="card-flat p-4">
              <div className="eyebrow">证据结构</div>
              <div className="flex items-end gap-2 mt-1">
                <span className="mono text-[24px] leading-none">{active.length}</span>
                <span className="text-[11px] text-[var(--muted)] mb-0.5">条有效证据</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {["scene", "interview", "task", "manual", "agent"].map((s) => {
                  const n = active.filter((e) => e.source === s).length;
                  if (!n) return null;
                  return (
                    <span key={s} className="pill">
                      {SOURCE_LABEL[s]} {n}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="card-flat p-4">
              <div className="eyebrow">存在冲突</div>
              <div className="flex items-end gap-2 mt-1">
                <span className="mono text-[24px] leading-none">{conflicts.length}</span>
                <span className="text-[11px] text-[var(--muted)] mb-0.5">个面向</span>
              </div>
              <p className="text-[11.5px] text-[var(--muted)] mt-2 leading-relaxed">
                {conflicts.length
                  ? `${conflicts.map((c) => c.label).join("、")} 同时存在支持与反向证据，暂不下结论。`
                  : "暂未发现明显的支持/反向冲突，但这不等于结论可靠。"}
              </p>
            </div>
            <div className="card-flat p-4">
              <div className="eyebrow">仍然未知</div>
              <div className="flex items-end gap-2 mt-1">
                <span className="mono text-[24px] leading-none">{unknown.length}</span>
                <span className="text-[11px] text-[var(--muted)] mb-0.5">个面向</span>
              </div>
              <p className="text-[11.5px] text-[var(--muted)] mt-2 leading-relaxed">
                {unknown.length
                  ? `包括 ${unknown.slice(0, 4).map((u) => u.label).join("、")}${unknown.length > 4 ? " 等" : ""}。`
                  : "所有面向都已有至少一条线索。"}
              </p>
            </div>
          </div>

          <section className="card overflow-hidden">
            <div className="px-5 md:px-6 py-4 border-b border-[var(--line)] flex flex-wrap items-start justify-between gap-3">
              <div>
                <Eyebrow>CONSULTANT VIEW</Eyebrow>
                <h2 className="serif text-[21px] mt-1">顾问视角的文字画像</h2>
                <p className="text-[12px] text-[var(--muted)] mt-1 max-w-[620px]">
                  下面的指标是压缩后的线索；真正理解你，需要把你说过的话放在一起读。生成后会结合
                  {state.answers.length} 个情景选择、{state.followups.length} 轮追问、
                  {state.tasks.filter((t) => t.reflection).length} 份任务记录。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {narrative && (
                  <Pill tone={narrative.mode === "llm" ? "teal" : "gold"}>
                    {narrative.mode === "llm" ? "Agent 撰写" : "规则模板"}
                  </Pill>
                )}
                {narrative && (
                  <Btn size="sm" variant="ghost" onClick={() => setDraft(narrative.content)}>
                    修改
                  </Btn>
                )}
                <Btn size="sm" onClick={generateProfile} disabled={profileLoading}>
                  {profileLoading ? "正在读你的回答…" : narrative ? "重新生成" : "生成文字画像"}
                </Btn>
              </div>
            </div>

            <div className="p-5 md:p-6">
              {profileError && <p className="text-[12px] text-[var(--clay)] mb-3">{profileError}</p>}

              {draft !== null ? (
                <div className="fade-up">
                  <textarea
                    className="field"
                    rows={18}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                  />
                  <div className="mt-2 flex justify-end">
                    <MicButton onText={(t) => setDraft((v) => (v ? `${v} ${t}` : t))} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                    <span className="text-[11px] text-[var(--muted)]">
                      你改过的版本会保留，重新生成会覆盖。报告和岗位建议会读到这段文字。
                    </span>
                    <div className="flex gap-2">
                      <Btn size="sm" variant="ghost" onClick={() => setDraft(null)}>
                        取消
                      </Btn>
                      <Btn
                        size="sm"
                        onClick={() => {
                          if (!narrative) return;
                          setProfileText({ ...narrative, content: draft, editedAt: new Date().toISOString() });
                          setDraft(null);
                        }}
                      >
                        保存修改
                      </Btn>
                    </div>
                  </div>
                </div>
              ) : narrative ? (
                <div>
                  <div className="text-[13.5px] leading-[2] whitespace-pre-wrap text-[var(--ink-2)]">{narrative.content}</div>
                  <div className="mt-3 text-[10.5px] text-[var(--muted)]">
                    生成于 {new Date(narrative.generatedAt).toLocaleString("zh-CN")}
                    {narrative.editedAt ? " · 你修改过" : ""}
                  </div>
                </div>
              ) : (
                <div className="rounded-[10px] border border-dashed border-[var(--line-strong)] px-4 py-6 text-center">
                  <p className="text-[12.5px] text-[var(--muted)] max-w-[520px] mx-auto leading-relaxed">
                    还没有文字画像。点击生成，Agent 会把你所有的原话放在一起读，指出反复出现的模式、互相矛盾的地方，以及还需要验证的假设。
                  </p>
                </div>
              )}
            </div>
          </section>

          <div className="space-y-4">
            {DIMENSIONS.map((dim) => {
              const dimStat = dims.find((d) => d.dimension === dim.key);
              return (
                <section key={dim.key} className="card overflow-hidden">
                  <div className="px-5 md:px-6 py-4 border-b border-[var(--line)] flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Eyebrow>{dim.en}</Eyebrow>
                        <Pill>{dim.theory}</Pill>
                      </div>
                      <h2 className="serif text-[20px] mt-1">{dim.label}</h2>
                      <p className="text-[12px] text-[var(--muted)] mt-0.5 max-w-[540px]">{dim.description}</p>
                    </div>
                    <div className="text-right">
                      <div className="mono text-[22px] leading-none">{dimStat?.score ?? "—"}</div>
                      <div className="text-[10.5px] text-[var(--muted)] mt-1">
                        {dimStat?.known ?? 0}/{dimStat?.total ?? 0} 个面向有证据
                      </div>
                    </div>
                  </div>

                  <div className="divide-y divide-[var(--line)]">
                    {facetsOf(dim.key).map((facet) => {
                      const st = stats[facet.key];
                      const isOpen = openFacet === facet.key;
                      return (
                        <div key={facet.key}>
                          <button
                            className="w-full px-5 md:px-6 py-3 flex flex-wrap md:flex-nowrap items-center gap-3 text-left hover:bg-white/35 transition-colors"
                            onClick={() => setOpenFacet(isOpen ? null : facet.key)}
                          >
                            <span className="w-[92px] shrink-0 text-[13px] font-medium">{facet.label}</span>
                            <span className="hidden lg:block w-[230px] shrink-0 text-[11px] text-[var(--muted)] truncate">
                              {facet.hint}
                            </span>
                            <span className="w-[64px] shrink-0">
                              <StatusBadge status={st?.status ?? "unknown"} />
                            </span>
                            <span className="flex-1 min-w-[90px]">
                              <ScoreBar value={st?.score ?? 0} color={st?.status === "conflict" ? "var(--clay)" : "var(--teal)"} />
                            </span>
                            <span className="w-[36px] text-right mono text-[12px]">{st?.score ?? "—"}</span>
                            <span className="w-[42px] text-right text-[10.5px] text-[var(--muted)]">
                              {st?.evidence.length ?? 0} 条
                            </span>
                            <span className="text-[var(--muted)] text-[11px]">{isOpen ? "−" : "+"}</span>
                          </button>

                          {isOpen && (
                            <div className="px-5 md:px-6 pb-4 fade-up">
                              {st?.evidence.length ? (
                                <div className="space-y-2">
                                  {st.evidence.map((e) => (
                                    <EvidenceRow
                                      key={e.id}
                                      evidence={e}
                                      onReject={() => rejectEvidence(e.id)}
                                      onRestore={() => restoreEvidence(e.id)}
                                    />
                                  ))}
                                </div>
                              ) : (
                                <div className="rounded-[8px] border border-dashed border-[var(--line-strong)] px-4 py-4 text-[12px] text-[var(--muted)]">
                                  这个面向还没有证据。与其猜一个分数，不如去做一个能暴露它的任务。
                                  <Link href="/tasks" className="ml-1 underline underline-offset-4 hover:text-[var(--teal-deep)]">
                                    查看真实任务 →
                                  </Link>
                                </div>
                              )}
                              {st?.status === "conflict" && (
                                <p className="text-[11.5px] text-[var(--clay)] mt-2">
                                  支持与反向证据同时存在：这通常不是“矛盾数据”，而是需要区分条件（对不同任务、不同团队、不同阶段）。
                                </p>
                              )}
                              <div className="mt-2 flex flex-wrap gap-2">
                                <button
                                  className="text-[11px] text-[var(--muted)] hover:text-[var(--teal-deep)] underline underline-offset-4"
                                  onClick={() => {
                                    setNewFacet(facet.key);
                                    setAdding(true);
                                  }}
                                >
                                  我确认一条相反/补充证据
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <Eyebrow>EVIDENCE LEDGER</Eyebrow>
            <h2 className="serif text-[22px] mt-1">证据库</h2>
            <p className="text-[12.5px] text-[var(--muted)] mt-1">你可以撤回任何一条“不像自己”的证据，画像会立即重算。</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "active", label: `有效 ${active.length}` },
              { key: "rejected", label: `已撤回 ${rejected.length}` },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key as "active" | "rejected")}
                className={`px-3 py-1.5 rounded-full border text-[11.5px] ${
                  tab === t.key
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[#f8f4ea]"
                    : "border-[var(--line)] text-[var(--muted)] hover:border-[var(--teal)]"
                }`}
              >
                {t.label}
              </button>
            ))}
            <select className="field !w-auto !py-1.5 !text-[11.5px]" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
              <option value="all">全部来源</option>
              <option value="scene">情景</option>
              <option value="interview">访谈</option>
              <option value="task">真实任务</option>
              <option value="manual">手动补充</option>
              <option value="agent">咨询助手</option>
            </select>
            <Btn size="sm" variant="ghost" onClick={() => setAdding((v) => !v)}>
              + 补充证据
            </Btn>
          </div>
        </div>

        {adding && (
          <div className="card p-4 mb-4 fade-up">
            <div className="grid md:grid-cols-[1fr_170px_1fr] gap-3">
              <label className="block">
                <span className="text-[11px] text-[var(--muted)]">对应面向</span>
                <select className="field mt-1 !py-2 !text-[13px]" value={newFacet} onChange={(e) => setNewFacet(e.target.value)}>
                  {DIMENSIONS.map((d) => (
                    <optgroup key={d.key} label={d.label}>
                      {facetsOf(d.key).map((f) => (
                        <option key={f.key} value={f.key}>
                          {f.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] text-[var(--muted)]">支持 / 反向</span>
                <select
                  className="field mt-1 !py-2 !text-[13px]"
                  value={newPolarity}
                  onChange={(e) => setNewPolarity(e.target.value as Polarity)}
                >
                  <option value="support">支持该倾向</option>
                  <option value="contradict">反向证据</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] text-[var(--muted)]">一句具体描述</span>
                <input
                  className="field mt-1 !py-2 !text-[13px]"
                  placeholder="例如：大二做课程设计时，我连续三天主动调试没有放弃"
                  value={newStatement}
                  onChange={(e) => setNewStatement(e.target.value)}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 mt-3">
              <Btn size="sm" variant="ghost" onClick={() => setAdding(false)}>
                取消
              </Btn>
              <Btn
                size="sm"
                disabled={newStatement.trim().length < 6}
                onClick={() => {
                  const facet = FACET_MAP[newFacet];
                  addEvidence([
                    {
                      id: makeId("ev"),
                      dimension: facet.dimension,
                      facet: facet.key,
                      polarity: newPolarity,
                      strength: 3,
                      statement: newStatement.trim(),
                      quote: "用户手动补充",
                      source: "manual",
                      sourceLabel: "用户手动补充",
                      status: "active",
                      createdAt: new Date().toISOString(),
                    },
                  ]);
                  setNewStatement("");
                  setAdding(false);
                  setOpenFacet(newFacet);
                }}
              >
                加入证据库
              </Btn>
            </div>
          </div>
        )}

        {visibleEvidence.length === 0 ? (
          <Empty title={tab === "active" ? "还没有有效证据" : "没有撤回记录"} desc="证据来自访谈、情景选择、真实任务与你自己的补充。" />
        ) : (
          <div className="space-y-2.5">
            {visibleEvidence.map((e) => (
              <EvidenceRow
                key={e.id}
                evidence={e}
                onReject={() => rejectEvidence(e.id)}
                onRestore={() => restoreEvidence(e.id)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="grid md:grid-cols-2 gap-4">
        <div className="card p-5">
          <Eyebrow>HOW SCORES ARE BUILT</Eyebrow>
          <h3 className="serif text-[19px] mt-1 mb-3">分数只是证据的压缩</h3>
          <p className="text-[12.5px] text-[var(--muted)] leading-relaxed">
            每个面向从 50 的中性值开始，支持与反向证据按强度累积，并用递减函数避免“刷题式”堆分。分数只用于比较同一面向的变化，不代表能力高低。
          </p>
          <div className="mt-4 rounded-[8px] border border-[var(--line)] bg-white/40 p-3 text-[11.5px] leading-relaxed">
            <div className="mono text-[10.5px] text-[var(--muted)] mb-1">公式</div>
            50 + 44×S/(S+5) − 38×C/(C+5)
            <div className="text-[10.5px] text-[var(--muted)] mt-1">S = 支持证据强度之和，C = 反向证据强度之和</div>
          </div>
          <div className="mt-3 text-[11px] text-[var(--muted)]">
            状态规则：≥2 条支持且来源≥2 类 → 较多证据支持；支持+反向同时出现 → 存在冲突；出现真实任务证据 → 已验证。
          </div>
        </div>
        <div className="card p-5">
          <Eyebrow>UPDATE PRINCIPLE</Eyebrow>
          <h3 className="serif text-[19px] mt-1 mb-3">Agent 不直接改写你的画像</h3>
          <div className="timeline">
            {[
              ["识别", "从对话中提取候选证据，标注来源与原话"],
              ["校验", "程序检查面向、强度与来源，拒绝越界字段"],
              ["合并", "按证据规则更新面向状态，保留历史"],
              ["可撤回", "你认为“不像我”的证据可以随时撤回并重算"],
            ].map(([t, d]) => (
              <div key={t} className="timeline-item">
                <div className="text-[13px] font-medium">{t}</div>
                <div className="text-[11.5px] text-[var(--muted)] mt-0.5">{d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--muted)]">
        <span>证据会持续保留，不因一次新判断被覆盖。</span>
        <div className="flex gap-3">
          <Link href="/tasks" className="underline underline-offset-4 hover:text-[var(--teal-deep)]">
            用真实任务验证冲突 →
          </Link>
          <Link href="/report" className="underline underline-offset-4 hover:text-[var(--teal-deep)]">
            生成探索报告 →
          </Link>
        </div>
      </div>
    </div>
  );
}

function EvidenceRow({
  evidence,
  onReject,
  onRestore,
}: {
  evidence: { id: string; statement: string; quote: string; source: string; sourceLabel: string; polarity: string; strength: number; facet: string; createdAt: string; status: string };
  onReject: () => void;
  onRestore: () => void;
}) {
  const facet = FACET_MAP[evidence.facet];
  return (
    <div
      className={`rounded-[9px] border p-3.5 ${
        evidence.status === "rejected"
          ? "border-dashed border-[var(--line-strong)] bg-transparent opacity-70"
          : "border-[var(--line)] bg-white/40"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0"
          style={{ background: evidence.polarity === "support" ? "var(--teal)" : "var(--clay)" }}
        />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] leading-relaxed">{evidence.statement}</div>
          {evidence.quote && evidence.quote !== "用户手动补充" && (
            <p className="text-[11.5px] text-[var(--muted)] mt-1 leading-relaxed line-clamp-2">“{evidence.quote}”</p>
          )}
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span className="tag">{DIMENSION_MAP[facet?.dimension ?? "interest"]?.label}</span>
            <span className="tag">{facet?.label}</span>
            <span className="tag">{SOURCE_LABEL[evidence.source] ?? evidence.source}</span>
            <span className="tag">{evidence.polarity === "support" ? "支持" : "反向"}</span>
            <span className="tag">强度 {evidence.strength}</span>
            <span className="text-[10px] text-[var(--muted)] truncate max-w-[220px]">{evidence.sourceLabel}</span>
          </div>
        </div>
        <div className="shrink-0">
          {evidence.status === "active" ? (
            <button
              className="text-[10.5px] text-[var(--muted)] hover:text-[var(--danger)] whitespace-nowrap"
              onClick={onReject}
            >
              这不像我
            </button>
          ) : (
            <button
              className="text-[10.5px] text-[var(--teal-deep)] hover:underline whitespace-nowrap"
              onClick={onRestore}
            >
              恢复
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
