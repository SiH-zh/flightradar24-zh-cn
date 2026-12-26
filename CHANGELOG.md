# 更新日志

本项目遵循语义化版本号规则，全部版本均提供对应的发布包与 SHA-256 校验摘要。

## [1.0.0] - 2026-12-26

### 新增

- 首个正式版本，采用原生 `vue-i18n` 语言包注入架构，实现 Flightradar24 网页端 **92 个模块、5,020 条**词条全量中文汉化。
- 按专业民航标准统一校准核心术语，包括 `STD / ATD / STA / ETA`、`Squawk`、`Track / Heading`、`Barometric alt. / GPS altitude`、`Ground speed / TAS / IAS / Mach`、`MSN`、`ICAO 24位地址码`、`FIR/UIR`、`ADS-B / MLAT / ASDE-X`、`AIRMET / SIGMET` 与延误异常指数等。
- 原样保留航班号、呼号、注册号、机型代码、机场代码、飞行情报区代码及标准单位符号（`kts`、`ft`、`fpm`、`NM`、`km/h`、`m/s` 等），避免机翻误译。
- 中文模式下自动设置 `translate="no"` 与 `notranslate`，防止浏览器自带翻译二次篡改。
- 新增左下角 `中 / EN` 悬浮切换按钮及 Tampermonkey 菜单命令（切换中英文、显示/隐藏悬浮按钮），状态本地持久化。
- 新增顶部 `USER_CUSTOM_OVERRIDES` 自定义术语覆盖入口，支持点分隔嵌套路径。
- 新增定点 DOM 兜底词典，覆盖 Google Maps 控件标签、搜索框占位符及运行中缓存的按钮提示属性，并拆分保护规则确保仅替换提示属性而不触碰输入框值。
- 新增 `npm run check` 全量词库语法校验与 `npm run pack` 发布包打包脚本（产出 `.user.js`、`.zip` 与 `SHA256SUMS.txt`）。

### 验证

- `5,020 / 5,020` 词条通过占位符、链接引用、HTML 标签、复数管道符及特殊字符安全校验（0 错误），`node --check` 语法检查通过。
- 在 Chrome 已登录 Flightradar24 页面完成端到端内存注入测试：验证设置、天气、筛选器、小组件、回放五大面板，以及机场面板（`HND`）与实时航班详情侧边栏（`ANA271`），确认 17 项核心字段准确汉化、7 项航空代码完整保留、`中 -> EN -> 中` 可实时无损切换，零脚本错误与 `vue-i18n` 警告。
