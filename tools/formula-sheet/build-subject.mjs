// Build the PCM formula sheet page from physics/chemistry/mathematics.json.
//   node build-subject.mjs <repoRoot> <physics|chemistry|mathematics> <out.html>  (reads <subject>.sym.json)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const [, , ROOT, ONLY, OUT] = process.argv;
const HERE = new URL('../../analysis/formula-sheet/', import.meta.url).pathname; // the <subject>.sym.json files (student data, gitignored)
const require = createRequire(path.join(ROOT, 'web/package.json'));
const katex = require('katex');
const KDIR = path.dirname(require.resolve('katex/package.json'));

const SUBJECTS = [
  { file: 'physics', name: 'Physics', cls: 'phy' },
  { file: 'chemistry', name: 'Chemistry', cls: 'chem' },
  { file: 'mathematics', name: 'Mathematics', cls: 'math' },
];
const PAPERS = 'Mock 1, Mock 2 and FT3 to FT9';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const errors = [];
const tex = (src, display, where) => {
  try { return katex.renderToString(src, { displayMode: display, throwOnError: true, strict: 'ignore', output: 'html' }); }
  catch (e) { errors.push(`${where}: ${e.message.slice(0, 120)}`); return `<code>${esc(src)}</code>`; }
};
const prose = (s) => esc(s).replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
function rich(s = '', where) {
  if (/(^|[^*])\*(?!\*)/.test(s.replace(/\$\$[\s\S]+?\$\$|\$[^$]+?\$/g, '').replace(/\*\*/g, ''))) errors.push(`${where}: single *`);
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;
  let out = '', last = 0, m;
  while ((m = re.exec(s))) {
    out += prose(s.slice(last, m.index)) + (m[1] != null ? `<span class="dm">${tex(m[1], true, where)}</span>` : tex(m[2], false, where));
    last = re.lastIndex;
  }
  out += prose(s.slice(last));
  if (s.replace(re, '').includes('$')) errors.push(`${where}: unbalanced $`);
  return out;
}

const data = SUBJECTS.filter((s) => s.file === ONLY).map((s) => ({ ...s, ...JSON.parse(fs.readFileSync(path.join(HERE, `${s.file}.sym.json`), 'utf8')) }));
if (!data.length) throw new Error(`unknown subject ${ONLY}`);
const S = data[0];
const stats = data.map((s) => ({
  name: s.name,
  topics: s.topics.length,
  entries: s.topics.reduce((n, t) => n + t.entries.length, 0),
  questions: new Set(s.topics.flatMap((t) => t.entries.flatMap((e) => e.from || []))).size,
}));
const total = stats.reduce((a, s) => ({ entries: a.entries + s.entries, questions: a.questions + s.questions }), { entries: 0, questions: 0 });
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const body = data.map((s) => `
<section class="subject ${s.cls}" id="${s.file}">
  <header class="subject-head">
    <h2>${s.name}</h2>
    <p class="count">${s.topics.length} topics · ${s.topics.reduce((n, t) => n + t.entries.length, 0)} formulas</p>
  </header>
  ${s.topics.map((t) => `
  <div class="topic" id="${s.file}-${slug(t.topic)}">
    ${t.entries.map((e, i) => `
    <div class="entry">
      <p class="name"><span class="dash">–</span><span class="t">${esc(t.topic)}</span><span class="sl">/</span><span class="c">${rich(e.concept, `${t.topic} concept ${i}`)}</span></p>
      <div class="f"><div class="fx">${rich(e.formula, `${t.topic}/${e.concept} formula`)}</div>${(e.symbols || []).length ? `<dl class="sym">${e.symbols.map(([k, v], n) => `<div><dt>${rich(k, `${t.topic}/${e.concept} sym ${n}`)}</dt><dd>${rich(v, `${t.topic}/${e.concept} sym ${n}`)}</dd></div>`).join('')}</dl>` : ''}${e.detail ? `<div class="d">${rich(e.detail, `${t.topic}/${e.concept} detail`)}</div>` : ''}</div>
    </div>`).join('')}
  </div>`).join('')}
</section>`).join('');

const toc = `<ol class="topics ${S.cls}">${S.topics.map((t) => `<li><a href="#${S.file}-${slug(t.topic)}">${esc(t.topic)}</a><span>${t.entries.length}</span></li>`).join('')}</ol>`;

let kcss = fs.readFileSync(path.join(KDIR, 'dist/katex.min.css'), 'utf8');
kcss = kcss.replace(/@font-face\{[^}]*\}/g, (block) => {
  const m = block.match(/url\(fonts\/([^)]+\.woff2)\)/);
  if (!m) return '';
  const b64 = fs.readFileSync(path.join(KDIR, 'dist/fonts', m[1])).toString('base64');
  return block.replace(/src:[^;}]+/, `src:url(data:font/woff2;base64,${b64}) format("woff2")`);
});

