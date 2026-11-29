#!/usr/bin/env node
/**
 * 多源岗位采集脚本
 *
 * 两个通道：
 * 1）公开页面（服务端渲染）：牛客实习/社招广场、智联招聘搜索结果，直接抓 HTML/内嵌状态；
 * 2）无头浏览器：猎聘搜索结果由前端渲染，用本机 Chrome/Edge 以 --dump-dom 取渲染后的 DOM。
 *
 * 只采集公开列表页的标题、公司、城市、薪资、链接与摘要，不登录、不绕过验证码、不碰 HR 联系方式。
 *
 * 用法：
 *   node scripts/collect-jobs.mjs --keywords 算法,后端,产品经理
 *   node scripts/collect-jobs.mjs --browser none        # 只用公开页面通道
 *   node scripts/collect-jobs.mjs --out ../../server/data
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import * as cheerio from "cheerio";

const execFileAsync = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const DEFAULT_KEYWORDS = ["算法", "后端", "前端", "数据分析", "产品经理", "运营", "测试", "财务"];
const SITE_LIMIT = 80;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

function parseArgs(argv) {
  const args = { keywords: DEFAULT_KEYWORDS, out: path.resolve(HERE, "../data"), browser: "auto" };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--keywords") {
      args.keywords = String(argv[++i] ?? "")
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (a === "--out") {
      args.out = path.resolve(String(argv[++i] ?? args.out));
    } else if (a === "--browser") {
      args.browser = String(argv[++i] ?? "auto");
    } else if (a === "--help" || a === "-h") {
      console.log("用法: node scripts/collect-jobs.mjs [--keywords a,b] [--out dir] [--browser auto|none]");
      process.exit(0);
    }
  }
  if (!args.keywords.length) args.keywords = DEFAULT_KEYWORDS;
  return args;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const cut = (v, n) => {
  const s = clean(v);
  return s.length > n ? `${s.slice(0, n)}…` : s;
};

async function fetchText(url, referer) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      "Accept-Language": "zh-CN,zh;q=0.9",
      Accept: "text/html,application/xhtml+xml",
      ...(referer ? { Referer: referer } : {}),
    },
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/** 从字符串 start 处取出配对的 JSON 对象（跳过字符串内的括号） */
function balancedJson(text, start) {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function nowcoderState(html) {
  const marker = "window.__INITIAL_STATE__=";
  const i = html.indexOf(marker);
  if (i < 0) return null;
  const json = balancedJson(html, i + marker.length);
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function nowcoderJd(ext) {
  try {
    const obj = JSON.parse(ext || "{}");
    return cut(obj.infos || obj.requirements || "", 120);
  } catch {
    return "";
  }
}

async function collectNowcoder() {
  const pages = [
    { url: "https://www.nowcoder.com/jobs/intern/center", key: "interCenter", type: "intern" },
    { url: "https://www.nowcoder.com/jobs/fulltime/center", key: "fulltimeCenter", type: "full" },
  ];
  const rows = [];
  for (const page of pages) {
    const html = await fetchText(page.url, "https://www.nowcoder.com/jobs");
    const state = nowcoderState(html);
    const list = state?.store?.[page.key]?.jobList ?? [];
    for (const item of list) {
      const d = item?.data ?? item;
      const title = clean(d?.jobName);
      if (!title) continue;
      const company =
        clean(d?.companyNameText) ||
        clean(d?.recommendInternCompany?.companyName) ||
        clean(d?.user?.identity?.[0]?.companyName);
      const city = (d?.jobCityList ?? []).map(clean).filter(Boolean).join("/") || clean(d?.jobCity);
      const salary = page.type === "intern"
        ? (d?.salaryMin ? `${d.salaryMin}-${d.salaryMax}元/天` : clean(d?.salaryText))
        : (clean(d?.salaryText) ||
          (d?.salaryMin
            ? `${d.salaryMin}-${d.salaryMax}K${d?.salaryMonth ? `·${d.salaryMonth}薪` : ""}`
            : ""));
      const tags = [
        ...String(d?.jobKeys ?? "")
          .split(/[,，]/)
          .map(clean)
          .filter(Boolean),
        clean(d?.industryName),
      ].filter(Boolean);
      rows.push({
        title,
        company,
        city,
        salary,
        exp: page.type === "intern" ? "实习" : "社招",
        edu: "",
        tags,
        site: "牛客",
        url: `https://www.nowcoder.com/jobs/detail/${d?.id}`,
        sourceType: "ssr",
        keyword: "",
        jd: nowcoderJd(d?.ext),
      });
    }
  }
  return rows;
}

async function collectZhaopin(keyword) {
  const url = `https://sou.zhaopin.com/?kw=${encodeURIComponent(keyword)}`;
  const html = await fetchText(url, "https://sou.zhaopin.com/");
  const $ = cheerio.load(html);
  const rows = [];
  $(".job-card").each((_, el) => {
    const card = $(el);
    const a = card.find("a.job-card__name").first();
    const title = clean(a.attr("title") || a.text());
    const href = a.attr("href") || "";
    if (!title || !/^https?:/.test(href)) return;
    const company =
      clean(card.find(".job-card__company-name").first().attr("title")) ||
      clean(card.find(".job-card__company-name").first().text());
    const city = clean(card.find(".job-card__location span").first().attr("title")).split(" ")[0] || "";
    const rawSalary = clean(card.find(".job-card__salary").first().text());
    const salary = /\*\*/.test(rawSalary) ? "" : rawSalary;
    const meta = clean(card.find(".job-card__seo-meta").first().text());
    const tags = card
      .find(".job-card__skill-tag")
      .map((__, e) => clean($(e).text()))
      .get()
      .filter(Boolean);
    rows.push({
      title,
      company,
      city,
      salary,
      exp: meta || "",
      edu: "",
      tags,
      site: "智联招聘",
      url: href,
      sourceType: "html",
      keyword,
      jd: cut(card.find(".job-card__seo-description").text(), 120),
    });
  });
  return rows;
}

function findChrome() {
  return CHROME_CANDIDATES.find((p) => p && existsSync(p));
}

async function dumpDom(url) {
  const chrome = findChrome();
  if (!chrome) throw new Error("未找到本机 Chrome/Edge，跳过无头浏览器通道");
  const { stdout } = await execFileAsync(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--hide-scrollbars",
      "--virtual-time-budget=9000",
      "--dump-dom",
      url,
    ],
    { maxBuffer: 48 * 1024 * 1024, timeout: 60000, windowsHide: true },
  );
  return stdout;
}

async function collectLiepin(keyword) {
  const url = `https://www.liepin.com/zhaopin/?key=${encodeURIComponent(keyword)}`;
  const dom = await dumpDom(url);
  const $ = cheerio.load(dom);
  const rows = [];
  $('a[data-tlg-elem-id="c_pc_search_job_listcard"]').each((_, el) => {
    const a = $(el);
    const hrefRaw = a.attr("href") || "";
    if (!/\/job\//.test(hrefRaw)) return;
    const href = hrefRaw.startsWith("http") ? hrefRaw : `https://www.liepin.com${hrefRaw}`;
    const box = a.find(".jobTitleBox").first();
    const rawTitle = clean(box.find("div[title]").first().attr("title") || box.find("div").first().text());
    const title = rawTitle.replace(/^招聘/, "");
    if (!title) return;
    const cityMatch = box.text().match(/【([^】]+)】/);
    const city = clean(cityMatch?.[1] ?? "").split("-")[0];
    const salary = (a.text().match(/\d+(?:\.\d+)?-\d+(?:\.\d+)?[kK](?:·\d+薪)?/) ?? [])[0] ?? "";
    const expEdu = a
      .find("span")
      .map((__, e) => clean($(e).text()))
      .get()
      .filter((t) => /^(经验|应届|\d+年|本科|硕士|大专|博士|统招)/.test(t));
    const company = clean(
      a.parent().find('[data-nick="job-detail-company-info"] .companyName').first().text(),
    );
    rows.push({
      title,
      company,
      city,
      salary,
      exp: expEdu[0] ?? "",
      edu: expEdu[1] ?? expEdu[0] ?? "",
      tags: [],
      site: "猎聘",
      url: href,
      sourceType: "browser",
      keyword,
      jd: "",
    });
  });
  return rows;
}

function normalizeRows(rows, keywords, stamp) {
  const seen = new Set();
  const out = [];
  const perSite = new Map();
  for (const r of rows) {
    const title = clean(r.title);
    if (!title || title.length < 2 || !/^https?:/.test(r.url)) continue;
    const key = r.url.split("?")[0];
    if (seen.has(key)) continue;
    seen.add(key);
    const siteCount = perSite.get(r.site) ?? 0;
    if (siteCount >= SITE_LIMIT) continue;
    perSite.set(r.site, siteCount + 1);
    const keyword =
      r.keyword || keywords.find((k) => `${title}${r.tags?.join("")}`.includes(k)) || "综合";
    out.push({
      id: `${r.site}-${Buffer.from(key).toString("base64url").slice(-12)}`,
      title: cut(title, 60),
      company: cut(r.company, 40),
      city: cut(r.city, 24),
      salary: cut(r.salary, 24),
      exp: cut(r.exp, 24),
      edu: cut(r.edu, 16),
      tags: (r.tags ?? []).slice(0, 6),
      site: r.site,
      url: r.url,
      sourceType: r.sourceType,
      keyword,
      collectedAt: stamp,
      jd: cut(r.jd, 140),
    });
  }
  return out;
}

function toCsv(items) {
  const head = ["title", "company", "city", "salary", "exp", "edu", "tags", "site", "url", "keyword", "sourceType", "collectedAt", "jd"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
  const lines = [head.join(",")];
  for (const it of items) {
    lines.push(
      [
        it.title,
        it.company,
        it.city,
        it.salary,
        it.exp,
        it.edu,
        (it.tags ?? []).join("|"),
        it.site,
        it.url,
        it.keyword,
        it.sourceType,
        it.collectedAt,
        it.jd,
      ]
        .map(esc)
        .join(","),
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}

async function main() {
  const args = parseArgs(process.argv);
  const stamp = new Date().toISOString();
  const rows = [];
  const errors = [];

  console.log(`关键词：${args.keywords.join("、")}`);

  try {
    const nc = await collectNowcoder();
    rows.push(...nc);
    console.log(`  [牛客] 公开页面通道：${nc.length} 条`);
  } catch (e) {
    errors.push(`牛客：${e.message}`);
    console.warn(`  [牛客] 失败：${e.message}`);
  }
  await sleep(1000);

  for (const kw of args.keywords) {
    try {
      const zp = await collectZhaopin(kw);
      rows.push(...zp);
      console.log(`  [智联] ${kw}：${zp.length} 条`);
    } catch (e) {
      errors.push(`智联 ${kw}：${e.message}`);
      console.warn(`  [智联] ${kw} 失败：${e.message}`);
    }
    await sleep(1200);

    if (args.browser !== "none") {
      try {
        const lp = await collectLiepin(kw);
        rows.push(...lp);
        console.log(`  [猎聘] ${kw}：${lp.length} 条（无头浏览器）`);
      } catch (e) {
        errors.push(`猎聘 ${kw}：${e.message}`);
        console.warn(`  [猎聘] ${kw} 失败：${e.message}`);
      }
      await sleep(1500);
    }
  }

  const items = normalizeRows(rows, args.keywords, stamp);
  const payload = {
    generatedAt: stamp,
    keywords: args.keywords,
    count: items.length,
    sources: [...new Set(items.map((i) => i.site))],
    items,
    errors,
  };

  await fs.mkdir(args.out, { recursive: true });
  await fs.writeFile(path.join(args.out, "jobs.json"), JSON.stringify(payload, null, 2), "utf8");
  await fs.writeFile(path.join(args.out, "jobs.csv"), `\uFEFF${toCsv(items)}`, "utf8");

  const bySite = items.reduce((m, i) => ({ ...m, [i.site]: (m[i.site] ?? 0) + 1 }), {});
  console.log(`\n共写入 ${items.length} 条：${Object.entries(bySite).map(([k, v]) => `${k} ${v}`).join("，")}`);
  console.log(`输出：${path.join(args.out, "jobs.json")} / jobs.csv`);
  if (!items.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error("采集失败：", e);
  process.exit(1);
});
