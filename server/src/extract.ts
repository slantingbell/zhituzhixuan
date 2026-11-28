export interface JsonEvidenceCandidate {
  facet: string;
  polarity: "support" | "contradict";
  strength: number;
  statement: string;
}

const FACET_LABELS: Record<string, string> = {
  research: "研究分析",
  build: "动手实现",
  design: "创意表达",
  people: "沟通服务",
  organize: "组织推进",
  learning: "学习迁移",
  problem: "问题解决",
  delivery: "交付落地",
  expression: "表达影响",
  growth: "成长回报",
  income: "经济回报",
  stability: "稳定回报",
  impact: "影响回报",
  v_income: "收入",
  v_growth: "成长",
  v_stability: "稳定",
  v_balance: "平衡",
  v_autonomy: "自主",
  v_prestige: "声望",
  explore: "探索方式",
  collaborate: "协作方式",
  resilience: "挫折恢复",
  decision: "决策依据",
};

const KEYWORD_RULES: { facet: string; words: string[] }[] = [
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

export function extractFromText(text: string): JsonEvidenceCandidate[] {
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
      statement: `访谈中提到「${hitWord}」，与${FACET_LABELS[rule.facet] ?? rule.facet}相关`,
    });
    seen.add(rule.facet);
    if (result.length >= 4) break;
  }
  return result;
}
