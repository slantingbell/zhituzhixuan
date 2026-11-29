import * as cheerio from "cheerio";
import { generateObject } from "ai";
import { z } from "zod";
import { llmModel } from "./agent.js";
import { queryJobs, type CollectedJob } from "./jobs.js";

/** 依据用户填写内容提取搜索词：优先大模型，失败或无密钥时退回规则 */
export interface SmartJobsInput {
  direction?: string;
  city?: string;
  major?: string;
  grade?: string;
  profile?: string;
  digest?: string;
  fresh?: boolean;
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const CACHE_TTL = 10 * 60 * 1000;
const cache = new Map<string, { at: number; items: CollectedJob[] }>();

/** 智联搜索页的城市参数是编码，不是城市名（取自 zhaopin.com/citymap.html） */
const CITY_CODES: Record<string, string> = {
  北京: "530",
  上海: "538",
  广州: "763",
  深圳: "765",
  杭州: "653",
  成都: "801",
  武汉: "736",
  南京: "635",
  苏州: "639",
  西安: "854",
  重庆: "551",
  长沙: "749",
  天津: "531",
  郑州: "719",
  合肥: "664",
  济南: "702",
  青岛: "703",
  厦门: "682",
  福州: "681",
  大连: "600",
};

const RULES: [RegExp, string][] = [
  [/算法|机器学习|人工智能|大模型/, "算法"],
  [/后端|服务端|Java|Go\b/i, "后端"],
  [/前端|客户端|Web/i, "前端"],
  [/数据|统计|BI/i, "数据分析"],
  [/产品/, "产品经理"],
  [/运营|内容/, "运营"],
  [/测试|质量/, "测试"],
  [/设计|视觉|交互|UI/i, "设计"],
  [/财务|会计|审计/, "财务"],
  [/法务|法律|律师/, "法务"],
  [/人力|人事|HR/i, "人力资源"],
  [/教师|教育|师范/, "教师"],
  [/临床|医学|医生|口腔|麻醉|影像/, "临床"],
  [/护理/, "护理"],
  [/药学|中药/, "药学"],
  [/机械|自动化|车辆|制造/, "机械"],
  [/土木|建筑|工程管理/, "土木"],
  [/金融|投资|风控|证券/, "金融"],
  [/市场|营销|销售/, "市场营销"],
  [/电子|通信|嵌入式/, "嵌入式"],
  [/传媒|新闻|传播|中文|编辑/, "内容运营"],
  [/生物|化学|环境|材料/, "研发"],
];
const GENERIC = new Set(["工作", "岗位", "实习", "求职", "职业", "方向", "工程师", "经理"]);

function sanitize(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const kw = String(raw ?? "")
      .replace(/[「」“”"'’·,，。;；\s]/g, "")
      .trim();
    if (kw.length < 2 || kw.length > 10 || GENERIC.has(kw) || seen.has(kw)) continue;
    seen.add(kw);
    out.push(kw);
    if (out.length >= 3) break;
  }
  return out;
}

function ruleKeywords(input: SmartJobsInput): string[] {
  const out: string[] = [];
  const push = (v: string) => {
    if (v && !out.includes(v) && out.length < 3) out.push(v);
  };
  const text = `${input.direction ?? ""} ${input.major ?? ""} ${input.profile ?? ""} ${input.digest ?? ""}`;
  for (const [re, kw] of RULES) {
    if (re.test(text)) push(kw);
  }
  return out;
}

export async function planJobQuery(input: SmartJobsInput): Promise<{ keywords: string[]; mode: "llm" | "rule" }> {
  const model = llmModel();
  const rules = ruleKeywords(input);
  if (!model) return { keywords: rules.length ? rules : ["实习生"], mode: "rule" };

  try {
    const { object } = await generateObject({
      model,
      schema: z.object({
        keywords: z.array(z.string().min(2).max(10)).min(2).max(3),
        reason: z.string().max(60),
      }),
      system:
        "你是招聘检索助手。根据学生的专业、目标方向与画像，给出 2-3 个中文岗位搜索词。" +
        "必须是招聘网站常用的职位名（如 算法、后端、产品经理、临床、财务），每个 2-6 个字；" +
        "不要公司名，不要“工作/岗位/实习”这类泛词，关键词之间要能覆盖相邻方向。",
      prompt: [
        `专业：${input.major || "未填写"}`,
        `年级：${input.grade || "未知"}`,
        `方向：${input.direction || "未选择"}`,
        `目标城市：${input.city || "未填写"}`,
        `画像摘要：${(input.profile || "").slice(0, 600) || "无"}`,
        `访谈摘要：${(input.digest || "").slice(0, 700) || "无"}`,
      ].join("\n"),
      temperature: 0.3,
    });
    const keywords = sanitize(object.keywords);
    if (keywords.length >= 2) return { keywords, mode: "llm" };
    return { keywords: rules.length ? rules : keywords, mode: "rule" };
  } catch {
    return { keywords: rules.length ? rules : ["实习生"], mode: "rule" };
  }
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9", Referer: "https://sou.zhaopin.com/" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/** 现场检索智联公开搜索结果（服务端没有浏览器，只走 HTML 通道） */
async function fetchZhaopin(keyword: string, city: string): Promise<CollectedJob[]> {
  const code = CITY_CODES[city];
  const url = `https://sou.zhaopin.com/?kw=${encodeURIComponent(keyword)}${code ? `&jl=${code}` : ""}`;
  const html = await fetchText(url);
  const $ = cheerio.load(html);
  const stamp = new Date().toISOString();
  const rows: CollectedJob[] = [];
  $(".job-card").each((_, el) => {
    const card = $(el);
    const a = card.find("a.job-card__name").first();
    const title = (a.attr("title") || a.text()).replace(/\s+/g, " ").trim();
    const href = a.attr("href") || "";
    if (!title || !/^https?:/.test(href)) return;
    const company =
      (card.find(".job-card__company-name").first().attr("title") || card.find(".job-card__company-name").text())
        .replace(/\s+/g, " ")
        .trim();
    const cityText = (card.find(".job-card__location span").first().attr("title") || "").split(" ")[0] || "";
    const rawSalary = card.find(".job-card__salary").first().text().trim();
    const tags = card
      .find(".job-card__skill-tag")
      .map((__, e) => $(e).text().replace(/\s+/g, " ").trim())
      .get()
      .filter(Boolean)
      .slice(0, 6);
    rows.push({
      id: `live-${Buffer.from(href.split("?")[0]).toString("base64url").slice(-12)}`,
      title: title.slice(0, 60),
      company: company.slice(0, 40),
      city: cityText.slice(0, 24),
      salary: /\*\*/.test(rawSalary) ? "" : rawSalary.slice(0, 24),
      exp: card.find(".job-card__seo-meta").first().text().replace(/\s+/g, " ").trim().slice(0, 24),
      edu: "",
      tags,
      site: "智联招聘",
      url: href,
      sourceType: "live",
      keyword,
      collectedAt: stamp,
      jd: card.find(".job-card__seo-description").text().replace(/\s+/g, " ").trim().slice(0, 140),
    });
  });
  return rows;
}

function dedupe(items: CollectedJob[]): CollectedJob[] {
  const seen = new Set<string>();
  const out: CollectedJob[] = [];
  for (const it of items) {
    const key = `${it.title}|${it.company}`;
    const urlKey = it.url.split("?")[0];
    if (seen.has(key) || seen.has(urlKey)) continue;
    seen.add(key);
    seen.add(urlKey);
    out.push(it);
  }
  return out;
}

export async function smartJobSearch(input: SmartJobsInput, limit = 8) {
  const plan = await planJobQuery(input);
  const city = (input.city ?? "").replace(/市$/, "").trim();

  let live: CollectedJob[] = [];
  let freshHit = false;
  let cacheHit = false;

  // 前两个关键词并行实时检索，任何一个命中都能展示；命中不足时用已采集数据补齐
  const results = await Promise.allSettled(
    plan.keywords.slice(0, 2).map(async (kw) => {
      const key = `${kw}|${city}`;
      const hit = cache.get(key);
      if (!input.fresh && hit && Date.now() - hit.at < CACHE_TTL) {
        return { items: hit.items, cached: true };
      }
      const items = await fetchZhaopin(kw, city);
      if (cache.size > 60) cache.clear();
      cache.set(key, { at: Date.now(), items });
      return { items, cached: false };
    }),
  );

  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    live.push(...r.value.items);
    if (r.value.cached) cacheHit = true;
    else if (r.value.items.length) freshHit = true;
  }
  live = dedupe(live);

  // 智联的搜索结果会混入少量广告位岗位，这里按标题相关性排序，相关岗位足够时丢掉无关项
  const cores = plan.keywords
    .map((k) => k.replace(/(经理|医生|助理|专员|工程师|教师|顾问|协调员|实习生|设计师)$/g, ""))
    .filter((t) => t.length >= 2);
  const relevant = (j: CollectedJob) => cores.some((t) => j.title.includes(t));
  const hit = live.filter(relevant);
  live = hit.length >= 6 ? hit : [...hit, ...live.filter((j) => !relevant(j))];

  const cityMatched = city ? live.filter((j) => (j.city || "").includes(city)) : [];
  if (city) live = [...cityMatched, ...live.filter((j) => !(j.city || "").includes(city))];

  const provider: "live" | "cache" | "dataset" = freshHit
    ? "live"
    : cacheHit && live.length
      ? "cache"
      : "dataset";

  const datasetItems = plan.keywords.flatMap((kw) => queryJobs({ keyword: kw, city, limit: 6 }).items);
  const items = dedupe([...live, ...datasetItems]).slice(0, limit);

  return {
    keywords: plan.keywords,
    keywordMode: plan.mode,
    provider,
    fetchedAt: new Date().toISOString(),
    items,
    liveCount: live.length,
    liveCityMatched: cityMatched.length,
    datasetCount: dedupe(datasetItems).length,
  };
}
