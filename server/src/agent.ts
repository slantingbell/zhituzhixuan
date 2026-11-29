import { createOpenAI } from "@ai-sdk/openai";
import { INTERVIEWER_SKILL, REPORT_SKILL } from "./skills.js";

export interface IntakeProfile {
  major: string;
  grade: string;
  targetCity: string;
  liked: string;
  disliked: string;
  projects: string;
  practice: string;
  confusion: string;
  completedAt?: string;
}

export function llmModel() {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) return null;
  const baseURL = process.env.LLM_BASE_URL || "https://api.openai.com/v1";
  const provider = createOpenAI({ apiKey, baseURL });
  return provider(process.env.LLM_MODEL || "gpt-4o-mini");
}

export function agentStatus() {
  const configured = Boolean(process.env.LLM_API_KEY);
  return {
    configured,
    model: configured ? process.env.LLM_MODEL || "gpt-4o-mini" : "本地规则 Agent",
    mode: (configured ? "llm" : "rule") as "llm" | "rule",
    search: process.env.TAVILY_API_KEY ? "tavily" : "builtin",
  };
}

function short(text: string, n = 18) {
  return text.replace(/\s+/g, "").slice(0, n);
}

export function mockFollowup(profile: IntakeProfile, round = 0, angle = "经历"): string {
  const pool: string[] = [];
  if (profile.projects?.trim()) {
    pool.push(
      `你提到「${short(profile.projects)}」。那段时间里，哪一步是你自己决定要做的？`,
      `做那个东西的时候，有没有哪一刻你忘了时间？当时在干什么？`,
    );
  }
  if (profile.liked?.trim()) {
    pool.push(`你说喜欢「${short(profile.liked)}」。如果没有成绩要求，你还会花时间在上面吗？`);
  }
  if (profile.disliked?.trim()) {
    pool.push(`「${short(profile.disliked)}」让你坐不住，是内容本身，还是那种被安排的方式？`);
  }
  if (profile.practice?.trim()) {
    pool.push(`在「${short(profile.practice)}」里，实际做的事和你想的差在哪？`);
  }
  if (profile.confusion?.trim()) {
    pool.push(`你现在卡在「${short(profile.confusion)}」。如果必须先去试一个，你会试哪个？`);
  }
  if (!pool.length) {
    pool.push(
      "最近半年，有没有一件没人要求、你自己主动做完的事？当时为什么愿意花时间？",
      "上一次你觉得自己做得不错，是在什么事情上？当时具体做了什么？",
    );
  }
  const offset = angle === "他人视角" ? 1 : angle === "反事实" ? 2 : angle === "现实约束" ? 3 : 0;
  return pool[(round + offset) % pool.length];
}

export const INTERVIEW_SYSTEM = `${INTERVIEWER_SKILL}

访谈的四个角度（每一轮只取一个）：
- 经历：你实际做过什么，具体到动作和时间。
- 他人视角：老师、队友、同事怎么评价你，你是否认同。
- 反事实：去掉成绩、要求、别人的期待之后，你还愿不愿意做。
- 现实约束：家庭、城市、收入、时间这些条件，会怎样改变你的选择。

硬性要求：
1. 只输出一个问题，不要寒暄，不要建议，不要评价。
2. 必须引用你之前说过的一个具体细节。
3. 不超过 70 个汉字。
4. 不要重复之前问过的意思。
5. 说人话：短句、口语，不用“不是…而是…”句式，不排比，不升华。
`;

export const EXTRACT_SYSTEM = `你是职业探索系统中的证据提取器。你的工作不是下结论，而是把用户的一段回答拆成可核验的线索。

规则：
- 只能从给定 facet 列表中选择，不得自创。
- polarity: support 表示支持该倾向，contradict 表示反向证据。
- strength 取 1–3，只有明确、具体、带行为细节的表述才能给 3。
- statement 用中性描述，必须能追溯到原话，不写“用户适合……”。
- 一句话最多提取 3 条，没有可靠线索就返回空数组。`;

export const REPORT_SYSTEM = REPORT_SKILL;

export const FACETS = [
  "research",
  "build",
  "design",
  "people",
  "organize",
  "learning",
  "problem",
  "delivery",
  "expression",
  "growth",
  "income",
  "stability",
  "impact",
  "v_income",
  "v_growth",
  "v_stability",
  "v_balance",
  "v_autonomy",
  "v_prestige",
  "explore",
  "collaborate",
  "resilience",
  "decision",
];
