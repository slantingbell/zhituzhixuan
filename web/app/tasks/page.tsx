"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MICRO_TASKS, REFLECTION_QUESTIONS } from "@/lib/tasks";
import { TASK_MAP } from "@/lib/tasks";
import { DIRECTION_MAP } from "@/lib/directions";
import { rankDirections, taskProgress } from "@/lib/engine";
import { useStore } from "@/lib/store";
import type { Evidence, TaskReflection } from "@/lib/types";
import { apiUrl } from "@/lib/api";
import { Btn, Eyebrow, Empty, LinkBtn, Pill, ResetButton, SectionHead } from "@/components/ui";
import { MicButton } from "@/components/voice-input";

export default function TasksPage() {
  const { state, stats, startTask, submitTask, saveTaskArtifact, skipTask, resetTasks } = useStore();
  const [activeId, setActiveId] = useState<string>(MICRO_TASKS[0].id);
  const [created, setCreated] = useState<Evidence[]>([]);
  const [form, setForm] = useState<TaskReflection>({
    engaged: "",
    drained: "",
    difficulty: "",
    continueIntent: "maybe",
    insight: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [datasetBusy, setDatasetBusy] = useState(false);
  const [datasetNote, setDatasetNote] = useState("");
  const [artifactText, setArtifactText] = useState("");
  const [artifactName, setArtifactName] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState("");

  const task = TASK_MAP[activeId];
  const record = state.tasks.find((t) => t.taskId === activeId);
  const done = taskProgress(state);
  const ranked = useMemo(() => rankDirections(state, stats), [state, stats]);
  const suggested = DIRECTION_MAP[ranked[0]?.direction.id ?? "data"];

  const activeEvidence = state.evidence.filter((e) => e.status === "active");
  const unknownFacets = Object.values(stats)
    .filter((s) => s.status === "unknown")
    .slice(0, 3);

  const resetForm = () => {
    setForm({ engaged: "", drained: "", difficulty: "", continueIntent: "maybe", insight: "" });
    setCreated([]);
    setSubmitted(false);
    setDatasetNote("");
    setEvalError("");
    const saved = state.taskArtifacts[activeId];
    setArtifactText(saved?.text ?? "");
    setArtifactName(saved?.fileName ?? "");
  };

  const chooseTask = (id: string) => {
    setActiveId(id);
    const saved = state.taskArtifacts[id];
    setCreated([]);
    setSubmitted(false);
    setDatasetNote("");
    setEvalError("");
    setForm({ engaged: "", drained: "", difficulty: "", continueIntent: "maybe", insight: "" });
    setArtifactText(saved?.text ?? "");
    setArtifactName(saved?.fileName ?? "");
  };

  const artifact = state.taskArtifacts[activeId];
  const skipped = state.skippedTasks.includes(activeId);

  const generateDataset = async () => {
    setDatasetBusy(true);
    setDatasetNote("");
    try {
      const res = await fetch(apiUrl("/api/agent/dataset"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: task.id, title: task.title, scenario: task.scenario }),
      });
      const data = await res.json();
      if (!data?.csv) throw new Error("empty");
      const blob = new Blob([`\uFEFF${data.csv}`], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename || "dataset.csv";
      a.click();
      URL.revokeObjectURL(url);
      setDatasetNote(`已生成 ${data.rows ?? "若干"} 行数据（${data.mode === "llm" ? "Agent 生成" : "内置生成"}），开始下载。`);
    } catch {
      setDatasetNote("生成失败，请稍后再试。");
    } finally {
      setDatasetBusy(false);
    }
  };

  const onPickFile = async (file: File) => {
    setEvalError("");
    if (file.size > 2 * 1024 * 1024) {
      setEvalError("文件超过 2MB，请截取关键部分粘贴到文本框。");
      return;
    }
    const text = await file.text();
    setArtifactText(text.slice(0, 20000));
    setArtifactName(file.name);
  };

  const evaluateArtifact = async () => {
    setEvaluating(true);
    setEvalError("");
    try {
      const res = await fetch(apiUrl("/api/agent/evaluate"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskTitle: task.title,
          scenario: task.scenario,
          deliverable: task.deliverable,
          text: artifactText,
          fileName: artifactName || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEvalError(data?.error ?? "评估失败，请稍后再试。");
        return;
      }
      saveTaskArtifact(task.id, {
        text: artifactText,
        fileName: artifactName || undefined,
        evaluation: data.evaluation,
        evaluatedAt: new Date().toISOString(),
        mode: data.mode === "llm" ? "llm" : "rule",
      });
    } catch {
      setEvalError("暂时连不上评估服务。");
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHead
          index="STAGE 04 / REAL TASK"
          title="用一次真实体验，验证一个假设"
          desc="用 20–30 分钟做一件真实的小事，看看你是喜欢过程，还是只喜欢结果。"
        />
        <div className="flex items-center gap-2 pb-1">
          <Pill tone="teal">{done.done} / {done.total} 已完成</Pill>
          <LinkBtn href="/profile" variant="ghost" size="sm">
            返回画像
          </LinkBtn>
          <ResetButton scope="任务" onReset={resetTasks} />
        </div>
      </div>

      <div className="card p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="dot text-[var(--gold)] mt-2" />
            <div>
              <div className="text-[12.5px]">
                当前最值得验证的方向：<span className="font-medium">{suggested?.name}</span>
                <span className="text-[var(--muted)]">（来自现有 {activeEvidence.length} 条证据，不是职业结论）</span>
              </div>
              <div className="text-[11px] text-[var(--muted)] mt-0.5">
                {unknownFacets.length
                  ? `仍未知的面向：${unknownFacets.map((u) => u.facet.label).join("、")}。选一个能暴露它的任务。`
                  : "所有面向都已有线索，可以选一个与你判断相反的任务做反向验证。"}
              </div>
            </div>
          </div>
          <Link href="/matching" className="text-[11.5px] text-[var(--muted)] underline underline-offset-4 hover:text-[var(--teal-deep)]">
            也看看岗位匹配 →
          </Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-[300px_1fr] gap-6 items-start">
        <aside className="space-y-2.5 lg:sticky lg:top-6">
          {MICRO_TASKS.map((t) => {
            const isDone = state.tasks.some((x) => x.taskId === t.id && x.completedAt);
            const active = t.id === activeId;
            return (
              <button
                key={t.id}
                onClick={() => chooseTask(t.id)}
                className={`w-full text-left rounded-[10px] border p-3.5 transition-colors ${
                  active ? "border-[var(--teal)] bg-[var(--teal-wash)]" : "border-[var(--line)] bg-white/30 hover:border-[var(--teal)]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="mono text-[10px] text-[var(--muted)]">{t.code}</span>
                  {isDone ? <Pill tone="teal">已完成</Pill> : <span className="text-[10px] text-[var(--muted)]">{t.duration}</span>}
                </div>
                <div className="text-[13px] font-medium mt-1.5 leading-snug">{t.title}</div>
                <div className="text-[10.5px] text-[var(--muted)] mt-1">
                  {DIRECTION_MAP[t.direction]?.name} · {t.facetFocus.map((f) => f).join(" / ")}
                </div>
              </button>
            );
          })}

          <div className="card-flat p-4 text-[11.5px] text-[var(--muted)] leading-relaxed">
            <span className="text-[var(--ink)] font-medium">任务原则：</span>
            不需要做到完美，也不需要提交代码。诚实记录“哪一步让你忘记时间、哪一步让你想逃”，比结果更有用。
          </div>
        </aside>

        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-2">
              <div className="mono text-[10.5px] text-[var(--muted)]">
                {task.code} / {DIRECTION_MAP[task.direction]?.name}
              </div>
              <div className="flex items-center gap-2">
                <Pill>{task.duration}</Pill>
                {record?.completedAt && <Pill tone="teal">已记录反馈</Pill>}
              </div>
            </div>
            <div className="p-6 md:p-7">
              <h2 className="serif text-[24px] leading-[1.4]">{task.title}</h2>
              <p className="text-[13.5px] text-[var(--ink-2)] leading-[1.9] mt-3">{task.scenario}</p>

              <div className="mt-5 grid md:grid-cols-2 gap-3">
                <div className="rounded-[9px] border border-[var(--line)] bg-white/40 p-3.5">
                  <Eyebrow className="!text-[9.5px]">OBSERVATION TARGET</Eyebrow>
                  <p className="text-[12.5px] mt-1 leading-relaxed">{task.goal}</p>
                </div>
                <div className="rounded-[9px] border border-[var(--line)] bg-white/40 p-3.5">
                  <Eyebrow className="!text-[9.5px]">DELIVERABLE</Eyebrow>
                  <p className="text-[12.5px] mt-1 leading-relaxed">{task.deliverable}</p>
                </div>
              </div>

              <div className="mt-6">
                <div className="eyebrow mb-2.5">怎么开始（不需要一次做完）</div>
                <ol className="space-y-2.5">
                  {task.steps.map((s, i) => (
                    <li key={s} className="flex gap-3 text-[13px]">
                      <span className="mono text-[10.5px] text-[var(--teal-deep)] mt-1 shrink-0">{String(i + 1).padStart(2, "0")}</span>
                      <span className="text-[var(--ink-2)] leading-relaxed">{s}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {task.sample && (
                <div className="mt-5">
                  <div className="eyebrow mb-2">{task.sample.caption}</div>
                  <div className="overflow-x-auto rounded-[8px] border border-[var(--line)] bg-white/40">
                    <table className="table-clean">
                      <thead>
                        <tr>
                          {task.sample.headers.map((h) => (
                            <th key={h}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {task.sample.rows.map((row, i) => (
                          <tr key={i}>
                            {row.map((c, j) => (
                              <td key={j} className={j === 4 ? "mono" : ""}>{c}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[10.5px] text-[var(--muted)] mt-1.5">以上为脱敏模拟数据，仅用于体验流程。</p>
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-[var(--line)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11.5px] text-[var(--muted)]">{task.observe}</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Btn size="sm" variant="ghost" onClick={generateDataset} disabled={datasetBusy}>
                      {datasetBusy ? "正在生成数据…" : "生成练习数据"}
                    </Btn>
                    <Btn size="sm" variant={record?.startedAt ? "ghost" : "solid"} onClick={() => startTask(task.id)}>
                      {record?.startedAt ? "已在任务中" : "开始这个任务"}
                    </Btn>
                    {!skipped && (
                      <button
                        className="text-[11px] text-[var(--muted)] hover:text-[var(--ink)] underline underline-offset-4"
                        onClick={() => skipTask(task.id)}
                      >
                        我以前做过，跳过
                      </button>
                    )}
                  </div>
                </div>
                {datasetNote && <p className="text-[11px] text-[var(--teal-deep)] mt-2">{datasetNote}</p>}
                {skipped && (
                  <p className="text-[11px] text-[var(--muted)] mt-2">
                    已标记为“以前做过”。系统不会假装这是新经历，但仍可以在下面补充你当时的真实情况，供画像参考。
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Eyebrow>SUBMIT YOUR WORK</Eyebrow>
                <h3 className="serif text-[20px] mt-1">把你的成果交给 Agent 看</h3>
              </div>
              <Pill tone={artifact?.evaluation ? "teal" : "gold"}>{artifact?.evaluation ? "已评估" : "可选"}</Pill>
            </div>
            <p className="text-[11.5px] text-[var(--muted)] mt-1.5">
              粘贴文字，或上传 txt / md / csv 文件。评估会指出具体问题和下一步，不打分，也不给“优秀/及格”。
            </p>
            <textarea
              className="field mt-3"
              rows={6}
              placeholder={"例如：\n结论：中午 12:10 前后三食堂面食档口压力最大。\n依据：……\n不确定：缺少档口出餐速度字段，无法判断是人手不足还是流程慢。"}
              value={artifactText}
              onChange={(e) => setArtifactText(e.target.value)}
            />
            <div className="mt-2 flex justify-end">
              <MicButton onText={(t) => setArtifactText((v) => (v ? `${v} ${t}` : t))} />
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <label className="btn btn-ghost btn-sm cursor-pointer">
                上传文件
                <input
                  type="file"
                  className="hidden"
                  accept=".txt,.md,.csv,.json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void onPickFile(f);
                  }}
                />
              </label>
              {artifactName && <span className="text-[11px] text-[var(--muted)] truncate max-w-[200px]">{artifactName}</span>}
              <Btn
                size="sm"
                className="ml-auto"
                onClick={evaluateArtifact}
                disabled={evaluating || !artifactText.trim()}
              >
                {evaluating ? "正在看…" : "提交评估"}
              </Btn>
            </div>
            {evalError && <p className="text-[11.5px] text-[var(--clay)] mt-2">{evalError}</p>}
            {artifact?.evaluation && (
              <div className="mt-4 rounded-[9px] border border-[var(--line)] bg-white/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="eyebrow !text-[9.5px]">AGENT FEEDBACK</span>
                  <span className="text-[10px] text-[var(--muted)]">
                    {artifact.mode === "llm" ? "Agent" : "规则模板"}
                    {artifact.evaluatedAt ? ` · ${new Date(artifact.evaluatedAt).toLocaleString("zh-CN")}` : ""}
                  </span>
                </div>
                <div className="text-[12.5px] leading-[1.9] whitespace-pre-wrap">{artifact.evaluation}</div>
              </div>
            )}
          </div>

          {record?.completedAt && !submitted ? (
            <div className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Eyebrow>YOUR REFLECTION</Eyebrow>
                  <h3 className="serif text-[20px] mt-1">这次体验的记录</h3>
                </div>
                <Pill tone="teal">已转化为证据</Pill>
              </div>
              <div className="mt-4 grid md:grid-cols-2 gap-3">
                {REFLECTION_QUESTIONS.map((q) => {
                  const value = record.reflection?.[q.key as keyof TaskReflection] ?? "";
                  return (
                    <div key={q.key} className="rounded-[8px] border border-[var(--line)] bg-white/40 p-3">
                      <div className="text-[11px] text-[var(--muted)]">{q.label}</div>
                      <div className="text-[12.5px] mt-1 leading-relaxed">{value || "未填写"}</div>
                    </div>
                  );
                })}
                <div className="rounded-[8px] border border-[var(--line)] bg-white/40 p-3">
                  <div className="text-[11px] text-[var(--muted)]">是否愿意继续同类工作</div>
                  <div className="text-[12.5px] mt-1">
                    {record.reflection?.continueIntent === "yes" ? "愿意" : record.reflection?.continueIntent === "no" ? "不愿意" : "说不好"}
                  </div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <Link href="/profile" className="text-[11.5px] text-[var(--muted)] underline underline-offset-4 hover:text-[var(--teal-deep)]">
                  看它如何改变画像 →
                </Link>
                <Btn size="sm" variant="ghost" onClick={() => setSubmitted(false)}>
                  重新记录反馈
                </Btn>
              </div>
            </div>
          ) : submitted ? (
            <div className="card p-6 border-[var(--teal)] fade-up">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Eyebrow>EVIDENCE ADDED</Eyebrow>
                  <h3 className="serif text-[21px] mt-1">这次体验留下了 {created.length} 条新线索</h3>
                </div>
                <Pill tone="teal">已写入画像</Pill>
              </div>
              <div className="space-y-2 mt-4">
                {created.map((e) => (
                  <div key={e.id} className="flex items-start gap-2.5 rounded-[8px] border border-[var(--line)] bg-white/40 px-3 py-2">
                    <span
                      className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ background: e.polarity === "support" ? "var(--teal)" : "var(--clay)" }}
                    />
                    <div>
                      <div className="text-[12.5px]">{e.statement}</div>
                      <div className="text-[10.5px] text-[var(--muted)] mt-0.5">
                        {e.polarity === "support" ? "支持" : "反向"} · 强度 {e.strength}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11.5px] text-[var(--muted)] max-w-[520px]">
                  一次 25 分钟的任务，不能代表这个职业的日常。它只能回答：“这个活动本身，此刻是否吸引我。”
                </p>
                <div className="flex gap-2">
                  <LinkBtn href="/profile" variant="ghost" size="sm">
                    查看画像
                  </LinkBtn>
                  <LinkBtn href="/report" size="sm">
                    去生成报告 →
                  </LinkBtn>
                </div>
              </div>
            </div>
          ) : (
            <div className="card p-6">
              <Eyebrow>REFLECTION</Eyebrow>
              <h3 className="serif text-[20px] mt-1">做完之后，先别评价好坏</h3>
              <p className="text-[12px] text-[var(--muted)] mt-1 mb-4">
                四个问题，按真实感受写。可以很短，但尽量具体。
              </p>
              <div className="grid md:grid-cols-2 gap-3">
                {REFLECTION_QUESTIONS.map((q) => (
                  <label key={q.key} className="block">
                    <span className="text-[12px] text-[var(--ink-2)]">{q.label}</span>
                    <textarea
                      className="field mt-1.5"
                      rows={2}
                      placeholder={q.placeholder}
                      value={form[q.key as "engaged" | "drained" | "difficulty" | "insight"]}
                      onChange={(e) => setForm((f) => ({ ...f, [q.key]: e.target.value }))}
                    />
                    <div className="mt-2 flex justify-end">
                      <MicButton
                        onText={(t) =>
                          setForm((f) => {
                            const key = q.key as "engaged" | "drained" | "difficulty" | "insight";
                            const old = f[key] ?? "";
                            return { ...f, [key]: old ? `${old} ${t}` : t };
                          })
                        }
                      />
                    </div>
                  </label>
                ))}
              </div>

              <div className="mt-4">
                <div className="text-[12px] text-[var(--ink-2)] mb-2">如果没有课程或老师要求，你还愿意继续做类似的事吗？</div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: "yes" as const, label: "愿意，会自己找时间做" },
                    { key: "maybe" as const, label: "说不好，要看条件" },
                    { key: "no" as const, label: "不愿意，只想尽快结束" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => setForm((f) => ({ ...f, continueIntent: opt.key }))}
                      className={`px-3 py-1.5 rounded-full border text-[11.5px] ${
                        form.continueIntent === opt.key
                          ? "border-[var(--teal)] bg-[var(--teal-wash)] text-[var(--teal-deep)]"
                          : "border-[var(--line)] text-[var(--muted)] hover:border-[var(--teal)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-[var(--muted)]">至少填写“最投入的环节”，再记录。</span>
                <Btn
                  disabled={form.engaged.trim().length < 4}
                  onClick={() => {
                    const ev = submitTask(task.id, form);
                    setCreated(ev);
                    setSubmitted(true);
                    startTask(task.id);
                  }}
                >
                  记录这次体验 →
                </Btn>
              </div>
            </div>
          )}

          {!record && (
            <div className="card-flat p-4 text-[11.5px] text-[var(--muted)] leading-relaxed">
              还没有开始这个任务。可以先去把步骤做一遍，也可以直接凭最近一次类似经历填写反馈——但请在描述里说清楚是哪次经历。
            </div>
          )}
        </div>
      </div>

      {activeEvidence.length === 0 && (
        <Empty
          title="建议先完成访谈或一个情景"
          desc="没有任何背景证据时，任务反馈会被当作孤立的兴趣线索，置信度会很低。"
          action={<LinkBtn href="/interview" size="sm">去访谈</LinkBtn>}
        />
      )}
    </div>
  );
}
