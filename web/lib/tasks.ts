export interface MicroTask {
  id: string;
  code: string;
  title: string;
  direction: string;
  duration: string;
  goal: string;
  scenario: string;
  steps: string[];
  deliverable: string;
  observe: string;
  facetFocus: string[];
  sample?: { caption: string; headers: string[]; rows: string[][] };
}

export const MICRO_TASKS: MicroTask[] = [
  {
    id: "task-data",
    code: "T-01",
    title: "从食堂消费数据里找出一个规律",
    direction: "data",
    duration: "约 25 分钟",
    goal: "观察你是否享受“清洗—假设—验证”的过程，而不只是最后那张图。",
    scenario:
      "你拿到一份脱敏的校园食堂消费流水，覆盖 4 个食堂、连续 7 天、约 3 万条记录。运营方想知道：哪些时段和档口最需要增加人手。",
    steps: [
      "先看数据结构与字段含义，列出你认为不可靠或缺失的部分",
      "提出 2 个可验证的假设，并说明各自需要哪些字段",
      "用任意工具（Excel / Python / SQL）做一次聚合，得出初步结论",
      "写一段 150 字以内的结论，说明它能支持什么决策、不能支持什么",
    ],
    deliverable: "一份结论说明：1 个主要发现 + 1 个不确定性 + 1 条建议",
    observe: "你更投入的是清洗数据、找规律，还是把结论讲清楚？",
    facetFocus: ["research", "build", "expression"],
    sample: {
      caption: "数据字段示意（脱敏模拟）",
      headers: ["日期", "时段", "食堂", "档口", "金额", "支付方式"],
      rows: [
        ["周一", "11:30–12:00", "一食堂", "简餐", "12.5", "校园卡"],
        ["周一", "12:00–12:30", "一食堂", "面食", "9.0", "扫码"],
        ["周二", "17:30–18:00", "三食堂", "麻辣烫", "18.5", "校园卡"],
        ["周三", "12:00–12:30", "二食堂", "简餐", "11.0", "扫码"],
      ],
    },
  },
  {
    id: "task-backend",
    code: "T-02",
    title: "实现一个能跑通的借阅 API",
    direction: "backend",
    duration: "约 30 分钟",
    goal: "观察你在接口设计、异常处理和调试上的真实体验。",
    scenario:
      "学院图书角需要一个最小借阅服务。你只需要实现 3 个接口：查询图书、借书、还书。没有现成框架也可以，用你最熟悉的语言。",
    steps: [
      "设计数据结构：图书、借阅记录至少各需要哪些字段",
      "实现 3 个接口，并处理“书已被借走”“书不存在”两类异常",
      "用 3 条请求验证正常与异常路径，记录返回结果",
      "写 100 字说明：如果并发借同一本书，你的实现会怎样",
    ],
    deliverable: "可运行的 3 个接口 + 一份异常路径记录",
    observe: "遇到边界情况时，你是兴奋、烦躁，还是想尽快绕过去？",
    facetFocus: ["build", "problem", "delivery"],
  },
  {
    id: "task-algo",
    code: "T-03",
    title: "比较两种策略，并解释差异",
    direction: "algorithm",
    duration: "约 30 分钟",
    goal: "观察你是否享受假设、实验与结果不确定的过程。",
    scenario:
      "给一份 1000 条的学生选课记录，你要预测“学生下学期会不会选某门课”。先不用追求高准确率，重点是做一次可解释的对比实验。",
    steps: [
      "选两种方法（如规则打分 vs 逻辑回归），写清各自的假设",
      "固定训练/验证集划分，记录两组的准确率与召回率",
      "改变一个参数或特征，观察结果如何变化",
      "用 150 字解释：结果差异可能来自哪里，你下一步想验证什么",
    ],
    deliverable: "一张对比表 + 一段不确定性说明",
    observe: "当结果不如预期时，你更想调参、换方法，还是先怀疑数据？",
    facetFocus: ["research", "learning", "resilience"],
  },
  {
    id: "task-product",
    code: "T-04",
    title: "把一个抱怨变成可执行的需求",
    direction: "product",
    duration: "约 20 分钟",
    goal: "观察你在信息不完整时，是否愿意追问、取舍并写出边界。",
    scenario:
      "校园 App 收到一条投诉：“选课系统太难用了，每次都卡。”没有更多信息。你需要判断这是不是一个值得做的需求。",
    steps: [
      "列出你还需要补充的 3 个关键信息，并说明为什么",
      "把抱怨拆成至少 3 种可能的原因（技术、流程、信息设计）",
      "选一个你认为最值得先验证的原因，写出验证方式",
      "输出一页需求说明：目标、范围、不做什么、验收标准",
    ],
    deliverable: "一页需求说明 + 3 个待验证信息",
    observe: "你更享受拆解问题、做取舍，还是把方案讲给别人听？",
    facetFocus: ["people", "design", "organize"],
  },
];

export const TASK_MAP: Record<string, MicroTask> = Object.fromEntries(MICRO_TASKS.map((t) => [t.id, t]));

export const REFLECTION_QUESTIONS = [
  { key: "engaged", label: "最投入的环节", placeholder: "例如：清洗数据时发现一个反直觉的现象……" },
  { key: "drained", label: "最厌烦的环节", placeholder: "例如：反复调环境、对不齐字段口径……" },
  { key: "difficulty", label: "遇到困难时的反应", placeholder: "例如：卡了十分钟后去搜资料，还是先放下……" },
  { key: "insight", label: "这次体验改变了什么认识", placeholder: "例如：原来我喜欢的是结论被认可，不是过程本身……" },
] as const;
