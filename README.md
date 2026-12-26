# Flightradar24 专业中文汉化

面向 [Flightradar24](https://www.flightradar24.com/) 网页端的专业中文汉化油猴脚本。通过直接注入页面原生的 `vue-i18n` 语言包，精准汉化全站 **92 个模块、5,020 条**界面词条，避免浏览器自带机翻把呼号、注册号、机型代码和航空缩写翻错。

**当前版本：1.0.4** · **油猴脚本** · **MITNC-1.0**

**[安装 / 更新脚本](https://raw.githubusercontent.com/SiH-zh/flightradar24-zh-cn/main/flightradar24-zh-cn.user.js)** · [打开 Flightradar24](https://www.flightradar24.com/) · [全部版本与发布包](https://github.com/SiH-zh/flightradar24-zh-cn/releases) · [反馈问题](https://github.com/SiH-zh/flightradar24-zh-cn/issues)

---

## 核心特性

- **原生语言包注入**：直接向 Flightradar24 内置的 Vue 3 `vue-i18n` 实例注入校准后的中文词库，不破坏页面交互与实时数据刷新。
- **全站 100% 词条覆盖**：完整涵盖主界面、顶部导航、搜索、航班详情侧边栏、机场面板、设置、天气、筛选器、小组件、回放、3D 视图、延误异常、GPS 干扰、航空数据库、接收机统计与账户订阅页面，共 **5,020 / 5,020** 条。
- **零误译动态航空数据**：航班号（如 `NH271`）、呼号（如 `ANA271`）、注册号（如 `JA817A`）、机型代码（如 `B788`）、机场代码（如 `HND` / `PEK`）、飞行情报区代码（如 `RJJJ`）以及标准物理单位符号（`kts`、`ft`、`fpm`、`NM`、`km/h`、`m/s`）均原样保留。
- **防二次机翻**：中文模式下自动为页面根节点添加 `translate="no"` 与 `notranslate`，防止 Chrome 自带翻译再次篡改术语。
- **一键中英实时切换**：右上角世界协调时（`UTC`）左侧内嵌双段式 `中 | EN` 切换开关（中文时左侧「中」实心亮金选中，英文时整体转为素白低调态），并在 Tampermonkey 菜单中提供「切换中文 / 英文」与「显示 / 隐藏顶栏切换按钮」，状态本地持久化。
- **定点 DOM 兜底**：额外覆盖 Google Maps 控件标签及搜索框占位符等非 `vue-i18n` 或运行时缓存属性文本，保证动态切换语言时同步还原与汉化。
- **支持个人自定义词典**：在脚本顶部 `USER_CUSTOM_OVERRIDES` 对象中可直接覆写任意词条，优先级高于内置词库。

## 专业民航术语对照示例

| 英文原词 / 缩写 | 常见机翻问题 | 本脚本译法 |
| --- | --- | --- |
| `Squawk` | 直译为「尖叫 / 嘎嘎声」 | `应答机代码` |
| `STD / ATD / STA / ETA` | 缩写混乱或直译错位 | `计划起飞 / 实际起飞 / 计划到达 / 预计到达`（提示语保留英文缩写） |
| `Track`（飞行方向） | 常译为「轨道 / 追踪」 | `航迹角` |
| `Heading` | 常译为「标题」 | `航向` |
| `Barometric alt.` | 常截断或直译生硬 | `气压高度` |
| `Ground speed / TAS / IAS` | 速度概念混淆 | `地速 / 真空速 (TAS) / 指示空速 (IAS)` |
| `Vertical speed` | 译法不一 | `垂直速率` |
| `Serial number (MSN)` | 误译「微软新闻 / 串号」 | `出厂序列号 (MSN)` |
| `ICAO 24-bit address` | 语序生硬 | `ICAO 24位地址码` |
| `FIR/UIR` | 乱翻或丢缩写 | `飞行情报区 (FIR/UIR)` |
| `On approach` / `Diverted` | 译为「接近中 / 转移」 | `进近中` / `备降` |
| `Terrestrial ADS-B` / `Space based ADS-B` | 术语不规范 | `地面 ADS-B` / `星基 ADS-B` |
| `Terrestrial MLAT` / `ASDE-X` | 缩写丢失或乱译 | `地面多点定位 (MLAT)` / `机场场面监视雷达 (ASDE-X)` |
| `AIRMETs/SIGMETs` | 机翻失真 | `低空/重要气象情报 (AIRMET/SIGMET)` |
| `Wind barbs` | 直译「风刺」 | `风向标` |
| `Disruption index` | 直译「破坏指数」 | `延误异常指数` |

## 安装与更新

### 方式一：在线一键安装（推荐）

1. 在浏览器中安装并启用 [Tampermonkey](https://www.tampermonkey.net/)。
2. 点击上方 **[安装 / 更新脚本](https://raw.githubusercontent.com/SiH-zh/flightradar24-zh-cn/main/flightradar24-zh-cn.user.js)**，在油猴安装页确认安装即可。
3. 脚本已配置 `@updateURL` 与 `@downloadURL`，后续可在 Tampermonkey 中自动检查更新。

### 方式二：通过发布包离线安装

1. 前往 [Releases 页面](https://github.com/SiH-zh/flightradar24-zh-cn/releases) 下载对应版本的 `flightradar24-zh-cn-v<版本>.user.js` 或完整归档包 `flightradar24-zh-cn-v<版本>.zip`（附带 `SHA256SUMS.txt` 校验摘要）。
2. 打开 Tampermonkey 仪表盘 → **添加新脚本**，清空默认模板后粘贴脚本全文并保存（或直接将 `.user.js` 文件拖入 Chrome 扩展页安装）。

### 使用建议

建议点击 Chrome 地址栏右侧的翻译图标，对 `flightradar24.com` 选择 **「一律不翻译此网站」**，然后刷新页面，即可获得最干净准确的中文界面。

## 自定义术语覆盖

在已安装脚本的编辑界面顶部，找到 `USER_CUSTOM_OVERRIDES` 并按需添加覆写项（支持点分隔嵌套路径）：

```js
const USER_CUSTOM_OVERRIDES = {
  'aircraft.info.squawk': '应答机 (Squawk)',
  'aircraft.info.ground_speed': '地速 (GS)',
};
```

> 提示：若需保留个人覆写，建议关注脚本更新时同步合并该区域配置，或直接提交 Pull Request 改进内置词库。

## 隐私与安全

- **零外部网络请求**：所有译文均内置于单文件脚本中，不请求任何第三方翻译 API 或统计接口。
- **不读取账号信息**：不收集 Cookie、登录凭据、位置或个人浏览记录。
- 仅在浏览器本地通过 `GM_getValue` / `GM_setValue` 保存中英文切换状态及悬浮按钮显隐设置。

## 本地构建与版本打包

仓库内置零第三方依赖的构建、校验与打包脚本（需要 Node.js 18 及以上版本）：

```bash
# 全量校验 5,020 条词条（占位符 / 链接引用 / HTML 标签 / 复数管道符）并重新构建油猴脚本
npm run check

# 打包当前版本发布包（输出至 dist/v<版本>/）
npm run pack

# 校验 + 构建 + 打包一键执行
npm run release:prepare
```

每个版本发布包固定包含以下 3 个文件：

- `flightradar24-zh-cn-v<版本>.user.js`：独立可安装的油猴脚本文件
- `flightradar24-zh-cn-v<版本>.zip`：含脚本、`README.md`、`CHANGELOG.md`、`LICENSE` 与 `LICENSE.zh-CN` 的完整归档包
- `SHA256SUMS.txt`：上述文件的 SHA-256 校验摘要

发版时运行 `npm run release:prepare` 完成校验与打包后，再推送 `v<版本>` 标签并通过 `gh release create` 上传上述 3 个附件。

## 版本历史

| 版本 | 说明 |
| --- | --- |
| [1.0.4](https://github.com/SiH-zh/flightradar24-zh-cn/releases/tag/v1.0.4) | 彻底修复「设置 → 显示」等 36 个懒加载语言包模块变回英文的 Bug：使用 `Proxy` 直接拦截 `messages.value.en[ns] = ...` 属性赋值 |
| [1.0.3](https://github.com/SiH-zh/flightradar24-zh-cn/releases/tag/v1.0.3) | 修复右侧侧边菜单及展开的折叠子菜单（航空数据、贡献信号覆盖、航班数据与 API、关于我们等）因静态缓存未汉化的问题 |
| [1.0.2](https://github.com/SiH-zh/flightradar24-zh-cn/releases/tag/v1.0.2) | 修复懒加载组件（设置/显示页、侧边菜单等）挂载时覆写英文且无法切回的 Bug，并优化侧边菜单底部 4 图标间距与中文字体 |
| [1.0.1](https://github.com/SiH-zh/flightradar24-zh-cn/releases/tag/v1.0.1) | 将中英切换开关移至右上角世界协调时（`UTC`）左侧，改为双段式 `中 | EN` 亮金选中 / 素白未选中样式 |
| [1.0.0](https://github.com/SiH-zh/flightradar24-zh-cn/releases/tag/v1.0.0) | 首个正式版：基于原生 `vue-i18n` 注入 5,020 条校准民航中文词条，支持一键 `中 / EN` 切换、防二次机翻与自定义术语覆盖 |

## 相关文档与协议

- [更新日志](CHANGELOG.md)
- [贡献与词库修订指南](CONTRIBUTING.md)
- [安全说明](SECURITY.md)
- 开源协议：[MITNC-1.0（英文原版）](LICENSE) · [中文参考译文](LICENSE.zh-CN)

本项目与 Flightradar24 官方无附属关系，仅面向个人浏览体验优化。
