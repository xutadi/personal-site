# 徐塔迪个人网站

## 项目目标

把网站做成一张能持续更新的个人名片和作品集。访客在首屏认识「徐塔迪，写小说的工程师」，往下了解他做过的小程序和工具、在哪分享内容，以及小说创作取得的成绩。提供可用的体验、关注和联系入口，同时保护小说笔名。

## 本地预览

首页和项目页可以直接打开 `index.html`，留言墙会显示示例。要测试真实留言流程，在此目录运行：

```sh
npm ci
npm run guestbook:migrate
npm run preview
```

访问 http://127.0.0.1:8765 。同一 Wi-Fi 的手机预览时，用 `npm run preview -- --ip 本机的局域网地址` 启动，并在手机浏览器打开该地址的 8765 端口。本地数据保存在 `.wrangler/`，重启预览后仍可使用。为另一套测试数据启动预览时，迁移、预览和审核命令需使用同一目录下的本地状态。

## 更新内容

所有下列字段都在 `content.js` 中维护，仅填写可公开的内容。

- **独立开发**在 `works.engineering.items` 中添加。用唯一且长期不变的 `id`（如 `friendship-crossroads`）生成分享链接。每张项目便签显示 `title`、`summary` 和 `type`。详情页也会展示可选的 `description`、`contribution`、`status` 与 `image`。有公开版本时填写 `url`，可用 `linkLabel` 调整体验入口文案。
- **首页精选**在 `works.engineering.featuredIds` 中按展示顺序填写最多三个项目 `id`。为首页设置独立的 `featuredImage`，详情页通过 `image` 展示实际界面。图片配置可填写 `src`、`alt`、`width` 和 `height`。
- **自媒体与联系**在 `links` 填入公开账号链接，在 `socialQr` 用平台键配置可公开的扫码图片 `image` 和扫码应用 `app`。有链接时直接跳转，有二维码时点开查看和保存，两者均缺时显示名称。展示顺序为 X、微信公众号、微信视频号、小红书、抖音、微博、Instagram。各处共用同一组配置。每个平台可在 `socialStats` 下维护一到两项数据，每项用 `label` 写指标，`value` 写数值和单位，`date` 写统计或记录日期，格式为 `YYYY-MM-DD`。邮箱单独填写 `email`。
- **小说**在 `works.writing.stats` 里维护创作记录。每项使用 `label` 和 `value`，只填适合公开的匿名汇总，例如完成作品数量或累计字数区间。核对多项成绩组合后也难以反查身份。公开页面、配置、素材和文件名里都应排除笔名、书名、正文、连载链接与可识别截图。

**微信群**在 `content.js` 的 `wechatGroup` 中配置。把愿意公开的原始二维码放在 `assets/` 下，填入 `groupImage` 或 `adminImage`，例如 `./assets/qr-wechat-group.png`。使用群码时，同时填写微信显示的截止时间 `groupExpiresAt`，格式例如 `2026-12-08T00:00:00+08:00`。将 `pauseGroupCode` 设为 `true` 可暂停显示群码。有可用二维码时支持扫码，二维码不可用时可按 `email` 发邮件申请入群。更换二维码时用新文件名并同步更新有效期。

首页「书桌更新」的月份和白色滚动消息带在 `index.html` 中维护。改月份时同步更新可见文字和 `time` 的 `datetime`。

网站使用相对路径，放在 GitHub Pages 的根目录或项目子路径均可运行。`assets/` 保存网页使用的插画副本，设计原稿在 `设计素材/`。

## 留言审核

示例便签在 `guestbookExamples` 中维护。真实留言进入 D1 待审核列表，批准后才会出现在墙上。

```sh
npm run guestbook:review -- list
npm run guestbook:review -- approve 留言ID
npm run guestbook:review -- list approved
npm run guestbook:review -- hide 留言ID
```

`list` 默认只显示待审核，`list hidden` 可查看隐藏留言。在操作前加 `--remote` 即可审核公网数据库，例如 `npm run guestbook:review -- --remote list`。

## 双平台部署

GitHub Pages 为主入口，实际网址见 GitHub `Settings → Pages` 和部署任务的 `github-pages` 环境。原 [Cloudflare Workers 入口](https://xutadi-guestbook.xutadi-personal-site.workers.dev) 继续提供完整网站和留言 API。两边的访客留言均由现有 Worker 保存到 `guestbook` D1 数据库，沿用原审核流程。

### 一次性配置

1. 在 GitHub 仓库的 `Settings → Pages → Build and deployment` 中将 `Source` 设为 `GitHub Actions`。Pages 工作流会在 `main` 推送时发布 `dist/`，也可在 Actions 中手动运行。
2. 在 Cloudflare 的 `Workers & Pages` 中打开已有的 `xutadi-guestbook`，进入 `Settings → Builds`，连接同一个 GitHub 仓库。部署分支用 `main`，根目录保留仓库根目录，构建命令留空，部署命令设为 `npm run deploy`。仅开启生产分支部署即可。保存后以一次 `main` 推送触发构建。
3. 发布后分别访问 Pages 和原 Worker 的首页、项目页、留言墙。检查 Pages 的留言请求发往原 Worker，以及 `GET /api/notes` 和 `POST` 预检响应中的 `Access-Control-Allow-Origin` 为 `https://xutadi.github.io`。

`npm run build` 用 Node.js 24 按 `.assetsignore` 打包公开文件，给 Pages 产物中的留言配置写入原 Worker 的 HTTPS 地址。各页面、脚本和资源使用相对路径，可部署在 Pages 的仓库子目录。Worker 入口及本地预览沿用同源 API。Worker 的 CORS 允许 `https://xutadi.github.io`，并保留通过运行时变量 `GUESTBOOK_ORIGINS` 配置额外来源的能力。CORS 按源校验，源地址不含仓库路径。

日常更新只需向 `main` 推送一次。Pages 工作流和 Workers Builds 分别处理各自的发布。自动部署使用现有 D1 绑定，两边的构建命令均不执行远程数据库迁移。公开仓库仅提交网站源码、网页素材、部署配置和审核工具。设计原稿、本地数据库、凭据和构建产物留在本地。
