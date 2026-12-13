# 免费壁纸图库上线核对

## 上线范围

首页优先浏览、搜索和下载，AI 生成器单独使用 `/studio`，生成需要积分。旧作品网址和原图保持不变。仅对 `lib/wallpaper-seo.ts` 中选中的作品使用场景式标题，英文和韩文独立配置。画作名称和图片替代文字继续取自本地化图库。

- 合集由 `lib/collections.ts` 控制。专题至少需要 8 张公开、可下载的作品。撤回授权会同步影响合集分组、入口和站点地图。不要为了数量修改授权状态。
- `?device=phone`、`?style=pixel-art`、`?q=1920x1080` 用于筛选。规范网址仍指向对应语言的图库。搜索参数不进入站点地图。
- 作品详情仅对允许同款创作的作品传入参考图。其他作品只将风格带入工作室。任何入口均不自动发起生成。

## 上线验收

1. 从 `apps/web` 运行 `npm run typecheck`、`npm test`、`npm run rights:check`、`npm run lint` 和 `npm run build:vinext`。测试比对公开文件的实际像素与页面数据。私有素材完整性需要在保有原始私有目录的环境另行核验。
2. 在无痕窗口查看 [首页](https://wallhaze.com/)、[梦核](https://wallhaze.com/wallpapers/collections/dreamcore)、[赛博朋克](https://wallhaze.com/wallpapers/collections/cyberpunk)和 [Field of Doors](https://wallhaze.com/wallpapers/b2-dreamcore-doorfield) 的初始 HTML。检查标题、描述、规范网址、七种语言和默认语言链接。对照 [站点地图](https://wallhaze.com/sitemap.xml) 检查新增页面和公开图片。
3. 搜索 `dreamcore phone wallpapers`，检查手机作品列表。使用 1920 × 1080 筛选，核对任意下载的原始文件。预览画框不会修改下载文件。确认登录前可下载，进入工作室不自动付费。
4. 分别核对工作室状态加载、可用和不可用三个状态。初始页面应显示查询中，可用时才出现生成表单。保留定价和图库链接。

## 来源和转化

前端复用已配置的统计工具，不添加统计脚本或账号。`gtag` 存在时发送事件及字段，否则使用已有的 `dataLayer`。使用 GTM 时需将自定义事件及参数映射到对应 GA4 数据流。已有 Clarity 队列只接收事件名称。未加载统计工具时这些事件不会上传。上线后在测试流量中核实接收，遵守站点的同意设置。不要在统计事件里加入提示词、搜索内容、参考图网址或用户标识。

| 事件 | 记录时机 | 核对方式 |
| --- | --- | --- |
| `chatgpt_arrival` | 进入首页、图库、专题、详情或工作室时识别到 ChatGPT 的 UTM 或来源域名 | 同一文档只触发一次。`landing_page` 使用不含参数和语言前缀的路径，语言另存 |
| `wallpaper_view` | 可下载预置作品的详情组件加载 | 以 `wallpaper_id` 和 `device` 区分作品和原生设备 |
| `download_click` | 图库卡片或详情开始下载 | 用 `surface` 区分 gallery 和 detail。点击不能证明文件已保存 |
| `create_similar_click` | 详情页点击已获支持的同款创作入口 | 单独统计参考图生成意向 |
| `create_style_click` | 详情页点击只预选风格的入口 | 与同款创作分开 |
| `generation_success` | 工作室新生成任务实际返回成功 | `media_type` 区分图片和视频。排除模拟结果，恢复历史作品不计入 |

在测试环境用 `/?utm_source=chatgpt.com` 检查事件。模拟访问只验证归因代码。真实推荐量需在分析工具里将会话来源、着陆页 UTM 和到访事件按会话去重，排除自测访问。前端没有为此创建会话存储。

## 发布后的四周

- 在 Google Search Console 分开观察网页与图片搜索。按语言、查询和着陆页比较发布前后等长区间的展示、点击和点击率。先检查索引覆盖，再评估标题试验。样本过少时保留原范围。
- 下载点击率按有下载点击的会话数除以进入图库、合集或详情的会话数。下载后同款点击率按先点击下载、再点击同一作品同款入口的会话数除以下载过支持同款作品的会话数。分母为零时显示暂无样本。
- 保持 [公开抓取规则](https://wallhaze.com/robots.txt)。在 Cloudflare 请求日志中用 [OpenAI 公布的网段](https://openai.com/searchbot.json) 核实 OAI-SearchBot，抽查首页、合集、详情和原图的响应、限流和验证页。仅处理已确认的误拦截。抓取、搜索展示和用户点击分别计量。
