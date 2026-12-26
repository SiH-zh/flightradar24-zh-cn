import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(SCRIPT_DIR, '..');
const SRC_DIR = path.join(WORKSPACE, 'src');
const GROUPS_DIR = path.join(SRC_DIR, 'en-groups');

const dumpPath = process.argv[2];
if (!dumpPath) {
  console.error('用法：node scripts/extract-catalog.mjs <导出的英文语言包文件路径>');
  console.error('支持直接传入 JSON 文件（包含 messages 对象或根对象即词库），或包含 ```json ... ``` 代码块的文本文件。');
  process.exit(1);
}

const resolvedDumpPath = path.resolve(dumpPath);
if (!fs.existsSync(resolvedDumpPath)) {
  console.error(`找不到输入文件：${resolvedDumpPath}`);
  process.exit(1);
}

const GROUPS = {
  'group-1': [
    'meta', 'features_names', 'new_airport_features', 'new_airport_promo', 'items_of',
    'shortcuts', 'global', 'playback_component', 'date_time', 'date_time_short',
    'date_time_minimal', 'date_time_ago', 'date_time_in', 'date_periods', 'date_time_picker',
    'units', 'header', 'navigation', 'glossary', 'newsletter', 'pre_footer_cta',
    'map_controls', 'list_views', 'badges', 'search', 'schedule', 'operator', 'live',
    'month_short', 'month', 'day', 'on_board_settings_tooltip_text', 'oceanic_tracks',
    'receiver_status', 'receiver_status_help', 'web_gl', 'announcements', 'side_menu',
    'sidebar', 'map_page', 'listView', '3d_view'
  ],
  'group-2': ['aircraft', 'settings', 'weather'],
  'group-3': ['filters', 'widgets', 'views'],
  'group-4': ['airport', 'airport_panel', 'airport_history', 'airport_delay', 'disruptions', 'gps_jamming'],
  'group-5': ['data_aircraft', 'data_airlines', 'data_airports', 'data_index'],
  'group-6': ['data_flights', 'data_disruptions', 'data_pinned', 'data_statistics'],
  'group-7': [
    'auth', 'errors', 'plans', 'subscriptions', 'free_trial', 'sessionSuspended',
    'waiting_room', 'promo', 'cookie_consent', 'update_consent', 'cookies',
    'privacy_policy', 'ad_providers', 'user', 'involuntary_churn', 'jetphotos_promo',
    'grid', 'featureLocks', 'account', 'sign_up', 'delete_account',
    'mobile_terms_splash', 'multi_accounts', 'multi_accounts_activate', 'premium'
  ],
  'group-8': ['contributor', 'coverage', 'feed_stats', 'internal_features', 'base_components']
};

function countStrings(node) {
  if (typeof node === 'string') return 1;
  if (Array.isArray(node)) return node.reduce((acc, item) => acc + countStrings(item), 0);
  if (node && typeof node === 'object') {
    return Object.values(node).reduce((acc, item) => acc + countStrings(item), 0);
  }
  return 0;
}

const raw = fs.readFileSync(resolvedDumpPath, 'utf8');
const match = raw.match(/```json\s*([\s\S]*?)\s*```/);
const parsed = JSON.parse(match ? match[1] : raw);
const messages = (parsed && typeof parsed.messages === 'object') ? parsed.messages : parsed;
if (!messages || typeof messages !== 'object') {
  throw new Error('输入文件中未找到有效的词库对象');
}

const allKeys = Object.keys(messages);
const assigned = new Map();
for (const [groupName, keys] of Object.entries(GROUPS)) {
  for (const k of keys) {
    if (!(k in messages)) {
      throw new Error(`Key "${k}" in ${groupName} not found in messages`);
    }
    if (assigned.has(k)) {
      throw new Error(`Duplicate key "${k}" in ${assigned.get(k)} and ${groupName}`);
    }
    assigned.set(k, groupName);
  }
}

const missing = allKeys.filter((k) => !assigned.has(k));
if (missing.length > 0) {
  throw new Error(`Unassigned top-level keys: ${missing.join(', ')}`);
}

fs.mkdirSync(GROUPS_DIR, { recursive: true });
fs.mkdirSync(path.join(SRC_DIR, 'zh-groups'), { recursive: true });

fs.writeFileSync(
  path.join(SRC_DIR, 'en-catalog.json'),
  JSON.stringify(messages, null, 2) + '\n',
  'utf8'
);

let totalCount = 0;
for (const [groupName, keys] of Object.entries(GROUPS)) {
  const obj = {};
  for (const k of keys) obj[k] = messages[k];
  const count = countStrings(obj);
  totalCount += count;
  fs.writeFileSync(
    path.join(GROUPS_DIR, `${groupName}.json`),
    JSON.stringify(obj, null, 2) + '\n',
    'utf8'
  );
  console.log(`${groupName}: ${keys.length} top keys, ${count} strings`);
}

const origTotal = countStrings(messages);
console.log(`Top keys: ${allKeys.length}, Catalog strings: ${origTotal}, Grouped strings: ${totalCount}`);
if (origTotal !== totalCount) {
  throw new Error(`Count mismatch: catalog=${origTotal}, grouped=${totalCount}`);
}
