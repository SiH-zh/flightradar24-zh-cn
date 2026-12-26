import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(SCRIPT_DIR, '..');
const PKG_PATH = path.join(WORKSPACE, 'package.json');
const EN_CATALOG_PATH = path.join(WORKSPACE, 'src/en-catalog.json');
const ZH_GROUPS_DIR = path.join(WORKSPACE, 'src/zh-groups');
const OUTPUT_PATH = path.join(WORKSPACE, 'flightradar24-zh-cn.user.js');

const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
const enCatalog = JSON.parse(fs.readFileSync(EN_CATALOG_PATH, 'utf8'));

// Merge all zh-groups/*.json
const zhMerged = {};
const groupFiles = fs.readdirSync(ZH_GROUPS_DIR).filter((f) => f.endsWith('.json')).sort();
if (groupFiles.length !== 8) {
  throw new Error(`Expected 8 group JSON files in src/zh-groups, found ${groupFiles.length}: ${groupFiles.join(', ')}`);
}
for (const f of groupFiles) {
  const data = JSON.parse(fs.readFileSync(path.join(ZH_GROUPS_DIR, f), 'utf8'));
  for (const [k, v] of Object.entries(data)) {
    if (k in zhMerged) {
      throw new Error(`Duplicate top-level key "${k}" when merging ${f}`);
    }
    zhMerged[k] = v;
  }
}

function extractPlaceholders(str) {
  // Remove vue-i18n literal escapes like {'|'}
  const cleaned = str.replace(/\{'[^']*'\}/g, '');
  const matches = cleaned.match(/\{[^}]+\}/g) || [];
  return matches.sort();
}

function extractLinks(str) {
  const matches = str.match(/@:[a-zA-Z0-9_.-]+/g) || [];
  return matches.sort();
}

function extractHtmlTags(str) {
  const matches = str.match(/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^>]*)?>/g) || [];
  return matches.map((t) => {
    const m = t.match(/^<\/?([a-zA-Z][a-zA-Z0-9-]*)/);
    return (t.startsWith('</') ? '/' : '') + (m ? m[1].toLowerCase() : '');
  }).sort();
}

function countRealPipes(str) {
  const cleaned = str.replace(/\{'\|'\}/g, '');
  return (cleaned.match(/\|/g) || []).length;
}

function countEscapedPipes(str) {
  return (str.match(/\{'\|'\}/g) || []).length;
}

const errors = [];
const warnings = [];
let totalStrings = 0;
let translatedStrings = 0;
let identicalStrings = 0;

function validate(enNode, zhNode, p = '') {
  if (typeof enNode === 'string') {
    totalStrings++;
    if (typeof zhNode !== 'string') {
      errors.push(`[TYPE] ${p}: expected string, got ${typeof zhNode}`);
      return;
    }
    translatedStrings++;
    if (zhNode === enNode && /[a-zA-Z]{4,}/.test(enNode)) {
      identicalStrings++;
    }

    const enPh = extractPlaceholders(enNode);
    const zhPh = extractPlaceholders(zhNode);
    if (JSON.stringify(enPh) !== JSON.stringify(zhPh)) {
      errors.push(`[PLACEHOLDER] ${p}: en=${JSON.stringify(enPh)} zh=${JSON.stringify(zhPh)}\n  en: ${enNode}\n  zh: ${zhNode}`);
    }

    const enLinks = extractLinks(enNode);
    const zhLinks = extractLinks(zhNode);
    if (JSON.stringify(enLinks) !== JSON.stringify(zhLinks)) {
      errors.push(`[LINK] ${p}: en=${JSON.stringify(enLinks)} zh=${JSON.stringify(zhLinks)}`);
    }

    const enTags = extractHtmlTags(enNode);
    const zhTags = extractHtmlTags(zhNode);
    if (JSON.stringify(enTags) !== JSON.stringify(zhTags)) {
      errors.push(`[HTML] ${p}: en=${JSON.stringify(enTags)} zh=${JSON.stringify(zhTags)}\n  en: ${enNode}\n  zh: ${zhNode}`);
    }

    const enPipes = countRealPipes(enNode);
    const zhPipes = countRealPipes(zhNode);
    if (enPipes !== zhPipes) {
      errors.push(`[PLURAL_PIPE] ${p}: en=${enPipes} zh=${zhPipes}\n  en: ${enNode}\n  zh: ${zhNode}`);
    }

    const enEsc = countEscapedPipes(enNode);
    const zhEsc = countEscapedPipes(zhNode);
    if (enEsc !== zhEsc) {
      errors.push(`[ESCAPED_PIPE] ${p}: en=${enEsc} zh=${zhEsc}\n  en: ${enNode}\n  zh: ${zhNode}`);
    }
    return;
  }

  if (Array.isArray(enNode)) {
    if (!Array.isArray(zhNode)) {
      errors.push(`[TYPE] ${p}: expected array, got ${typeof zhNode}`);
      return;
    }
    if (enNode.length !== zhNode.length) {
      errors.push(`[ARRAY_LEN] ${p}: en=${enNode.length} zh=${zhNode.length}`);
      return;
    }
    enNode.forEach((item, idx) => validate(item, zhNode[idx], `${p}[${idx}]`));
    return;
  }

  if (enNode && typeof enNode === 'object') {
    if (!zhNode || typeof zhNode !== 'object' || Array.isArray(zhNode)) {
      errors.push(`[TYPE] ${p}: expected object, got ${typeof zhNode}`);
      return;
    }
    const enKeys = Object.keys(enNode);
    const zhKeys = Object.keys(zhNode);
    for (const k of enKeys) {
      if (!(k in zhNode)) {
        errors.push(`[MISSING_KEY] ${p ? p + '.' + k : k}`);
      } else {
        validate(enNode[k], zhNode[k], p ? `${p}.${k}` : k);
      }
    }
    for (const k of zhKeys) {
      if (!(k in enNode)) {
        warnings.push(`[EXTRA_KEY] ${p ? p + '.' + k : k}`);
      }
    }
    return;
  }
}

