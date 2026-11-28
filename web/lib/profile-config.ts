import type { DimensionDef, DimensionKey, FacetDef } from "./types";

export const DIMENSIONS: DimensionDef[] = [
  {
    key: "interest",
    label: "活动兴趣",
    en: "INTEREST",
    description: "哪些工作过程会让你投入，而不是只看结果好不好。",
    theory: "RIASEC · SCCT",
  },
  {
    key: "efficacy",
    label: "自我效能",
    en: "SELF-EFFICACY",
    description: "你相信自己能否完成某类活动，不等于你是否喜欢它。",
    theory: "SCCT",
  },
  {
    key: "outcome",
    label: "结果预期",
    en: "OUTCOME",
    description: "你认为投入这类工作会换来什么，以及这些回报是否重要。",
    theory: "SCCT",
  },
  {
    key: "values",
    label: "职业价值",
    en: "VALUES",
    description: "当收入、成长、稳定、平衡发生冲突时，你真实的排序。",
    theory: "职业价值研究",
  },
  {
    key: "behavior",
    label: "行为倾向",
    en: "BEHAVIOR",
    description: "面对陌生问题、协作分歧和失败时，你惯常的应对方式。",
    theory: "SJT · CCT",
  },
];

export const FACETS: FacetDef[] = [
  { key: "research", label: "研究分析", dimension: "interest", hint: "拆解问题、查资料、找规律的过程" },
  { key: "build", label: "动手实现", dimension: "interest", hint: "把想法变成能运行的东西" },
  { key: "design", label: "创意表达", dimension: "interest", hint: "设计体验、表达观点、做出新东西" },
  { key: "people", label: "沟通服务", dimension: "interest", hint: "与人打交道、理解并影响他人" },
  { key: "organize", label: "组织推进", dimension: "interest", hint: "协调资源、推动事情往前走" },

  { key: "learning", label: "学习迁移", dimension: "efficacy", hint: "进入陌生领域并快速上手" },
  { key: "problem", label: "问题解决", dimension: "efficacy", hint: "在信息不完整时找到可行解" },
  { key: "delivery", label: "交付落地", dimension: "efficacy", hint: "把任务稳定地做到可交付" },
  { key: "expression", label: "表达影响", dimension: "efficacy", hint: "讲清楚、说服人、争取资源" },

  { key: "growth", label: "成长回报", dimension: "outcome", hint: "能力与职级的持续提升" },
  { key: "income", label: "经济回报", dimension: "outcome", hint: "收入与生活质量的改善" },
  { key: "stability", label: "稳定回报", dimension: "outcome", hint: "可预期的节奏与较低风险" },
  { key: "impact", label: "影响回报", dimension: "outcome", hint: "作品/决策对他人产生实际影响" },

  { key: "v_income", label: "收入", dimension: "values", hint: "薪资与物质回报的优先级" },
  { key: "v_growth", label: "成长", dimension: "values", hint: "学习曲线与晋升空间的优先级" },
  { key: "v_stability", label: "稳定", dimension: "values", hint: "不失业、可预期的优先级" },
  { key: "v_balance", label: "平衡", dimension: "values", hint: "工作与生活边界的优先级" },
  { key: "v_autonomy", label: "自主", dimension: "values", hint: "自己决定怎么做的优先级" },
  { key: "v_prestige", label: "声望", dimension: "values", hint: "平台与行业地位的优先级" },

  { key: "explore", label: "探索方式", dimension: "behavior", hint: "先学习、先实验，还是先问人" },
  { key: "collaborate", label: "协作方式", dimension: "behavior", hint: "独立推进还是协同推进" },
  { key: "resilience", label: "挫折恢复", dimension: "behavior", hint: "受阻后继续、调整还是退出" },
  { key: "decision", label: "决策依据", dimension: "behavior", hint: "靠数据、直觉、他人意见还是长期规划" },
];

export const FACET_MAP: Record<string, FacetDef> = Object.fromEntries(
  FACETS.map((f) => [f.key, f]),
);

export const DIMENSION_MAP: Record<DimensionKey, DimensionDef> = Object.fromEntries(
  DIMENSIONS.map((d) => [d.key, d]),
) as Record<DimensionKey, DimensionDef>;

export function facetsOf(dimension: DimensionKey): FacetDef[] {
  return FACETS.filter((f) => f.dimension === dimension);
}

export const STATUS_META: Record<
  string,
  { label: string; tone: "unknown" | "prelim" | "support" | "conflict" | "verified" }
> = {
  unknown: { label: "未知", tone: "unknown" },
  preliminary: { label: "初步判断", tone: "prelim" },
  supported: { label: "较多证据支持", tone: "support" },
  conflict: { label: "存在冲突", tone: "conflict" },
  verified: { label: "已验证", tone: "verified" },
};
