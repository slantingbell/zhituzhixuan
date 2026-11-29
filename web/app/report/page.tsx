"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { DIMENSION_MAP } from "@/lib/profile-config";
import {
  answerDigest,
  buildRuleReport,
  dimensionSummary,
  overallConfidence,
  rankDirections,
  scenesProgress,
  taskProgress,
} from "@/lib/engine";
import { MICRO_TASKS } from "@/lib/tasks";
import { apiUrl } from "@/lib/api";
import { useStore } from "@/lib/store";
import { Btn, Empty, Eyebrow, LinkBtn, Pill, ResetButton, ScoreBar } from "@/components/ui";

export default function ReportPage() {
  const { state, stats, setReport, setJobGuidance, resetReport } = useStore();
  const [loading, setLoading] = useState(false);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [mode, setMode] = useState<"llm" | "rule" | null>(null);
  const guidance = state.jobGuidance;
  const [jobQuery, setJobQuery] = useState("");
  const [jobBusy, setJobBusy] = useState(false);
  const [postings, setPostings] = useState<{ title: string; site: string; url: string; snippet: string }[]>([]);
  const [searchLinks, setSearchLinks] = useState<{ site: string; url: string }[]>([]);
  const [searchNote, setSearchNote] = useState("");
  const [queryMode, setQueryMode] = useState("");
  const searchRef = useRef<HTMLDivElement | null>(null);

  const caseOf = (basedOn?: string) => {
    if (!basedOn || !guidance) return undefined;
    return guidance.cases.find(
      (c) =>
        basedOn.includes(c.title) ||
        basedOn.includes(c.source) ||
        c.title.includes(basedOn) ||
        c.source.includes(basedOn),
    );
  };

  const runJobSearch = async (override?: string) => {
    const keyword = (override || jobQuery || guidance?.roles[0]?.title || ranked[0]?.direction.name || "").trim();
    if (keyword.length < 2) return;
    setJobBusy(true);
    setSearchNote("");
    try {
      const res = await fetch(apiUrl("/api/agent/job-search"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword, city: state.intake.targetCity }),
      });
      const data = await res.json();
      setPostings(data.postings ?? []);
      setSearchLinks(data.searchLinks ?? []);
      if (!data.postings?.length) {
        setSearchNote(
          data.provider === "none"
            ? "没有直接检索到岗位（招聘网站多数禁止抓取）。可以用下面的站内搜索，关键词已填好。"
            : "这次没有搜到可用的岗位链接，可以换个关键词，或用下面的站内搜索。",
        );
      }
    } catch {
      setSearchNote("搜索服务暂时不可用，可以用下面的站内搜索自行查找。");
    } finally {
      setJobBusy(false);
    }
  };

  const searchFor = (keyword: string) => {
    setQueryMode(keyword);
    setJobQuery(keyword);
    searchRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    void runJobSearch(keyword);
  };

  const active = state.evidence.filter((e) => e.status === "active");
  const conf = overallConfidence(state);
  const dims = dimensionSummary(state.evidence, stats);
  const ranked = rankDirections(state, stats).slice(0, 3);
  const scenes = scenesProgress(state);
  const tasks = taskProgress(state);
  const conflicts = Object.values(stats).filter((s) => s.status === "conflict");
  const unknown = Object.values(stats).filter((s) => s.status === "unknown");
  const report = state.report;

  const generate = async () => {
    setLoading(true);
    const base = buildRuleReport(state, stats);
    setReport(base);
    setMode("rule");
    const summary = [
      `专业：${state.intake.major || "未填写"}，年级：${state.intake.grade || "未知"}，目标城市：${state.intake.targetCity || "未定"}`,
      `完成情景 ${scenes.done}/4，真实任务 ${tasks.done}/${MICRO_TASKS.length}，有效证据 ${active.length} 条，置信度 ${conf.value}%。`,
      ...Object.values(stats)
        .filter((s) => s.score != null)
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
        .slice(0, 8)
        .map(
          (s) =>
            `${s.facet.label}（${DIMENSION_MAP[s.facet.dimension].label}）：${s.score}，状态 ${s.status}，支持 ${s.support} / 反向 ${s.contradict}`,
        ),
      `冲突：${conflicts.map((c) => c.facet.label).join("、") || "无"}`,
      `未知：${unknown.slice(0, 5).map((u) => u.facet.label).join("、") || "无"}`,
    ].join("\n");

    try {
      const res = await fetch(apiUrl("/api/agent/report"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base, summary }),
      });
      const data = await res.json();
      if (data.report) {
        setReport(data.report);
        setMode(data.mode === "llm" ? "llm" : "rule");
      }
    } catch {
      setMode("rule");
    } finally {
      setLoading(false);
    }
  };

  const generateJobs = async () => {
    setJobsLoading(true);
    try {
      const profile = state.profileText?.content || "";
      const res = await fetch(apiUrl("/api/agent/jobs"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          digest: answerDigest(state),
          city: state.intake.targetCity,
          candidates: ranked.map((r) => r.direction.name),
          meta: { major: state.intake.major, grade: state.intake.grade },
        }),
      });
      const data = await res.json();
      if (data?.guidance) setJobGuidance(data.guidance);
    } catch {
      /* 保持已有内容 */
    } finally {
      setJobsLoading(false);
    }
  };

  if (active.length === 0) {
    return (
      <div className="space-y-7">
        <div>
          <Eyebrow className="mb-2">STAGE 05 / REPORT</Eyebrow>
          <h1 className="serif text-[36px] font-semibold">探索报告</h1>
          <p className="text-[14px] text-[var(--muted)] mt-2">报告只整理已经存在的证据，不会凭空补结论。</p>
        </div>
        <Empty
          title="还没有可以汇总的证据"
          desc="完成访谈和一个情景后即可生成，之后随时可以修改。"
          action={
            <div className="flex gap-2">
              <LinkBtn href="/interview" size="sm">开始访谈</LinkBtn>
              <LinkBtn href="/explore" size="sm" variant="ghost">情景探索</LinkBtn>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <Eyebrow className="mb-2">STAGE 05 / EXPLORATION REPORT</Eyebrow>
          <h1 className="serif text-[36px] font-semibold">职业探索报告</h1>
          <p className="text-[14px] text-[var(--muted)] mt-1.5">
            以探索优先级组织，而不是“匹配准确率排名”。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode && <Pill tone={mode === "llm" ? "teal" : "gold"}>{mode === "llm" ? "LLM 生成" : "规则引擎生成"}</Pill>}
          <Btn size="sm" variant="ghost" onClick={() => window.print()}>
            导出 PDF
          </Btn>
          <Btn size="sm" onClick={generate} disabled={loading}>
            {loading ? "正在整理…" : report ? "重新生成" : "生成报告"}
          </Btn>
          <ResetButton scope="报告" onReset={resetReport} />
        </div>
      </div>

      {!report ? (
        <div className="card p-8 md:p-10 text-center">
          <div className="w-12 h-12 rounded-full border border-[var(--teal)] text-[var(--teal-deep)] flex items-center justify-center mx-auto serif text-[18px]">
            报
          </div>
          <h2 className="serif text-[26px] font-semibold mt-4">把已有证据整理成一份可修正的报告</h2>
          <p className="text-[14px] text-[var(--muted)] max-w-[560px] mx-auto mt-2 leading-relaxed">
            报告会包含：当前较明确的倾向、支持与反向证据、方向之间的冲突、仍未知的部分，以及下一步最值得做的验证。不会出现“你适合成为××”这样的结论。
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Btn onClick={generate} disabled={loading}>
              {loading ? "正在整理…" : "生成探索报告"}
            </Btn>
            <LinkBtn href="/profile" variant="ghost" size="md">
              先检查证据
            </LinkBtn>
          </div>
          <div className="mt-5 text-[12px] text-[var(--muted)]">
            当前可汇总：{active.length} 条证据 · {scenes.done}/4 情景 · {tasks.done} 个真实任务 · 置信度 {conf.value}%
          </div>
        </div>
      ) : (
        <article className="card report-article overflow-hidden">
          <header className="px-6 md:px-10 pt-8 md:pt-10 pb-7 border-b border-[var(--line)] relative overflow-hidden">
            <div className="absolute inset-0 hero-grid opacity-25 pointer-events-none" />
            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Eyebrow>CAREER EXPLORATION / STAGE 05</Eyebrow>
                <span className="mono text-[10.5px] text-[var(--muted)]">
                  {new Date(report.generatedAt).toLocaleDateString("zh-CN")} · v1
                </span>
              </div>
              <h2 className="serif text-[30px] md:text-[40px] leading-[1.3] font-semibold mt-4 max-w-[820px]">{report.headline}</h2>
              <p className="text-[15px] md:text-[16px] text-[var(--ink-2)] leading-[1.95] mt-5 max-w-[760px] whitespace-pre-wrap">
                {report.narrative}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-5">
                <Pill tone={conf.level === "high" ? "teal" : conf.level === "mid" ? "gold" : "clay"}>
                  置信度 {conf.value}% · {conf.label}
                </Pill>
                <Pill>{active.length} 条证据</Pill>
                <Pill>{scenes.done}/4 情景</Pill>
                <Pill>{tasks.done} 个真实任务</Pill>
                {report.engine === "rule" && <Pill tone="gold">未接入 LLM，使用规则模板</Pill>}
              </div>
            </div>
          </header>

          <div className="p-6 md:p-10 space-y-10">
            <section>
              <div className="flex items-end justify-between gap-3 mb-3">
                <h3 className="serif text-[24px] font-semibold">一、当前证据分布</h3>
                <span className="text-[12px] text-[var(--muted)]">分数是证据的压缩，不是能力评定</span>
              </div>
              <div className="space-y-3">
                {dims.map((d) => {
                  const def = DIMENSION_MAP[d.dimension];
                  return (
                    <div key={d.dimension} className="grid grid-cols-[92px_1fr_46px] items-center gap-3">
                      <span className="text-[14px]">{def.label}</span>
                      <ScoreBar value={d.score ?? 0} />
                      <span className="mono text-[12px] text-right">{d.score ?? "—"}</span>
                    </div>
                  );
                })}
              </div>
              <div className="grid md:grid-cols-2 gap-3 mt-4">
                <div className="rounded-[8px] border border-[var(--line)] bg-white/35 p-3.5">
                  <div className="text-[12px] text-[var(--muted)] mb-1">较明确的倾向</div>
                  <div className="text-[14px] leading-relaxed">
                    {Object.values(stats)
                      .filter((s) => s.status === "supported" || s.status === "verified")
                      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
                      .slice(0, 5)
                      .map((s) => `${s.facet.label}（${s.score}）`)
                      .join("、") || "尚未形成"}
                  </div>
                </div>
                <div className="rounded-[8px] border border-[var(--line)] bg-white/35 p-3.5">
                  <div className="text-[12px] text-[var(--muted)] mb-1">仍需验证的面向</div>
                  <div className="text-[14px] leading-relaxed">
                    {unknown.slice(0, 5).map((u) => u.facet.label).join("、") || "所有面向已有至少一条线索"}
                  </div>
                </div>
              </div>
            </section>

            <section>
              <h3 className="serif text-[24px] font-semibold mb-3">二、探索优先级</h3>
              <p className="text-[12.5px] text-[var(--muted)] mb-3">排序依据是现有证据与方向内容的契合，不是岗位热度。</p>
              <div className="overflow-x-auto rounded-[9px] border border-[var(--line)]">
                <table className="table-clean min-w-[560px]">
                  <thead>
                    <tr>
                      <th>方向</th>
                      <th>当前判断</th>
                      <th>下一步</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report.priorities?.length ? report.priorities : ranked.map((r) => ({
                      direction: r.direction.name,
                      judgement: r.strength,
                      next: "完成一次微型任务",
                    }))).map((p, i) => (
                      <tr key={`${p.direction}-${i}`}>
                        <td className="font-medium whitespace-nowrap">{p.direction}</td>
                        <td className="text-[var(--ink-2)]">{p.judgement}</td>
                        <td className="text-[var(--ink-2)]">{p.next}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="grid md:grid-cols-2 gap-5">
              <div>
                <h3 className="serif text-[24px] font-semibold mb-3">三、冲突与不确定性</h3>
                {report.tensions?.length ? (
                  <ul className="space-y-2">
                    {report.tensions.map((t) => (
                      <li key={t} className="flex gap-2 text-[14px] leading-relaxed">
                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--clay)] shrink-0" />
                        {t}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[14px] text-[var(--muted)]">暂未发现明显的证据冲突。这不代表结论可靠，只代表还没有遇到反例。</p>
                )}
                <div className="mt-3 rounded-[8px] border border-dashed border-[var(--line-strong)] p-3 text-[12.5px] text-[var(--muted)] leading-relaxed">
                  不确定性不是缺陷。把“未知”留在报告里，比用平均值填满它更诚实。
                </div>
              </div>
              <div>
                <h3 className="serif text-[24px] font-semibold mb-3">四、下一步</h3>
                <ol className="space-y-2.5">
                  {report.nextSteps.map((s, i) => (
                    <li key={s} className="flex gap-2.5 text-[14px] leading-relaxed">
                      <span className="mono text-[10px] text-[var(--clay)] mt-1">{String(i + 1).padStart(2, "0")}</span>
                      {s}
                    </li>
                  ))}
                </ol>
                <div className="mt-3 flex flex-wrap gap-2 no-print">
                  <LinkBtn href="/tasks" size="sm" variant="ghost">
                    去真实任务
                  </LinkBtn>
                  <LinkBtn href="/matching" size="sm" variant="ghost">
                    看学习路径与测评
                  </LinkBtn>
                </div>
              </div>
            </section>

            <section>
              <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
                <div>
                  <h3 className="serif text-[24px] font-semibold">五、可以去了解的职业</h3>
                  <p className="text-[12.5px] text-[var(--muted)] mt-0.5">
                    只留 2–3 个方向，先试第一个；这里不是匹配度排序，而是“以你现在的样子，先看哪一个”。
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Btn
                    size="sm"
                    variant="ghost"
                    className="no-print"
                    disabled={!guidance || jobBusy}
                    onClick={() => searchFor(guidance?.roles[0]?.title ?? "")}
                  >
                    {jobBusy ? "正在搜索…" : "一键搜索岗位"}
                  </Btn>
                  <Btn size="sm" variant={guidance ? "ghost" : "solid"} onClick={generateJobs} disabled={jobsLoading} className="no-print">
                    {jobsLoading ? "正在结合你的文字画像…" : guidance ? "重新生成岗位建议" : "生成岗位建议"}
                  </Btn>
                </div>
              </div>

              {guidance ? (
                <div className="space-y-3">
                  {(!guidance.stories || guidance.stories.length === 0) && (
                    <div className="rounded-[9px] border border-[#c9a227]/45 bg-[#c9a227]/10 p-3 text-[12px] leading-relaxed">
                      这份岗位建议还是旧版本：只有短摘要，链接也可能缺失。点右上角「重新生成岗位建议」，会得到每段 260 字以上的相似经历，并附上帖子出处。
                    </div>
                  )}
                  <p className="text-[14px] text-[var(--ink-2)] leading-relaxed">{guidance.summary}</p>
                  <p className="text-[12px] text-[var(--muted)] leading-relaxed">
                    只留 2–3 个方向：先做第一个的“怎么开始”，备选等一周后再看。同时比较太多，反而更难开始。
                  </p>
                  <div className="space-y-3">
                    {guidance.roles.slice(0, 3).map((r, idx) => {
                      const ref = caseOf(r.reference);
                      return (
                        <div key={r.title} className="rounded-[9px] border border-[var(--line)] bg-white/35 p-4">
                          <div className="flex items-center gap-2">
                            <span className="mono text-[11px] text-[var(--muted)]">{String(idx + 1).padStart(2, "0")}</span>
                            <h4 className="serif text-[20px] font-semibold">{r.title}</h4>
                            <span className={idx === 0 ? "pill pill-teal" : "text-[10px] text-[var(--muted)]"}>
                              {idx === 0 ? "先看这个" : "备选"}
                            </span>
                            <button
                              type="button"
                              onClick={() => searchFor(r.title)}
                              className="ml-auto text-[11.5px] text-[var(--teal-deep)] underline decoration-[var(--line-strong)] underline-offset-4 no-print"
                            >
                              搜岗位 →
                            </button>
                          </div>
                          <p className="text-[14px] mt-2 leading-relaxed">
                            <span className="text-[var(--muted)]">为什么看这个岗位：</span>
                            {r.why}
                          </p>
                          <p className="text-[14px] mt-1.5 leading-relaxed">
                            <span className="text-[var(--muted)]">真实的一天：</span>
                            {r.daily}
                          </p>
                          <p className="text-[14px] mt-1.5 leading-relaxed">
                            <span className="text-[var(--muted)]">怎么开始：</span>
                            {r.entry}
                          </p>
                          <p className="text-[14px] mt-1.5 leading-relaxed text-[var(--clay)]">
                            <span className="text-[var(--muted)]">可能待不下去的地方：</span>
                            {r.caution}
                          </p>
                          {r.reference && (
                            <p className="text-[12px] text-[var(--muted)] mt-2 leading-relaxed">
                              依据：{r.reference}
                              {ref?.url && (
                                <a
                                  href={ref.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="ml-2 text-[var(--teal-deep)] underline underline-offset-4"
                                >
                                  查看原帖
                                </a>
                              )}
                              {!ref?.url && ref?.searchUrl && (
                                <a
                                  href={ref.searchUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="ml-2 text-[var(--teal-deep)] underline underline-offset-4"
                                >
                                  搜索相似讨论
                                </a>
                              )}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {(guidance.stories?.length || guidance.cases.length > 0) && (
                    <div className="mt-4">
                      <div className="eyebrow mb-2">和你处境相似的人，后来怎么选</div>

                      {guidance.stories?.length ? (
                        <div className="space-y-3">
                          {guidance.stories.map((s, i) => {
                            const c = caseOf(s.basedOn);
                            return (
                              <div key={`${s.title}-${i}`} className="rounded-[8px] border border-dashed border-[var(--line-strong)] p-3.5">
                                <div className="text-[14px] font-medium">{s.title}</div>
                                <p className="text-[12px] text-[var(--ink-2)] mt-1.5 leading-[1.95] whitespace-pre-wrap">{s.body}</p>
                                <div className="flex flex-wrap items-center gap-3 mt-2">
                                  <span className="text-[10px] text-[var(--muted)]">依据：{s.basedOn}</span>
                                  {c?.url && (
                                    <a
                                      href={c.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-[10.5px] text-[var(--teal-deep)] underline underline-offset-4"
                                    >
                                      查看原帖
                                    </a>
                                  )}
                                  {!c?.url && c?.searchUrl && (
                                    <a
                                      href={c.searchUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-[10.5px] text-[var(--teal-deep)] underline underline-offset-4"
                                    >
                                      在知乎搜索相似讨论
                                    </a>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : null}

                      <div className="mt-3">
                        <div className="text-[10.5px] text-[var(--muted)] mb-1.5">
                          {guidance.stories?.length ? "检索到的原始帖子" : ""}
                        </div>
                        <div className="space-y-2">
                          {guidance.cases.map((c, i) => (
                            <div key={`${c.title}-${i}`} className="rounded-[8px] border border-dashed border-[var(--line-strong)] p-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[14px] font-medium">{c.title}</span>
                                <span className="text-[10px] text-[var(--muted)]">{c.source}</span>
                              </div>
                              <p className="text-[12.5px] text-[var(--ink-2)] mt-1 leading-relaxed">{c.snippet}</p>
                              {c.takeaway && (
                                <p className="text-[12px] text-[var(--teal-deep)] mt-1">可以借用的：{c.takeaway}</p>
                              )}
                              {c.url ? (
                                <a
                                  href={c.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[10.5px] text-[var(--muted)] underline underline-offset-4 mt-1 inline-block"
                                >
                                  查看原帖
                                </a>
                              ) : c.searchUrl ? (
                                <a
                                  href={c.searchUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[10.5px] text-[var(--muted)] underline underline-offset-4 mt-1 inline-block"
                                >
                                  在知乎搜索相似讨论
                                </a>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      </div>

                      <p className="text-[10.5px] text-[var(--muted)] mt-2">
                        这些是公开社区里他人的经历，存在幸存者偏差，只能当参照，不是规律。
                      </p>
                    </div>
                  )}

                  <div ref={searchRef} className="mt-5 rounded-[9px] border border-[var(--line)] p-4">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <div className="eyebrow">REAL JOB LISTINGS</div>
                        <div className="text-[13.5px] font-medium mt-1">去招聘网站看真实岗位</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          className="field !py-1.5 !px-2.5 !text-[12px] w-[240px]"
                          value={
                            queryMode === "__custom__" || guidance.roles.some((r) => r.title === queryMode)
                              ? queryMode
                              : (guidance.roles[0]?.title ?? "__custom__")
                          }
                          onChange={(e) => {
                            const v = e.target.value;
                            setQueryMode(v);
                            if (v === "__custom__") {
                              setJobQuery("");
                            } else {
                              setJobQuery(v);
                              void runJobSearch(v);
                            }
                          }}
                        >
                          {guidance.roles.map((r) => (
                            <option key={r.title} value={r.title}>
                              {r.title}
                            </option>
                          ))}
                          <option value="__custom__">自定义关键词…</option>
                        </select>
                        {(queryMode === "__custom__" || guidance.roles.length === 0) && (
                          <input
                            className="field !py-1.5 !px-2.5 !text-[12px] w-[170px]"
                            value={jobQuery}
                            placeholder="输入岗位关键词"
                            onChange={(e) => setJobQuery(e.target.value)}
                          />
                        )}
                        <Btn size="sm" onClick={() => void runJobSearch()} disabled={jobBusy}>
                          {jobBusy ? "正在搜索…" : "一键搜索"}
                        </Btn>
                      </div>
                    </div>

                    {postings.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {postings.map((p, i) => (
                          <a
                            key={`${p.url}-${i}`}
                            href={p.url}
                            target="_blank"
                            rel="noreferrer"
                            className="block rounded-[8px] border border-[var(--line)] bg-white/35 p-3 hover:border-[var(--teal)]"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[14px] font-medium">{p.title}</span>
                              <span className="text-[10px] text-[var(--muted)]">{p.site}</span>
                            </div>
                            {p.snippet && (
                              <p className="text-[12px] text-[var(--muted)] mt-1 leading-relaxed">{p.snippet}</p>
                            )}
                          </a>
                        ))}
                      </div>
                    )}

                    {searchNote && <p className="text-[12px] text-[var(--muted)] mt-2">{searchNote}</p>}

                    {searchLinks.length > 0 && (
                      <div className="mt-3">
                        <div className="text-[10.5px] text-[var(--muted)] mb-1.5">
                          这些网站不允许直接抓取，点进去用站内搜索（关键词已带好）：
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {searchLinks.map((l) => (
                            <a
                              key={l.site}
                              href={l.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[12px] px-2.5 py-1 rounded-full border border-[var(--line)] hover:border-[var(--teal)] hover:text-[var(--teal-deep)]"
                            >
                              {l.site} ↗
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-[9px] border border-dashed border-[var(--line-strong)] p-4 text-[12px] text-[var(--muted)] leading-relaxed">
                  建议先在画像页生成“文字画像”。有了那段叙述，岗位建议才会引用你自己的细节，而不是套模板。
                </div>
              )}
            </section>

            <section>
              <h3 className="serif text-[24px] font-semibold mb-3">六、证据附录</h3>
              <p className="text-[12.5px] text-[var(--muted)] mb-3">
                以下每一条都可以在画像中撤回。报告的变化应由证据变化解释，而不是由模型的心情解释。
              </p>
              <div className="space-y-2">
                {active
                  .slice()
                  .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
                  .slice(0, 10)
                  .map((e) => (
                    <div key={e.id} className="flex items-start gap-2.5 rounded-[7px] border border-[var(--line)] bg-white/30 px-3.5 py-2.5">
                      <span
                        className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ background: e.polarity === "support" ? "var(--teal)" : "var(--clay)" }}
                      />
                      <div className="min-w-0">
                        <div className="text-[13.5px] leading-[1.7]">{e.statement}</div>
                        <div className="text-[11px] text-[var(--muted)] mt-1">
                          {DIMENSION_MAP[e.dimension]?.label} · {e.sourceLabel} · 强度 {e.strength}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
              {active.length > 10 && (
                <Link href="/profile" className="inline-block mt-2 text-[12.5px] text-[var(--teal-deep)] underline underline-offset-4 no-print">
                  查看全部 {active.length} 条证据 →
                </Link>
              )}
            </section>

            <footer className="pt-5 border-t border-[var(--line)] text-[12px] text-[var(--muted)] leading-relaxed">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>职途智选 · 阶段性职业探索报告</span>
                <span className="mono">engine: {report.engine}</span>
              </div>
              <p className="mt-2 max-w-[760px]">
                本报告基于情景选择、访谈与一次微型任务，不能替代心理测量学测评，也不能预测长期职业表现。职业方向判断需要更多真实经历与时间验证。
              </p>
              <div className="flex flex-wrap gap-3 mt-3 no-print">
                <button className="btn btn-ghost btn-sm" onClick={() => window.print()}>
                  打印 / 导出 PDF
                </button>
                <button className="btn btn-sm" onClick={generate} disabled={loading}>
                  {loading ? "重新生成中…" : "重新生成"}
                </button>
              </div>
            </footer>
          </div>
        </article>
      )}

      {report && (
        <div className="grid sm:grid-cols-2 gap-3 no-print">
          <div className="card-flat p-4">
            <Eyebrow className="!text-[9.5px]">NEXT EXPERIMENT</Eyebrow>
            <p className="text-[14px] mt-1.5 leading-relaxed">
              {MICRO_TASKS.find((t) => t.direction === ranked[0]?.direction.id)?.title ?? MICRO_TASKS[0].title}
            </p>
            <Link href="/tasks" className="text-[12.5px] text-[var(--teal-deep)] underline underline-offset-4 mt-2 inline-block">
              开始这个任务 →
            </Link>
          </div>
          <div className="card-flat p-4">
            <Eyebrow className="!text-[9.5px]">REMAINING UNKNOWNS</Eyebrow>
            <p className="text-[14px] mt-1.5 leading-relaxed">
              {unknown.length ? `${unknown.length} 个面向仍未知，优先补「${unknown[0].facet.label}」` : "暂无明显空白，建议主动寻找反例"}
            </p>
            <Link href="/profile" className="text-[12.5px] text-[var(--teal-deep)] underline underline-offset-4 mt-2 inline-block">
              在画像中查看 →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
