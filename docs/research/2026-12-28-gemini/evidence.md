# Gemini 桌面版构建与复测

2026-12-28，UTC+8 · [实页结果](README.md) · [实页截图和窗口尺寸](chrome.md)

下列构建哈希及测试数对应提交 `a104a47` 的 v13.1 快照。后续的 [Chrome 本地开发版](../../CHROME_DEV.md) 使用独立目录，并修正了 ES 模块中 SVG 图标的类名写入。

## 复测

在包含本次变更的干净检出目录中执行。构建会替换生成文件。

```sh
npm ci
npm test
node tests/browser/desktop-replay.mjs --check
python3 -B -m unittest discover -s tests/python -p 'test_*.py'
npm run build
npm run build:chrome
cmp dist/extension/content.js dist/chrome/content.js
```

Node 20.20.2、22.24.0、24.21.0 在 macOS arm64 各执行 1,151 项测试。语句、分支、函数、行按文件检查。另有 24 项 Python 测试和 26 项离线结构回放。原始工作区在回放里存在 15 项差距。v13.1 的回放全部通过。

| 文件 | 原始字节 | gzip-9，Node 20 / 22 | gzip-9，Node 24 |
| --- | ---: | ---: | ---: |
| `primer-pp.user.js` | 832,441 | 241,873 | 240,920 |
| `dist/chrome/content.js` | 834,753 | 242,669 | 241,717 |

三种运行时生成的文件逐字节相同。gzip 统计随 Node 使用的压缩库有差别。原始上限 835,000 B，gzip-9 上限 245,000 B。通用扩展和 Chrome 目标共享内容脚本，Chrome 清单去掉了 Firefox 专属字段。

- 用户脚本 SHA-256 为 `3099034050d8da0118e3e7856004efb426a71c1284e06aad3aab738364516cf0`。
- Chrome 内容脚本 SHA-256 为 `28eb012a4be84ea49068c16d21e425861065cab10afe5eb3338ff9b4c60a0dae`。

## 实页与离线用例

[真实页面](chrome.md)用来检查当前网页提供的控件、交互和屏幕位置。[结构样本](../../../tests/fixtures/gemini-current/desktop-2026-12.mjs)和[离线回放](../../../tests/browser/desktop-replay.mjs)仅保留必要的层次、状态和虚构 ID，覆盖 Chat、Task、Agent、Scheduled、Skills、Library、访客和普通对话。回放中的按钮只记录调用次数。

- [输入区](../../../src/adapters/gemini/composer.js)读取分段按钮的实际选中态。Chat 与 Task 共用 `/app` 和发送控件。已有对话不显示这组按钮，需核对当前侧栏行、模式菜单和问答区域。队列在普通 Chat、Task、暂存后切到 Task、切换网址四组回放中的点击数依次是 1、0、0、0。
- [模型选择器](../../../src/adapters/gemini/model.js)区分焦点与选中态。首次展开时焦点位于 Auto，实际选中项为 Helium。英文登录态 Chat 可见 Auto、Helium、Neon，思考级别有 Low、Medium、High。Task 当时提供 Helium 和 Neon。简体中文访客页只有「自动」可以选择。
- [侧栏](../../../src/adapters/gemini/sidebar.js)只在可识别的会话列表内收集批量操作目标。集合筛选、行可见性和菜单归属都影响可选范围。新任务行、折叠列表及未加载记录仍需按实际状态判断。
- [消息提取](../../../src/adapters/gemini/transcript.js)优先读取可见正文。在普通对话中，问题与回答自身可能没有持久 ID。对唯一的单问单答轮次，定位时结合父级轮次 ID 和角色。
- [回归用例](../../../tests/desktop_trial.test.js)还覆盖输入区重建、切换期间取消、重复标识、草稿保护、已停用模块及工具可达性。实际账号验证只使用有明确标记的专用测试对话。

## 官方依据与产品边界

- [Google 模型帮助](https://support.google.com/gemini/answer/18648722?co=GENIE.Platform%3DDesktop&hl=zh-Hans)与[英文原页](https://support.google.com/gemini/answer/18648722?co=GENIE.Platform%3DDesktop&hl=en)按个人方案区分可选模型。普通对话从自动开始，Plus、Pro、Ultra 分别逐级增加 Helium、Neon、Carbon。任务的菜单另列，自动可自行决定模型与思考强度。不要将方案名编码成可点击权限。
- [用量限制](https://support.google.com/gemini/answer/16275805?hl=zh-Hans)按计算消耗衡量，受提示复杂度、功能、模型和对话长度影响。窗口每五小时刷新，另有每周上限。旧 0、0.33、1 权重及本机日切无法算出剩余额度。
- [发布记录](https://gemini.google/release-notes/)中 12 月 14 日介绍持续对话的 Agent。12 月 15 日的 Mac、Windows 原生应用能力不计入浏览器适配。[Agent 帮助](https://support.google.com/gemini/answer/19051148?co=GENIE.Platform%3DDesktop&hl=en)和模型帮助对底层型号的描述有差异，界面只显示 Gemini 管理。
- [任务管理](https://support.google.com/gemini/answer/17094196?hl=en)明确侧栏可能混有普通对话和任务。删除任务线程还会删除关联活动和日程。[近期对话](https://support.google.com/gemini/answer/13666746?co=GENIE.Platform%3DDesktop&hl=en)的管理能力也受账号类型影响。批量工具应排除未识别目标。
- [Skills 使用方法](https://support.google.com/gemini/answer/17094296?co=GENIE.Platform%3DDesktop&hl=en)、[Gems 转换](https://support.google.com/gemini/answer/18560919)和[笔记本](https://support.google.com/gemini/answer/16972047?co=GENIE.Platform%3DDesktop&hl=en)支持把长期指令和项目资料交给原生功能。Google 的[回复导出说明](https://support.google.com/gemini/answer/14184041?co=GENIE.Platform%3DDesktop&hl=en)讲的是回复导出。PDF 和 Docs 的会话菜单入口由实页确认，尚未实测导出范围及保真度。
