import type { NewsItem } from "./types";

export const newsList: NewsItem[] = [
  {
    id: "2026-12-01",
    date: "2026-12-01",
    title: {
      zh: "🤖 AI HOT 日报 · 2026-12-01",
      en: "🤖 AI HOT Daily · Dec 1, 2026",
    },
    summary: {
      zh: "今日 AI 日报涵盖 14 条要闻：字节 Seed Audio 1.5、Mistral Clipstral、Ai2 Olmicro 等模型发布，Claude projects 与 GitHub Copilot code review 的产品更新；Cursor 更名 Grok Build、Apple 新闻合作与 NVIDIA 合规计划等行业动态；METR 研究评测、Dario Amodei 的五项前沿 AI 立法原则、OpenAI 超级智能控制原则，以及 Antigravity、Recraft 与 Agent Swarm 的实践观点。",
      en: "Today's AI digest covers 14 stories: model releases including ByteDance Seed Audio 1.5, Mistral Clipstral and Ai2 Olmicro; product updates to Claude projects and GitHub Copilot code review; industry news on Cursor's rename to Grok Build, Apple's publisher deals and NVIDIA compliance; plus METR's research-uplift pilot, Dario Amodei's five frontier AI legislative principles, OpenAI's superintelligence control principles and practical takes on Antigravity, Recraft and Agent Swarm.",
    },
    category: "ai-daily",
    items: [
      {
        title: { zh: "字节 Seed 发布 Seed Audio 1.5，支持视频参考、音频分轨与 6 分钟长生成", en: "ByteDance Seed Releases Seed Audio 1.5 With Video Reference and Six-Minute Generation" },
        description: { zh: "字节 Seed 发布音频生成模型 Seed Audio 1.5，新增视频参考与 30 多种语种视频翻配，支持人声、音效、环境声分轨输出，单次生成时长提升至 6 分钟，已上线即梦、剪映，API 将登陆火山引擎。", en: "ByteDance Seed released Seed Audio 1.5, adding video reference and dubbing for over 30 languages. It supports separate stems for vocals, sound effects and ambience, with generation up to six minutes; it is live in Jimeng and CapCut, with an API coming to Volcano Engine." },
      },
      {
        title: { zh: "Mistral 发布开源多模态嵌入模型 Mistral Multimodal Embed（Clipstral）", en: "Mistral Open-Sources Multimodal Embed Model Clipstral" },
        description: { zh: "Mistral 开源 12.4 亿参数多模态嵌入模型 Mistral Multimodal Embed（Clipstral），将图像、视频与多语种文本映射到同一向量空间，在 40 亿参数以内的开放模型中图像与视频检索表现最强。", en: "Mistral open-sourced Mistral Multimodal Embed (Clipstral), a 1.24B-parameter model mapping images, video and multilingual text into one vector space. It leads open models under 4B parameters on image and video retrieval." },
      },
      {
        title: { zh: "Ai2 发布全开源混合架构小模型套件 Olmicro，含 275M 至 2.7B 五个尺寸", en: "Ai2 Releases Olmicro, a Fully Open Hybrid Small-Model Family" },
        description: { zh: "Ai2 发布全开源小模型套件 Olmicro，共五个尺寸、参数量 2.75 亿至 27 亿，采用 80% Gated DeltaNet 循环层与 20% 全注意力混合架构，支持 64K 上下文，长上下文内存占用显著低于同等全注意力模型。", en: "Ai2 released Olmicro, five fully open models from 275M to 2.7B parameters. The hybrid architecture uses 80% Gated DeltaNet recurrent layers and 20% full attention, supports 64K context and uses far less memory than comparable all-attention models." },
      },
      {
        title: { zh: "Claude projects 在 Team 和 Enterprise 套餐开启 beta", en: "Claude Projects Enter Beta for Team and Enterprise Plans" },
        description: { zh: "Anthropic 将重新设计的 Claude projects 以 beta 形式开放给 Team 与 Enterprise 用户。每个项目设协调主对话，可把请求拆分到独立线程并行处理，云端线程在关机后仍可借助项目记忆继续工作；旧项目更名为 classic projects。", en: "Anthropic opened a redesigned Claude projects beta to Team and Enterprise plans. Each project has a coordinator chat that splits work into parallel threads; cloud threads keep running with project memory after the laptop is closed. Older projects are now called classic projects." },
      },
      {
        title: { zh: "GitHub Copilot code review 重建 Lite 与 Balanced 档位并推出新 Max 档", en: "GitHub Copilot Code Review Adds Max Tier and Rebuilds Lite and Balanced" },
        description: { zh: "GitHub 用多个互补的审查智能体重建 Copilot code review 的 Lite 与 Balanced 档位，并新增面向高风险代码合并请求的 Max 档，以更全面发现潜在问题。", en: "GitHub rebuilt Copilot code review's Lite and Balanced tiers with multiple complementary review agents and added a Max tier for high-risk pull requests to catch more issues." },
      },
      {
        title: { zh: "Cursor 桌面端更名为 Grok Build，品牌统一但保留 Cursor 标志", en: "Cursor Desktop Renamed Grok Build in Brand Unification" },
        description: { zh: "Cursor 宣布统一品牌为 Grok Build，桌面应用更名，终端由 Grok Build TUI 运行 Cursor 的智能体框架，同时保留 Cursor 标志，IDE、云端智能体与第三方模型不受影响。", en: "Cursor unified its branding under Grok Build: the desktop app was renamed and the terminal runs Cursor's agent harness through Grok Build TUI. The Cursor logo stays, and the IDE, cloud agents and third-party models are unchanged." },
      },
      {
        title: { zh: "Apple 与多家新闻机构合作扩展 Siri AI 回答中的新闻内容", en: "Apple Expands News Content in Siri AI Answers Through Publisher Deals" },
        description: { zh: "Apple 与美联社、BBC、CNN、《卫报》、《华盛顿邮报》等新闻机构达成商业合作，把历史与实时报道整合进 Siri AI 的通用知识回答，并附上引用来源，后续还将扩展到本地化内容。", en: "Apple signed commercial deals with AP, BBC, CNN, The Guardian, The Washington Post and others to bring archival and live reporting into Siri AI answers, with links to cited sources and more local content planned." },
      },
      {
        title: { zh: "NVIDIA 扩大国家安全与出口管制合规计划", en: "NVIDIA Expands National Security and Export-Control Compliance Program" },
        description: { zh: "NVIDIA 宣布扩大国家安全与出口管制合规计划，加强对芯片销售、部署和访问环节的全球监管。", en: "NVIDIA expanded its national security and export-control compliance program, tightening global oversight of chip sales, deployment and access." },
      },
      {
        title: { zh: "METR 试点测量固定研究任务上的 AI 提升：Fable 5 较 Opus 4.6 达约 2 倍改善", en: "METR Pilot: Fable 5 Delivers About Twice the Uplift of Opus 4.6" },
        description: { zh: "METR 试点测量 AI 研究员的实际提升：17 名开发者随机使用 Fable 5 或 Opus 4.6，在 8 小时人机协作中优化微调脚本运行速度，Fable 5 组改善幅度约为 Opus 4.6 的两倍。", en: "METR piloted a way to measure AI research uplift: 17 developers randomly used Fable 5 or Opus 4.6 in an eight-hour task to speed up a fine-tuning script, and the Fable 5 group improved about twice as much." },
      },
      {
        title: { zh: "Dario Amodei 提出五项前沿 AI 立法原则并披露 Anthropic 自愿安全行动", en: "Dario Amodei Proposes Five Frontier AI Legislative Principles" },
        description: { zh: "Dario Amodei 提出五项前沿 AI 立法原则，包括风险评估、政府测试与审计、嵌入评估员、防止完全 RSI 的速度限制和能力门槛限速；并披露 Anthropic 已推迟不达标模型发布、为预训练设置至少六周延迟及 14 天 RSI 等待期等自愿措施。", en: "Dario Amodei proposed five principles for frontier AI legislation: risk assessments, government testing and audits, embedded evaluators, speed limits against full RSI and capability-threshold limits. He also detailed Anthropic's voluntary steps, including delaying a model release, a six-week pretraining buffer and a 14-day RSI waiting period." },
      },
      {
        title: { zh: "OpenAI 提出超级智能控制原则：人必须掌握未来", en: "OpenAI Sets Principles for Keeping Humans in Control of Superintelligence" },
        description: { zh: "OpenAI 发文主张 AI 应最大化人类赋能、确保人类掌控未来，并提出两条原则：为超级智能相对人类的水平设可演进上限，以及跨越能力阈值前先证明防护措施充分。OpenAI 认为 perplexity 等指标是阈值标准的基础，并将公开进展。", en: "OpenAI argued that AI must maximize human agency and keep humans in control, proposing an evolvable ceiling on superintelligence relative to human intelligence and proof of safeguards before crossing capability thresholds. It said perplexity-based evaluations are the most promising basis and will be published." },
      },
      {
        title: { zh: "Google Antigravity 负责人 Varun Mohan 谈智能体如何重塑软件工程", en: "Google's Antigravity Lead on How Agents Reshape Software Engineering" },
        description: { zh: "Google 博客专访 Antigravity 负责人 Varun Mohan，介绍团队推出的 Gemini 4 Neon、Hydrogen、Carbon，以及 Orchestrator、/swarm、Remote Agents 等智能体功能如何重塑软件工程流程。", en: "Google interviewed Antigravity lead Varun Mohan on how Gemini 4 Neon, Hydrogen, Carbon and agent features such as Orchestrator, /swarm and Remote Agents are reshaping software engineering." },
      },
      {
        title: { zh: "Recraft 插件接入 ChatGPT 实测：SVG 文件、样式与编辑用法指南", en: "Recraft Plugin Comes to ChatGPT for SVG Creation and Editing" },
        description: { zh: "快讯：Recraft 插件已可接入 ChatGPT，实测介绍 SVG 文件的生成、样式调整与编辑用法。", en: "Brief: The Recraft plugin now works inside ChatGPT, with a hands-on guide to generating, styling and editing SVG files." },
      },
      {
        title: { zh: "Philipp Schmid 解析 Agent Swarm 的四个核心组件与 /swarm 实践用法", en: "Philipp Schmid Explains Agent Swarm's Four Core Components" },
        description: { zh: "快讯：Google DeepMind 的 Philipp Schmid 拆解 Agent Swarm 的四大核心组件，并分享 /swarm 的实际使用方法。", en: "Brief: Google DeepMind's Philipp Schmid breaks down the four core components of Agent Swarm and shares practical tips for using /swarm." },
      },
    ],
  },
  {
    id: "2026-12-01-hot",
    date: "2026-12-01",
    title: {
      zh: "🔥 今日热点 · 2026-12-01",
      en: "🔥 Hot Topics · Dec 1, 2026",
    },
    summary: {
      zh: "今日百度热搜聚焦金正恩启程访华、大学生回炉读技校、无人驾驶加速落地与运-20 珠海航展亮相；民生方面关注一老一小服务缺口、大回暖天气、网络辟谣与河南惠民供水工程；国际与财经话题包括美日军费分担谈判、海湾主权基金加码中国、国企改革与反兴奋剂检测数据，文体娱乐则有中国航展飞行表演、GTA6 更新与艺人健康话题。",
      en: "Today's Baidu trending list features Kim Jong Un's departure for China, graduates enrolling in technical schools, self-driving technology entering daily life and the Y-20 at the Zhuhai airshow. Public-interest topics include childcare and elderly care shortages, a warm weather spell, online anti-rumor classes and a stalled water project in Henan. International and business stories cover US-Japan cost-sharing talks, Gulf sovereign funds investing more in China, SOE reform and anti-doping figures, while culture and sports bring airshow performances, a GTA 6 update and a singer's health disclosure.",
    },
    category: "hot-news",
    items: [
      {
        title: { zh: "金正恩乘专列离开平壤 启程访问中国", en: "Kim Jong Un Leaves Pyongyang by Train for China Visit" },
        description: { zh: "朝鲜劳动党总书记、国务委员长金正恩乘专列离开平壤，启程对中国进行国事访问。", en: "Kim Jong Un, general secretary of the Workers' Party of Korea, left Pyongyang by train for a state visit to China." },
      },
      {
        title: { zh: "大学生扎堆回炉读技校", en: "College Graduates Enroll in Technical Schools in Growing Numbers" },
        description: { zh: "今年秋季多地大学生扎堆回炉读技校，格力技工学校报名超 8000 人，山东化工技师学院已招收大学生 1424 人。专家认为高校专业设置滞后于市场需求，回炉是为补齐实操技能短板。", en: "This autumn, many college graduates in China are enrolling in technical schools: GREE's technical school has over 8,000 applicants and Shandong Chemical Technician College has enrolled 1,424 graduates. Experts say curricula lag market demand and hands-on skills are the draw." },
      },
      {
        title: { zh: "无人驾驶加速驶向现实生活", en: "Self-Driving Technology Moves Faster Into Daily Life" },
        description: { zh: "无人驾驶从「能跑」走向「好用」，不仅改变驾驶座，也把交通运输从劳动密集型行业推向技术密集型行业。", en: "Self-driving is moving from merely functional to genuinely useful, reshaping not only the driver's seat but also pushing transport from labor-intensive toward technology-intensive." },
      },
      {
        title: { zh: "「鲲鹏」之大 一屏装不下", en: "Y-20 'Kunpeng' Too Big for One Screen" },
        description: { zh: "运-20 代号「鲲鹏」近日抵达珠海，庞大体型在手机屏幕上难以完整呈现，展现中国大型运输机风采。", en: "The Y-20 transport, codenamed Kunpeng, arrived in Zhuhai. Its huge size cannot fit in a single phone screen, showing off China's large transport aircraft." },
      },
      {
        title: { zh: "排队到2027年！这一行业非常缺人", en: "Childcare and Elderly Care Sector Faces Long Waiting Lists" },
        description: { zh: "四部门出台《「一老一小」服务体系建设实施方案》，深圳探索「老幼共托」等新模式，南山区一社区老幼共托园开园即满员，相关服务排队已排到 2027 年，行业人才缺口明显。", en: "Four ministries issued a plan for childcare and elderly care services. Shenzhen is piloting combined care centers, one of which filled up immediately on opening; demand is booked into 2027 and the sector faces a clear talent gap." },
      },
      {
        title: { zh: "那英自曝曾被带状疱疹折磨难以入睡", en: "Na Ying Reveals Shingles Kept Her Awake at Night" },
        description: { zh: "那英自曝曾患带状疱疹，疱疹长在面部及眼内，伴随阵发性针刺痛感，疼痛让她难以安睡。", en: "Singer Na Ying revealed she had shingles on her face and in one eye, with sharp intermittent pain that made sleep difficult." },
      },
      {
        title: { zh: "大回暖来了！北方局地达25℃", en: "Warm Spell Arrives, Northern China Hits 25°C" },
        description: { zh: "据中国气象局预报，11 月底至 12 月初全国大范围升温，南方暖热达鼎盛，北方局地最高气温可达 25℃。", en: "China's meteorological authority forecasts a nationwide warm spell from late November into early December, with southern areas peaking and northern localities reaching 25°C." },
      },
      {
        title: { zh: "谣言退退退！守护一老一小网上冲浪", en: "Anti-Rumor Campaign Targets Children and Seniors Online" },
        description: { zh: "海淀区委网信办在网络辟谣宣传月开展专项行动，走进校园和社区，面向「一老一小」开设辟谣课堂，讲解 AI 谣言与网络谣言识别方法。", en: "Haidian District's cyberspace office ran an anti-rumor month campaign, bringing classes to schools and communities for children and seniors on spotting AI-generated and online rumors." },
      },
      {
        title: { zh: "中国留学生将日本女子推下站台撞死", en: "Chinese Student Charged After Pushing Woman Onto Train Tracks in Japan" },
        description: { zh: "11 月 30 日，东京都中央区 JR 马喰町站，一名 20 岁中国籍男学生涉嫌将素不相识的女性推下站台，致其被列车撞击当场死亡。", en: "On November 30 at JR Bakurocho Station in Tokyo, a 20-year-old Chinese male student is suspected of pushing an unrelated woman onto the tracks, where she was struck and killed by a train." },
      },
      {
        title: { zh: "日本被美国敲了一笔大竹杠", en: "US Pressures Japan on Military Cost-Sharing" },
        description: { zh: "美日就军费分担协议重启谈判，美国政府要求日本未来五年承担驻日美军相关费用 3 万亿日元，为原有规模的三倍。", en: "The US and Japan resumed talks on military cost sharing, with the US government asking Japan to contribute 3 trillion yen over five years toward stationing costs, three times the current level." },
      },
      {
        title: { zh: "八一飞行表演队：准备了很多精彩动作", en: "August 1st Aerobatics Team Prepares Spectacular Maneuvers" },
        description: { zh: "空军八一飞行表演队 7 架表演机飞抵珠海，备战即将开幕的中国航展，将与两支国外飞行表演队同场献技。", en: "Seven aircraft of the PLAAF August 1st aerobatics team arrived in Zhuhai ahead of the airshow, where they will perform alongside two foreign display teams." },
      },
      {
        title: { zh: "中东土豪扑向中国", en: "Gulf Sovereign Funds Ramp Up Investment in China" },
        description: { zh: "2026 年前三季度，全球主权基金对中国投资额达 142 亿美元，其中海湾地区主权基金占比近 70%，中东资本对中国配置持续上升。", en: "In the first three quarters of 2026, global sovereign funds invested $14.2 billion in China, with Gulf funds accounting for nearly 70% as Middle Eastern capital raises its China allocation." },
      },
      {
        title: { zh: "中国游泳队被检测数超美俄之和", en: "Chinese Swimming Team Undergoes More Anti-Doping Tests Than US and Russia Combined" },
        description: { zh: "世界泳联公布 2026 年 1 月 1 日至 11 月 27 日反兴奋剂检测数据，中国游泳队受检次数超过美国与俄罗斯之和。", en: "World Aquatics published anti-doping figures for January 1 to November 27, 2026, showing Chinese swimmers were tested more times than their US and Russian counterparts combined." },
      },
      {
        title: { zh: "《GTA6》重大更新", en: "GTA 6 Receives Major Update" },
        description: { zh: "11 月 30 日，Rockstar Games 为《GTA 6》推出大型更新，集中修复大量影响正常游玩的问题。", en: "On November 30, Rockstar Games released a major GTA 6 update fixing a large number of issues that affected normal play." },
      },
      {
        title: { zh: "新一轮国企改革 改什么", en: "What the New Round of State-Owned Enterprise Reform Will Change" },
        description: { zh: "国务院国资委召开中央企业专业化整合推进会，指出新一轮国资国企改革谋篇布局已完成，下一步重点是全面推进。", en: "SASAC held a meeting on professional integration of central SOEs, saying the new reform round's framework is set and the next step is full implementation." },
      },
      {
        title: { zh: "近千名大学生被卷入引流黑产", en: "Nearly a Thousand College Students Caught Up in Traffic-Farming Scam" },
        description: { zh: "烟台警方侦破一起引流黑产案件，团伙通过校园代理收购大学生实名账号、开设空壳账号牟利，近千名学生被卷入。", en: "Yantai police busted a traffic-farming operation that bought real-name accounts from students through campus agents and opened shell accounts, implicating nearly a thousand college students." },
      },
      {
        title: { zh: "2800万的惠民工程 钱花了水在哪呢", en: "28 Million Yuan Water Project Left Villages Without Supply" },
        description: { zh: "媒体曝光河南洛宁 2800 万元惠民供排水工程成摆设，旧管被挖断、新站遭废置，五村村民只能挑水，相关部门互相推诿，曝光后引发关注。", en: "Media reported that a 28 million yuan water supply project in Luoning, Henan was left unused: old pipes were dug up, new stations abandoned and five villages had to carry water, prompting official attention after coverage." },
      },
      {
        title: { zh: "铁翼飞旋！沉浸式感受海军舰载直升机", en: "Immersive Look at Navy Shipborne Helicopters" },
        description: { zh: "海军直-20J、直-8C 舰载直升机飞抵珠海，备战 12 月 7 日开幕的中国航展，并将与陆战队员进行机场破袭演练。", en: "Naval Z-20J and Z-8C shipborne helicopters arrived in Zhuhai for the airshow opening December 7, and will join marines in an airfield raid drill." },
      },
    ],
  },];
