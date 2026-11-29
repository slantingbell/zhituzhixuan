import Link from "next/link";
import { Eyebrow, LinkBtn, Pill } from "@/components/ui";

const THEORY = [
  {
    key: "SJT",
    name: "情景判断测验",
    watch: "人在具体情境中如何判断与选择",
    not: "不负责直接确定人格或职业适配",
  },
  {
    key: "CCT",
    name: "生涯建构理论",
    watch: "如何通过经历与叙事理解自己",
    not: "不负责计算职业匹配分数",
  },
  {
    key: "SCCT",
    name: "社会认知职业理论",
    watch: "兴趣、自我效能、结果预期与环境如何分开作用",
    not: "不负责生成剧情与奖励",
  },
  {
    key: "RIASEC",
    name: "霍兰德兴趣模型",
    watch: "为兴趣活动提供分类参考",
    not: "不负责完整解释一次职业选择",
  },
  {
    key: "LIFE DESIGN",
    name: "生涯设计",
    watch: "用低成本原型体验逐步修正方向",
    not: "不负责证明“职业适配”",
  },
];

const RISKS = [
  ["用户按“理想中的自己”作答", "同时记录“应该怎么做”和“实际会怎么做”，并用反事实与真实任务交叉验证", "已落地"],
  ["同一选择有多种解释", "选择 → 理由 → 反事实追问 → 经历验证，四步拆开", "已落地"],
  ["剧情奖励干扰真实性", "没有正确选项、没有人格称号、不做职业等级", "已落地"],
  ["LLM 过度解读", "证据必须带原话与来源；允许撤回；未知保持未知", "已落地"],
  ["一次微型任务代表不了真实工作", "报告明确区分“喜欢任务”“喜欢某环节”“愿意长期从事”", "已落地"],
];

const STATUS = [
  ["未知", "没有相关证据，不用平均值补齐", "pill"],
  ["初步判断", "存在至少一条线索", "pill pill-gold"],
  ["较多证据支持", "≥2 条支持，且来自 ≥2 类来源", "pill pill-teal"],
  ["存在冲突", "支持与反向证据同时存在", "pill pill-clay"],
  ["已验证", "出现真实任务证据，且方向一致", "pill pill-teal"],
];

