# 更新日志

本项目遵循语义化版本号规则，全部版本均提供对应的发布包与 SHA-256 校验摘要。

## [1.0.4] - 2026-12-26

### 修复

- 彻底修复「设置 → 显示（Visibility）」等懒加载模块仍会变回英文的问题：
  - 真正根因：Flightradar24 在 `__modulepreload__` 中内置了覆盖 36 个模块的按需懒加载器（含 `settings`、`weather`、`filters`、`widgets`、`views`、`aircraft`、`airport` 等），触发时会动态加载 `en-*.js` 并直接执行 `bn.global.messages.value['en'][ns] = c.default`，完全绕过了 `mergeLocaleMessage` 与 `setLocaleMessage`。
  - 修复：新增 `createProtectedEnMessages()`，为 `messages.value['en']` 包裹一层 `Proxy` 直接拦截所有命名空间属性赋值（同时保留 `mergeLocaleMessage` / `setLocaleMessage` 包装），在赋值发生瞬间将英文原版写入 `origEn`、中文模式下自动替换为中文译文（`target[prop] = deepClone(zhEn[prop])`），避免回流进 Vue 3 外层 Proxy 导致递归。

### 验证

- 在 Chrome 实装页面直接验证 `g.messages.value['__test_p']['settings'] = { title: 'Settings' }`（同时验证 `Object.defineProperty`），确认 Vue 3 响应式 `ref` 下 `Proxy` 拦截 100% 生效且无报错、无栈溢出。
- 实测切换 `中 | EN` 与设置页签（`地图 → 显示 → 通用 → 显示`）均正常保持中文。

## [1.0.3] - 2026-12-26

### 修复

- 修复右侧侧边菜单（`#aside-main-menu`）及其折叠子菜单（航空数据、贡献信号覆盖、航班数据与 API、关于我们等）在中文模式下仍显示英文的问题：
  - 根因：侧边菜单组件在初始化时将 `navigation` 文案存入静态数组，不会随 `vue-i18n` 语言包切换自动重绘。
  - 修复：直接复用 `origEn.navigation` 与 `zhEn.navigation` 自动生成 `navEnToZh` 映射表（兼容 `USER_CUSTOM_OVERRIDES`），在 `patchSideMenu()` 中仅针对 `#aside-main-menu` 作用域执行文本与提示属性同步替换，并通过 `WeakMap` 记录原文以支持 `中 | EN` 无损还原。

### 验证

- 实测账户抽屉与视图切换下拉菜单均已正常汉化；在 Chrome 实装页面展开侧边菜单与折叠子菜单，确认 42 处菜单文案全部汉化且零遗漏，截图复核清晰整齐，切回英文可无损还原。

## [1.0.2] - 2026-12-26

### 修复

- 彻底修复中文模式下切换到「设置 → 显示（Visibility）」页或展开侧边菜单后对应模块变回英文且无法再切回中文的 Bug：
  - 根因：Flightradar24 部分懒加载 Vue 组件自带 `<i18n global>`（`__i18nGlobal`），挂载时会调用 `i18n.global.mergeLocaleMessage('en', ...)` 把英文词条重新合并进全局词库，同时 `vue-i18n` 内部原地篡改了脚本传入的 `zhEn` 引用。
  - 修复：拦截并包装 `mergeLocaleMessage` 与 `setLocaleMessage`，将新加载的英文增量同步记录到 `origEn` 并在中文模式下自动叠加中文译文（`overlayZhOntoIncoming`），同时在 `applyLanguage` 中始终传入 `deepClone` 深拷贝防止缓存对象被篡改。
- 修复侧边菜单底部 4 图标链接（原「订阅资讯简报 / 浏览博客 / 收听播客 / 观看视频」）文字粘连及中文回退宋体问题：
  - 将 `navigation.subscribe_newsletter` 精简为「订阅简报」，与其他 3 项统一为 4 字。
  - 注入 `#fr24-zh-style` 样式，为底部 4 项均分宽度与横向间距并指定清晰的无衬线中文字体栈（`"Open Sans", "PingFang SC", "Microsoft YaHei", ...`）。

### 验证

- 在 Chrome 实装页面模拟 `<i18n global>` 的 `mergeLocaleMessage('en', { settings: ... })` 调用，确认 `settings` 节点保持中文不被覆写。
- 展开侧边菜单截图确认底部 4 图标（`订阅简报` / `浏览博客` / `收听播客` / `观看视频`）各宽 48px、间距 32–33px、字体清晰无粘连。
- 同时发现侧边菜单 `navigation` 模块也会触发相同的 `<i18n global>` 覆写，本次拦截修复已一并覆盖全站所有同类组件。

## [1.0.1] - 2026-12-26

### 优化

- 将中英切换按钮从左下角悬浮定位移至界面右上角世界协调时（`UTC`）正左侧，与顶栏原生间距及垂直中线对齐；若页面暂未渲染顶栏则自动降级至右上角固定位置。
- 改为双段式 `中 | EN` 切换开关，明确区分激活与未选中状态：
  - 中文模式：外框亮起金色柔和发光，左侧「中」为实心亮金底黑字选中态，右侧「EN」淡灰透明未选中。
  - 英文模式：金色熄灭，外框转为素白低调边框，左侧「中」暗灰无底，右侧「EN」微白底纯白字。
- 油猴菜单对应更新为「显示 / 隐藏顶栏切换按钮」。

### 验证

- 在 Chrome 实装页面（`CSZ9876` 航班详情页）截图验证：开关位于 `14:00 UTC` 左侧 32px（与顶栏原生 `xl:space-x-8` 一致），双态对比清晰利落，无遮挡与挤压。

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
