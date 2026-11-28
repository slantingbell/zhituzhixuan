import { DIRECTION_MAP, DIRECTIONS, SKILL_QUESTIONS, type Direction } from "./directions";
import { CITIES, CITY_MAP, JOBS, jobCount, type Job } from "./jobs";
import { FACET_MAP, FACETS, facetsOf } from "./profile-config";
import { SCENES, SCENE_MAP, getNode } from "./scenes";
import { MICRO_TASKS, TASK_MAP } from "./tasks";
import type {
  AppState,
  DimensionKey,
  Evidence,
  EvidenceSource,
  FacetDef,
  JsonEvidenceCandidate,
  ReportPayload,
  SceneAnswer,
} from "./types";

let counter = 0;
export function makeId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`;
}

export function emptyState(): AppState {
  return {
    version: 2,
    intake: {
      major: "",
      grade: "",
      targetCity: "",
      liked: "",
      disliked: "",
      projects: "",
      practice: "",
      others: "",
      counterfactual: "",
      confusion: "",
    },
    customAnswers: {},
    interviewPlan: null,
    scenePack: null,
    answers: [],
    evidence: [],
    tasks: [],
    followups: [],
    profileText: null,
    jobGuidance: null,
    taskArtifacts: {},
    skippedTasks: [],
    selectedDirection: null,
    skillAnswers: [],
    planDone: {},
    weeklyHours: 10,
    report: null,
  };
}

export const DEMO_INTAKE = {
  major: "计算机科学与技术",
  grade: "大三",
  targetCity: "杭州",
  liked: "数据库课程设计，为了让查询快一点，自己在宿舍折腾了两晚上索引和 SQL 优化，最后跑通的时候挺有成就感。",
  disliked: "编译原理的理论推导，能听懂但坐不住；还有重复填表类的实验报告。",
  projects: "做过一个校园二手交易小程序，负责后端接口和数据表设计；还和同学做过一次课程推荐的数据分析，主要是清洗数据和画图。",
  practice: "大二暑假在学院实验室做过两个月助理，帮师兄整理实验数据、跑脚本，没有正式实习。",
  others: "队友说我比较较真，会在交之前反复检查；老师觉得我不太主动发言，但私下问的问题很具体。",
  counterfactual: "如果没人检查、也不计成绩，我应该还是会想把那个查询优化做完，因为一直卡着很难受。",
  confusion: "知道自己想做技术，但后端、数据、算法之间选不出来；也担心自己项目太浅，找不到实习。",
  completedAt: new Date().toISOString(),
};

const DEMO_ANSWERS: { scene: string; node: string; option: string; reason: string; follow: string }[] = [
  {
    scene: "tech",
    node: "tech-1",
    option: "tech-1-b",
    reason: "我怕光看原理会拖太久，先跑个小实验至少能知道哪条路有希望。",
    follow: "看到指标真的动起来的时候最有感觉，搭环境其实有点烦。",
  },
  {
    scene: "tech",
    node: "tech-2",
    option: "tech-2-a",
    reason: "没效果反而会让我想弄清楚为什么，不然心里不舒服。",
    follow: "三天可能也会有点烦，但一般会继续拆，除非完全没思路。",
  },
  {
    scene: "tech",
    node: "tech-3",
    option: "tech-3-b",
    reason: "手工清洗太重复了，写个脚本一次搞定比较划算。",
    follow: "写脚本本身挺有意思，但如果是纯体力活我会想逃。",
  },
  {
    scene: "team",
    node: "team-1",
    option: "team-1-a",
    reason: "大家都不说话最耗时间，我一般会忍不住把问题列出来。",
    follow: "如果没人服我，我可能会退回去做自己的部分，不太想硬推。",
  },
  {
    scene: "team",
    node: "team-2",
    option: "team-2-a",
    reason: "先问清楚原因，直接指责一般解决不了问题。",
    follow: "如果对方就是不想做，我可能会把情况说给负责人。",
  },
  {
    scene: "team",
    node: "team-3",
    option: "team-3-b",
    reason: "和靠谱的人一起做，能学到东西，也不用一个人扛。",
    follow: "我更喜欢一起解决问题，不太想当那个一直协调的人。",
  },
  {
    scene: "tradeoff",
    node: "trade-1",
    option: "trade-1-b",
    reason: "短期少拿点钱可以接受，但我想做完整的东西，不想只改一小块。",
    follow: "如果团队两年没做起来，我可能会认，但会提前设止损点。",
  },
  {
    scene: "tradeoff",
    node: "trade-2",
    option: "trade-2-b",
    reason: "会认真听，但最后还是想自己决定，不然会一直不甘心。",
    follow: "有过一次，选专业的时候没听家里的，现在还算满意。",
  },
  {
    scene: "tradeoff",
    node: "trade-3",
    option: "trade-3-b",
    reason: "最怕的是三年后还在做一样的事，能力没有变化。",
    follow: "我的标准大概是能不能独立负责一个模块。",
  },
  {
    scene: "setback",
    node: "set-1",
    option: "set-1-a",
    reason: "先问清楚哪里不对，不然重做还是错。",
    follow: "如果他说不出来，我会把自己的判断列出来让他选。",
  },
  {
    scene: "setback",
    node: "set-2",
    option: "set-2-b",
    reason: "只剩三天，再埋头做可能还是错，不如先对齐验收标准。",
    follow: "如果是对方没说清楚，我会指出来，但尽量不带情绪。",
  },
  {
    scene: "setback",
    node: "set-3",
    option: "set-3-a",
    reason: "虽然过程很难受，但我还是想把它做明白，不想半途而废。",
    follow: "可能一半是不甘心，一半是真的想知道问题在哪。",
  },
];

export function demoState(): AppState {
  const state = emptyState();
  state.intake = { ...DEMO_INTAKE };
  state.startedAt = new Date(Date.now() - 86400000 * 3).toISOString();

  for (const item of DEMO_ANSWERS) {
    const scene = SCENE_MAP[item.scene];
    const node = scene?.nodes.find((n) => n.id === item.node);
    const option = node?.options.find((o) => o.id === item.option);
    if (!scene || !node || !option) continue;
    const answer: SceneAnswer = {
      id: makeId("ans"),
      sceneId: scene.id,
      nodeId: node.id,
      instruction: scene.id === "tradeoff" || scene.id === "team" ? "would" : "would",
      optionId: option.id,
      optionLabel: option.label,
      reason: item.reason,
      followups: [{ question: option.followup, answer: item.follow }],
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    };
    state.answers.push(answer);
    state.evidence.push(...evidenceOfAnswer(answer, option ? [option] : [], node, scene.title));
  }

  const interviewEvidence = extractFromText(
    `${DEMO_INTAKE.projects}。${DEMO_INTAKE.liked}`,
    "interview",
    "初始访谈 · 项目与课程",
  ).map((c) => ({
    id: makeId("ev"),
    dimension: FACET_MAP[c.facet].dimension,
    facet: c.facet,
    polarity: c.polarity,
    strength: 2 as const,
    statement: c.statement,
    quote: DEMO_INTAKE.projects,
    source: "interview" as const,
    sourceLabel: "初始访谈 · 项目经历",
    status: "active" as const,
    createdAt: new Date().toISOString(),
  }));
  state.evidence.push(...interviewEvidence.slice(0, 4));

  state.tasks = [
    {
      taskId: "task-data",
      startedAt: new Date(Date.now() - 86400000).toISOString(),
      completedAt: new Date(Date.now() - 43200000).toISOString(),
      reflection: {
        engaged: "把不同食堂、不同时段的消费叠在一起，发现一个档口的峰值比预想早 20 分钟。",
        drained: "字段口径对不齐，来回复核了三遍，有点烦。",
        difficulty: "卡住时会先自己搜，十分钟没头绪才去问人。",
        continueIntent: "maybe",
        insight: "我好像更喜欢找规律和解释结论，纯清洗不太行。",
      },
    },
  ];

  state.evidence.push(
    ...extractTaskEvidence(state.tasks[0]).evidence,
  );

  state.selectedDirection = "backend";
  const backendQ = SKILL_QUESTIONS.backend;
  state.skillAnswers = backendQ.map((q, i) => ({
    questionId: q.id,
    direction: "backend",
    optionIndex: i % 2 === 0 ? 3 : 2,
    level: i % 2 === 0 ? 3 : 2,
    verified: i < 3,
    answeredAt: new Date().toISOString(),
  }));

  return state;
}

export function evidenceOfAnswer(
  answer: SceneAnswer,
  options: { label: string; strategy: string; facets: { facet: string; weight: 1 | 2 | 3; polarity?: "support" | "contradict" }[] }[],
  node: { id: string; title: string; observation: string },
  sceneTitle: string,
): Evidence[] {
  const quote = [answer.reason, ...answer.followups.map((f) => f.answer), answer.note].filter(Boolean).join(" / ");
  const labels = answer.optionLabels?.length ? answer.optionLabels : options.map((o) => o.label);
  const strategies = options.map((o) => o.strategy).filter(Boolean).join("、");
  const seen = new Set<string>();
  return options
    .flatMap((o) => o.facets)
    .filter((f) => {
      if (!FACET_MAP[f.facet] || seen.has(f.facet)) return false;
      seen.add(f.facet);
      return true;
    })
    .map((f) => ({
      id: makeId("ev"),
      dimension: FACET_MAP[f.facet].dimension,
      facet: f.facet,
      polarity: f.polarity ?? "support",
      strength: f.weight,
      statement: `${sceneTitle} · ${node.title}：选择了「${strategies || labels.join(" + ")}」`,
      quote,
      source: "scene" as const,
      sourceLabel: `${sceneTitle} · ${node.title}`,
      status: "active" as const,
      createdAt: answer.createdAt,
    }));
}

const KEYWORD_RULES: { facet: string; words: string[]; polarity?: "support" | "contradict" }[] = [
  { facet: "research", words: ["分析", "数据", "规律", "查资料", "研究", "为什么", "统计"] },
  { facet: "build", words: ["写代码", "实现", "开发", "接口", "跑起来", "做项目", "脚本", "调"] },
  { facet: "design", words: ["设计", "原型", "画", "创意", "体验", "界面"] },
  { facet: "people", words: ["沟通", "用户", "交流", "表达", "团队", "带人", "客户"] },
  { facet: "organize", words: ["组织", "协调", "推进", "安排", "负责", "统筹"] },
  { facet: "learning", words: ["学习", "新东西", "上手", "研究技术", "学得"] },
  { facet: "delivery", words: ["交付", "按时", "完成", "落地", "上线", "做完"] },
  { facet: "v_stability", words: ["稳定", "考编", "体制", "不失业", "家里", "风险"] },
  { facet: "v_income", words: ["薪资", "收入", "钱", "待遇", "工资"] },
  { facet: "v_balance", words: ["加班", "平衡", "生活", "强度", "休息", "996"] },
  { facet: "v_growth", words: ["成长", "晋升", "能力提升", "发展", "学东西"] },
  { facet: "v_autonomy", words: ["自主", "自己做", "决定", "不喜欢被管", "独立"] },
  { facet: "v_prestige", words: ["大厂", "平台", "名气", "品牌"] },
  { facet: "resilience", words: ["坚持", "不甘心", "继续", "扛", "重做"] },
  { facet: "collaborate", words: ["合作", "一起", "配合", "队友", "小组"] },
];

const NEGATIVE_WORDS = [
  "不喜欢",
  "不太喜欢",
  "不太愿意",
  "不想",
  "讨厌",
  "烦躁",
  "烦",
  "枯燥",
  "没意思",
  "没兴趣",
  "厌倦",
  "坐不住",
  "逃",
];

export function extractFromText(
  text: string,
  _source: EvidenceSource,
  _label: string,
): JsonEvidenceCandidate[] {
  if (!text || text.trim().length < 4) return [];
  const sentences = text.split(/[。；;！!\n]/).filter((s) => s.trim().length > 0);
  const result: JsonEvidenceCandidate[] = [];
  const seen = new Set<string>();
  for (const rule of KEYWORD_RULES) {
    if (seen.has(rule.facet)) continue;
    const hitWord = rule.words.find((w) => text.includes(w));
    if (!hitWord) continue;
    const sentence = sentences.find((s) => s.includes(hitWord)) ?? "";
    const negative = NEGATIVE_WORDS.some((w) => sentence.includes(w));
    result.push({
      facet: rule.facet,
      polarity: negative ? "contradict" : "support",
      strength: 2,
      statement: `访谈中提到「${hitWord}」，与${FACET_MAP[rule.facet]?.label ?? rule.facet}相关`,
    });
    seen.add(rule.facet);
    if (result.length >= 4) break;
  }
  return result;
}

export function extractTaskEvidence(task?: { taskId: string; reflection?: { engaged: string; drained: string; difficulty: string; continueIntent: "yes" | "maybe" | "no"; insight: string } }): {
  evidence: Evidence[];
  candidates: JsonEvidenceCandidate[];
} {
  if (!task?.reflection) return { evidence: [], candidates: [] };
  const t = TASK_MAP[task.taskId];
  const r = task.reflection;
  const candidates: JsonEvidenceCandidate[] = [];
  const focus = t?.facetFocus ?? ["research"];
  if (r.engaged && r.engaged.length > 4) {
    candidates.push({
      facet: focus[0],
      polarity: "support",
      strength: 3,
      statement: `真实任务中，最投入的环节指向「${FACET_MAP[focus[0]]?.label}」`,
    });
  }
  if (r.drained && r.drained.length > 4 && focus[1]) {
    candidates.push({
      facet: focus[1],
      polarity: "contradict",
      strength: 2,
      statement: `真实任务中，对「${FACET_MAP[focus[1]]?.label}」相关环节感到消耗`,
    });
  }
  if (r.continueIntent === "yes") {
    candidates.push({ facet: "resilience", polarity: "support", strength: 2, statement: "真实任务后仍表示愿意继续投入同类工作" });
  }
  if (r.continueIntent === "no") {
    candidates.push({ facet: "resilience", polarity: "contradict", strength: 2, statement: "真实任务后明确不愿继续同类工作" });
  }
  if (r.insight) {
    candidates.push({
      facet: focus[2] ?? focus[0],
      polarity: "support",
      strength: 2,
      statement: `任务反思：「${r.insight.slice(0, 42)}」`,
    });
  }
  const evidence = candidates
    .filter((c) => FACET_MAP[c.facet])
    .map((c) => ({
      id: makeId("ev"),
      dimension: FACET_MAP[c.facet].dimension,
      facet: c.facet,
      polarity: c.polarity,
      strength: Math.min(3, c.strength) as 1 | 2 | 3,
      statement: c.statement,
      quote: [r.engaged, r.drained, r.insight].filter(Boolean).join(" / "),
      source: "task" as const,
      sourceLabel: `${t?.code ?? "任务"} · ${t?.title ?? "真实任务"}`,
      status: "active" as const,
      createdAt: new Date().toISOString(),
    }));
  return { evidence, candidates };
}

export interface FacetStat {
  facet: FacetDef;
  score: number | null;
  status: "unknown" | "preliminary" | "supported" | "conflict" | "verified";
  support: number;
  contradict: number;
  evidence: Evidence[];
  sources: EvidenceSource[];
}

export function buildFacetStats(evidence: Evidence[]): Record<string, FacetStat> {
  const map: Record<string, FacetStat> = {};
  for (const facet of FACETS) {
    const items = evidence.filter((e) => e.facet === facet.key && e.status === "active");
    const supportItems = items.filter((e) => e.polarity === "support");
    const contradictItems = items.filter((e) => e.polarity === "contradict");
    const support = supportItems.reduce((s, e) => s + e.strength, 0);
    const contradict = contradictItems.reduce((s, e) => s + e.strength, 0);
    const sources = Array.from(new Set(items.map((e) => e.source)));
    let status: FacetStat["status"] = "unknown";
    if (items.length > 0) status = "preliminary";
    if (supportItems.length > 0 && contradictItems.length > 0) status = "conflict";
    else if (supportItems.length >= 2 && sources.length >= 2) status = "supported";
    if (status !== "conflict" && sources.includes("task") && supportItems.length >= 1) status = "verified";
    if (status === "verified" && supportItems.length < 1) status = "preliminary";
    const score =
      items.length === 0
        ? null
        : Math.round(50 + 44 * (support / (support + 5)) - 38 * (contradict / (contradict + 5)));
    map[facet.key] = {
      facet,
      score,
      status,
      support,
      contradict,
      evidence: items.sort((a, b) => b.strength - a.strength),
      sources,
    };
  }
  return map;
}

export function facetScore(stats: Record<string, FacetStat>, key: string): number {
  return stats[key]?.score ?? 50;
}

export function dimensionSummary(evidence: Evidence[], stats: Record<string, FacetStat>) {
  const dims: DimensionKey[] = ["interest", "efficacy", "outcome", "values", "behavior"];
  return dims.map((dim) => {
    const items = facetsOf(dim);
    const known = items.filter((f) => stats[f.key]?.score !== null);
    const avg = known.length
      ? Math.round(known.reduce((s, f) => s + (stats[f.key].score ?? 50), 0) / known.length)
      : null;
    const count = evidence.filter((e) => e.dimension === dim && e.status === "active").length;
    return { dimension: dim, score: avg, known: known.length, total: items.length, count };
  });
}

export function overallConfidence(state: AppState): { value: number; label: string; level: "low" | "mid" | "high" } {
  const scenesDone = new Set(state.answers.map((a) => a.sceneId)).size;
  const evidenceCount = state.evidence.filter((e) => e.status === "active").length;
  const intakeFields = Object.entries(state.intake).filter(([k, v]) => k !== "completedAt" && v).length;
  const taskDone = state.tasks.filter((t) => t.completedAt).length;
  const skillDone = state.skillAnswers.length;
  const value = Math.round(
    28 * Math.min(scenesDone / 4, 1) +
      18 * Math.min(evidenceCount / 28, 1) +
      12 * Math.min(intakeFields / 7, 1) +
      14 * Math.min(taskDone / 1, 1) +
      8 * Math.min(skillDone / 8, 1),
  );
  const label = value >= 78 ? "较高" : value >= 50 ? "中等" : value >= 25 ? "偏低" : "不足";
  return { value, label, level: value >= 78 ? "high" : value >= 50 ? "mid" : "low" };
}

export function scenesProgress(state: AppState) {
  return {
    done: new Set(state.answers.map((a) => a.sceneId)).size,
    total: 4,
    nodesDone: state.answers.length,
    nodesTotal: 12,
  };
}

export function intentDirection(state: AppState): string | null {
  const text = `${state.intake.projects} ${state.intake.confusion} ${state.intake.liked}`;
  if (/产品/.test(text)) return "product";
  if (/算法|机器学习|模型/.test(text)) return "algorithm";
  if (/数据/.test(text)) return "data";
  if (/测试/.test(text)) return "test";
  if (/运维|部署|容器/.test(text)) return "ops";
  if (/后端|接口|服务端|Java|数据库/.test(text)) return "backend";
  return null;
}

export interface DirectionMatch {
  direction: Direction;
  match: number;
  strength: string;
  gap: string;
  jobCount: number;
  unknownCount: number;
}

export function rankDirections(state: AppState, stats: Record<string, FacetStat>): DirectionMatch[] {
  const city = state.intake.targetCity || undefined;
  const intent = intentDirection(state);
  return DIRECTIONS.map((d) => {
    const entries = Object.entries(d.contentWants);
    let sum = 0;
    let weight = 0;
    let unknown = 0;
    for (const [facet, w] of entries) {
      const score = stats[facet]?.score;
      if (score == null) unknown += 1;
      sum += (score ?? 50) * w;
      weight += w;
    }
    let match = Math.round(sum / (weight || 1));
    if (intent === d.id) match += 4;
    const gaps = d.skills
      .filter((s) => s.requiredLevel >= 3)
      .slice(0, 2)
      .map((s) => s.name);
    const strengthLabel = match >= 78 ? "兴趣与方式较契合" : match >= 65 ? "有一定线索" : "待验证";
    return {
      direction: d,
      match: Math.max(38, Math.min(94, match)),
      strength: strengthLabel,
      gap: gaps.join("、"),
      jobCount: jobCount(d.id, city),
      unknownCount: unknown,
    };
  }).sort((a, b) => b.match - a.match);
}

export function skillLevels(state: AppState): Record<string, { level: number; verified: boolean; answered: number }> {
  const map: Record<string, { level: number; verified: boolean; answered: number }> = {};
  for (const record of state.skillAnswers) {
    const q = SKILL_QUESTIONS[record.direction]?.find((x) => x.id === record.questionId);
    if (!q) continue;
    const prev = map[q.skillId];
    map[q.skillId] = {
      level: Math.max(prev?.level ?? 0, record.level),
      verified: (prev?.verified ?? false) || record.verified,
      answered: (prev?.answered ?? 0) + 1,
    };
  }
  return map;
}

export function readiness(state: AppState, directionId: string): number {
  const d = DIRECTION_MAP[directionId];
  if (!d) return 0;
  const levels = skillLevels(state);
  let total = 0;
  let got = 0;
  for (const s of d.skills) {
    const cur = levels[s.id]?.level ?? 1;
    total += s.weight * s.requiredLevel;
    got += s.weight * Math.min(cur, s.requiredLevel);
  }
  return Math.round((got / (total || 1)) * 100);
}

export interface JobRec {
  job: Job;
  score: number;
  reach: number;
  overlap: number;
  proximity: number;
  conversion: number;
  reasons: string[];
}

export function recommendJobs(state: AppState, type: "intern" | "full"): JobRec[] {
  const directionId = state.selectedDirection ?? "backend";
  const levels = skillLevels(state);
  const city = state.intake.targetCity;
  const recs = JOBS.filter((j) => j.family === directionId && j.type === type).map((job) => {
    const reqs = job.skills;
    const overlap = Math.round(
      (reqs.reduce((s, sk) => s + Math.min(levels[sk.id]?.level ?? 0, sk.level), 0) /
        Math.max(1, reqs.reduce((s, sk) => s + sk.level, 0))) *
        100,
    );
    const avgGap =
      reqs.reduce((s, sk) => s + Math.max(0, sk.level - (levels[sk.id]?.level ?? 0)), 0) / reqs.length;
    const reach = Math.max(20, Math.round(100 - avgGap * 28));
    const proximity = job.city === city ? 100 : 55;
    const conversion = job.conversion === "明确" ? 100 : job.conversion === "有机会" ? 72 : 50;
    const score =
      type === "intern"
        ? Math.round(reach * 0.4 + overlap * 0.3 + proximity * 0.2 + conversion * 0.1)
        : Math.round(reach * 0.4 + overlap * 0.3 + proximity * 0.2 + 60 * 0.1);
    const reasons: string[] = [];
    if (job.city === city) reasons.push(`在目标城市 ${city}`);
    if (job.conversion === "明确") reasons.push("明确可转正");
    if (overlap >= 60) reasons.push(`技能重叠 ${overlap}%`);
    if (reach >= 70) reasons.push("门槛接近当前水平");
    return { job, score, reach, overlap, proximity, conversion, reasons };
  });
  return recs.sort((a, b) => b.score - a.score);
}

export interface GapItem {
  skillId: string;
  name: string;
  current: number;
  required: number;
  weight: number;
  hours: number;
  status: "ok" | "near" | "gap";
}

const HOURS: Record<string, number> = { "0-1": 10, "1-2": 25, "2-3": 50, "3-4": 80 };

export function gapsOf(state: AppState, directionId: string): GapItem[] {
  const d = DIRECTION_MAP[directionId];
  const levels = skillLevels(state);
  if (!d) return [];
  return d.skills
    .map((s) => {
      const current = levels[s.id]?.level ?? 1;
      const diff = Math.max(0, s.requiredLevel - current);
      let hours = 0;
      for (let l = current; l < s.requiredLevel; l++) hours += HOURS[`${l}-${l + 1}`] ?? 25;
      return {
        skillId: s.id,
        name: s.name,
        current,
        required: s.requiredLevel,
        weight: s.weight,
        hours,
        status: diff === 0 ? "ok" : diff === 1 ? "near" : "gap",
      } as GapItem;
    })
    .sort((a, b) => b.required - b.current - (a.required - a.current) || b.weight - a.weight);
}

export interface PlanTask {
  id: string;
  week: string;
  title: string;
  skill: string;
  from: number;
  to: number;
  hours: number;
  deliverable: string;
  type: "tech" | "soft" | "project";
}

export interface PlanPhase {
  id: "A" | "B" | "C";
  name: string;
  window: string;
  goal: string;
  open: boolean;
  tasks: PlanTask[];
  totalHours: number;
}

export function buildPlan(state: AppState, directionId: string): PlanPhase[] {
  const gaps = gapsOf(state, directionId).filter((g) => g.status !== "ok");
  const first = gaps.slice(0, 2);
  const rest = gaps.slice(2);
  const mk = (g: GapItem, phase: string, idx: number, deliverable: string, type: PlanTask["type"]): PlanTask => {
    const from = g.current;
    const to = Math.min(g.required, g.current + (phase === "A" ? 1 : 2));
    const hours = (() => {
      let h = 0;
      for (let l = from; l < to; l++) h += HOURS[`${l}-${l + 1}`] ?? 25;
      return h;
    })();
    return {
      id: `${phase}-${g.skillId}-${idx}`,
      week: phase === "A" ? `W${1 + idx * 3}–W${3 + idx * 3}` : phase === "B" ? "实习期" : "毕业前 3 个月",
      title: `${g.name}：L${from} → L${to}`,
      skill: g.name,
      from,
      to,
      hours,
      deliverable,
      type,
    };
  };

  const phaseA: PlanPhase = {
    id: "A",
    name: "拿到第一份实习",
    window: "8 周",
    goal: "补到实习门槛，完成一个可展示的小项目并投递",
    open: true,
    tasks: first.map((g, i) => mk(g, "A", i, i === 0 ? "可运行的小项目" : "项目 README + 接口文档", "tech")),
    totalHours: 0,
  };
  phaseA.tasks.push({
    id: "A-project",
    week: "W7–W8",
    title: "整合一个完整项目并写进简历",
    skill: "交付",
    from: 0,
    to: 0,
    hours: 20,
    deliverable: "简历 + 作品链接",
    type: "project",
  });
  phaseA.tasks.push({
    id: "A-soft",
    week: "W3 / W6",
    title: "写一次技术分享，参与一次需求评审",
    skill: "沟通表达",
    from: 0,
    to: 0,
    hours: 6,
    deliverable: "分享文档 / 评审纪要",
    type: "soft",
  });
  phaseA.totalHours = phaseA.tasks.reduce((s, t) => s + t.hours, 0);

  const phaseB: PlanPhase = {
    id: "B",
    name: "实习期：从执行到独立",
    window: "3–6 个月",
    goal: "在真实项目中补齐剩余技能，建立可验证的成果",
    open: false,
    tasks: rest.map((g, i) => mk(g, "B", i, "项目模块 + 复盘", "tech")),
    totalHours: 0,
  };
  phaseB.tasks.push({
    id: "B-soft",
    week: "每两周",
    title: "做一次 5 分钟分享，复盘一次团队分歧",
    skill: "沟通表达",
    from: 0,
    to: 0,
    hours: 8,
    deliverable: "分享文档 / 复盘纪要",
    type: "soft",
  });
  phaseB.totalHours = phaseB.tasks.reduce((s, t) => s + t.hours, 0);

  const phaseC: PlanPhase = {
    id: "C",
    name: "冲目标岗位",
    window: "毕业前 3 个月",
    goal: "达到正式岗要求，完成投递与面试准备",
    open: false,
    tasks: [
      {
        id: "C-project",
        week: "最后 4 周",
        title: "主导一个完整模块，产出可量化的结果",
        skill: "交付",
        from: 0,
        to: 0,
        hours: 40,
        deliverable: "项目复盘 + 量化结果",
        type: "project",
      },
      {
        id: "C-soft",
        week: "最后 3 周",
        title: "模拟面试 3 次，整理 5 个行为面试案例",
        skill: "面试表达",
        from: 0,
        to: 0,
        hours: 12,
        deliverable: "案例库 + 模拟记录",
        type: "soft",
      },
    ],
    totalHours: 0,
  };
  phaseC.totalHours = phaseC.tasks.reduce((s, t) => s + t.hours, 0);
  return [phaseA, phaseB, phaseC];
}

export function weeklyLoad(plan: PlanPhase[], weeklyHours: number): { weeks: number; total: number } {
  const total = plan[0].totalHours;
  return { weeks: Math.ceil(total / Math.max(2, weeklyHours)), total };
}

export function buildRuleReport(state: AppState, stats: Record<string, FacetStat>): ReportPayload {
  const active = state.evidence.filter((e) => e.status === "active");
  const ranked = FACETS.map((f) => ({ f, s: stats[f.key] }))
    .filter((x) => x.s?.score != null)
    .sort((a, b) => (b.s.score ?? 0) - (a.s.score ?? 0));
  const top = ranked.slice(0, 3);
  const conflicts = ranked.filter((x) => x.s.status === "conflict");
  const unknown = FACETS.filter((f) => stats[f.key]?.status === "unknown").slice(0, 3);
  const directions = rankDirections(state, stats);
  const conf = overallConfidence(state);

  const headline =
    top.length >= 2
      ? `你更像一个「${top[0].f.label}」与「${top[1].f.label}」驱动的探索者`
      : "你的职业画像仍在形成中";

  const narrative = top.length
    ? `从 ${state.answers.length} 次情景选择、${active.length} 条证据来看，你反复表现出对「${top
        .map((t) => t.f.label)
        .join("、")}」的偏好。这更像是一种工作方式的倾向，而不是某个岗位的结论。${
        conflicts.length
          ? `同时，在「${conflicts.map((c) => c.f.label).join("、")}」上存在支持与反向证据，需要真实任务来区分。`
          : "目前的证据方向较为一致，但多数仍来自虚拟情景，尚未经过真实任务验证。"
      }当前置信度 ${conf.value}%（${conf.label}），更适合作为下一步探索的起点。`
    : "你还没有留下足够的情景与经历证据。建议先完成初始访谈和至少两个情景，再生成画像。";

  const nextSteps = [
    unknown.length
      ? `优先验证「${unknown[0].label}」：选一个能暴露它的微型任务，而不是再做题。`
      : "选择一个与你当前判断相反的任务，主动寻找反向证据。",
    `在「${directions[0].direction.name}」方向完成一次 30 分钟真实任务，记录最投入与最厌烦的环节。`,
    "找一位在相关岗位工作 1–3 年的人聊 20 分钟，重点问日常而不是前景。",
  ];

  return {
    headline,
    narrative,
    nextSteps,
    tensions: conflicts.map((c) => `${c.f.label}：支持与反向证据同时存在，暂不下结论`),
    priorities: directions.slice(0, 3).map((d) => ({
      direction: d.direction.name,
      judgement: d.strength,
      next: d.direction.id === state.selectedDirection ? "已完成技能测评，可进入岗位与规划" : `完成一次${d.direction.name}微型任务`,
    })),
    generatedAt: new Date().toISOString(),
    engine: "rule",
  };
}

export function taskProgress(state: AppState) {
  return {
    done: state.tasks.filter((t) => t.completedAt).length,
    total: MICRO_TASKS.length,
  };
}

export function cityFit(state: AppState, city: string): number {
  const c = CITY_MAP[city];
  if (!c) return 50;
  const balance = statsScore(state, "v_balance");
  return Math.round(c.cost * 0.5 + c.commute * 0.3 + balance * 0.2);
}

function statsScore(state: AppState, facet: string): number {
  const stats = buildFacetStats(state.evidence);
  return stats[facet]?.score ?? 50;
}

export function topCities(state: AppState) {
  return CITIES.map((c) => ({
    city: c,
    fit: Math.round(100 - Math.abs(c.cost - (100 - statsScore(state, "v_balance"))) * 0.6),
  })).sort((a, b) => b.fit - a.fit);
}

/** 把用户所有原始回答整理成给 LLM 的访谈全文，保留原话而不只是分数 */
export function answerDigest(state: AppState): string {
  const lines: string[] = [];
  const i = state.intake;
  lines.push("【基本信息】");
  lines.push(`专业：${i.major || "未填写"}；年级：${i.grade || "未知"}；目标城市：${i.targetCity || "未定"}`);
  if (i.liked) lines.push(`喜欢的课程/经历：${i.liked}`);
  if (i.disliked) lines.push(`不喜欢的课程/经历：${i.disliked}`);
  if (i.projects) lines.push(`项目经历：${i.projects}`);
  if (i.practice) lines.push(`实践经历：${i.practice}`);
  if (i.others) lines.push(`别人怎么评价他：${i.others}`);
  if (i.counterfactual) lines.push(`去掉成绩与要求后是否还愿意做：${i.counterfactual}`);
  if (i.confusion) lines.push(`当前困惑：${i.confusion}`);

  const plan = state.interviewPlan;
  if (plan && Object.keys(state.customAnswers).length) {
    lines.push("\n【访谈逐题回答】");
    plan.steps.forEach((s, idx) => {
      const v = state.customAnswers[s.key];
      if (v?.trim()) lines.push(`${idx + 1}. ${s.title}（${s.angle}）：${v}`);
    });
  }

  if (state.followups.length) {
    lines.push("\n【访谈追问】");
    state.followups.forEach((f, idx) => {
      lines.push(`${idx + 1}. 问：${f.question}\n   答：${f.answer}`);
    });
  }

  if (state.answers.length) {
    lines.push("\n【情景选择】");
    for (const a of state.answers) {
      const scene = SCENE_MAP[a.sceneId];
      const node = scene?.nodes.find((n) => n.id === a.nodeId);
      const labels = a.optionLabels?.length ? a.optionLabels : [a.optionLabel];
      lines.push(
        `- ${scene?.title ?? a.sceneId} · ${node?.title ?? a.nodeId}：${labels.join(" + ")}${
          a.customOption ? `（自定义：${a.customOption}）` : ""
        }${a.reason ? `；理由：${a.reason}` : ""}${a.note ? `；补充：${a.note}` : ""}`,
      );
      a.followups.forEach((f) => {
        if (f.answer) lines.push(`   追问「${f.question}」→ ${f.answer}`);
      });
    }
  }

  if (state.tasks.length) {
    lines.push("\n【真实任务】");
    for (const t of state.tasks) {
      const meta = TASK_MAP[t.taskId];
      if (!t.reflection) {
        lines.push(`- ${meta?.title ?? t.taskId}：已跳过或未完成`);
        continue;
      }
      const r = t.reflection;
      lines.push(
        `- ${meta?.title ?? t.taskId}：投入「${r.engaged}」；厌烦「${r.drained}」；困难时「${r.difficulty}」；继续意愿 ${
          r.continueIntent === "yes" ? "愿意" : r.continueIntent === "no" ? "不愿意" : "说不好"
        }；认识「${r.insight}」`,
      );
      const artifact = state.taskArtifacts[t.taskId];
      if (artifact?.text) lines.push(`   提交成果（节选）：${artifact.text.slice(0, 600)}`);
    }
  }

  if (state.skippedTasks.length) {
    lines.push(`\n【用户表示以前做过、跳过的任务】${state.skippedTasks.map((id) => TASK_MAP[id]?.title ?? id).join("、")}`);
  }

  if (state.profileText?.content) {
    lines.push(`\n【用户当前的文字画像（可被修正）】\n${state.profileText.content}`);
  }
  return lines.join("\n");
}

/** 证据统计给 LLM 做参考，不直接展示给用户做结论 */
export function evidenceDigest(state: AppState, stats: Record<string, FacetStat>): string {
  const active = state.evidence.filter((e) => e.status === "active");
  const rows = Object.values(stats)
    .filter((s) => s.evidence.length > 0)
    .sort((a, b) => b.evidence.length - a.evidence.length)
    .map((s) => `${s.facet.label}：支持 ${s.support} / 反向 ${s.contradict}，状态 ${s.status}`);
  return [
    `有效证据 ${active.length} 条；已完成情景 ${new Set(state.answers.map((a) => a.sceneId)).size}/${SCENES.length}；真实任务 ${
      state.tasks.filter((t) => t.completedAt).length
    } 个。`,
    ...rows,
  ].join("\n");
}
