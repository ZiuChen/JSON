# JSON 编辑器

在线 JSON / JSONC 编辑器：粘贴即格式化，支持 URL Params、XML、YAML 自动转 JSON，内置 JS 过滤和常用转换动作。

复刻自 uTools 插件「JSON 编辑器」v1.7.1 的完整交互，用 Vue 3 + TypeScript 重写成纯网站。

[English README](README.md)

在线使用：<https://ziuchen.github.io/JSON/>

## 功能

- **多格式嗅探**：粘贴 JSON、URL 参数（`a=1&b=2`）、XML、YAML 自动转成 JSON 并格式化
- **JSONC 支持**：允许 `//` 与 `/* */` 注释，格式化会保留注释
- **JS 过滤**：右侧表达式直接作用于解析后的 JSON（`this` 即数据），例如 `.key.subkey`、`[0][1]`、`.list.map(x => x.id)`，结果自动美化分栏展示
- **面包屑导航**：编辑器上方路径条实时跟随光标（`$ a b [0] tags`）；数组以 `[下标]` 呈现，超长路径折叠头部，点击任意段可跳回并选中该 key。路径为词法扫描，JSON 没写完时也能显示最近一层闭合容器
- **Minimap**：输入区自带缩略图，长文档快速定位（monaco 内核自带，零额外体积）
- **工具条**：重新格式化 `Alt+F`、折叠全部 `Alt+>`、展开全部 `Alt+Shift+>`、去除注释、压缩复制 `Alt+C`、压缩转义复制 `Alt+\`、转 XML 复制、转 TypeScript 复制
- **大整数保真**：`json-bigint` 解析，超过 `Number.MAX_SAFE_INTEGER` 的 ID 不丢精度
- **离线可用**：Service Worker 预缓存构建产物，第二次打开即为本地加载，断网也能用
- **其他**：拖拽 / 打开本地 `.json` 文件、`?json=` 与 `?file=` 预填、跟随系统深浅色

## 开发

```bash
vp install            # 安装依赖
vp run dev            # 起开发服务器
vp run -r test        # 跑单测
vp run -r build       # 构建
```

## uTools 插件

同一个 `apps/website` 也能打包成 uTools 插件（与网站共用一份源码）：

```bash
vp run website#build:utools   # 产出 apps/website/dist-utools
```

`dist-utools` 内已包含 `plugin.json`、`preload.js` 与 `logo.png`，在 uTools 开发者工具里直接「加载本地插件」指向该目录即可。base 会自动切换成相对路径 `./`，因为 uTools 是以本地文件方式加载 `index.html`。

插件入口（与官方版 JSON 编辑器一致）：

- 关键字 `Json`，或输入/粘贴一段 JSON
- 选中一个 `.json` 文件
- 输入 URL 参数（如 `a=1&b=2`），直接转成 JSON

检测到 `window.utools` 时，复制会走 uTools 的剪贴板桥而非 `navigator.clipboard`；纯网站环境自动降级。

子包：`apps/website`（站点本体）。

## 加载与缓存

- 首屏只加载应用外壳（约 400 KB），monaco 编辑器内核（约 3.4 MB）在后台按需拉取，期间展示带进度条的加载态；编辑器一挂载就撤掉遮罩，JSON 语言服务继续在后台加载——这部分失败时编辑器照常可用（仅高亮/格式化不可用），并以提示替代永久卡住的遮罩。
- 构建时生成 `sw-manifest.json`（含资源清单与版本号），`public/sw.js` 据此预缓存整站；缓存就绪后用 sonner 提示一次（按版本去重，更新版本才会再次提示）。
- 缓存只在 http(s) 下生效：dev server 与 uTools 产物（`file://`）都不注册 Service Worker，也不会弹缓存提示；`dist-utools` 里已剔除 `sw.js` 与 `sw-manifest.json`，插件目录本身就是本地副本。

## 部署

推送 `main` 分支会触发 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)，构建 `apps/website` 并发布到 GitHub Pages。

构建时通过 `VITE_BASE_PATH=/JSON/` 适配项目页子路径；本地构建默认挂在根路径。

## 结构

```
apps/website
├── src/components     # EditorPane / BreadcrumbNav / FooterBar / Snackbar / ui
├── src/core           # json/xml 解析与转换、JSON 路径词法器、monaco 封装、剪贴板
├── src/style.css      # Tailwind 4 + shadcn 变量 + 编辑器样式
└── tests              # 纯函数单测
```

技术栈：Vue 3 · TypeScript · Vite+ · Tailwind CSS 4 · shadcn-vue (reka-ui) · monaco-editor · iconify (mdi)。
