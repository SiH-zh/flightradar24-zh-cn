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
  let navEnToZh = null;
  let rawMergeLocaleMessage = null;
  let rawSetLocaleMessage = null;
  let isInternalI18nWrite = false;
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

  function overlayZhOntoIncoming(incoming, zhMaster) {
    if (incoming === null || typeof incoming !== 'object') {
      return (typeof zhMaster === 'string') ? zhMaster : incoming;
    }
    if (Array.isArray(incoming)) {
      if (Array.isArray(zhMaster) && zhMaster.length === incoming.length) {
        return deepClone(zhMaster);
      }
      return deepClone(incoming);
    }
    const out = {};
    for (const k of Object.keys(incoming)) {
      const iv = incoming[k];
      const zv = (zhMaster && typeof zhMaster === 'object' && !Array.isArray(zhMaster)) ? zhMaster[k] : undefined;
      if (zv === undefined) {
        out[k] = deepClone(iv);
      } else if (typeof iv === 'string' && typeof zv === 'string') {
        out[k] = zv;
      } else if (Array.isArray(iv) && Array.isArray(zv) && iv.length === zv.length) {
        out[k] = deepClone(zv);
      } else if (iv && typeof iv === 'object' && !Array.isArray(iv) && zv && typeof zv === 'object' && !Array.isArray(zv)) {
        out[k] = overlayZhOntoIncoming(iv, zv);
      } else {
        out[k] = deepClone(iv);
      }
    }
    return out;
  }

  function applyZhStyle(enabled) {
    const id = 'fr24-zh-style';
    let el = pageDoc.getElementById(id);
    if (!enabled) {
      if (el) el.remove();
      return;
    }
    if (!el && (pageDoc.head || pageDoc.documentElement)) {
      el = pageDoc.createElement('style');
      el.id = id;
      el.textContent = [
        '#aside-main-menu { font-family: "Open Sans", "PingFang SC", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif; }',
        '#aside-main-menu > div.bg-gray-1500 > div.grid { column-gap: 6px !important; justify-content: space-between; }',
        '#aside-main-menu > div.bg-gray-1500 > div.grid > a { flex: 1 1 0%; min-width: 0; padding: 2px; }',
        '#aside-main-menu > div.bg-gray-1500 > div.grid > a > span { font-size: 12px; line-height: 1.35; white-space: nowrap; font-family: "Open Sans", "PingFang SC", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif; }',
      ].join('\\n');
      (pageDoc.head || pageDoc.documentElement).appendChild(el);
    }
  }

  function rebuildZhCatalog() {
    zhEn = applyOverrides(deepMerge(origEn, ZH_MESSAGES), USER_CUSTOM_OVERRIDES);
    // 自动从官方 navigation 节点生成英->中映射，用于修复侧边菜单及其折叠子菜单静态缓存未响应问题
    const map = Object.create(null);
    const enNav = origEn && origEn.navigation;
    const zhNav = zhEn && zhEn.navigation;
    if (enNav && zhNav && typeof enNav === 'object' && typeof zhNav === 'object') {
      for (const k of Object.keys(enNav)) {
        const ev = enNav[k];
        const zv = zhNav[k];
        if (typeof ev === 'string' && typeof zv === 'string') {
          const et = ev.trim();
          const zt = zv.trim();
          if (et && zt && et !== zt) {
            map[et] = zt;
          }
        }
      }
    }
    navEnToZh = map;
  }

  function createProtectedEnMessages(sourceObj) {
    const backing = deepClone(sourceObj || {});
    return new Proxy(backing, {
      set(target, prop, value) {
        if (
          !isInternalI18nWrite &&
          typeof prop === 'string' &&
          value &&
          typeof value === 'object' &&
          !Array.isArray(value)
        ) {
          // 拦截 FR24 懒加载器 bn.global.messages.value['en'][ns] = c.default 直接属性赋值
          origEn[prop] = deepClone(value);
          rebuildZhCatalog();
          if (currentLang === 'zh' && zhEn && zhEn[prop] !== undefined) {
            target[prop] = deepClone(zhEn[prop]);
            return true;
          }
          target[prop] = deepClone(origEn[prop]);
          return true;
        }
        target[prop] = value;
        return true;
      }
    });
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

  function patchSideMenu() {
    if (currentLang !== 'zh' || !navEnToZh) return;
    const sideMenu = pageDoc.getElementById('aside-main-menu') || pageDoc.querySelector('[data-testid="sidemenu-content"]');
    if (!sideMenu) return;
    const walker = pageDoc.createTreeWalker(sideMenu, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === 1) {
        if (isInsideProtectedZone(node, SKIP_ATTR_TAGS)) continue;
        for (const attr of PATCH_ATTRS) {
          const val = node.getAttribute(attr);
          if (!val) continue;
          const trimmed = val.trim();
          const zh = navEnToZh[trimmed];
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
        const zh = navEnToZh[trimmed];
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
    patchSideMenu();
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
    if (domPatchScheduled) return;
    domPatchScheduled = true;
    const run = () => {
      domPatchScheduled = false;
      ensureToggleBtnPosition();
      if (currentLang === 'zh' && pageDoc.body) patchDomNode(pageDoc.body);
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
      scheduleDomPatch();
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

    applyZhStyle(currentLang === 'zh');

    if (i18nGlobal && origEn && zhEn && rawSetLocaleMessage) {
      isInternalI18nWrite = true;
      try {
        // 始终传入带 Proxy 保护的深拷贝对象：
        // 1) 防止 vue-i18n 原地篡改缓存的 zhEn / origEn
        // 2) 拦截 FR24 懒加载器直接执行 messages.value['en'][ns] = c.default 覆写中文
        const payload = currentLang === 'zh' ? zhEn : origEn;
        rawSetLocaleMessage('en', createProtectedEnMessages(payload));
      } finally {
        isInternalI18nWrite = false;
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

  let toggleParts = null;

  function applyBtnPlacement(btn, inHeader) {
    const base = [
      'display:' + (btnVisible ? 'inline-flex' : 'none'),
      'align-items:center',
      'justify-content:center',
      'height:28px',
      'padding:2px',
      'gap:2px',
      'border-radius:9999px',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif',
      'line-height:1',
      'cursor:pointer',
      'user-select:none',
      'white-space:nowrap',
      'flex-shrink:0',
      'pointer-events:auto',
      'backdrop-filter:blur(6px)',
      'box-sizing:border-box',
      'transition:all 0.18s ease',
    ];
    if (inHeader) {
      base.push('position:relative');
      base.push('margin:0');
    } else {
      base.push('position:fixed');
      base.push('top:12px');
      base.push('right:16px');
      base.push('z-index:2147483000');
    }
    btn.dataset.fr24Mode = inHeader ? 'header' : 'fixed';
    btn.style.cssText = base.join(';');
  }

  function updateToggleBtn() {
    if (!toggleBtn || !toggleParts) return;
    toggleBtn.style.display = btnVisible ? 'inline-flex' : 'none';
    const { zhSpan, enSpan } = toggleParts;
    if (currentLang === 'zh') {
      // 中文激活态：左侧“中”实心亮金选中滑块，右侧“EN”暗灰透明未选中
      toggleBtn.style.background = 'rgba(15, 23, 42, 0.72)';
      toggleBtn.style.border = '1px solid rgba(245, 194, 66, 0.75)';
      toggleBtn.style.boxShadow = '0 0 10px rgba(245, 194, 66, 0.32)';
      toggleBtn.title = '当前：专业中文（点击切换英文）';

      zhSpan.style.padding = '0 9px';
      zhSpan.style.background = '#f5c242';
      zhSpan.style.color = '#111827';
      zhSpan.style.fontSize = '12px';
      zhSpan.style.fontWeight = '700';
      zhSpan.style.boxShadow = '0 1px 4px rgba(0, 0, 0, 0.35)';

      enSpan.style.padding = '0 8px';
      enSpan.style.background = 'transparent';
      enSpan.style.color = 'rgba(255, 255, 255, 0.45)';
      enSpan.style.fontSize = '11px';
      enSpan.style.fontWeight = '500';
      enSpan.style.boxShadow = 'none';
    } else {
      // 英文未启用汉化态：整体素白低调，金色熄灭，“EN”纯白微底，“中”暗灰无底
      toggleBtn.style.background = 'rgba(255, 255, 255, 0.08)';
      toggleBtn.style.border = '1px solid rgba(255, 255, 255, 0.42)';
      toggleBtn.style.boxShadow = 'none';
      toggleBtn.title = '当前：English（点击切换中文）';

      zhSpan.style.padding = '0 8px';
      zhSpan.style.background = 'transparent';
      zhSpan.style.color = 'rgba(255, 255, 255, 0.42)';
      zhSpan.style.fontSize = '11px';
      zhSpan.style.fontWeight = '400';
      zhSpan.style.boxShadow = 'none';

      enSpan.style.padding = '0 8px';
      enSpan.style.background = 'rgba(255, 255, 255, 0.18)';
      enSpan.style.color = '#ffffff';
      enSpan.style.fontSize = '11px';
      enSpan.style.fontWeight = '600';
      enSpan.style.boxShadow = 'none';
    }
  }

  function ensureToggleBtnPosition() {
    if (!toggleBtn || !pageDoc.body) return;
    const rightContainer = pageDoc.querySelector('[data-testid="header__right-elements"]');
    if (rightContainer) {
      const clockEl = rightContainer.querySelector('[data-testid="header__current-time"]');
      const needsMove = toggleBtn.parentElement !== rightContainer ||
        (clockEl && toggleBtn.nextElementSibling !== clockEl);
      if (needsMove) {
        applyBtnPlacement(toggleBtn, true);
        if (clockEl) {
          rightContainer.insertBefore(toggleBtn, clockEl);
        } else {
          rightContainer.prepend(toggleBtn);
        }
        updateToggleBtn();
      } else if (toggleBtn.dataset.fr24Mode !== 'header') {
        applyBtnPlacement(toggleBtn, true);
        updateToggleBtn();
      }
    } else if (toggleBtn.parentElement !== pageDoc.body || toggleBtn.dataset.fr24Mode !== 'fixed') {
      applyBtnPlacement(toggleBtn, false);
      pageDoc.body.appendChild(toggleBtn);
      updateToggleBtn();
    }
  }

  function mountToggleBtn() {
    if (!pageDoc.body) return;
    if (toggleBtn && toggleBtn.isConnected) {
      ensureToggleBtnPosition();
      return;
    }
    const existing = pageDoc.getElementById('fr24-zh-toggle-btn');
    if (existing) existing.remove();

    const btn = pageDoc.createElement('button');
    btn.id = 'fr24-zh-toggle-btn';
    btn.type = 'button';
    btn.setAttribute('translate', 'no');

    const segBase = 'display:inline-flex;align-items:center;justify-content:center;height:22px;border-radius:9999px;line-height:1;transition:all 0.18s ease;';
    const zhSpan = pageDoc.createElement('span');
    zhSpan.textContent = '中';
    zhSpan.style.cssText = segBase;

    const enSpan = pageDoc.createElement('span');
    enSpan.textContent = 'EN';
    enSpan.style.cssText = segBase;

    btn.append(zhSpan, enSpan);
    toggleParts = { zhSpan, enSpan };

    btn.addEventListener('mouseenter', () => {
      btn.style.filter = 'brightness(1.1)';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.filter = 'none';
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      applyLanguage(currentLang === 'zh' ? 'en' : 'zh');
    });

    toggleBtn = btn;
    ensureToggleBtnPosition();
    updateToggleBtn();
  }

  function registerMenus() {
    gmMenu('切换中文 / 英文', () => applyLanguage(currentLang === 'zh' ? 'en' : 'zh'));
    gmMenu('显示 / 隐藏顶栏切换按钮', () => {
      btnVisible = !btnVisible;
      gmSet(STORE_BTN_VISIBLE, btnVisible);
      updateToggleBtn();
    });
  }

  function attachI18n(g) {
    if (i18nGlobal === g) return;
    i18nGlobal = g;
    rawMergeLocaleMessage = g.mergeLocaleMessage.bind(g);
    rawSetLocaleMessage = g.setLocaleMessage.bind(g);
    origEn = deepClone(g.getLocaleMessage('en'));
    rebuildZhCatalog();

    // 拦截懒加载组件（如 <i18n global> 的设置/显示页）运行时写入英文覆盖已汉化词库
    if (!g.__fr24ZhPatched) {
      g.__fr24ZhPatched = true;
      g.mergeLocaleMessage = function (locale, message) {
        if (isInternalI18nWrite || locale !== 'en' || !message || typeof message !== 'object') {
          return rawMergeLocaleMessage(locale, message);
        }
        origEn = deepMerge(origEn, message);
        rebuildZhCatalog();
        const payload = currentLang === 'zh'
          ? overlayZhOntoIncoming(message, zhEn)
          : deepClone(message);
        isInternalI18nWrite = true;
        try {
          return rawMergeLocaleMessage(locale, payload);
        } finally {
          isInternalI18nWrite = false;
        }
      };

      g.setLocaleMessage = function (locale, message) {
        if (isInternalI18nWrite || locale !== 'en' || !message || typeof message !== 'object') {
          return rawSetLocaleMessage(locale, message);
        }
        origEn = deepClone(message);
        rebuildZhCatalog();
        const payload = currentLang === 'zh' ? zhEn : origEn;
        isInternalI18nWrite = true;
        try {
          return rawSetLocaleMessage(locale, createProtectedEnMessages(payload));
        } finally {
          isInternalI18nWrite = false;
        }
      };
    }

    // 防止缺少的临时 locale 触发控制台警告
    isInternalI18nWrite = true;
    try {
      rawSetLocaleMessage('__fr24_refresh__', {});
    } finally {
      isInternalI18nWrite = false;
    }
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