export default function MethodPage() {
  return (
    <div className="space-y-12">
      <section>
        <Eyebrow className="mb-2">METHOD & BOUNDARIES</Eyebrow>
        <h1 className="serif text-[34px] md:text-[42px] leading-[1.25] max-w-[760px]">
          理论不是装饰，
          <br />
          它决定了我们观察什么。
        </h1>
        <p className="text-[14px] text-[var(--ink-2)] leading-[1.9] mt-5 max-w-[700px]">
          《职途智选》的目标不是“测出你适合什么职业”，而是通过情景、追问与真实体验，帮助你把模糊的自我感觉拆成可核验的线索。
          因此，系统必须先明确每个模块负责观察什么，以及它不负责解释什么。
        </p>
        <div className="flex flex-wrap gap-2 mt-5">
          <Pill tone="teal">不是心理测量学测评</Pill>
          <Pill tone="gold">不输出确定性职业结论</Pill>
          <Pill>保留反向证据与未知</Pill>
        </div>
      </section>

      <section className="card p-5 md:p-6">
        <Eyebrow>PRIVACY</Eyebrow>
        <h2 className="serif text-[22px] mt-1.5">你的回答存在哪里</h2>
        <div className="mt-3 space-y-2.5 text-[12.5px] text-[var(--ink-2)] leading-relaxed">
          <p>
            <span className="text-[var(--teal-deep)] font-medium">只存在你的浏览器。</span>
            我们不做账号系统，服务器也没有数据库，不会保存你的访谈、情景选择或报告。记录保存在浏览器
            localStorage 里，清理浏览器数据或换设备后会看不到。
          </p>
          <p>
            <span className="text-[var(--teal-deep)] font-medium">生成时会临时发送。</span>
            点“生成画像 / 报告 / 岗位建议”时，相关文字会发给模型服务用于这一次生成，处理完不保留；检索相似经历时，
            专业和少量画像摘要会发给搜索服务。
          </p>
          <p>所以可以放心写真实想法。写得越具体，结果越贴近你，而不是贴近一份标准答案。</p>
          <p>
            <span className="text-[var(--teal-deep)] font-medium">语音输入。</span>
            语音识别由浏览器自带的语音服务完成，录音可能发送给浏览器厂商（例如微软），我们不接收也不保存录音，只把识别出的文字填进输入框。
          </p>
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <Eyebrow>THREE QUESTIONS</Eyebrow>
            <h2 className="serif text-[24px] mt-1">三个问题不能混为一谈</h2>
          </div>
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          {[
            ["01", "我对什么感兴趣？", "哪些活动过程让我投入，而不是只看结果好不好。", "活动兴趣"],
            ["02", "我擅长什么、相信自己能做好什么？", "我有哪些能力证据，还有哪些需要验证。", "自我效能"],
            ["03", "我愿意长期接受什么？", "我能否接受这类工作的日常内容、压力、环境与路径。", "职业价值 · 行为倾向"],
          ].map(([n, q, d, tag]) => (
            <div key={n} className="card p-5">
              <span className="mono text-[10px] text-[var(--clay)]">{n}</span>
              <h3 className="serif text-[18px] mt-2 leading-snug">{q}</h3>
              <p className="text-[12px] text-[var(--muted)] mt-2 leading-relaxed">{d}</p>
              <div className="mt-3">
                <Pill>{tag}</Pill>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <Eyebrow>THEORY → OBSERVATION</Eyebrow>
        <h2 className="serif text-[24px] mt-1 mb-4">每种理论只负责一件事</h2>
        <div className="card overflow-x-auto">
          <table className="table-clean min-w-[720px]">
            <thead>
              <tr>
                <th className="w-[92px]">理论</th>
                <th>主要观察</th>
                <th>不负责什么</th>
              </tr>
            </thead>
            <tbody>
              {THEORY.map((t) => (
                <tr key={t.key}>
                  <td>
                    <div className="mono text-[10.5px] text-[var(--muted)]">{t.key}</div>
                    <div className="text-[12.5px] font-medium mt-0.5 whitespace-nowrap">{t.name}</div>
                  </td>
                  <td className="text-[12.5px] text-[var(--ink-2)]">{t.watch}</td>
                  <td className="text-[12.5px] text-[var(--muted)]">{t.not}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <Eyebrow>EVIDENCE MODEL</Eyebrow>
        <h2 className="serif text-[24px] mt-1 mb-2">证据状态不是能力等级</h2>
        <p className="text-[12.5px] text-[var(--muted)] max-w-[680px] mb-4">
          一个面向的分数，只表示“目前掌握的证据指向哪里”，不表示你“有多强”。状态用于提示结论的可靠程度。
        </p>
        <div className="card p-5">
          <div className="space-y-3">
            {STATUS.map(([label, desc, cls]) => (
              <div key={label} className="flex flex-wrap items-center gap-3">
                <span className={`${cls} w-[112px] justify-center`}>{label}</span>
                <span className="text-[12.5px] text-[var(--ink-2)]">{desc}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 pt-4 border-t border-[var(--line)] grid md:grid-cols-2 gap-4 text-[12px] text-[var(--muted)] leading-relaxed">
            <div>
              <span className="text-[var(--ink)]">画像更新流程：</span>
              LLM 识别候选证据 → 输出结构化结果 → 程序校验来源与字段 → 按规则合并 → 保留版本与变化原因。
            </div>
            <div>
              <span className="text-[var(--ink)]">撤回机制：</span>
              用户可以在证据库中把任何一条标为“这不像我”，画像立即重算，但历史记录不会被删除。
            </div>
          </div>
        </div>
      </section>

      <section>
        <Eyebrow>AGENT ARCHITECTURE</Eyebrow>
        <h2 className="serif text-[24px] mt-1 mb-4">不是“一个大模型加一段长提示词”</h2>
        <div className="card p-5 md:p-6">
          <div className="grid md:grid-cols-5 gap-2 items-stretch">
            {[
              ["交互层", "聊天 · 情景 · 选择 · 反馈", "teal"],
              ["流程编排", "节点、阶段与约束由程序控制", "ink"],
              ["Agent 能力", "访谈追问 · 证据提取 · 报告撰写", "clay"],
              ["证据与画像", "结构化证据库 · 版本 · 可撤回", "teal"],
              ["知识与任务库", "情景脚本 · 微型任务 · 岗位数据", "ink"],
            ].map(([t, d], i) => (
              <div key={t} className="rounded-[9px] border border-[var(--line)] bg-white/40 p-3 relative">
                <div className="mono text-[9.5px] text-[var(--muted)]">{String(i + 1).padStart(2, "0")}</div>
                <div className="text-[12.5px] font-medium mt-1">{t}</div>
                <div className="text-[10.5px] text-[var(--muted)] mt-1 leading-relaxed">{d}</div>
              </div>
            ))}
          </div>
          <p className="text-[11.5px] text-[var(--muted)] mt-4 leading-relaxed">
            只有“理解回答、生成追问、整理证据”交给 LLM；剧情推进、状态校验与画像持久化由确定性代码负责。未配置模型时，系统自动切换到内置规则 Agent，流程仍然完整。
          </p>
        </div>
      </section>

      <section>
        <Eyebrow>RISKS & MITIGATION</Eyebrow>
        <h2 className="serif text-[24px] mt-1 mb-4">已知缺陷，以及我们怎么处理</h2>
        <div className="card overflow-x-auto">
          <table className="table-clean min-w-[760px]">
            <thead>
              <tr>
                <th>风险</th>
                <th>处理方式</th>
                <th className="w-[86px]">状态</th>
              </tr>
            </thead>
            <tbody>
              {RISKS.map(([risk, fix, state]) => (
                <tr key={risk}>
                  <td className="text-[12.5px]">{risk}</td>
                  <td className="text-[12px] text-[var(--ink-2)]">{fix}</td>
                  <td>
                    <span className="pill pill-teal">{state}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-4">
        <div className="card p-6">
          <Eyebrow>VALIDATION PLAN</Eyebrow>
          <h2 className="serif text-[21px] mt-1 mb-3">下一步不是加更多剧情</h2>
          <ol className="space-y-3 text-[12.5px] text-[var(--ink-2)]">
            <li>
              <span className="text-[var(--ink)] font-medium">可用性测试：</span>
              5–10 名已学习本专业 1–2 年的学生，观察是否理解情景、追问是否自然、画像是否有证据感。
            </li>
            <li>
              <span className="text-[var(--ink)] font-medium">探索效果对比：</span>
              传统问卷 vs 情景互动，比较完成率、自我认知具体度、反思深度与继续探索意愿。
            </li>
            <li>
              <span className="text-[var(--ink)] font-medium">证据质量评估：</span>
              两名职业咨询评估者独立阅读原始对话与提取结果，检查是否过度推断、遗漏反证、混淆兴趣与能力。
            </li>
          </ol>
          <p className="text-[11px] text-[var(--muted)] mt-3">
            本项目定位为初步可用性与内容质量评估，不声称完成心理测量学意义上的效度验证。
          </p>
        </div>

        <div className="card p-6">
          <Eyebrow>IMPLEMENTATION</Eyebrow>
          <h2 className="serif text-[21px] mt-1 mb-3">原型如何上线</h2>
          <div className="space-y-3 text-[12.5px] text-[var(--ink-2)]">
            <p>
              <span className="text-[var(--ink)] font-medium">前端：</span>
              Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS v4，全站响应式，可直接部署到 Vercel。
            </p>
            <p>
              <span className="text-[var(--ink)] font-medium">Agent：</span>
              Vercel AI SDK 7，支持任意 OpenAI 兼容模型（DeepSeek / Qwen / GPT 等），通过环境变量切换；无 Key 时使用确定性规则引擎。
            </p>
            <p>
              <span className="text-[var(--ink)] font-medium">数据：</span>
              原型使用 localStorage 保存探索进度，不收集账号与设备信息；岗位线索来自牛客、智联、猎聘的公开列表页，以及进入岗位页时按画像进行的现场检索，只保留标题、公司、城市、薪资与链接，不包含 HR 联系方式；匹配页下方的样例岗位仅用于演示粗排。
            </p>
            <p>
              <span className="text-[var(--ink)] font-medium">升级路径：</span>
              接入 Postgres（画像版本与证据）、实时招聘数据、多人协作评估，即可从原型走向小规模试点。
            </p>
          </div>
          <div className="flex gap-2 mt-4">
            <LinkBtn href="/" size="sm" variant="ghost">
              回到工作台
            </LinkBtn>
            <LinkBtn href="/explore" size="sm">
              直接体验情景
            </LinkBtn>
          </div>
        </div>
      </section>

      <p className="text-[11px] text-[var(--muted)] max-w-[780px]">
        本页内容与《职途智选》初步设计方案一致：情景选择只是线索，画像结论必须可追溯到证据，职业推荐以探索优先级呈现。
        <Link href="/report" className="ml-1 underline underline-offset-4 hover:text-[var(--teal-deep)]">
          查看报告如何表达不确定性 →
        </Link>
      </p>
    </div>
  );
}
