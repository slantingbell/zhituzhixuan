import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** 采集脚本写入的岗位记录（见 scripts/collect-jobs.mjs） */
export interface CollectedJob {
  id: string;
  title: string;
  company: string;
  city: string;
  salary: string;
  exp: string;
  edu: string;
  tags: string[];
  site: string;
  url: string;
  sourceType: string;
  keyword: string;
  collectedAt: string;
  jd: string;
}

interface Dataset {
  generatedAt?: string;
  items: CollectedJob[];
}

const HERE = path.dirname(fileURLToPath(import.meta.url));

function dataPaths(): string[] {
  const env = process.env.JOBS_DATA_PATH;
  return [
    ...(env ? [path.resolve(env)] : []),
    path.join(process.cwd(), "data/jobs.json"),
    path.join(HERE, "../data/jobs.json"),
    path.join(HERE, "data/jobs.json"),
  ];
}

function isValid(job: unknown): job is CollectedJob {
  const j = job as CollectedJob;
  return Boolean(j && typeof j.title === "string" && j.title.trim() && typeof j.url === "string" && /^https?:/.test(j.url));
}

let cache: { file: string; mtimeMs: number; data: Dataset } | null = null;

function loadDataset(): { file: string; data: Dataset } | null {
  for (const file of dataPaths()) {
    try {
      const stat = fs.statSync(file);
      if (cache && cache.file === file && cache.mtimeMs === stat.mtimeMs) return cache;
      const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Dataset | CollectedJob[];
      const items = (Array.isArray(raw) ? raw : raw.items).filter(isValid);
      const data: Dataset = {
        generatedAt: Array.isArray(raw) ? undefined : raw.generatedAt,
        items,
      };
      cache = { file, mtimeMs: stat.mtimeMs, data };
      return cache;
    } catch {
      // 文件不存在或格式异常时继续尝试下一个路径
    }
  }
  return null;
}

/** 只保留能对应到方向的关键词，避免“算法工程”这类词整串匹配不到 */
function keywordTokens(keyword: string): string[] {
  return keyword
    .replace(/(实习生|工程师|开发|工程|经理|专员|岗位|方向)/g, " ")
    .split(/[\s/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export interface JobQuery {
  keyword?: string;
  city?: string;
  limit?: number;
}

export function queryJobs({ keyword = "", city = "", limit = 8 }: JobQuery) {
  const dataset = loadDataset();
  if (!dataset) {
    return { items: [], matched: 0, available: 0, generatedAt: null, sites: [], dataFile: null };
  }
  const all = dataset.data.items;
  let items = all;

  const cityKey = city.replace(/市$/, "").trim();
  if (cityKey) items = items.filter((j) => (j.city || "").includes(cityKey));

  const kw = keyword.trim();
  if (kw) {
    const tokens = keywordTokens(kw);
    const ranked = items
      .map((job) => {
        // 只用标题、标签与采集关键词判断相关性；JD 与公司名噪音太大
        const text = `${job.title} ${(job.tags ?? []).join(" ")} ${job.keyword ?? ""}`;
        let score = 0;
        if (job.title.includes(kw)) score += 6;
        if (text.includes(kw)) score += 2;
        for (const t of tokens) if (job.title.includes(t)) score += 3;
        else if (text.includes(t)) score += 1;
        if (job.keyword && (kw.includes(job.keyword) || job.keyword.includes(kw))) score += 2;
        return { job, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);
    items = ranked.map((r) => r.job);
  } else {
    items = [...items].sort((a, b) => String(b.collectedAt).localeCompare(String(a.collectedAt)));
  }

  const sites = [...new Set(all.map((j) => j.site))];
  return {
    items: items.slice(0, Math.max(1, limit)),
    matched: items.length,
    available: all.length,
    generatedAt: dataset.data.generatedAt ?? null,
    sites,
    dataFile: dataset.file,
  };
}
