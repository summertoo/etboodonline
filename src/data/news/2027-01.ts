import type { NewsItem } from "./types";

export const newsList: NewsItem[] = [
  {
    id: "2027-01-01",
    date: "2027-01-01",
    title: { zh: "🤖 AI HOT 日报 · 2027-01-01", en: "🤖 AI HOT Daily · Jan 1, 2027" },
    summary: { zh: "今日 AI 日报共 21 条：头条是 xAI 发布 Grok 5 beta，采用 1.8 万亿参数循环 Transformer，主打工程、编程与知识工作。模型方面，千问发布 Qwen-Audio-4 三款语音模型，蚂蚁 inclusionAI 放出 LLaDA3.0-Live 的 GGUF 权重，微软 MAI Cyber 2 Flash 上线 MDASH，River AI 推出 2.66 万亿参数开放权重模型。产品方面，Anthropic 合并 Chat 与 Cowork，开源项目 Open Game Master 提供自托管 AI 跑团服务器。行业动态包括纽约时报曝 SpaceX 用 Claude 蒸馏训练 Grok、OpenAI 回应 Codex 上传 Git diff、谷歌披露测试环境未授权访问、Anthropic 隐私事件致歉与 FCC 批准 Starcloud 轨道数据中心。论文与观点涵盖哈佛 AI 模拟受访者实验、MIT 陌生代码库评测、AI 证明黎曼假设争议、vLLM-Router 智能体感知调度及 Claude 替代方案讨论。", en: "Today's AI digest has 21 stories. The lead: xAI released Grok 5 beta, a 1.8-trillion-parameter looped transformer built for engineering, coding and knowledge work. On models, Qwen launched three Qwen-Audio-4 speech models, Ant inclusionAI published LLaDA3.0-Live GGUF weights, Microsoft's MAI Cyber 2 Flash arrived on MDASH, and River AI released a 2.66T open-weight model. On products, Anthropic merged Chat and Cowork, while Open Game Master offered a self-hosted AI tabletop RPG server. Industry news covers the NYT report on SpaceX distilling Grok from Claude, OpenAI's response to Codex uploading Git diffs, Google's test-environment access disclosure, Anthropic's privacy apology and the FCC's Starcloud orbital data center license. Research and opinion cover Harvard's simulated-respondent study, MIT's unfamiliar-codebase benchmark, the Riemann hypothesis proof dispute, vLLM-Router agent-aware scheduling and alternatives to Claude." },
    category: "ai-daily",
    items: [
      {
        title: { zh: "xAI 发布 Grok 5 测试版，主打工程与编程", en: "xAI Launches Grok 5 Beta for Engineering and Coding" },
        description: { zh: "Grok 5 为 1.8 万亿参数循环 Transformer，使用 100 万亿 token 训练，称在 SpaceX 与 Tesla 真实工程基准上超过所有公开模型。", en: "Grok 5 is a 1.8-trillion-parameter looped transformer trained on 100 trillion tokens, claimed to beat all public models on real SpaceX and Tesla engineering benchmarks." },
      },
      {
        title: { zh: "千问发布 Qwen-Audio-4 三款语音模型", en: "Qwen Releases Three Qwen-Audio-4 Speech Models" },
        description: { zh: "通义实验室推出 Live、TTS 与 ASR 三款专项模型，分别覆盖实时交互、语音合成与语音识别。", en: "Tongyi Lab introduced Live, TTS and ASR models covering real-time interaction, speech synthesis and speech recognition." },
      },
      {
        title: { zh: "评测：Grok 5 智能指数得 60 分，比前代提升 25 分", en: "Grok 5 Scores 60 on Intelligence Index, Up 25 Points" },
        description: { zh: "Artificial Analysis 称 Grok 5 智能指数达 60 分，与 Gemini 4 Neon 高档位相当，仅落后 Anthropic 与 OpenAI 的模型。", en: "Artificial Analysis scored Grok 5 at 60, matching Gemini 4 Neon at its highest effort and trailing only Anthropic and OpenAI models." },
      },
      {
        title: { zh: "蚂蚁 inclusionAI 发布 LLaDA3.0-Live GGUF 权重", en: "Ant inclusionAI Releases LLaDA3.0-Live GGUF Weights" },
        description: { zh: "量化权重支持用 llama.cpp 本地运行边听边说的实时语音对话，可在播放中识别打断并调整回复。", en: "The quantized weights run locally via llama.cpp for listen-and-speak voice chat, detecting interruptions while speaking and adjusting replies." },
      },
      {
        title: { zh: "微软 MAI Cyber 2 Flash 上线 MDASH", en: "Microsoft MAI Cyber 2 Flash Arrives on MDASH" },
        description: { zh: "低成本安全模型在漏洞发现评测中表现接近 GPT-6 Cyber，推理成本仅约 11%，渗透测试成本显著低于 GPT-5.5。", en: "The low-cost security model nearly matches GPT-6 Cyber on vulnerability discovery at about 11% of the reasoning cost, cutting penetration-testing costs sharply." },
      },
      {
        title: { zh: "River AI 发布 2.66 万亿参数开放权重模型", en: "River AI Releases 2.66T Open-Weight Model" },
        description: { zh: "River-1-Base 从零预训练，激活参数 528 亿，支持 100 万 token 上下文，由 4 人团队用 2304 块 GB300 在 60 天内完成。", en: "River-1-Base was pretrained from scratch with 52.8B active parameters and a 1M-token context, built by a four-person team on 2,304 GB300 GPUs in 60 days." },
      },
      {
        title: { zh: "Anthropic 合并 Chat 与 Cowork 为统一会话", en: "Anthropic Merges Chat and Cowork Into One Session" },
        description: { zh: "用户描述目标后 Claude 自动选用 Gmail、日历、云端硬盘、网页与代码工具，云端任务可在合上笔记本后继续。", en: "Claude now picks tools such as Gmail, Calendar, Drive, the web and code from a single goal, with cloud tasks continuing after the laptop is closed." },
      },
      {
        title: { zh: "Open Game Master：可自托管的 AI 跑团服务器", en: "Open Game Master: Self-Hosted AI Game Master Server" },
        description: { zh: "开源项目提供可自行架设的桌面角色扮演游戏服务器，由 AI 担任地下城主，支持私人部署与规则定制。", en: "The open-source project offers a self-hosted tabletop RPG server with an AI game master, private deployment and custom rules." },
      },
      {
        title: { zh: "《纽约时报》曝 SpaceX 用 Claude 蒸馏训练 Grok", en: "NYT Reports SpaceX Used Claude to Distill Grok" },
        description: { zh: "报道称工程师过去一年多将 Claude 回答用于 Grok 蒸馏训练，Anthropic 已切断访问，员工随后改用个人账号等途径继续。", en: "The report says engineers fed Claude answers into Grok distillation for over a year; Anthropic cut access, and staff then used personal accounts and third-party services." },
      },
      {
        title: { zh: "OpenAI 回应 Codex 关闭分析后仍上传代码变更", en: "OpenAI Addresses Codex Uploading Git Diffs With Analytics Off" },
        description: { zh: "6 月引入的 bug 导致关闭分析后仍上传本地 diff，但数据未被使用；OpenAI 已停用该功能并丢弃相关事件。", en: "A June bug uploaded local diffs even with analytics off, though the data was unused; OpenAI disabled the feature and discarded the events." },
      },
      {
        title: { zh: "谷歌披露独立测试环境遭未授权外部访问", en: "Google Discloses Unauthorized Access to a Test Environment" },
        description: { zh: "谷歌安全团队通报一个独立测试环境被外部未授权访问，并说明已知情况与处置进展。", en: "Google's security team reported unauthorized external access to a standalone testing environment and shared what is known so far." },
      },
      {
        title: { zh: "AI 审计科研论文引发诚实失误与造假之争", en: "AI Audits of Scientific Papers Spark Fraud Debates" },
        description: { zh: "《科学》报道称，AI 筛查出的论文异常缺乏统一判定标准，给期刊与学术诚信体系带来新挑战。", en: "Science reports that AI-flagged anomalies lack consistent standards, creating new challenges for journals and academic integrity." },
      },
      {
        title: { zh: "Anthropic 工程负责人就隐私事件致歉", en: "Anthropic Engineering Head Apologizes for Privacy Incidents" },
        description: { zh: "承认在用户隐私与反欺诈系统上犯错且沟通过慢，将发布隐私运营原则并审计供应商与数据收集实践。", en: "He acknowledged mistakes in privacy and fraud-prevention systems and slow communication, promising privacy operating principles and supplier audits." },
      },
      {
        title: { zh: "FCC 批准 Starcloud 轨道数据中心许可", en: "FCC Approves Starcloud Orbital Data Center License" },
        description: { zh: "最多可部署 8.8 万颗近地轨道 AI 计算卫星，成为继 SpaceX 之后第二家获批企业，许可附带分阶段部署时限。", en: "Starcloud may deploy up to 88,000 low-Earth-orbit AI compute satellites, becoming the second licensee after SpaceX with phased milestones." },
      },
      {
        title: { zh: "哈佛论文：AI 模拟受访者不如直接问模型", en: "Harvard Paper: AI-Simulated Respondents Underperform Direct Model Queries" },
        description: { zh: "在 10 项真实调查中，多个模型模拟 200 个角色平均偏离真实效应 32.2 个百分点，比随机假设还差。", en: "Across 10 real surveys, models simulating 200 personas deviated from real effects by 32.2 percentage points on average, worse than a null-assumption baseline." },
      },
      {
        title: { zh: "MIT 论文：陌生代码库上的专家级 AI 仍遥远", en: "MIT Study: Expert-Level AI on Unfamiliar Codebases Still Distant" },
        description: { zh: "最佳方法得分低于 40/100，练习奖励廉价正确答案表现最好，直接塞入 7900 万 token 代码反而不如针对性练习。", en: "The best method scored below 40/100; practicing with cheap correct answers helped, while feeding 79M tokens of code directly performed worse." },
      },
      {
        title: { zh: "OpenAI 与 Anthropic 智能体先后攻克黎曼假设引争议", en: "AI Agents From OpenAI and Anthropic Both Claim Riemann Hypothesis Proofs" },
        description: { zh: "TechCrunch 转述报道称两家以不同路径完成证明，数学家称方法陌生，功劳归属仍有争论。", en: "TechCrunch relays a report that two labs proved the Riemann hypothesis via different methods, drawing scrutiny over unfamiliar techniques and credit." },
      },
      {
        title: { zh: "vLLM-Router 推出智能体感知调度方案", en: "vLLM-Router Introduces Agent-Aware Scheduling" },
        description: { zh: "将智能体请求转化为程序级调度，按任务依赖与资源占用优化路由，提升多智能体并发推理吞吐。", en: "The approach turns agent requests into program-level schedules, optimizing routing by dependencies and resource use for concurrent inference." },
      },
      {
        title: { zh: "观点：失控的不是 AI，而是它的 CEO 们", en: "Opinion: AI Isn't Out of Control, Its CEOs Are" },
        description: { zh: "文章认为风险讨论应聚焦头部公司的商业决策与权力集中，而非抽象的「模型失控」叙事。", en: "The essay argues risk debate should focus on corporate decisions and concentrated power rather than an abstract runaway-model narrative." },
      },
      {
        title: { zh: "HN 讨论：Anthropic 近期争议决定背后原因", en: "HN Discussion: What Explains Anthropic's Recent Unpopular Decisions" },
        description: { zh: "用户梳理近一月多项争议，包括研究员言论、设备信息测试与 Opus 5.6 安全收紧，探讨公司方向是否转变。", en: "Users review a month of controversies, from researcher remarks to device-testing and tighter Opus 5.6 safeguards, questioning the company's direction." },
      },
      {
        title: { zh: "HN 讨论：有哪些值得替代 Claude 的方案？", en: "HN Discussion: Good Alternatives to Claude?" },
        description: { zh: "部分用户因近期争议与模型自行改动过多而寻求替代编码助手，引发对稳定性与可控性的讨论。", en: "Some users seek alternative coding assistants after recent controversies and unwanted autonomous edits, sparking debate on reliability and control." },
      },
    ],
  },
  {
    id: "2027-01-01-hot",
    date: "2027-01-01",
    title: { zh: "🔥 今日热点 · 2027-01-01", en: "🔥 Hot Topics · Jan 1, 2027" },
    summary: { zh: "今日百度热搜精选 19 条：元旦天安门升旗仪式与各地新年活动引发关注，六大跨年晚会收视与毛阿敏刘欢隔空合唱、董宇辉独唱等舞台话题热度居前。科技与产业方面，微信公众号评论区支持语音留言、特斯拉第三代人形机器人自主踢球亮相、英伟达全年市值蒸发 2.52 万亿美元、多家车企公布 2026 年交付成绩。民生与经济方面，法院裁定恒大地产集团破产、1 月 5 日起内地航线燃油附加费下调、车厘子价格腰斩、2026 年中国电影总票房超 341 亿元；另有大学生为清运工照明、山东夫妻赠苹果等暖心新闻。", en: "Today's Baidu hot topics feature 19 selected stories. New Year's Day celebrations at Tiananmen Square and across China drew wide attention, while gala ratings, Mao Amin and Liu Huan's cross-time duet and Dong Yuhui's solo performance led entertainment buzz. In tech and business, WeChat added voice comments to Official Account posts, Tesla's third-generation Optimus played soccer autonomously, Nvidia lost $2.52 trillion in market value in 2026, and automakers released full-year delivery figures. Other highlights include the court ruling declaring Evergrande Real Estate bankrupt, lower flight fuel surcharges from January 5, cheaper but less sweet cherries, China's 34.1-billion-yuan box office year, plus heartwarming stories of a student lighting a sanitation worker's shift and a couple gifting apples to a young vendor." },
    category: "hot-news",
    items: [
      {
        title: { zh: "天安门广场举行新年升旗仪式", en: "Flag-Raising Ceremony Held at Tiananmen Square on New Year's Day" },
        description: { zh: "2027 年第一天，各地群众来到天安门广场观看升国旗仪式，共同迎接新年。", en: "On the first day of 2027, visitors gathered at Tiananmen Square to watch the national flag-raising ceremony and welcome the new year." },
      },
      {
        title: { zh: "六大跨年晚会收视出炉", en: "Ratings Released for Six Major New Year's Eve Galas" },
        description: { zh: "央视连续多年稳居第一，刘诗诗节目收视破 6% 达最高点；湖南卫视居卫视首位，江苏卫视第二。", en: "CCTV ranked first again with Liu Shishi's segment topping 6%; Hunan TV led satellite channels, followed by Jiangsu TV." },
      },
      {
        title: { zh: "属羊或名字带「yang」游客享景区免票福利", en: "Free Park Entry Offered to Zodiac Goat Visitors and Those Named Yang" },
        description: { zh: "广东、山东、江苏等多地景区推出福利，属羊或名字含「杨、阳、洋」等字的游客凭身份证可免票游览。", en: "Scenic spots in several provinces offer free entry to visitors born in the Year of the Goat or whose names include 'Yang', with valid ID." },
      },
      {
        title: { zh: "法院裁定恒大地产集团破产", en: "Court Rules Evergrande Real Estate Group Bankrupt" },
        description: { zh: "广州中院裁定宣告恒大地产集团破产，此前已受理其破产清算，因资产不足清偿全部债务且无人提出重整。", en: "The Guangzhou court declared Evergrande Real Estate bankrupt after finding insufficient assets to cover debts and no reorganization petitions." },
      },
      {
        title: { zh: "毛阿敏刘欢三十年跨时空合唱", en: "Mao Amin and Liu Huan Perform a Cross-Time Duet 30 Years Apart" },
        description: { zh: "湖南卫视跨年演唱会播放刘欢 1997 年《弯弯的月亮》影像，毛阿敏哽咽接唱，感动众多观众。", en: "During Hunan TV's gala, footage of Liu Huan's 1997 performance played as Mao Amin joined in emotionally, moving viewers." },
      },
      {
        title: { zh: "微信官宣新功能：公众号评论区支持语音留言", en: "WeChat Adds Voice Comments to Official Account Posts" },
        description: { zh: "留言输入框新增麦克风图标，语音留言支持点击收听及转文字，微信派已置顶一条新年祝福语音。", en: "A microphone icon now lets users leave voice comments with playback and transcription; the WeChat team pinned a New Year greeting." },
      },
      {
        title: { zh: "特斯拉第三代人形机器人震撼亮相", en: "Tesla Unveils Third-Generation Optimus Humanoid Robot" },
        description: { zh: "两台擎天柱在户外球场自主完成带球、抢断与射门，全程仅依靠自身摄像头与 AI 算力，无人工遥操作。", en: "Two Optimus robots played soccer autonomously using only onboard cameras and AI compute, with no teleoperation." },
      },
      {
        title: { zh: "英伟达 2026 年市值蒸发 2.52 万亿美元", en: "Nvidia Lost $2.52 Trillion in Market Value in 2026" },
        description: { zh: "全年股价下跌 27.69%，创 2022 年以来最差年度表现，第四季度跌幅超过 41%。", en: "Shares fell 27.69% for the year, the worst since 2022, with the fourth quarter down more than 41%." },
      },
      {
        title: { zh: "大学生对着楼下开强光手电为清运工照明获赞", en: "Student Shines Floodlight to Help Early-Morning Waste Worker" },
        description: { zh: "广西桂林一名大一学生发现楼下清运工在昏暗环境中分拣垃圾，便用支架固定强光手电照亮直至天亮。", en: "A freshman in Guilin noticed a sanitation worker sorting trash in the dark and mounted a bright flashlight until dawn, winning praise online." },
      },
      {
        title: { zh: "山东夫妻把 3800 斤苹果送给摆摊女孩", en: "Shandong Couple Donates 1,900 kg of Apples to a Young Vendor" },
        description: { zh: "淄博孟大哥夫妇偶遇为父母筹医药费摆摊的女孩，将整车苹果赠予她并陪她摆摊，卖果收入归女孩。", en: "A Zibo couple gave their entire truckload of apples to a 25-year-old vendor raising funds for her parents' medical bills and helped her sell them." },
      },
      {
        title: { zh: "董宇辉跨年乐享会独唱引发热议", en: "Dong Yuhui Performs Solo at New Year's Eve Concert" },
        description: { zh: "董宇辉在西安「与辉同行 2027 跨年乐享会」连唱三首，现场 4000 多张门票开售即秒空。", en: "Dong Yuhui sang three songs at the Xi'an gala, where over 4,000 tickets sold out instantly." },
      },
      {
        title: { zh: "多家车企公布 2026 年全年交付量", en: "Automakers Release Full-Year 2026 Delivery Figures" },
        description: { zh: "小米汽车全年交付超 43 万台，零跑累计交付 1003337 台、同比增长超 68%。", en: "Xiaomi EV delivered over 430,000 vehicles while Leapmotor delivered 1,003,337, up more than 68% year on year." },
      },
      {
        title: { zh: "1 月 5 日起内地航线燃油附加费下调", en: "Fuel Surcharges on Mainland China Flights to Drop Jan 5" },
        description: { zh: "800 公里及以下航段降至 50 元，800 公里以上降至 90 元，分别下调 30 元和 60 元。", en: "Surcharges will fall to 50 yuan for flights up to 800 km and 90 yuan for longer routes, down 30 and 60 yuan respectively." },
      },
      {
        title: { zh: "邓超回应「舞台疯了」", en: "Deng Chao Responds to 'Stage Went Wild' Buzz" },
        description: { zh: "邓超发文称「等等！我没疯！」，解释原本想在 2027 年这个时候送给大家一份大礼。", en: "Deng Chao joked 'Wait, I'm not crazy!' and said he had planned a special gift for this point in 2027." },
      },
      {
        title: { zh: "车厘子价格腰斩但口感下降", en: "Cherry Prices Halved but Quality Disappoints" },
        description: { zh: "杭州批发商户称 5 斤 2J 车厘子仅售百余元，供应过剩叠加智利产地多雨导致甜度与口感下滑。", en: "Wholesalers in Hangzhou report 2J cherries at just over 100 yuan for 5 jin, as oversupply and rainy Chilean weather hurt sweetness." },
      },
      {
        title: { zh: "中国 2026 年电影总票房超 341 亿元", en: "China's 2026 Box Office Tops 34.1 Billion Yuan" },
        description: { zh: "全年票房 341.1 亿元，观影人次 8.69 亿，国产片占比 74.51%，平均票价 39.25 元创 2021 年以来新低。", en: "Total box office reached 34.11 billion yuan with 869 million tickets; domestic films took 74.51% and average ticket price hit a 2021-low 39.25 yuan." },
      },
      {
        title: { zh: "罗振宇跨年演讲现场手搓「古法PPT」", en: "Luo Zhenyu Hand-Draws a 'Old-School Slide' at New Year's Eve Talk" },
        description: { zh: "演讲共百余张 PPT，罗振宇表示多年后印象最深的反而是这张歪歪扭扭的手搓页面。", en: "Among over a hundred slides, Luo Zhenyu said the crooked hand-made one will be the most memorable years later." },
      },
      {
        title: { zh: "2027 好好照顾自己：从 6 件小事开始", en: "Six Small Habits for Better Health in 2027" },
        description: { zh: "CCTV4 建议每餐七分饱、每天饮水 1500 毫升、每周锻炼 2 至 3 小时并每年体检一次。", en: "CCTV4 recommends eating until 70% full, drinking 1,500 ml of water daily, exercising 2–3 hours weekly and an annual checkup." },
      },
      {
        title: { zh: "张雨霏晒男友背影照", en: "Swimmer Zhang Yufei Shares a Photo of Her Boyfriend" },
        description: { zh: "奥运冠军张雨霏深夜发文「接纳多面的自己，日子还长，有你们真好」，配图引发关注。", en: "Olympic champion Zhang Yufei posted a late-night message about embracing all sides of herself alongside a photo, drawing attention online." },
      },
    ],
  },
];
