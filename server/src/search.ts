import { CASE_LIBRARY, searchBuiltin, majorTokens, type CaseItem } from "./cases.js";

export interface SearchResult {
  items: CaseItem[];
  provider: "tavily" | "web" | "builtin";
}

async function tavily(query: string, limit: number, includeDomains?: string[]): Promise<CaseItem[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        query,
        max_results: limit,
        search_depth: "basic",
        topic: "general",
        include_answer: false,
        include_raw_content: false,
        ...(includeDomains?.length ? { include_domains: includeDomains } : {}),
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        console.warn("[search] Tavily 鉴权失败，请检查 TAVILY_API_KEY 是否有效（通常以 tvly- 开头）");
      }
      return [];
    }
    const data = (await res.json()) as {
      results?: { title?: string; url?: string; content?: string }[];
    };
    return (data.results ?? []).slice(0, limit).map((r) => ({
      title: (r.title ?? "未命名帖子").slice(0, 60),
      source: "公开网页",
      snippet: (r.content ?? "").replace(/\s+/g, " ").slice(0, 240),
      url: r.url,
      tags: [],
      takeaway: undefined,
    }));
  } catch {
    return [];
  }
}

/** 没有搜索 key 时的兜底：抓取公开搜索结果的摘要，失败则退回内置案例库 */
async function duckduckgo(query: string, limit: number): Promise<CaseItem[]> {
  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36",
        "Accept-Language": "zh-CN,zh;q=0.9",
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const items: CaseItem[] = [];
    const blockRe =
      /<a[^>]+class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
    let m: RegExpExecArray | null;
    while ((m = blockRe.exec(html)) && items.length < limit) {
      const url = decodeURIComponent(m[1].replace(/^\/\/duckduckgo\.com\/l\/\?uddg=/, "").split("&rut=")[0]);
      const title = clean(m[2]);
      const snippet = clean(m[3]);
      if (!title || !snippet) continue;
      items.push({
        title: title.slice(0, 60),
        source: "公开网页搜索",
        snippet: snippet.slice(0, 240),
        url: url.startsWith("http") ? url : undefined,
        tags: [],
      });
    }
    return items;
  } catch {
    return [];
  }
}

function clean(html: string) {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** 先用 Tavily（有免费额度），其次抓公开搜索，最后退回内置案例库 */
export async function searchCases(query: string, limit = 4, major?: string): Promise<SearchResult> {
  const tokens = majorTokens(major ?? "");
  const rankByMajor = (items: CaseItem[]) => {
    if (!tokens.length) return items;
    const score = (c: CaseItem) =>
      tokens.reduce(
        (n, t) =>
          n + (c.title.includes(t) || c.snippet.includes(t) || c.tags.some((tag) => tag.includes(t)) ? 1 : 0),
        0,
      );
    return [...items].sort((a, b) => score(b) - score(a));
  };

  const web = await tavily(major ? `${major} ${query}` : query, limit);
  if (web.length) return { items: rankByMajor(web), provider: "tavily" };
  const scraped = await duckduckgo(major ? `${major} ${query}` : query, limit);
  if (scraped.length) return { items: rankByMajor(scraped), provider: "web" };
  return { items: searchBuiltin(query, limit, major), provider: "builtin" };
}

export function librarySize() {
  return CASE_LIBRARY.length;
}

const JOB_SITES: { domain: string; site: string }[] = [
  { domain: "zhipin.com", site: "BOSS直聘" },
  { domain: "lagou.com", site: "拉勾" },
  { domain: "liepin.com", site: "猎聘" },
  { domain: "zhaopin.com", site: "智联招聘" },
  { domain: "51job.com", site: "前程无忧" },
  { domain: "shixiseng.com", site: "实习僧" },
  { domain: "nowcoder.com", site: "牛客" },
  { domain: "yingjiesheng.com", site: "应届生求职网" },
];

export interface JobPosting {
  title: string;
  site: string;
  url: string;
  snippet: string;
}

/** 已知但无法直接抓取的网站，给出手动搜索链接 */
export function jobSearchLinks(keyword: string) {
  const q = encodeURIComponent(keyword);
  return [
    { site: "BOSS直聘", url: `https://www.zhipin.com/web/geek/job?query=${q}` },
    { site: "拉勾", url: `https://www.lagou.com/wn/jobs?keyword=${q}` },
    { site: "猎聘", url: `https://www.liepin.com/zhaopin/?key=${q}` },
    { site: "智联招聘", url: `https://sou.zhaopin.com/?kw=${q}` },
    { site: "前程无忧", url: `https://we.51job.com/pc/search?keyword=${q}` },
    { site: "实习僧", url: `https://www.shixiseng.com/interns?keyword=${q}` },
    { site: "牛客", url: `https://www.nowcoder.com/search?query=${q}&type=job` },
    { site: "应届生求职网", url: `https://www.yingjiesheng.com/` },
  ];
}

/** 从招聘网站检索真实岗位链接；检索不到时由前端展示手动搜索入口 */
export async function searchJobPostings(keyword: string, city?: string): Promise<{
  postings: JobPosting[];
  provider: "tavily" | "none";
}> {
  const key = process.env.TAVILY_API_KEY;
  if (!key || !keyword.trim()) return { postings: [], provider: "none" };
  const query = `${city ? city + " " : ""}${keyword} 招聘`;
  const items = await tavily(query, 8, JOB_SITES.map((s) => s.domain));
  const postings: JobPosting[] = [];
  for (const it of items) {
    if (!it.url) continue;
    const host = safeHost(it.url);
    const matched = JOB_SITES.find((s) => host.endsWith(s.domain));
    if (!matched) continue;
    postings.push({
      title: it.title,
      site: matched.site,
      url: it.url,
      snippet: it.snippet,
    });
  }
  return { postings: postings.slice(0, 6), provider: postings.length ? "tavily" : "none" };
}

function safeHost(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
