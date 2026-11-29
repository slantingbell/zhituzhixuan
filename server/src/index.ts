import { Readable } from "node:stream";
import cors from "cors";
import express from "express";
import { generateObject, generateText, streamText } from "ai";
import { z } from "zod";
import {
  EXTRACT_SYSTEM,
  FACETS,
  INTERVIEW_SYSTEM,
  REPORT_SYSTEM,
  agentStatus,
  llmModel,
  mockFollowup,
  type IntakeProfile,
} from "./agent.js";
import { extractFromText } from "./extract.js";
import { queryJobs } from "./jobs.js";
import { smartJobSearch } from "./liveJobs.js";
import { searchCases, searchJobPostings, jobSearchLinks } from "./search.js";
import { EVALUATOR_SKILL, JOB_SKILL, PROFILE_SKILL, DATASET_SKILL, SCENE_DESIGNER_SKILL, INTERVIEW_PLANNER_SKILL, EXAMPLE_WRITER_SKILL } from "./skills.js";
import { classifyMajor } from "./major.js";

try {
  process.loadEnvFile?.();
} catch {
  // 没有 .env 时忽略，使用运行环境变量
}

const app = express();
app.set("trust proxy", 1);

const origins = (process.env.CORS_ORIGIN ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: origins.length ? origins : true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
    exposedHeaders: ["X-Agent-Mode"],
    maxAge: 86400,
  }),
);
app.use(express.json({ limit: "16mb" }));

app.get("/", (_req, res) => {
  res.json({ service: "职途智选 Agent API", health: "/health" });
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, uptime: process.uptime(), ...agentStatus() });
});

app.get("/api/agent/status", (_req, res) => {
  res.json(agentStatus());
});