validate(enCatalog, zhMerged);

console.log(`Total strings: ${totalStrings}`);
console.log(`Present in ZH: ${translatedStrings} (${((translatedStrings / totalStrings) * 100).toFixed(2)}%)`);
console.log(`Unchanged (incl. proper nouns/symbols/units): ${identicalStrings}`);
if (warnings.length > 0) {
  console.log(`Warnings (${warnings.length}):`);
  warnings.slice(0, 20).forEach((w) => console.log('  ' + w));
}
if (errors.length > 0) {
  console.error(`Validation FAILED with ${errors.length} errors:`);
  errors.slice(0, 40).forEach((e) => console.error('  ' + e));
  process.exit(1);
}

console.log('Validation PASSED with 0 errors!');

const serializedZh = JSON.stringify(zhMerged);

const userscript = `// ==UserScript==
// @name         Flightradar24 专业中文汉化
// @namespace    https://github.com/SiH-zh/flightradar24-zh-cn
// @version      ${pkg.version}
// @description  通过注入 Flightradar24 原生 vue-i18n 语言包实现专业民航术语精准汉化，杜绝机翻误译缩写，支持一键中英切换与自定义词典覆盖
// @author       SiH-zh
// @license      LicenseRef-MITNC-1.0
// @homepageURL  https://github.com/SiH-zh/flightradar24-zh-cn
// @supportURL   https://github.com/SiH-zh/flightradar24-zh-cn/issues
// @updateURL    https://raw.githubusercontent.com/SiH-zh/flightradar24-zh-cn/main/flightradar24-zh-cn.user.js
// @downloadURL  https://raw.githubusercontent.com/SiH-zh/flightradar24-zh-cn/main/flightradar24-zh-cn.user.js
// @match        https://www.flightradar24.com/*
// @match        https://flightradar24.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// ==/UserScript==

(function () {
  'use strict';

  // =========================================================================
  // 1. 用户自定义术语覆盖（可按个人习惯直接修改或新增，优先级高于内置词库）
  //    示例键名可在下方词库中检索，支持任意层级嵌套路径：
  // =========================================================================
  const USER_CUSTOM_OVERRIDES = {
    // 'aircraft.info.squawk': '应答机 (Squawk)',
    // 'aircraft.info.ground_speed': '地速 (GS)',
    // 'aircraft.info.barometric_altitude': '气压高度',
  };

  // =========================================================================
  // 2. 非 vue-i18n 定点 DOM 兜底词典（主要覆盖 Google Maps 控件及个别硬编码）
  //    严格按完全匹配替换，不扫描航班号、呼号、注册号、机场代码与输入框
  // =========================================================================
  const DOM_EXACT_MAP = {
    'Keyboard shortcuts': '键盘快捷键',
    'Map Data': '地图数据',
    'Terms': '条款',
    'Report a map error': '报告地图错误',
    'Zoom in': '放大',
    'Zoom out': '缩小',
    'Toggle fullscreen view': '切换全屏视图',
    'Rotate map clockwise': '顺时针旋转地图',
    'Rotate map counterclockwise': '逆时针旋转地图',
    'Tilt map': '倾斜地图',
    'Center user location': '定位到当前位置',
    'Show additional map controls': '显示更多地图控件',
    'Hide additional map controls': '隐藏更多地图控件',
    'Open this area in Google Maps (opens a new window)': '在 Google 地图中打开此区域（新窗口）',
    'Click to toggle between metric and imperial units': '点击切换公制/英制单位',
    'Terms (opens in new tab)': '条款（新标签页打开）',
    'Report a map error (opens in new tab)': '报告地图错误（新标签页打开）',
    'Move left': '向左移动',
    'Move right': '向右移动',
    'Move up': '向上移动',
    'Move down': '向下移动',
    'Jump left by 75%': '向左跳动 75%',
    'Jump right by 75%': '向右跳动 75%',
    'Jump up by 75%': '向上跳动 75%',
    'Jump down by 75%': '向下跳动 75%',
    'To navigate the map with touch gestures double-tap and hold your finger on the map, then drag the map.': '使用触控手势浏览地图：双击并按住地图，然后拖动即可。',
    'Download on the App Store': '在 App Store 下载',
    'Get it on Google Play': '在 Google Play 获取',
    'Open menu': '打开菜单',
    'Flightradar24 - Flight Tracker': 'Flightradar24 - 实时航班追踪',
    'Find flights, airports and more': '搜索航班、机场等',
    'Flight number, airport, route or reg.': '航班号、机场、航线或注册号',
    'Hide top bar': '隐藏顶栏',
    'Full screen': '全屏',
    'Zoom timeline': '缩放时间轴',
    'Speed': '速度',
  };

  // =========================================================================
  // 3. 内置完整中文词库（对齐官方 vue-i18n，共 ${totalStrings} 条）
  // =========================================================================
  const ZH_MESSAGES = ${serializedZh};

  // =========================================================================
  // 4. 工具函数与持久化状态
  // =========================================================================
  const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const pageDoc = pageWin.document;

  const STORE_LANG = 'fr24_zh_lang';
  const STORE_BTN_VISIBLE = 'fr24_zh_btn_visible';

  const gmGet = typeof GM_getValue === 'function' ? GM_getValue : (k, d) => {
    try {
      const v = localStorage.getItem(k);
      return v === null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  };
  const gmSet = typeof GM_setValue === 'function' ? GM_setValue : (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  };
  const gmMenu = typeof GM_registerMenuCommand === 'function' ? GM_registerMenuCommand : () => {};

  let currentLang = gmGet(STORE_LANG, 'zh') === 'en' ? 'en' : 'zh';
  let btnVisible = gmGet(STORE_BTN_VISIBLE, true) !== false;

  let i18nGlobal = null;
  let origEn = null;
  let zhEn = null;
  let domObserver = null;
  let domPatchScheduled = false;
  let toggleBtn = null;

  const origTextNodes = new WeakMap();
  const origAttrs = new WeakMap();
  const SKIP_TEXT_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'SVG', 'PATH', 'CANVAS']);
  const SKIP_ATTR_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'SVG', 'PATH', 'CANVAS']);
  const PATCH_ATTRS = ['title', 'aria-label', 'placeholder'];

  function deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(deepClone);
    const out = {};
    for (const k of Object.keys(obj)) {
      out[k] = deepClone(obj[k]);
    }
    return out;
  }

  function deepMerge(target, source) {
    if (source === null || typeof source !== 'object' || Array.isArray(source)) {
      return deepClone(source);
    }
    const out = (target && typeof target === 'object' && !Array.isArray(target)) ? deepClone(target) : {};
    for (const k of Object.keys(source)) {
      const sv = source[k];
      if (sv && typeof sv === 'object' && !Array.isArray(sv) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = deepMerge(out[k], sv);
      } else {
        out[k] = deepClone(sv);
      }
    }
    return out;
  }

  function applyOverrides(target, overrides) {
    const out = deepClone(target);
    for (const [k, v] of Object.entries(overrides || {})) {
      if (k.includes('.')) {
        const parts = k.split('.');
        let cur = out;
        for (let i = 0; i < parts.length - 1; i++) {
          if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') {
            cur[parts[i]] = {};
          }
          cur = cur[parts[i]];
        }
        cur[parts[parts.length - 1]] = v;
      } else if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object') {
        out[k] = deepMerge(out[k], v);
      } else {
        out[k] = v;
      }
    }
    return out;
  }

  function findI18nGlobal() {
    const appEl = pageDoc.querySelector('#app');
    const app = appEl && appEl.__vue_app__;
    if (!app) return null;
    const provides = app._context && app._context.provides;
    if (!provides) return null;
    const syms = Object.getOwnPropertySymbols(provides);
    for (const s of syms) {
      const val = provides[s];
      if (val && val.global && val.allowComposition !== undefined && typeof val.global.getLocaleMessage === 'function') {
        return val.global;
      }
    }
    return null;
  }

  function isInsideProtectedZone(el, skipSet) {
    if (!el || el.nodeType !== 1) return false;
    if (skipSet.has(el.tagName)) return true;
    if (el.isContentEditable) return true;
    if (el.id === 'fr24-zh-toggle-btn') return true;
    return false;
  }

  function patchDomNode(root) {
    if (!root || currentLang !== 'zh') return;
    const walker = pageDoc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === 1) {
        if (isInsideProtectedZone(node, SKIP_ATTR_TAGS)) continue;
        for (const attr of PATCH_ATTRS) {
          const val = node.getAttribute(attr);
          if (!val) continue;
          const trimmed = val.trim();
          const zh = DOM_EXACT_MAP[trimmed];
          if (zh) {
            let map = origAttrs.get(node);
            if (!map) { map = {}; origAttrs.set(node, map); }
            if (!(attr in map)) map[attr] = val;
            if (val !== zh) node.setAttribute(attr, zh);
          }
        }
      } else if (node.nodeType === 3) {
        const parent = node.parentElement;
        if (!parent || isInsideProtectedZone(parent, SKIP_TEXT_TAGS)) continue;
        const raw = node.nodeValue;
        const trimmed = raw && raw.trim();
        if (!trimmed) continue;
        const zh = DOM_EXACT_MAP[trimmed];
        if (zh) {
          if (!origTextNodes.has(node)) {
            origTextNodes.set(node, raw);
          }
          const replaced = raw.replace(trimmed, zh);
          if (raw !== replaced) node.nodeValue = replaced;
        }
      }
    }
  }

  function restoreDom() {
    if (!pageDoc.body) return;
    const walker = pageDoc.createTreeWalker(pageDoc.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === 1) {
        const map = origAttrs.get(node);
        if (map) {
          for (const [attr, origVal] of Object.entries(map)) {
            node.setAttribute(attr, origVal);
          }
        }
      } else if (node.nodeType === 3) {
        const origVal = origTextNodes.get(node);
        if (origVal !== undefined && node.nodeValue !== origVal) {
          node.nodeValue = origVal;
        }
      }
    }
  }

  function scheduleDomPatch() {
    if (currentLang !== 'zh' || domPatchScheduled) return;
    domPatchScheduled = true;
    const run = () => {
      domPatchScheduled = false;
      if (pageDoc.body) patchDomNode(pageDoc.body);
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(run);
    } else {
      setTimeout(run, 16);
    }
  }

  function startDomObserver() {
    if (domObserver || !pageDoc.body) return;
    domObserver = new MutationObserver(() => {
      if (currentLang === 'zh') scheduleDomPatch();
    });
    domObserver.observe(pageDoc.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: PATCH_ATTRS,
    });
  }

  function triggerI18nRefresh(g) {
    // 切换一次临时 locale 再切回 'en'，强制已挂载组件立即响应语言包变更
    const prev = g.locale && g.locale.value;
    if (prev && g.locale) {
      g.locale.value = '__fr24_refresh__';
      g.locale.value = prev;
    }
  }

  function applyLanguage(lang) {
    currentLang = lang === 'en' ? 'en' : 'zh';
    gmSet(STORE_LANG, currentLang);

    const html = pageDoc.documentElement;
    if (html) {
      if (currentLang === 'zh') {
        html.setAttribute('translate', 'no');
        html.classList.add('notranslate');
      } else {
        html.removeAttribute('translate');
        html.classList.remove('notranslate');
      }
    }

    if (i18nGlobal && origEn && zhEn) {
      if (currentLang === 'zh') {
        i18nGlobal.setLocaleMessage('en', zhEn);
      } else {
        i18nGlobal.setLocaleMessage('en', origEn);
      }
      triggerI18nRefresh(i18nGlobal);
    }

    if (currentLang === 'zh') {
      scheduleDomPatch();
      if (zhEn && zhEn.meta && zhEn.meta.title && pageDoc.title.includes('Live Flight Tracker')) {
        pageDoc.title = pageDoc.title
          .replace('Live Flight Tracker', '全球实时航班追踪')
          .replace('Real-Time Flight Tracker Map', '实时航班追踪地图');
      }
    } else {
      restoreDom();
      if (pageDoc.title.includes('全球实时航班追踪')) {
        pageDoc.title = pageDoc.title
          .replace('全球实时航班追踪', 'Live Flight Tracker')
          .replace('实时航班追踪地图', 'Real-Time Flight Tracker Map');
      }
    }

    updateToggleBtn();
  }

  function updateToggleBtn() {
    if (!toggleBtn) return;
    toggleBtn.style.display = btnVisible ? 'inline-flex' : 'none';
    toggleBtn.textContent = currentLang === 'zh' ? '中 / EN' : 'EN / 中';
    toggleBtn.title = currentLang === 'zh'
      ? '当前：专业中文（点击切换英文）'
      : '当前：English（点击切换中文）';
    toggleBtn.style.borderColor = currentLang === 'zh'
      ? 'rgba(245, 194, 66, 0.7)'
      : 'rgba(148, 163, 184, 0.45)';
    toggleBtn.style.color = currentLang === 'zh' ? '#f5c242' : '#e2e8f0';
  }

  function mountToggleBtn() {
    if (toggleBtn || !pageDoc.body) return;
    const btn = pageDoc.createElement('button');
    btn.id = 'fr24-zh-toggle-btn';
    btn.type = 'button';
    btn.setAttribute('translate', 'no');
    btn.style.cssText = [
      'position:fixed',
      'left:12px',
      'bottom:28px',
      'z-index:2147483000',
      'display:inline-flex',
      'align-items:center',
      'justify-content:center',
      'padding:4px 10px',
      'border-radius:9999px',
      'border:1px solid rgba(245,194,66,0.7)',
      'background:rgba(15,23,42,0.82)',
      'color:#f5c242',
      'font-size:12px',
      'font-weight:600',
      'line-height:1.2',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif',
      'cursor:pointer',
      'backdrop-filter:blur(6px)',
      'box-shadow:0 2px 10px rgba(0,0,0,0.35)',
      'user-select:none',
      'transition:transform 0.15s ease,opacity 0.15s ease',
      'opacity:0.88',
    ].join(';');
    btn.addEventListener('mouseenter', () => { btn.style.opacity = '1'; btn.style.transform = 'translateY(-1px)'; });
    btn.addEventListener('mouseleave', () => { btn.style.opacity = '0.88'; btn.style.transform = 'none'; });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      applyLanguage(currentLang === 'zh' ? 'en' : 'zh');
    });
    pageDoc.body.appendChild(btn);
    toggleBtn = btn;
    updateToggleBtn();
  }

  function registerMenus() {
    gmMenu('切换中文 / 英文', () => applyLanguage(currentLang === 'zh' ? 'en' : 'zh'));
    gmMenu('显示 / 隐藏悬浮切换按钮', () => {
      btnVisible = !btnVisible;
      gmSet(STORE_BTN_VISIBLE, btnVisible);
      updateToggleBtn();
    });
  }

  function attachI18n(g) {
    if (i18nGlobal === g) return;
    i18nGlobal = g;
    origEn = deepClone(g.getLocaleMessage('en'));
    zhEn = applyOverrides(deepMerge(origEn, ZH_MESSAGES), USER_CUSTOM_OVERRIDES);
    // 防止缺少的临时 locale 触发控制台警告
    g.setLocaleMessage('__fr24_refresh__', {});
    g.missingWarn = false;
    g.fallbackWarn = false;
    applyLanguage(currentLang);
  }

  function init() {
    // 提前设置 translate="no" 防止浏览器自带翻译抢先介入
    if (currentLang === 'zh' && pageDoc.documentElement) {
      pageDoc.documentElement.setAttribute('translate', 'no');
      pageDoc.documentElement.classList.add('notranslate');
    }

    registerMenus();

    const tryAttach = () => {
      if (pageDoc.body) {
        mountToggleBtn();
        startDomObserver();
      }
      const g = findI18nGlobal();
      if (g) {
        attachI18n(g);
        return true;
      }
      return false;
    };

    if (tryAttach()) return;

    const startTime = Date.now();
    const timer = setInterval(() => {
      if (tryAttach() || Date.now() - startTime > 30000) {
        clearInterval(timer);
      }
    }, 50);

    // 额外监听 DOM 准备完成事件，确保在 SPA 重挂载后仍能接管
    const onReady = () => {
      mountToggleBtn();
      startDomObserver();
      const g = findI18nGlobal();
      if (g) attachI18n(g);
    };
    if (pageDoc.readyState === 'loading') {
      pageDoc.addEventListener('DOMContentLoaded', onReady, { once: true });
    } else {
      onReady();
    }
  }

  init();
})();
`;

fs.writeFileSync(OUTPUT_PATH, userscript, 'utf8');
const stats = fs.statSync(OUTPUT_PATH);
console.log(`Generated ${OUTPUT_PATH} (${(stats.size / 1024).toFixed(1)} KB)`);
