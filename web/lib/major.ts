export type DisciplineKey =
  | "medical"
  | "tech"
  | "engineering"
  | "business"
  | "law"
  | "education"
  | "design"
  | "science"
  | "general";

const RULES: { key: DisciplineKey; label: string; words: string[] }[] = [
  { key: "medical", label: "医学与健康", words: ["医学", "临床", "护理", "药学", "中医", "口腔", "麻醉", "影像", "预防", "康复", "公共卫生", "法医", "兽医"] },
  { key: "tech", label: "计算机与信息技术", words: ["计算机", "软件", "人工智能", "数据", "网络", "通信", "电子", "自动化", "物联网", "信息安全", "智能"] },
  { key: "engineering", label: "工程与制造", words: ["机械", "土木", "电气", "材料", "化工", "能源", "车辆", "建筑", "环境工程", "水利", "航空", "船舶", "工业设计"] },
  { key: "business", label: "经济与管理", words: ["经济", "金融", "会计", "工商", "管理", "市场", "国贸", "物流", "电商", "审计", "财务", "人力资源", "统计"] },
  { key: "law", label: "法学与公共事务", words: ["法学", "法律", "政治", "行政", "社工", "社会", "公共事业", "公安", "国际关系"] },
  { key: "education", label: "教育与心理", words: ["教育", "师范", "学前", "小学", "心理", "体育"] },
  { key: "design", label: "传媒与设计", words: ["设计", "视觉", "数字媒体", "动画", "广告", "新闻", "传播", "汉语言", "中文", "艺术", "音乐", "影视", "播音"] },
  { key: "science", label: "理学与基础科学", words: ["数学", "物理", "化学", "生物", "地理", "地质", "天文", "生态"] },
];

export function classifyMajor(major: string): { key: DisciplineKey; label: string } {
  const text = (major || "").trim();
  for (const rule of RULES) {
    if (rule.words.some((w) => text.includes(w))) return { key: rule.key, label: rule.label };
  }
  return { key: "general", label: "通用职业场景" };
}

export const DISCIPLINE_LABEL: Record<DisciplineKey, string> = {
  medical: "医学与健康",
  tech: "计算机与信息技术",
  engineering: "工程与制造",
  business: "经济与管理",
  law: "法学与公共事务",
  education: "教育与心理",
  design: "传媒与设计",
  science: "理学与基础科学",
  general: "通用职业场景",
};