app.post("/api/agent/interview", async (req, res) => {
  const body = (req.body ?? {}) as {
    profile?: IntakeProfile;
    round?: number;
    angle?: string;
    priorAnswers?: string[];
    previousQuestions?: string[];
  };
  const profile = body.profile ?? ({} as IntakeProfile);
  const round = Number(body.round ?? 0);
  const angle = body.angle || "经历";
  const model = llmModel();

  if (!model) {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("X-Agent-Mode", "rule");
    res.setHeader("X-Accel-Buffering", "no");
    res.end(mockFollowup(profile, round, angle));
    return;
  }

  const summary = [
    profile.major && `专业：${profile.major}`,
    profile.grade && `年级：${profile.grade}`,
    profile.liked && `喜欢的课程/经历：${profile.liked}`,
    profile.disliked && `不喜欢的课程/经历：${profile.disliked}`,
    profile.projects && `项目经历：${profile.projects}`,
    profile.practice && `实践经历：${profile.practice}`,
    profile.confusion && `当前困惑：${profile.confusion}`,
    body.priorAnswers?.length ? `已经追问并回答过：\n- ${body.priorAnswers.join("\n- ")}` : "",
    body.previousQuestions?.length ? `已经问过的问题（不要重复）：\n- ${body.previousQuestions.join("\n- ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const controller = new AbortController();
  res.on("close", () => controller.abort());

  try {
    const result = streamText({
      model,
      system: `${INTERVIEW_SYSTEM}\n\n这一轮请从「${angle}」这个角度切入。`,
      prompt: `以下是这位学生的访谈记录：\n${summary}\n\n请提出下一个最关键的问题。`,
      temperature: 0.8,
      maxOutputTokens: 180,
      abortSignal: controller.signal,
    });

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Agent-Mode", "llm");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const webStream = result.toTextStreamResponse().body;
    if (!webStream) {
      res.end();
      return;
    }
    Readable.fromWeb(webStream as Parameters<typeof Readable.fromWeb>[0]).pipe(res);
  } catch {
    if (!res.headersSent) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("X-Agent-Mode", "rule");
      res.end(mockFollowup(profile, round, angle));
    } else {
      res.end();
    }
  }
});

const extractSchema = z.object({
  candidates: z
    .array(
      z.object({
        facet: z.string(),
        polarity: z.enum(["support", "contradict"]),
        strength: z.number().min(1).max(3),
        statement: z.string().max(160),
      }),
    )
    .max(4),
});

app.post("/api/agent/extract", async (req, res) => {
  const body = (req.body ?? {}) as { text?: string; context?: string; facets?: string[] };
  const text = (body.text ?? "").trim();
  const context = body.context ?? "用户回答";
  if (text.length < 4) {
    res.json({ candidates: [], mode: "rule" });
    return;
  }

  const allowed = new Set(body.facets?.length ? body.facets : FACETS);
  const model = llmModel();
  if (!model) {
    res.json({ candidates: extractFromText(text), mode: "rule" });
    return;
  }

  try {
    const { object } = await generateObject({
      model,
      schema: extractSchema,
      system: EXTRACT_SYSTEM,
      prompt: `可选 facet：${Array.from(allowed).join(", ")}
场景：${context}
用户原话：${text}

提取线索。`,
      temperature: 0.2,
    });
    const candidates = object.candidates
      .filter((c) => allowed.has(c.facet))
      .slice(0, 4)
      .map((c) => ({ ...c, strength: Math.max(1, Math.min(3, Math.round(c.strength))) }));
    res.json({ candidates, mode: "llm" });
  } catch {
    res.json({ candidates: extractFromText(text), mode: "rule" });
  }
});

const reportSchema = z.object({
  headline: z.string().max(60),
  narrative: z.string().max(900),
  nextSteps: z.array(z.string().max(120)).max(4),
  tensions: z.array(z.string().max(120)).max(3),
  priorities: z
    .array(
      z.object({
        direction: z.string().max(20),
        judgement: z.string().max(80),
        next: z.string().max(80),
      }),
    )
    .max(3),
});

app.post("/api/agent/report", async (req, res) => {
  const body = (req.body ?? {}) as { base?: unknown; summary?: string };
  const base = body.base;
  const model = llmModel();
  if (!model || !base) {
    res.json({ report: base ?? null, mode: "rule" });
    return;
  }

  try {
    const { object } = await generateObject({
      model,
      schema: reportSchema,
      system: REPORT_SYSTEM,
      prompt: `已有证据摘要：\n${body.summary ?? "无"}\n\n规则引擎生成的初稿：\n${JSON.stringify(base, null, 2)}\n\n请在不改变事实与不确定性的前提下，重写为更具体、可读的报告。不要出现分数或百分比。`,
      temperature: 0.6,
    });
    res.json({
      report: { ...object, generatedAt: new Date().toISOString(), engine: "llm" },
      mode: "llm",
    });
  } catch {
    res.json({ report: base, mode: "rule" });
  }
});

const profileSchema = z.object({
  headline: z.string().max(60),
  summary: z.string().max(500),
  sections: z
    .array(z.object({ title: z.string().max(24), body: z.string().max(600) }))
    .min(3)
    .max(5),
  patterns: z.array(z.string().max(140)).max(4),
  tensions: z.array(z.string().max(140)).max(4),
  directions: z
    .array(z.object({ name: z.string().max(24), why: z.string().max(180) }))
    .max(3),
  openQuestions: z.array(z.string().max(140)).max(3),
});

function composeProfile(p: {
  headline: string;
  summary: string;
  sections: { title: string; body: string }[];
  patterns: string[];
  tensions: string[];
  directions: { name: string; why: string }[];
  openQuestions: string[];
}) {
  return [
    p.headline,
    p.summary,
    ...p.sections.map((s) => `${s.title}\n${s.body}`),
    p.patterns.length ? `反复出现的模式\n${p.patterns.map((x) => `· ${x}`).join("\n")}` : "",
    p.tensions.length ? `还没解开的矛盾\n${p.tensions.map((x) => `· ${x}`).join("\n")}` : "",
    p.directions.length ? `值得先验证的方向\n${p.directions.map((d) => `· ${d.name}：${d.why}`).join("\n")}` : "",
    p.openQuestions.length ? `还没答案的问题\n${p.openQuestions.map((x) => `· ${x}`).join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

function ruleProfile(body: { digest?: string; meta?: { major?: string; grade?: string; targetCity?: string } }) {
  const major = body.meta?.major || "你的专业";
  const grade = body.meta?.grade || "当前阶段";
  const digest = (body.digest ?? "").slice(0, 1200);
  return composeProfile({
    headline: `一个还在形成中的${major}学生`,
    summary: `这是根据你目前的 ${grade} 经历整理出的初步理解。还没有接入语言模型，所以它只能做粗线条的归纳，具体判断要等你补充更多真实经历。`,
    sections: [
      {
        title: "你实际说过的事",
        body: digest || "你还没有留下足够的文字回答。先完成访谈，让系统知道你真实做过什么。",
      },
      {
        title: "需要警惕的地方",
        body: "这份画像来自规则模板，容易把不同情境压成同一句话。请把它当作待修改的草稿，而不是结论。",
      },
      {
        title: "接下来最值得做的",
        body: "挑一个你一直回避的真实任务做一遍，记录最投入和最想放弃的环节。真实行为比任何描述都可靠。",
      },
    ],
    patterns: ["倾向用具体项目来判断自己，而不是抽象评价"],
    tensions: [],
    directions: [],
    openQuestions: ["你在什么条件下会主动多做一步？"],
  });
}

app.post("/api/agent/profile", async (req, res) => {
  const body = (req.body ?? {}) as {
    digest?: string;
    evidence?: string;
    meta?: { major?: string; grade?: string; targetCity?: string };
  };
  const digest = (body.digest ?? "").trim();
  if (digest.length < 20) {
    res.json({ content: "", mode: "rule", reason: "empty" });
    return;
  }
  const model = llmModel();
  if (!model) {
    res.json({ content: ruleProfile(body), mode: "rule" });
    return;
  }

  try {
    const { object } = await generateObject({
      model,
      schema: profileSchema,
      system: PROFILE_SKILL,
      prompt: `专业：${body.meta?.major ?? "未填写"}；年级：${body.meta?.grade ?? "未知"}；目标城市：${
        body.meta?.targetCity ?? "未定"
      }

证据统计（仅供你参考，不要写进画像）：
${body.evidence ?? "无"}

用户的全部原始回答：
${digest}`,
      temperature: 0.65,
    });
    res.json({ content: composeProfile(object), structured: object, mode: "llm" });
  } catch {
    res.json({ content: ruleProfile(body), mode: "rule" });
  }
});

const jobsSchema = z.object({
  summary: z.string().max(500),
  roles: z
    .array(
      z.object({
        title: z.string().max(30),
        why: z.string().max(260),
        daily: z.string().max(260),
        entry: z.string().max(200),
        caution: z.string().max(200),
        reference: z.string().max(160),
      }),
    )
    .min(2)
    .max(3),
  stories: z
    .array(
      z.object({
        title: z.string().max(60),
        body: z.string().max(1200),
        basedOn: z.string().max(100),
      }),
    )
    .min(2)
    .max(3),
});

function ruleJobs(body: { candidates?: string[]; digest?: string; city?: string }) {
  const names = (body.candidates ?? []).filter(Boolean);
  const seeds = names.length ? names.slice(0, 3) : ["后端开发", "数据分析", "产品运营"];
  const city = body.city ? `在${body.city}` : "在你倾向的城市";
  return {
    summary: `这是基于你现有文字回答的初步岗位方向，没有使用打分。它更像一张待验证的地图：先去接触真实的一天，再决定要不要继续。`,
    roles: seeds.map((name) => ({
      title: name,
      why: `你的回答里多次出现与${name}相关的具体动作，但还没有经过真实任务验证。`,
      daily: `真实的${name}工作通常包含大量沟通、对齐和返工，不只是核心技能本身。`,
      entry: `先做一个小而完整的东西，${city}找一份能接触真实业务的实习或项目。`,
      caution: "如果团队节奏过慢或反馈不清晰，这类工作会明显消耗你。",
      reference: "暂无对应帖子，来自画像推断",
    })),
    stories: [] as { title: string; body: string; basedOn: string }[],
  };
}

app.post("/api/agent/jobs", async (req, res) => {
  const body = (req.body ?? {}) as {
    profile?: string;
    digest?: string;
    city?: string;
    candidates?: string[];
    meta?: { major?: string; grade?: string };
  };
  const profile = (body.profile ?? "").trim();
  const model = llmModel();

  // 先检索真实帖子，岗位建议必须建立在这些材料上
  const query = [body.city, ...(body.candidates ?? []).slice(0, 3), profile.slice(0, 120)]
    .filter(Boolean)
    .join(" ");
  const { items, provider } = await searchCases(
    query || body.meta?.major || "职业选择 真实经历",
    6,
    body.meta?.major,
  );

  const postBlock = items
    .map((c, i) => `[${i + 1}] ${c.title}（${c.source}）\n${c.snippet}`)
    .join("\n\n");

  let guidance: {
    summary: string;
    roles: {
      title: string;
      why: string;
      daily: string;
      entry: string;
      caution: string;
      reference: string;
    }[];
    stories: { title: string; body: string; basedOn: string }[];
    mode: "llm" | "rule";
  };

  if (!model || profile.length < 20) {
    guidance = { ...ruleJobs(body), mode: "rule" };
  } else {
    try {
      const { object } = await generateObject({
        model,
        schema: jobsSchema,
        system: JOB_SKILL,
        prompt: `目标城市：${body.city ?? "未定"}；专业：${body.meta?.major ?? "未填写"}；年级：${body.meta?.grade ?? "未知"}

你的文字画像：
${profile}

你的一些原始回答（用于引用细节）：
${(body.digest ?? "").slice(0, 2500)}

可供引用的公开社区帖子：
${postBlock}

请只给出 2–3 个最值得先验证的岗位（不要再多了），第一个必须是最值得先试的；并写 2–3 段每段不少于 260 字的长篇相似经历。reference 和 basedOn 必须使用上面帖子的标题或来源。`,
        temperature: 0.6,
      });
      guidance = {
        ...object,
        roles: object.roles.slice(0, 3),
        stories: object.stories.slice(0, 3),
        mode: "llm",
      };
    } catch (err) {
      console.error("[jobs] generate failed:", err);
      guidance = { ...ruleJobs(body), mode: "rule" };
    }
  }

  res.json({
    guidance: { ...guidance, cases: items, generatedAt: new Date().toISOString() },
    searchProvider: provider,
  });
});

app.post("/api/agent/job-search", async (req, res) => {
  const body = (req.body ?? {}) as { keyword?: string; city?: string };
  const keyword = (body.keyword ?? "").trim();
  if (keyword.length < 2) {
    res.json({ postings: [], searchLinks: [], provider: "none" });
    return;
  }
  const { postings, provider } = await searchJobPostings(keyword, body.city);
  res.json({ postings, searchLinks: jobSearchLinks(keyword), provider });
});

/** 采集脚本落盘的公开岗位数据（server/data/jobs.json），只读、带文件缓存 */
app.get("/api/jobs", (req, res) => {
  const keyword = String(req.query.keyword ?? "").trim().slice(0, 40);
  const city = String(req.query.city ?? "").trim().slice(0, 20);
  const limit = Math.min(40, Math.max(1, Number(req.query.limit) || 8));
  const result = queryJobs({ keyword, city, limit });
  res.json({ ...result, dataFile: undefined });
});

/** 按用户填写内容现场取岗位：先提取搜索词，再实时检索公开招聘结果，并合并已采集数据 */
app.post("/api/jobs/smart", async (req, res) => {
  const body = (req.body ?? {}) as {
    direction?: string;
    city?: string;
    major?: string;
    grade?: string;
    profile?: string;
    digest?: string;
    fresh?: boolean;
    limit?: number;
  };
  const limit = Math.min(12, Math.max(4, Number(body.limit) || 8));
  try {
    const result = await smartJobSearch(
      {
        direction: String(body.direction ?? "").slice(0, 30),
        city: String(body.city ?? "").slice(0, 20),
        major: String(body.major ?? "").slice(0, 40),
        grade: String(body.grade ?? "").slice(0, 20),
        profile: String(body.profile ?? "").slice(0, 1200),
        digest: String(body.digest ?? "").slice(0, 1500),
        fresh: Boolean(body.fresh),
      },
      limit,
    );
    res.json(result);
  } catch {
    res.json({
      keywords: [],
      keywordMode: "rule",
      provider: "error",
      fetchedAt: new Date().toISOString(),
      items: [],
      liveCount: 0,
      datasetCount: 0,
    });
  }
});

app.post("/api/agent/cases", async (req, res) => {
  const body = (req.body ?? {}) as { query?: string; limit?: number; major?: string };
  const query = (body.query ?? "").trim();
  if (query.length < 2) {
    res.json({ items: [], provider: "builtin" });
    return;
  }
  const { items, provider } = await searchCases(
    query,
    Math.min(6, Number(body.limit ?? 4)),
    body.major,
  );
  res.json({ items, provider });
});

app.post("/api/agent/evaluate", async (req, res) => {
  const body = (req.body ?? {}) as {
    taskTitle?: string;
    scenario?: string;
    deliverable?: string;
    text?: string;
    fileName?: string;
  };
  const text = (body.text ?? "").trim();

  if (text.length < 10) {
    res.status(400).json({ error: "内容太短，至少粘贴 10 个字的结论或说明。" });
    return;
  }

  const prompt = `任务：${body.taskTitle ?? "职业探索练习"}
要求交付：${body.deliverable ?? "一段结论说明"}
任务背景：${body.scenario ?? "无"}
${body.fileName ? `提交文件名：${body.fileName}` : ""}

学生提交的内容：
${text}`;

  const model = llmModel();

  if (!model) {
    res.json({
      evaluation: `【规则模式反馈】\n你提交了 ${text.length} 个字符。当前后端没有接入语言模型，所以只能给出流程性反馈：\n1. 先把结论压缩成一句话，再检查每个论据是否能支撑它。\n2. 标出你不确定的地方，而不是藏起来。\n3. 下次补上“这个结论不能说明什么”。`,
      mode: "rule",
    });
    return;
  }

  try {
    const { text: feedback } = await generateText({
      model,
      system: EVALUATOR_SKILL,
      prompt,
      temperature: 0.5,
    });
    res.json({ evaluation: feedback.trim(), mode: "llm" });
  } catch {
    res.json({
      evaluation: "评估服务暂时不可用。你可以先自查三点：结论是否只有一句、是否有反例、是否写清了不确定性。",
      mode: "rule",
    });
  }
});

function makeDataset(taskId: string): { csv: string; filename: string } {
  const rows: string[] = [];
  if (taskId === "task-data") {
    rows.push("日期,时段,食堂,档口,金额,支付方式");
    const canteens = ["一食堂", "二食堂", "三食堂", "四食堂"];
    const stalls = ["简餐", "面食", "麻辣烫", "自选", "饮品"];
    const slots = ["11:30-12:00", "12:00-12:30", "12:30-13:00", "17:30-18:00", "18:00-18:30"];
    const pays = ["校园卡", "扫码", ""];
    for (let i = 0; i < 96; i++) {
      const day = `2026-11-${String(3 + (i % 7)).padStart(2, "0")}`;
      const slot = slots[i % slots.length];
      const canteen = canteens[i % canteens.length];
      const stall = stalls[(i * 3) % stalls.length];
      const amount = (6 + ((i * 37) % 180) / 10).toFixed(1);
      const pay = pays[i % pays.length];
      rows.push([day, slot, canteen, stall, amount, pay].join(","));
    }
    return { csv: rows.join("\n"), filename: "canteen-consumption.csv" };
  }
  if (taskId === "task-backend") {
    rows.push("book_id,title,author,status,borrowed_by,due_date");
    for (let i = 1; i <= 40; i++) {
      rows.push(
        [
          `B${String(i).padStart(3, "0")}`,
          `图书${i}`,
          `作者${(i % 7) + 1}`,
          i % 5 === 0 ? "borrowed" : "available",
          i % 5 === 0 ? `S${1000 + i}` : "",
          i % 5 === 0 ? "2026-12-05" : "",
        ].join(","),
      );
    }
    return { csv: rows.join("\n"), filename: "library-books.csv" };
  }
  if (taskId === "task-algo") {
    rows.push("student_id,course_id,weekday,period,attended,score,selected_next");
    for (let i = 0; i < 110; i++) {
      const attended = i % 11 === 0 ? "" : i % 13 === 0 ? "2" : "1";
      const score = i % 17 === 0 ? "" : String(55 + ((i * 7) % 45));
      const next = Number(score) > 75 ? "1" : "0";
      rows.push([`S${2000 + i}`, `C${(i % 12) + 1}`, (i % 5) + 1, (i % 4) + 1, attended, score, next].join(","));
    }
    return { csv: rows.join("\n"), filename: "course-selection.csv" };
  }
  rows.push("反馈编号,渠道,用户类型,反馈原文,发生时间,是否复现,严重度");
  const channels = ["应用商店", "校园论坛", "客服", "社群"];
  const types = ["本科生", "研究生", "教师"];
  const texts = [
    "选课系统进不去，一直转圈",
    "提交之后没反应，刷新就白屏",
    "高峰期特别卡，其他时候还行",
    "页面按钮找不到，要先问同学",
    "密码规则太复杂，改了三次才成功",
  ];
  for (let i = 1; i <= 80; i++) {
    rows.push(
      [
        `F${String(i).padStart(3, "0")}`,
        channels[i % channels.length],
        types[i % types.length],
        texts[i % texts.length],
        `2026-11-${String(2 + (i % 9)).padStart(2, "0")} ${String(9 + (i % 9)).padStart(2, "0")}:15`,
        i % 4 === 0 ? "否" : "是",
        ["低", "中", "高"][i % 3],
      ].join(","),
    );
  }
  return { csv: rows.join("\n"), filename: "course-system-feedback.csv" };
}

app.post("/api/agent/dataset", async (req, res) => {
  const body = (req.body ?? {}) as { taskId?: string; title?: string; scenario?: string };
  const taskId = body.taskId ?? "task-data";
  const model = llmModel();
  if (!model) {
    const { csv, filename } = makeDataset(taskId);
    res.json({ csv, filename, mode: "rule", rows: csv.split("\n").length - 1 });
    return;
  }
  try {
    const { text } = await generateText({
      model,
      system: DATASET_SKILL,
      prompt: `任务：${body.title ?? ""}
场景：${body.scenario ?? ""}
请生成适合这个练习的 CSV 数据集。`,
      temperature: 0.8,
    });
    const csv = text
      .replace(/^```[a-z]*\n?/i, "")
      .replace(/```$/i, "")
      .trim();
    if (csv.split("\n").length < 5) throw new Error("too few rows");
    res.json({
      csv,
      filename: `${taskId}-dataset.csv`,
      mode: "llm",
      rows: csv.split("\n").length - 1,
    });
  } catch {
    const { csv, filename } = makeDataset(taskId);
    res.json({ csv, filename, mode: "rule", rows: csv.split("\n").length - 1 });
  }
});

const planSchema = z.object({
  steps: z
    .array(
      z.object({
        key: z.string().max(12),
        title: z.string().max(20),
        angle: z.enum(["经历", "他人视角", "反事实", "现实约束"]),
        prompt: z.string().max(220),
        helper: z.string().max(140),
        examples: z.array(z.string().max(90)).max(3),
      }),
    )
    .min(5)
    .max(6),
});

app.post("/api/agent/interview-plan", async (req, res) => {
  const body = (req.body ?? {}) as { major?: string; grade?: string };
  const major = (body.major ?? "").trim();
  const discipline = classifyMajor(major);
  const model = llmModel();
  if (!model || major.length < 2) {
    res.json({ steps: [], mode: "rule", discipline });
    return;
  }
  try {
    const { object } = await generateObject({
      model,
      schema: planSchema,
      system: INTERVIEW_PLANNER_SKILL,
      prompt: `专业：${major}（${discipline.label}）；年级：${body.grade || "未填写"}。

请设计 5–6 步访谈，不要包含基本信息这一步。key 用 s1…s6。`,
      temperature: 0.8,
    });
    const steps = object.steps.map((s, i) => ({ ...s, key: s.key || `s${i + 1}` }));
    res.json({ steps, mode: "llm", discipline });
  } catch {
    res.json({ steps: [], mode: "rule", discipline });
  }
});

const exampleSchema = z.object({
  examples: z.array(z.string().min(8).max(90)).min(2).max(3),
});

function ruleExamples(major: string, angle: string): string[] {
  const m = major || "本专业";
  const map: Record<string, string[]> = {
    经历: [
      `在${m}的一门课或一次实践里，我完整做过一件事：……前后花了……，最后停在了……`,
      `有一次${m}的作业或项目，我主动多做了一步：……，当时其实挺投入的`,
    ],
    他人视角: [
      `带教老师或队友说过我……；我认同……，但不太认同……`,
      `家里人觉得我……，我自己更在意……`,
    ],
    反事实: [
      `如果没有成绩和考核要求，我大概还会……，因为……`,
      `假设没人检查也不会写进简历，我可能不会……，更愿意把时间放在……`,
    ],
    现实约束: [
      `家里希望我……；城市和收入上，我实际能接受……`,
      `最卡住我的是……，因为……`,
    ],
  };
  return map[angle] ?? map["经历"];
}

/** 针对单个问题现场生成填写示例：每个问题、每个专业单独生成，不复用固定文案 */
app.post("/api/agent/interview-examples", async (req, res) => {
  const body = (req.body ?? {}) as {
    major?: string;
    grade?: string;
    title?: string;
    prompt?: string;
    angle?: string;
  };
  const major = (body.major ?? "").trim();
  const angle = (body.angle ?? "经历").trim();
  const question = (body.prompt ?? "").trim();
  const model = llmModel();
  if (!model || !question) {
    res.json({ examples: ruleExamples(major, angle), mode: "rule" });
    return;
  }
  try {
    const { object } = await generateObject({
      model,
      schema: exampleSchema,
      system: EXAMPLE_WRITER_SKILL,
      prompt: `专业：${major || "未填写"}；年级：${body.grade || "未填写"}；角度：${angle}。\n问题标题：${body.title || ""}\n问题：${question}\n\n请给出 2–3 条示例回答。`,
      temperature: 0.9,
    });
    res.json({ examples: object.examples, mode: "llm" });
  } catch {
    res.json({ examples: ruleExamples(major, angle), mode: "rule" });
  }
});

const facetKeys = new Set(FACETS);
const sceneSchema = z.object({
  scenes: z
    .array(
      z.object({
        title: z.string().max(24),
        subtitle: z.string().max(40),
        duration: z.string().max(12),
        observation: z.string().max(60),
        community: z.string().max(200),
        nodes: z
          .array(
            z.object({
              title: z.string().max(24),
              context: z.string().max(400),
              prompt: z.string().max(120),
              observation: z.string().max(80),
              options: z
                .array(
                  z.object({
                    label: z.string().max(60),
                    strategy: z.string().max(40),
                    facets: z
                      .array(
                        z.object({
                          facet: z.string(),
                          weight: z.number(),
                          polarity: z.enum(["support", "contradict"]),
                        }),
                      )
                      .max(4),
                    followup: z.string().max(100),
                  }),
                )
                .min(3)
                .max(5),
            }),
          )
          .min(2)
          .max(3),
      }),
    )
    .min(3)
    .max(4),
});

app.post("/api/agent/scenes", async (req, res) => {
  const body = (req.body ?? {}) as { major?: string; grade?: string };
  const major = (body.major ?? "").trim();
  const discipline = classifyMajor(major);
  const model = llmModel();
  if (!model || major.length < 2) {
    res.json({ scenes: [], mode: "rule", discipline });
    return;
  }
  try {
    const { object } = await generateObject({
      model,
      schema: sceneSchema,
      system: SCENE_DESIGNER_SKILL,
      prompt: `专业：${major}（${discipline.label}）；年级：${body.grade || "未填写"}。

可用 facet 只能从下面这些里选（拼写必须一致）：
${FACETS.join(", ")}

请设计 4 个该专业真实会遇到的情景，每个 2–3 个节点。每个选项给 2–3 个 facet；表示“我有别的做法”的那个选项 facets 留空数组。`,
      temperature: 0.85,
    });
    const scenes = object.scenes.map((s, i) => {
      const id = `${discipline.key}-${i + 1}`;
      return {
        id,
        order: i + 1,
        code: `G-0${i + 1}`,
        title: s.title,
        subtitle: s.subtitle,
        duration: s.duration || "约 5 分钟",
        observation: s.observation,
        color: ["#0d5f57", "#8a5a2b", "#7a3e6d", "#8c3b32"][i % 4],
        community: s.community,
        nodes: s.nodes.map((n, j) => {
          const nodeId = `${id}-n${j + 1}`;
          return {
            id: nodeId,
            title: n.title,
            context: n.context,
            prompt: n.prompt,
            observation: n.observation,
            options: n.options.map((o, k) => ({
              id: `${nodeId}-${String.fromCharCode(97 + k)}`,
              label: o.label,
              strategy: o.strategy,
              facets: o.facets
                .filter((f) => facetKeys.has(f.facet))
                .map((f) => ({
                  facet: f.facet,
                  weight: Math.max(1, Math.min(3, Math.round(f.weight))) as 1 | 2 | 3,
                  polarity: f.polarity ?? "support",
                })),
              followup: o.followup,
            })),
          };
        }),
      };
    });
    res.json({ scenes, mode: "llm", discipline });
  } catch (err) {
    console.error("[scenes] generate failed:", err);
    res.json({ scenes: [], mode: "rule", discipline });
  }
});

const port = Number(process.env.PORT ?? 8787);
app.listen(port, () => {
  console.log(`[server] 职途智选 Agent API listening on http://localhost:${port}`);
});
