import type { Polarity } from "./types";

export interface SceneFacetHit {
  facet: string;
  weight: 1 | 2 | 3;
  polarity?: Polarity;
}

export interface SceneOption {
  id: string;
  label: string;
  strategy: string;
  facets: SceneFacetHit[];
  followup: string;
}

export interface SceneNode {
  id: string;
  title: string;
  context: string;
  prompt: string;
  observation: string;
  options: SceneOption[];
}

export interface Scene {
  id: string;
  order: number;
  code: string;
  title: string;
  subtitle: string;
  duration: string;
  observation: string;
  color: string;
  community?: string;
  nodes: SceneNode[];
}

const hit = (facet: string, weight: 1 | 2 | 3, polarity: Polarity = "support"): SceneFacetHit => ({
  facet,
  weight,
  polarity,
});

export const SCENES: Scene[] = [
  {
    id: "tech",
    order: 1,
    code: "S-01",
    title: "陌生的技术问题",
    subtitle: "你被交到一个没有做过的任务",
    duration: "约 6 分钟",
    observation: "探索方式 · 学习偏好 · 问题解决",
    color: "#0d5f57",
    nodes: [
      {
        id: "tech-1",
        title: "第一周，未知的任务",
        context:
          "你刚进入一个技术团队实习。负责人交给你一项任务：把现有数据处理流程提速。你此前没有接触过相关技术，查完资料后发现有三条可能的技术路线，但无法判断哪一条真正有效。",
        prompt: "接下来，你最可能先做什么？",
        observation: "观察你进入陌生问题时的第一动作。",
        options: [
          {
            id: "tech-1-a",
            label: "先把相关技术系统学一遍，弄清原理再动手",
            strategy: "系统学习，先建立原理框架",
            facets: [hit("learning", 3), hit("research", 2), hit("explore", 2)],
            followup: "如果学了两天仍然没有把握，你会改变这个顺序吗？为什么？",
          },
          {
            id: "tech-1-b",
            label: "先写一个最小实验，把三条路线都跑一遍",
            strategy: "实验优先，用结果缩小范围",
            facets: [hit("build", 3), hit("problem", 2), hit("explore", 3)],
            followup: "你更享受“把实验搭起来”的过程，还是“看到指标变好”的结果？",
          },
          {
            id: "tech-1-c",
            label: "找有经验的同事聊十分钟，了解成熟做法",
            strategy: "借助他人经验，快速校准方向",
            facets: [hit("people", 2), hit("learning", 2), hit("collaborate", 1)],
            followup: "如果同事只给你一句“自己试试”，你会有什么感觉？",
          },
          {
            id: "tech-1-d",
            label: "先回到业务，确认这个优化到底值不值得做",
            strategy: "先确认问题本身，再投入解决",
            facets: [hit("research", 3), hit("decision", 2), hit("impact", 1)],
            followup: "如果业务方说不清楚价值，你还会继续推进吗？",
          },
          {
            id: "tech-1-e",
            label: "我有别的做法（用自己的话描述）",
            strategy: "自定义策略",
            facets: [],
            followup: "这个做法里，最吸引你的是哪一步？",
          },
        ],
      },
      {
        id: "tech-2",
        title: "半天过去，没有改善",
        context:
          "你按自己的方式做了半天。实验结果出来了，但性能和原来几乎没有差别，三种方案都没有明显优势。天色已经暗了，团队明天要看进展。",
        prompt: "这时的你，更接近下面哪一种状态？",
        observation: "观察你对无效尝试的耐受度与归因方式。",
        options: [
          {
            id: "tech-2-a",
            label: "觉得排查过程本身挺有意思，想再拆细一点看",
            strategy: "把无结果当作信息，继续深挖",
            facets: [hit("research", 3), hit("problem", 3), hit("resilience", 3)],
            followup: "如果连续三天都没有结果，这种“有意思”会下降吗？",
          },
          {
            id: "tech-2-b",
            label: "有点挫败，但会换一条路线再试一次",
            strategy: "受挫后调整策略，而不是停下",
            facets: [hit("resilience", 2), hit("explore", 2), hit("problem", 2)],
            followup: "你换路线时，通常靠什么判断“这次值得再试”？",
          },
          {
            id: "tech-2-c",
            label: "怀疑方向错了，先去确认原始需求",
            strategy: "回到上游校验假设",
            facets: [hit("decision", 3), hit("research", 2), hit("impact", 1)],
            followup: "如果确认需求没问题，你会更焦虑还是更踏实？",
          },
          {
            id: "tech-2-d",
            label: "觉得有点枯燥，希望能尽快给别人接手",
            strategy: "对重复实验兴趣不高",
            facets: [hit("research", 2, "contradict"), hit("build", 2, "contradict"), hit("resilience", 2, "contradict")],
            followup: "如果换成一个更确定、更快出结果的任务，你会更投入吗？",
          },
          {
            id: "tech-2-e",
            label: "说不清楚，取决于当时的状态",
            strategy: "状态依赖",
            facets: [],
            followup: "回想最近一次类似的卡住，你当时实际做了什么？",
          },
        ],
      },
      {
        id: "tech-3",
        title: "问题不在代码里",
        context:
          "继续排查后，你发现问题根本不在算法或代码，而在上游数据本身：大量字段缺失、口径不一致，需要先做一轮枯燥的数据清洗，才可能验证方案。",
        prompt: "你会怎么处理？",
        observation: "观察你在“不体面但必要”的工作前的真实意愿。",
        options: [
          {
            id: "tech-3-a",
            label: "先把数据清洗做完，这是验证的前提",
            strategy: "接受必要的基础工作",
            facets: [hit("delivery", 3), hit("problem", 2), hit("resilience", 2)],
            followup: "如果清洗要花掉整个项目一半时间，你还会自己做完吗？",
          },
          {
            id: "tech-3-b",
            label: "先写脚本把清洗自动化，再继续",
            strategy: "用工程化降低重复劳动",
            facets: [hit("build", 3), hit("delivery", 2), hit("research", 1)],
            followup: "写脚本这件事，对你来说是负担还是乐趣？",
          },
          {
            id: "tech-3-c",
            label: "找数据团队协作，明确口径和责任人",
            strategy: "推动跨角色协作",
            facets: [hit("people", 2), hit("organize", 2), hit("collaborate", 2)],
            followup: "如果对方不配合，你会自己顶上还是继续推动？",
          },
          {
            id: "tech-3-d",
            label: "开始失去兴趣，觉得这不是我想做的工作",
            strategy: "对基础工作耐受度低",
            facets: [hit("delivery", 2, "contradict"), hit("research", 2, "contradict"), hit("resilience", 2, "contradict")],
            followup: "是所有基础工作都让你这样，还是只有数据清洗这一类？",
          },
        ],
      },
    ],
  },
  {
    id: "team",
    order: 2,
    code: "S-02",
    title: "团队里的分歧",
    subtitle: "两个人都没错，但只能选一个方案",
    duration: "约 6 分钟",
    observation: "协作方式 · 责任承担 · 沟通倾向",
    color: "#8a5a2b",
    nodes: [
      {
        id: "team-1",
        title: "评审会上的僵局",
        context:
          "小组项目进入第二周。两位成员对核心方案争执不下，各有道理。离交付只剩一周，其他人开始沉默，会议已经开了四十分钟。",
        prompt: "作为组员，你最可能怎么做？",
        observation: "观察你在分歧中的默认角色。",
        options: [
          {
            id: "team-1-a",
            label: "站出来把分歧拆成几个可判断的问题，推动当场决策",
            strategy: "主动组织，收敛分歧",
            facets: [hit("organize", 3), hit("people", 2), hit("expression", 2)],
            followup: "如果大家对你不服气，你会坚持推进还是退回到执行者角色？",
          },
          {
            id: "team-1-b",
            label: "建议两个人各做一个小样，用结果说话",
            strategy: "用实验替代争论",
            facets: [hit("problem", 3), hit("collaborate", 2), hit("decision", 2)],
            followup: "如果时间不够做两个小样，你会怎么取舍？",
          },
          {
            id: "team-1-c",
            label: "听出谁更靠谱就支持谁，尽快结束讨论",
            strategy: "依靠判断力快速站队",
            facets: [hit("decision", 3), hit("collaborate", 1), hit("people", 1)],
            followup: "你判断“谁更靠谱”主要看什么？",
          },
          {
            id: "team-1-d",
            label: "不太想介入，先按分工把自己的部分做好",
            strategy: "保持边界，专注自己的任务",
            facets: [hit("collaborate", 2, "contradict"), hit("v_autonomy", 1), hit("delivery", 2)],
            followup: "如果最后方案选错了导致返工，你会觉得和自己有关吗？",
          },
          {
            id: "team-1-e",
            label: "找老师或负责人裁决",
            strategy: "把决策权上移",
            facets: [hit("people", 1), hit("decision", 1), hit("organize", 1)],
            followup: "在做这个选择时，你更在意效率，还是在避免冲突？",
          },
        ],
      },
      {
        id: "team-2",
        title: "有人连续掉链子",
        context:
          "方案定了。但一位成员连续两次没有按时交付，影响了整体进度。你和他不熟，他看起来也不太愿意解释。",
        prompt: "你会怎么处理？",
        observation: "观察你在责任与关系之间的取舍。",
        options: [
          {
            id: "team-2-a",
            label: "私下问清楚他遇到了什么，再一起想办法",
            strategy: "先理解，再解决",
            facets: [hit("people", 3), hit("collaborate", 2), hit("expression", 1)],
            followup: "如果他只是不想做，你的处理会怎么变？",
          },
          {
            id: "team-2-b",
            label: "在群里把进度和影响说清楚，推动他给承诺",
            strategy: "公开对齐，施加透明压力",
            facets: [hit("organize", 2), hit("expression", 2), hit("collaborate", 1)],
            followup: "你会担心这种方式破坏关系吗？",
          },
          {
            id: "team-2-c",
            label: "先自己把缺口补上，保证项目能交",
            strategy: "以交付为先，自己兜底",
            facets: [hit("delivery", 3), hit("resilience", 2), hit("collaborate", 1)],
            followup: "如果补一次可以，补三次呢？",
          },
          {
            id: "team-2-d",
            label: "直接告诉负责人，让他来处理",
            strategy: "升级问题，交给管理者",
            facets: [hit("people", 1), hit("decision", 1), hit("collaborate", 1, "contradict")],
            followup: "你更希望负责人解决人，还是解决进度？",
          },
        ],
      },
      {
        id: "team-3",
        title: "如果团队很可靠",
        context:
          "项目结束，复盘时你被问到：如果当时团队里每个人都很可靠，沟通也很顺畅，你会不会更愿意一个人把核心部分做完？",
        prompt: "你的真实回答更接近？",
        observation: "用反事实问题区分“喜欢独立”还是“对协作失望”。",
        options: [
          {
            id: "team-3-a",
            label: "会，我更享受一个人把一个东西做完整",
            strategy: "独立完成的满足感更强",
            facets: [hit("v_autonomy", 2), hit("build", 2), hit("collaborate", 2, "contradict")],
            followup: "一个人做完整件事时，最让你满足的是控制感还是成果本身？",
          },
          {
            id: "team-3-b",
            label: "不会，可靠的团队反而让我更愿意合作",
            strategy: "在信任条件下更愿意协作",
            facets: [hit("collaborate", 3), hit("people", 2), hit("organize", 1)],
            followup: "在团队里，你更享受一起解决问题，还是负责协调大家？",
          },
          {
            id: "team-3-c",
            label: "看任务，有些适合独立，有些必须协作",
            strategy: "按任务性质切换",
            facets: [hit("decision", 2), hit("collaborate", 1), hit("problem", 1)],
            followup: "能举一个你主动选择独立完成的例子吗？当时为什么？",
          },
          {
            id: "team-3-d",
            label: "我其实更在意最后结果，过程怎么都行",
            strategy: "结果导向，协作方式是手段",
            facets: [hit("impact", 2), hit("delivery", 2), hit("collaborate", 1)],
            followup: "如果结果很好但过程很消耗，你还会继续接类似的项目吗？",
          },
        ],
      },
    ],
  },
  {
    id: "tradeoff",
    order: 3,
    code: "S-03",
    title: "两份 offer",
    subtitle: "没有完美选项，只有你更在意的代价",
    duration: "约 5 分钟",
    observation: "职业价值 · 结果预期 · 决策依据",
    color: "#7a3e6d",
    nodes: [
      {
        id: "trade-1",
        title: "同一天收到两个 offer",
        context:
          "毕业前，你拿到两个 offer。A：大型公司，薪资高出 40%，平台响亮，但工作强度大、职责范围窄。B：成长型团队，薪资低 30%，但能独立负责完整模块，成长快、风险也高。",
        prompt: "在没有其他信息的情况下，你更可能选哪个？",
        observation: "观察在收入、成长、声望冲突时的初始排序。",
        options: [
          {
            id: "trade-1-a",
            label: "选 A，先把收入和平台拿到手",
            strategy: "收入与平台优先",
            facets: [hit("v_income", 3), hit("v_prestige", 2), hit("income", 2)],
            followup: "如果大公司三年内都只让你做很小的一块，你还会留下吗？",
          },
          {
            id: "trade-1-b",
            label: "选 B，成长空间比短期薪资重要",
            strategy: "成长与自主优先",
            facets: [hit("v_growth", 3), hit("v_autonomy", 2), hit("growth", 2)],
            followup: "如果团队两年内没做起来，你会怎么评价这次选择？",
          },
          {
            id: "trade-1-c",
            label: "选 A，但给自己设一个两年的跳槽期限",
            strategy: "用平台换履历，再择机转向",
            facets: [hit("v_prestige", 2), hit("decision", 3), hit("v_growth", 1)],
            followup: "你通常会把长期选择拆成阶段性计划吗？",
          },
          {
            id: "trade-1-d",
            label: "都不选，继续找更匹配的",
            strategy: "拒绝在不满意的选项里将就",
            facets: [hit("v_autonomy", 2), hit("decision", 2), hit("v_balance", 1)],
            followup: "如果找了三个月仍然没有更好的，你会接受哪个？",
          },
        ],
      },
      {
        id: "trade-2",
        title: "家里的意见",
        context:
          "你倾向于 B。但家里明确表示希望你去 A，或者干脆回家乡考编。“稳定一点，别折腾”，这句话被反复提起。",
        prompt: "你的真实反应更接近？",
        observation: "观察外部环境支持/阻碍对选择的影响。",
        options: [
          {
            id: "trade-2-a",
            label: "会认真考虑家里的意见，可能改变选择",
            strategy: "家庭与稳定权重较高",
            facets: [hit("v_stability", 3), hit("v_balance", 2), hit("stability", 2)],
            followup: "如果家里的理由只是“别人都这样”，你还会被影响吗？",
          },
          {
            id: "trade-2-b",
            label: "会解释自己的判断，但最终按自己的想法选",
            strategy: "承压坚持自我判断",
            facets: [hit("v_autonomy", 3), hit("decision", 3), hit("resilience", 2)],
            followup: "你过去有没有一次顶着家里意见做决定的经历？结果如何？",
          },
          {
            id: "trade-2-c",
            label: "先拖一拖，等有更多信息再决定",
            strategy: "延迟决策，保留选项",
            facets: [hit("decision", 2), hit("v_stability", 1), hit("resilience", 1, "contradict")],
            followup: "拖延的时候，你是在收集信息，还是在回避冲突？",
          },
          {
            id: "trade-2-d",
            label: "会找一个折中方案，比如先回家乡几年",
            strategy: "用时间换空间",
            facets: [hit("v_balance", 2), hit("v_stability", 2), hit("decision", 2)],
            followup: "你能接受“先回去几年”变成“一直回不去”吗？",
          },
        ],
      },
      {
        id: "trade-3",
        title: "三年后回看",
        context: "假设三年后，你只能避免一种后悔。",
        prompt: "你更怕哪一种？",
        observation: "观察长期价值排序，而不是当下的情绪。",
        options: [
          {
            id: "trade-3-a",
            label: "怕收入一直上不去，生活质量受限",
            strategy: "经济安全是底线",
            facets: [hit("v_income", 3), hit("income", 3), hit("v_stability", 1)],
            followup: "如果收入够用但不再增长，你会焦虑吗？",
          },
          {
            id: "trade-3-b",
            label: "怕自己一直没有成长，被同龄人甩开",
            strategy: "成长是核心焦虑",
            facets: [hit("v_growth", 3), hit("growth", 3), hit("learning", 1)],
            followup: "你判断“成长”的标准是什么，职级、能力还是选择权？",
          },
          {
            id: "trade-3-c",
            label: "怕为了工作失去生活，身体和关系都垮掉",
            strategy: "平衡是底线",
            facets: [hit("v_balance", 3), hit("v_stability", 1), hit("stability", 1)],
            followup: "如果一份工作很热爱但长期 996，你会坚持多久？",
          },
          {
            id: "trade-3-d",
            label: "怕自己从没做过真正想做的事",
            strategy: "自主与意义优先",
            facets: [hit("v_autonomy", 3), hit("impact", 2), hit("design", 1)],
            followup: "“真正想做的事”现在有具体的样子吗？",
          },
        ],
      },
    ],
  },
  {
    id: "setback",
    order: 4,
    code: "S-04",
    title: "方案被推翻",
    subtitle: "努力了两周，被一句话否定",
    duration: "约 5 分钟",
    observation: "挫折反应 · 自我效能 · 持续意愿",
    color: "#8c3b32",
    nodes: [
      {
        id: "set-1",
        title: "评审被否定",
        context:
          "你花了两周做的方案，在评审会上被负责人否定：“方向不对，重做。”没有太多解释。你为这个方案加了很多班，也查了很多资料。",
        prompt: "会议结束后，你的第一反应更接近？",
        observation: "观察挫折后的第一动作与归因。",
        options: [
          {
            id: "set-1-a",
            label: "先问清楚哪里不对，再决定怎么改",
            strategy: "用信息消解否定",
            facets: [hit("problem", 3), hit("expression", 2), hit("resilience", 2)],
            followup: "如果对方也说不出具体哪里不对，你会怎么办？",
          },
          {
            id: "set-1-b",
            label: "会很难受，但缓一缓就能重新开始",
            strategy: "情绪消化后恢复",
            facets: [hit("resilience", 3), hit("delivery", 2)],
            followup: "通常需要多久，你才能从这种难受里出来？",
          },
          {
            id: "set-1-c",
            label: "先怀疑是不是自己能力不行",
            strategy: "把失败归因于自身能力",
            facets: [hit("resilience", 2, "contradict"), hit("learning", 1, "contradict")],
            followup: "这种怀疑会持续很久，还是过几天就过去了？",
          },
          {
            id: "set-1-d",
            label: "觉得对方不尊重人，不太想继续配合",
            strategy: "对负反馈的耐受度低",
            facets: [hit("resilience", 2, "contradict"), hit("collaborate", 2, "contradict")],
            followup: "如果对方换成很客气的方式表达同样意见，你的感受会不同吗？",
          },
        ],
      },
      {
        id: "set-2",
        title: "第二次仍然没过",
        context:
          "你按反馈重做了方案。第二次评审，仍然没有通过。距离截止只剩三天，团队里已经有人开始抱怨。",
        prompt: "你会把剩下的三天怎么用？",
        observation: "观察高压下的策略选择与持续意愿。",
        options: [
          {
            id: "set-2-a",
            label: "砍掉一半范围，先交一个能跑的版本",
            strategy: "收缩范围，保证交付",
            facets: [hit("delivery", 3), hit("decision", 3), hit("problem", 1)],
            followup: "砍范围时，你最舍不得的是哪一部分？",
          },
          {
            id: "set-2-b",
            label: "再找负责人对齐一次，确认真正的验收标准",
            strategy: "回到需求源头",
            facets: [hit("expression", 3), hit("research", 2), hit("decision", 2)],
            followup: "如果对齐后发现是对方一开始没说清楚，你会直接指出来吗？",
          },
          {
            id: "set-2-c",
            label: "继续加班把它做完整，不想留下半成品",
            strategy: "用投入换取完整度",
            facets: [hit("delivery", 3), hit("resilience", 3), hit("v_balance", 2, "contradict")],
            followup: "如果这意味着连续三天只睡四小时，你还会这样选吗？",
          },
          {
            id: "set-2-d",
            label: "开始怀疑这个方向不适合自己",
            strategy: "把项目挫折上升为方向怀疑",
            facets: [hit("resilience", 2, "contradict"), hit("v_growth", 2, "contradict")],
            followup: "这种“不适合”的判断，通常来自一次失败，还是长期积累？",
          },
        ],
      },
      {
        id: "set-3",
        title: "项目结束之后",
        context:
          "项目最终勉强交付。负责人私下问你：如果下一个项目还是这个方向，你还愿意继续做吗？",
        prompt: "你会怎么回答？",
        observation: "观察经历挫折后，真实的继续意愿。",
        options: [
          {
            id: "set-3-a",
            label: "愿意，我想把这个方向真正做明白",
            strategy: "在挫折后仍保持投入",
            facets: [hit("resilience", 3), hit("growth", 2), hit("learning", 2)],
            followup: "是“不甘心”更多，还是“真的感兴趣”更多？",
          },
          {
            id: "set-3-b",
            label: "愿意，但想换一种更可控的节奏",
            strategy: "调整条件后继续",
            facets: [hit("resilience", 2), hit("v_balance", 2), hit("decision", 2)],
            followup: "如果节奏不能调整，你还会留下吗？",
          },
          {
            id: "set-3-c",
            label: "不太愿意，想试试别的方向",
            strategy: "把这次经历作为排除依据",
            facets: [hit("resilience", 2, "contradict"), hit("explore", 1)],
            followup: "这次经历让你排除的是“这个方向”，还是“这类工作方式”？",
          },
          {
            id: "set-3-d",
            label: "说不好，要看有没有更好的机会",
            strategy: "保留选择，不做承诺",
            facets: [hit("decision", 1), hit("v_stability", 1)],
            followup: "如果没有更好的机会，你大概会留下吗？",
          },
        ],
      },
    ],
  },
  {
    id: "city",
    order: 5,
    code: "S-05",
    title: "城市与家的拉扯",
    subtitle: "留下来的成本，和回去之后的想象",
    duration: "约 6 分钟",
    observation: "稳定偏好 · 经济预期 · 家庭影响 · 决策依据",
    color: "#3f5d7a",
    community:
      "场景取材于知乎、小红书里反复出现的「毕业去留」讨论：很多人不是不知道想要什么，而是被房租、户口、父母的身体和同龄人的节奏同时推着走。",
    nodes: [
      {
        id: "city-1",
        title: "毕业前的那个暑假",
        context:
          "你在学校所在的城市实习了两个月。公司愿意给你转正机会，但薪资只够合租；同时，家乡省会的亲戚帮你问到一个稳定岗位，收入不高，胜在离家近、节奏慢。父母没有明说，但每次打电话都会提到“回来也好”。",
        prompt: "如果只能先选一个往下走，你会选哪个？",
        observation: "观察你在收入、稳定、家庭距离之间的真实权重。",
        options: [
          {
            id: "city-1-a",
            label: "留下，先在大城市把想做的事试两年",
            strategy: "用时间换可能性",
            facets: [hit("v_growth", 3), hit("growth", 2), hit("v_autonomy", 2)],
            followup: "如果两年后没做出什么，你会怎么跟自己交代？",
          },
          {
            id: "city-1-b",
            label: "回去，稳定和离家近对我更重要",
            strategy: "稳定与家庭距离优先",
            facets: [hit("v_stability", 3), hit("v_balance", 2), hit("stability", 2)],
            followup: "你会担心多年后想起“如果当时留下来”吗？",
          },
          {
            id: "city-1-c",
            label: "先留下攒钱和履历，设一个明确的回家时间点",
            strategy: "阶段化折中，保留退路",
            facets: [hit("decision", 3), hit("v_income", 2), hit("v_stability", 1)],
            followup: "那个时间点到了，你按什么标准判断该不该走？",
          },
          {
            id: "city-1-d",
            label: "两个都不急，先继续投，看哪边给的条件更好",
            strategy: "延迟决策，比较外部条件",
            facets: [hit("decision", 2), hit("explore", 1), hit("v_prestige", 1)],
            followup: "如果一直等不到“更好的”，你会在什么时候接受一个不完美的选项？",
          },
        ],
      },
      {
        id: "city-2",
        title: "一次不太愉快的通话",
        context:
          "母亲在电话里说：“隔壁家的孩子都回来了，你一个人在那边，生病了谁管你。”你解释了几句，她没再说，但你知道她不高兴。第二天你还有一场面试。",
        prompt: "你更可能怎么处理？",
        observation: "观察在家庭期待与个人判断冲突时的应对方式。",
        options: [
          {
            id: "city-2-a",
            label: "认真听，把她的担心记下来，再按自己的判断选",
            strategy: "承接情绪，但不交出决定权",
            facets: [hit("v_autonomy", 3), hit("decision", 2), hit("resilience", 2)],
            followup: "如果她担心的确实会发生，你会调整吗？",
          },
          {
            id: "city-2-b",
            label: "会动摇，开始认真考虑回去",
            strategy: "家庭意见权重较高",
            facets: [hit("v_stability", 3), hit("v_balance", 2), hit("people", 1)],
            followup: "让你动摇的是她的担心，还是你自己也不确定？",
          },
          {
            id: "city-2-c",
            label: "先把面试准备好，这个问题过几天再说",
            strategy: "优先处理眼前可控制的事",
            facets: [hit("delivery", 2), hit("decision", 2), hit("v_autonomy", 1)],
            followup: "这种“先放一放”，最后通常是你主动解决，还是拖到没法拖？",
          },
          {
            id: "city-2-d",
            label: "会有点烦，觉得他们不理解我",
            strategy: "对家庭压力耐受度较低",
            facets: [hit("resilience", 2, "contradict"), hit("v_autonomy", 2), hit("people", 2, "contradict")],
            followup: "如果父母完全不干涉，你的选择会不一样吗？",
          },
        ],
      },
      {
        id: "city-3",
        title: "五年后的同学聚会",
        context:
          "五年后，你参加同学聚会。留在大城市的人聊项目、跳槽、房贷；回去的人聊孩子、编制、周末钓鱼。两种生活看起来都还行，也都各有抱怨。",
        prompt: "你更不希望自己成为哪种状态？",
        observation: "用长期视角区分“怕失败”还是“怕失去生活”。",
        options: [
          {
            id: "city-3-a",
            label: "怕自己一直在漂，没有真正落下来",
            strategy: "对不确定性的长期耐受低",
            facets: [hit("v_stability", 3), hit("stability", 3)],
            followup: "“落下来”对你来说具体是什么样子？",
          },
          {
            id: "city-3-b",
            label: "怕自己早早认命，再也没试过",
            strategy: "对未尝试的遗憾更敏感",
            facets: [hit("v_growth", 3), hit("growth", 2), hit("explore", 2)],
            followup: "如果试过之后失败，你能接受吗？",
          },
          {
            id: "city-3-c",
            label: "怕为了留下，把身体和关系都耗掉",
            strategy: "平衡是底线",
            facets: [hit("v_balance", 3), hit("v_stability", 1)],
            followup: "你见过哪一种消耗，让你印象最深？",
          },
          {
            id: "city-3-d",
            label: "其实两种都能接受，我更在意和谁一起生活",
            strategy: "关系优先于地点",
            facets: [hit("people", 3), hit("v_balance", 1), hit("collaborate", 1)],
            followup: "如果在意的人选择了另一座城市，你会跟过去吗？",
          },
        ],
      },
    ],
  },
  {
    id: "voice",
    order: 6,
    code: "S-06",
    title: "想被看见的表达",
    subtitle: "做出来了，但没人回应",
    duration: "约 5 分钟",
    observation: "表达倾向 · 影响预期 · 创意耐受 · 持续意愿",
    color: "#6b5a2e",
    community:
      "场景来自即刻、小红书上的创作者复盘：很多人卡住的不是能力，而是“发出去没人看”的那段时间，以及第一次被公开否定时的反应。",
    nodes: [
      {
        id: "voice-1",
        title: "会上没人提的问题",
        context:
          "小组讨论时，你发现一个所有人都忽略的风险：如果按现在的方案上线，老用户的数据迁移会出问题。你不是负责人，之前也没在会上发过言。",
        prompt: "你会怎么做？",
        observation: "观察你在有信息优势时，是否愿意承担表达成本。",
        options: [
          {
            id: "voice-1-a",
            label: "当场说出来，把风险讲清楚",
            strategy: "直接表达，优先解决问题",
            facets: [hit("expression", 3), hit("impact", 2), hit("people", 1)],
            followup: "如果说完被打断或忽略，你下一次还会说吗？",
          },
          {
            id: "voice-1-b",
            label: "会后私下跟负责人说，避免当众让方案难堪",
            strategy: "照顾关系，迂回表达",
            facets: [hit("people", 3), hit("expression", 2), hit("collaborate", 2)],
            followup: "如果私下说也没人处理，你会坚持到什么程度？",
          },
          {
            id: "voice-1-c",
            label: "先自己验证一遍，有把握再说",
            strategy: "用证据代替主张",
            facets: [hit("research", 2), hit("problem", 2), hit("expression", 1)],
            followup: "如果验证要花两天，而方案明天就上线呢？",
          },
          {
            id: "voice-1-d",
            label: "不是我的职责，决定权在他们",
            strategy: "保持边界，不介入",
            facets: [hit("collaborate", 2, "contradict"), hit("impact", 2, "contradict"), hit("v_autonomy", 1)],
            followup: "如果最后真的出问题，你会后悔没说吗？",
          },
        ],
      },
      {
        id: "voice-2",
        title: "发了十条，没人看",
        context:
          "你花了三个周末做内容，整理成十条帖子发出去。阅读量最高的一条是 47，评论为零。你知道内容不算差，但开始怀疑值不值得继续。",
        prompt: "接下来你更可能怎么做？",
        observation: "观察在低反馈环境下，是否还能维持投入。",
        options: [
          {
            id: "voice-2-a",
            label: "继续发，把它当作练习，先攒到三十条",
            strategy: "用数量换熟练度",
            facets: [hit("resilience", 3), hit("delivery", 2), hit("growth", 2)],
            followup: "如果到三十条还是没人看，你会换判断标准吗？",
          },
          {
            id: "voice-2-b",
            label: "停下来研究为什么没人看，再调整方向",
            strategy: "用反馈迭代内容",
            facets: [hit("research", 3), hit("design", 2), hit("problem", 2)],
            followup: "你更愿意改选题、改表达，还是改发布渠道？",
          },
          {
            id: "voice-2-c",
            label: "找几个真实的人聊聊，看他们到底关心什么",
            strategy: "回到真实需求",
            facets: [hit("people", 3), hit("expression", 2), hit("impact", 1)],
            followup: "如果他们说“挺好但不会看”，你会怎么想？",
          },
          {
            id: "voice-2-d",
            label: "有点受打击，先放一放",
            strategy: "低反馈下容易退出",
            facets: [hit("resilience", 2, "contradict"), hit("expression", 2, "contradict")],
            followup: "如果有人明确说想看，你还会继续吗？",
          },
        ],
      },
      {
        id: "voice-3",
        title: "第一条负面评论",
        context:
          "你终于有一条内容被更多人看到。评论区第一条写着：“这种东西也能发出来？”后面有人跟着笑。你的名字和头像都在上面。",
        prompt: "你的第一反应更接近？",
        observation: "观察在被公开否定后的归因与修复方式。",
        options: [
          {
            id: "voice-3-a",
            label: "先难受一会儿，然后认真看有没有道理",
            strategy: "情绪之后回到事实",
            facets: [hit("resilience", 3), hit("learning", 2), hit("research", 1)],
            followup: "如果确实说中了一部分，你会公开回应吗？",
          },
          {
            id: "voice-3-b",
            label: "会想回怼，觉得对方不尊重人",
            strategy: "对攻击性反馈敏感",
            facets: [hit("resilience", 2, "contradict"), hit("expression", 2)],
            followup: "如果回怼了，你之后会后悔吗？",
          },
          {
            id: "voice-3-c",
            label: "不太在意陌生人怎么评价，继续做自己的",
            strategy: "把评价与自我分开",
            facets: [hit("v_autonomy", 3), hit("resilience", 2), hit("expression", 1)],
            followup: "那什么样的人的评价，你会真的听进去？",
          },
          {
            id: "voice-3-d",
            label: "会开始怀疑自己是不是不适合做这个",
            strategy: "把负面反馈上升为方向怀疑",
            facets: [hit("resilience", 2, "contradict"), hit("expression", 2, "contradict"), hit("v_growth", 1, "contradict")],
            followup: "这种怀疑通常持续多久？",
          },
        ],
      },
    ],
  },
];

export const SCENE_MAP: Record<string, Scene> = Object.fromEntries(SCENES.map((s) => [s.id, s]));

export function getNode(sceneId: string, nodeId: string): SceneNode | undefined {
  return SCENE_MAP[sceneId]?.nodes.find((n) => n.id === nodeId);
}
