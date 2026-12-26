# 贡献与词库修订指南

欢迎提交 Issue 或 Pull Request 帮助改进民航术语译法、补充新的词条或修复脚本问题。

## 目录结构

```text
flightradar24-zh-cn/
├── flightradar24-zh-cn.user.js   # 构建生成的单文件油猴脚本（请勿直接手改词库）
├── package.json                  # 版本号与构建/校验/打包命令
├── src/
│   ├── en-catalog.json           # 从 Flightradar24 提取的完整英文原版词库
│   ├── en-groups/                # 按功能域拆分的 8 组英文词库
│   └── zh-groups/                # 对应的 8 组简体中文译文（修改词条请编辑这里）
├── scripts/
│   ├── extract-catalog.mjs       # 从导出文件重新提取并拆分英文词库
│   ├── build-userscript.mjs      # 校验语法并构建单文件油猴脚本
│   └── package-release.mjs       # 打包当前版本发布包与 SHA-256 摘要
└── LICENSE / LICENSE.zh-CN       # MITNC-1.0 协议文本
```

## 词库修改约束

修改 `src/zh-groups/group-*.json` 时，请务必遵守以下 `vue-i18n` 语法规则：

1. **键名与结构一致**：不要增删键名、改变层级或改动数组长度。
2. **占位符完整保留**：所有 `{xxx}`（包括内部空格，如 `{ depIata }`、`{ count }`）必须与英文原文逐字符一致。
3. **链接引用保留**：`@:xxx.yyy` 形式的引用不要翻译或改动。
4. **HTML 标签与属性保留**：如 `<strong>...</strong>`、`<span data-testid="...">...</span>` 必须原样保留。
5. **复数管道符分段数一致**：剔除字面量转义 `{'|'}` 后，中文与英文的真实 `|` 分段数量必须完全相同（例如英文为 2 段 `a | b`，中文也必须写为 2 段；英文为 3 段则中文也必须为 3 段）。
6. **保留航空标准代码**：航班号、呼号示例、注册号示例、ICAO/IATA 代码、品牌名、`UTC` 及 `units` 节点的标准符号请保持原样。

## 本地校验与构建

提交 Pull Request 前，请确保运行以下检查并通过：

```bash
npm run check
```

该命令会自动校验 8 组中文词库与 `src/en-catalog.json` 的完全一致性、重新生成 `flightradar24-zh-cn.user.js`，并执行 `node --check` 语法验证。

## 版本发布与打包流程

每次发布新版本时：

1. 更新 `package.json` 中的 `version` 字段与 `CHANGELOG.md`。
2. 运行 `npm run release:prepare`，确认校验通过并在 `dist/v<版本>/` 生成 `.user.js`、`.zip` 与 `SHA256SUMS.txt`。
3. 提交变更并推送 `main` 与 `v<版本>` 标签（例如 `git tag -a v1.0.1 -m "v1.0.1 ..." && git push origin main v1.0.1`）。
4. 使用 `gh release create v<版本>` 上传 `dist/v<版本>/` 下的 3 个发布包附件。

## 协议

提交贡献即表示你同意你的贡献按照本仓库的 [MITNC-1.0](LICENSE) 协议发布。
