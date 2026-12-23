// 把 src/ui 打成单文件 dist/index.html：双击即可打开，不需要起服务器。
// 只做「去掉 import/export 后按依赖顺序拼接」，够用即可，不是通用打包器。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const ORDER = [
  'src/data/scales.js',
  'src/core/i18n.js',
  'src/core/text.js',
  'src/core/similarity.js',
  'src/core/preprocess.js',
  'src/core/rules.js',
  'src/core/result.js',
  'src/core/aiPayload.js',
  'src/core/aiClient.js',
  'src/core/engine.js',
  'src/ui/app.js'
];

const isImport = l => /^\s*import\s.+\sfrom\s+['"][^'"]+['"];?\s*$/.test(l);
const isReExport = l => /^\s*export\s*\{[^}]*\};?\s*$/.test(l);

const modules = ORDER.map(f => readFileSync(join(ROOT, f), 'utf8'));
const entries = modules.flatMap(src => [...src.matchAll(/\bexport\s+((?:async\s+)?function\s+[\w$]+|\b(?:const|let|class)\s+[\w$]+)/g)].map(m => m[1]));
const exports = entries.map(e => `Object.defineProperty(ns, '${e.match(/[\w$]+$/)[0]}', { get: () => ${e.match(/[\w$]+$/)[0]} });`).join('\n');
let js = modules
  .map(src => src.split('\n').filter(l => !(isImport(l) && !l.trim().startsWith('import * as')) && !isReExport(l)).join('\n'))
  .join('\n\n');
// 保留模块导入命名空间（engine 里的 R.foo），以及 export const/function 的本地名称。
js = js
  .replace(/^\s*import\s+\*\s+as\s+([\w$]+)\s+from\s+['"][^'"]+['"];?\s*$/gm, 'const $1 = coreAPI;')
  .replace(/\bexport\s+(?=(async\s+)?(function|const|let|class)\b)/g, '');

const bundle = `(function(){\n'use strict';\nconst coreAPI = {};\nconst ns = coreAPI;\n${js}\n${exports}\n})();\n`;

// 语法自检：用 new Function 编译一次，有语法错就立刻报出来
try {
  new Function(bundle);
} catch (err) {
  console.error('打包后语法错误：', err.message);
  process.exit(1);
}

const css = readFileSync(join(ROOT, 'src/ui/styles.css'), 'utf8');
let html = readFileSync(join(ROOT, 'src/ui/index.html'), 'utf8');
html = html
  .replace('<link rel="stylesheet" href="./styles.css">', `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="./app.js"></script>', `<script>\n${bundle}</script>`);

mkdirSync(join(ROOT, 'dist'), { recursive: true });
writeFileSync(join(ROOT, 'dist/index.html'), html, 'utf8');
// 同一份产物再写一份到 docs/：GitHub Pages 只能从仓库根或 /docs 发布，
// 这样线上演示页和本地单文件永远是同一次构建的结果。
writeFileSync(join(ROOT, 'docs/index.html'), html, 'utf8');

const kb = n => `${(Buffer.byteLength(n, 'utf8') / 1024).toFixed(1)} KB`;
console.log(`dist/index.html 已生成｜HTML ${kb(html)}｜其中 JS ${kb(bundle)}｜CSS ${kb(css)}`);
console.log('docs/index.html 已同步（GitHub Pages 用）');