const html = `<title>${S.name} Formula Sheet</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&family=IBM+Plex+Sans+Condensed:wght@500;600&display=swap">
<style>
/* Layout: one calm reading column; each subject gets its own ink colour, used only on the rule and labels. */
:root {
  --paper: #fbfaf7; --ink: #1d2230; --muted: #6a7080; --rule: #e4e2dc; --wash: #f3f1ec;
  --phy: #2f5aa8; --chem: #2d7a57; --math: #9a3b63;
  --display: "Fraunces", Georgia, "Times New Roman", serif;
  --body: "Source Serif 4", Georgia, "Times New Roman", serif;
  --label: "IBM Plex Sans Condensed", "Arial Narrow", system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {
  --paper: #14161c; --ink: #e8e9ee; --muted: #9aa0ae; --rule: #2a2e38; --wash: #1b1e26;
  --phy: #7fa6ee; --chem: #6fc79c; --math: #e58fb4; color-scheme: dark } }
:root[data-theme="dark"] {
  --paper: #14161c; --ink: #e8e9ee; --muted: #9aa0ae; --rule: #2a2e38; --wash: #1b1e26;
  --phy: #7fa6ee; --chem: #6fc79c; --math: #e58fb4; color-scheme: dark }
${kcss}
body { background: var(--paper); color: var(--ink); font: 16px/1.55 var(--body); }
.wrap { max-width: 46rem; margin: 0 auto; padding-inline: 16px; padding-block: 2.5rem 4rem; }
a { color: inherit; text-decoration: none; }
h1, h2 { font-family: var(--display); font-weight: 600; letter-spacing: -0.01em; line-height: 1.1; margin: 0; text-wrap: balance; }
h1 { font-size: clamp(2.1rem, 6vw, 3rem); }
h2 { font-size: 1.9rem; }
.eyebrow, .count, .toc-item b { font-family: var(--label); text-transform: uppercase; letter-spacing: 0.08em; font-size: 0.75rem; font-weight: 600; color: var(--muted); }
.cover { display: grid; gap: 0.8rem; padding-bottom: 1.6rem; border-bottom: 1px solid var(--ink); }
.cover p { margin: 0; max-width: 38rem; color: var(--muted); }
.toc { display: grid; gap: 0.5rem; margin: 1.6rem 0 0; }
.toc-item { display: grid; grid-template-columns: 7.5rem minmax(0, 1fr); gap: 0.8rem; align-items: baseline; padding: 0.55rem 0; border-bottom: 1px solid var(--rule); font-size: 0.88rem; color: var(--muted); }
.toc-item.phy b { color: var(--phy); } .toc-item.chem b { color: var(--chem); } .toc-item.math b { color: var(--math); }
.subject { margin-top: 3.2rem; --accent: var(--phy); }
.subject.chem { --accent: var(--chem); } .subject.math { --accent: var(--math); }
.subject-head { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; flex-wrap: wrap; padding-bottom: 0.6rem; border-bottom: 2px solid var(--accent); margin-bottom: 0.4rem; }
.subject-head h2 { color: var(--accent); }
.topic { padding: 0.3rem 0 0.2rem; border-bottom: 1px solid var(--rule); }
.entry { padding: 0.75rem 0 0.7rem; break-inside: avoid; }
.entry + .entry { border-top: 1px dashed var(--rule); }
.name { margin: 0 0 0.35rem; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.4rem; }
.dash { color: var(--accent); font-weight: 600; }
.t { font-family: var(--label); font-weight: 500; font-size: 0.86rem; letter-spacing: 0.02em; color: var(--muted); }
.sl { color: var(--rule); }
.c { font-weight: 600; }
.f { margin-left: 0.15rem; padding: 0.15rem 0 0.15rem 0.9rem; border-left: 3px solid var(--accent); display: grid; gap: 0.2rem; min-width: 0; }
.fx { overflow-x: auto; overflow-y: hidden; }
.d { font-size: 0.88rem; color: var(--muted); }
.dm { display: block; overflow-x: auto; overflow-y: hidden; }
.katex { font-size: 1.06em; }
h1.phy { color: var(--phy); } h1.chem { color: var(--chem); } h1.math { color: var(--math); }
.topics { list-style: none; margin: 0.4rem 0 0; padding: 0; columns: 2 15rem; column-gap: 2rem; }
.topics li { display: flex; justify-content: space-between; gap: 1rem; padding: 0.32rem 0; border-bottom: 1px solid var(--rule); font-size: 0.9rem; break-inside: avoid; }
.topics span { color: var(--muted); font-family: var(--label); font-size: 0.78rem; }
.sym { margin: 0.25rem 0 0.1rem; display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 0.12rem 1.4rem; font-size: 0.86rem; }
.sym > div { display: grid; grid-template-columns: minmax(2.4rem, max-content) minmax(0, 1fr); gap: 0.55rem; align-items: baseline; min-width: 0; }
.sym dt { margin: 0; text-align: right; }
.sym dd { margin: 0; color: var(--muted); }
.sym .katex { font-size: 1em; }
.subject-head { display: none; } .subject { border-top: 2px solid var(--accent); }
.sym + .d { margin-top: 0.2rem; padding-top: 0.25rem; border-top: 1px dotted var(--rule); }
@page { size: A4; margin: 15mm 15mm 16mm; }
@media print {
  :root { --paper: #fff; --ink: #111; --muted: #555; --rule: #d8d6d0; --phy: #2a4f95; --chem: #24684a; --math: #8a3157; }
  body { font-size: 10.5pt; }
  .wrap { max-width: none; padding: 0; }
  .subject { margin-top: 1.6rem; }
  .subject-head { break-after: avoid; }
}
</style>
<div class="wrap">
  <header class="cover">
    <p class="eyebrow">MockMitra · BITSAT revision</p>
    <h1 class="${S.cls}">${S.name} Formula Sheet</h1>
    <p>Only the formulas and facts behind the ${total.questions} ${S.name} questions you got wrong or did not attempt in ${PAPERS}. Under each formula, every symbol is explained.</p>
  </header>
  <nav class="toc"><p class="eyebrow">${S.topics.length} topics · ${total.entries} formulas</p>${toc}</nav>
  ${body}
</div>`;

fs.writeFileSync(OUT, html);
console.log(errors.length ? 'ERRORS:\n  ' + errors.join('\n  ') : 'render: OK');
console.log(stats.map((s) => `${s.name}: ${s.topics} topics, ${s.entries} entries, ${s.questions} questions`).join('\n'), `\n${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
