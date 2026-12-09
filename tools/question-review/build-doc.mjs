// Render one question document (data/<subject>-<kind>.json) to HTML and PDF.
//   node tools/question-review/build-doc.mjs analysis/question-review/data/physics-mistakes.json analysis/question-review/out/physics-mistakes.pdf
// Corrections from fixes.mjs are applied here; the database is not changed. Needs Google Chrome and pdfinfo (poppler).
// Mistakes: grouped by topic, each question shows your answer, the correct one and the explanation.
// Unattempted: practice layout, questions by topic, then answers and explanations at the end.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const [, , IN, OUT] = process.argv;
const require = createRequire(new URL('../../web/package.json', import.meta.url));
const katex = require('katex');
const KDIR = path.dirname(require.resolve('katex/package.json'));
const doc = JSON.parse(fs.readFileSync(IN, 'utf8'));
const { FIXES, TOPIC_ALIAS } = await import(new URL('./fixes.mjs', import.meta.url));
const unused = [];
const swap = (s, pairs, where) => (pairs || []).reduce((t, [a, b]) => { if (!t.includes(a)) unused.push(`${where}: "${a.slice(0, 40)}"`); return t.split(a).join(b); }, s);
for (const q of doc.questions) {
  const f = FIXES[q.ref]; const alias = TOPIC_ALIAS[(q.topic || '').trim().toLowerCase()];
  if (alias) q.topic = alias;
  if (!f) continue;
  q.text = swap(q.text, f.text, `${q.ref} text`);
  q.explanation = swap(q.explanation, f.explanation, `${q.ref} explanation`);
  for (const o of q.options) o.text = swap(o.text, f.options?.[o.key], `${q.ref} (${o.key})`);
  if (f.topic) q.topic = f.topic;
  if (f.answer) q.answer = f.answer;
  if (f.note) q.explanation += `\n\n**Note:** ${f.note}`;
  q.fixed = true;
}
const papers = JSON.parse(fs.readFileSync(path.join(path.dirname(IN), 'papers.json'), 'utf8'));
const MISTAKES = doc.kind === 'mistakes';
const SUBJ = { Physics: 'phy', Chemistry: 'chem', Mathematics: 'math', 'English Proficiency': 'eng', 'Logical Reasoning': 'lr' }[doc.subject] || 'phy';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const errors = [];
const MATH = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
function rich(text = '', where = '') {
  return String(text).split(MATH).map((p, i) => {
    if (i % 2 === 0) return esc(p).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
    const display = p.startsWith('$$');
    const tex = display ? p.slice(2, -2) : p.slice(1, -1);
    const tall = !display && /\\[dt]?frac|\\begin|\\sum|\\int/.test(tex);
    try { const h = katex.renderToString(tex, { displayMode: display, throwOnError: true, strict: 'ignore', output: 'html' }); return tall ? `<span class="tall">${h}</span>` : h; }
    catch (e) { errors.push(`${where}: ${e.message.slice(0, 100)}`); return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', output: 'html' }); }
  }).join('');
}
const fig = (src, cls = 'fig') => (src ? `<img class="${cls}" src="${src}" alt="">` : '');
const mmss = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);

// Papers sometimes reuse a question: keep the first copy and note the other paper on it.
{
  const seen = new Map();
  const norm = (q) => [q.text, q.image, ...q.options.map((o) => `${o.text}${o.image || ''}`)].join('|').replace(/\\ldots/g, '\\dots').replace(/\s+/g, '');
  doc.questions = doc.questions.filter((q) => {
    const k = norm(q);
    if (seen.has(k)) { (seen.get(k).also ||= []).push(`${q.paper} Q${q.number}`); return false; }
    seen.set(k, q); return true;
  });
}
// Group by topic (case-insensitive), biggest group first; inside a topic keep paper order.
const order = papers.map((p) => p.paper);
const groups = new Map();
for (const q of doc.questions) {
  const k = (q.topic || 'Untagged').trim().toLowerCase();
  if (!groups.has(k)) groups.set(k, { topic: (q.topic || 'Untagged').trim(), qs: [] });
  groups.get(k).qs.push(q);
}
const topics = [...groups.values()].sort((a, b) => b.qs.length - a.qs.length || a.topic.localeCompare(b.topic));
let n = 0;
for (const t of topics) { t.qs.sort((a, b) => order.indexOf(a.paper) - order.indexOf(b.paper) || a.number - b.number); for (const q of t.qs) q.n = ++n; }

function optionList(q, reveal) {
  const grid = q.options.length === 4 && q.options.every((o) => o.image && !o.text.trim());
  return `<ol class="opts${grid ? ' grid' : ''}">${q.options.map((o) => {
    const right = reveal && o.key === q.answer, mine = reveal && o.key === q.chosen;
    const tag = right ? '<span class="tag ok">Correct</span>' : mine ? '<span class="tag bad">Your answer</span>' : '';
    return `<li class="${right ? 'right' : ''} ${mine && !right ? 'mine' : ''}"><span class="k">${esc(o.key)}</span><div class="ot">${rich(o.text, `${q.ref} (${o.key})`)}${fig(o.image, 'ofig')}</div>${tag}</li>`;
  }).join('')}</ol>`;
}
const meta = (q) => [q.difficulty, MISTAKES ? `${mmss(q.timeSpentSec)} spent` : q.sectionNotTaken ? 'section not taken' : ''].filter(Boolean).map((m) => `<span>${esc(m)}</span>`).join('');
const refs = (q) => `${esc(q.paper)} · Q${q.number}${q.also ? ` <i class="also">also ${esc(q.also.join(', '))}</i>` : ''}`;
const head = (q) => `<header class="qh"><b class="num">${q.n}</b><span class="ref">${refs(q)}</span>${meta(q)}</header>`;
const explanation = (q) => `<div class="exp"><p class="lbl">Explanation</p>${rich(q.explanation, `${q.ref} explanation`)}${fig(q.explanationImage)}</div>`;

const questionsHtml = topics.map((t) => `
<section class="topic">
  <h2>${esc(t.topic)} <span>${t.qs.length}</span></h2>
  ${t.qs.map((q) => `
  <article class="q">
    ${head(q)}
    <div class="qt">${rich(q.text, `${q.ref} text`)}</div>${fig(q.image)}
    ${optionList(q, false)}
  </article>`).join('')}
</section>`).join('');

const answersHtml = `
<section class="answers">
  <h2 class="ah">Answers and explanations</h2>
  <div class="key">${topics.flatMap((t) => t.qs).map((q) => `<span><b>${q.n}</b> ${esc(q.answer)}</span>`).join('')}</div>
  ${topics.flatMap((t) => t.qs).map((q) => `
  <article class="a">
    <header class="qh"><b class="num">${q.n}</b><span class="ref">${refs(q)}</span><span class="ans">Answer (${esc(q.answer)})</span>${q.chosen ? `<span class="mine">you chose (${esc(q.chosen)})</span>` : ''}</header>
    ${rich(q.explanation, `${q.ref} explanation`)}${fig(q.explanationImage)}
  </article>`).join('')}
</section>`;

const perPaper = order.map((p) => [p, doc.questions.filter((q) => q.paper === p).length]).filter(([, c]) => c);
const notTaken = papers.filter((p) => p.notTaken.includes(doc.subject)).map((p) => p.paper);
const subjName = doc.subject.replace(' Proficiency', '');
const title = `${subjName}: ${MISTAKES ? 'Mistakes' : 'Unattempted'}`;
const intro = MISTAKES
  ? `The ${doc.questions.length} ${doc.subject} questions you answered wrongly in your ${papers.length} BITSAT papers. Try them again first; the answer key, your original answer and the explanations are at the end.`
  : `The ${doc.questions.length} ${doc.subject} questions you left unanswered in your ${papers.length} BITSAT papers. Try them first; answers and explanations are at the end.`;

let kcss = fs.readFileSync(path.join(KDIR, 'dist/katex.min.css'), 'utf8').replace(/@font-face\{[^}]*\}/g, (block) => {
  const m = block.match(/url\(fonts\/([^)]+\.woff2)\)/);
  return m ? block.replace(/src:[^;}]+/, `src:url(data:font/woff2;base64,${fs.readFileSync(path.join(KDIR, 'dist/fonts', m[1])).toString('base64')}) format("woff2")`) : '';
});

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&family=IBM+Plex+Sans+Condensed:wght@500;600&display=swap">
<style>
:root { --paper:#fff; --ink:#15192a; --muted:#5d6374; --rule:#dedcd6; --wash:#f5f3ee; --ok:#1f7a4d; --okw:#e8f4ed; --bad:#b4372f; --badw:#fbeceb;
  --phy:#2a4f95; --chem:#24684a; --math:#8a3157; --eng:#8a5a12; --lr:#4b3f99; --accent:var(--${SUBJ});
  --display:"Fraunces",Georgia,serif; --body:"Source Serif 4",Georgia,serif; --label:"IBM Plex Sans Condensed","Arial Narrow",system-ui,sans-serif; }
${kcss}
* { box-sizing: border-box; }
body { margin:0; background:var(--paper); color:var(--ink); font:10.5pt/1.5 var(--body); }
.wrap { max-width: 46rem; margin: 0 auto; padding: 2rem 16px 3rem; }
h1, h2 { font-family: var(--display); font-weight: 600; margin: 0; line-height: 1.15; }
.cover { padding-bottom: 1.2rem; border-bottom: 2px solid var(--accent); }
.eyebrow, .qh, .lbl, .stats dt, h2 span, .key { font-family: var(--label); letter-spacing: .04em; }
.eyebrow { text-transform: uppercase; font-size: 8pt; font-weight: 600; color: var(--muted); margin: 0 0 .4rem; letter-spacing: .1em; }
h1 { font-size: 26pt; color: var(--accent); }
.cover p.intro { color: var(--muted); margin: .5rem 0 0; max-width: 36rem; }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: .4rem 2rem; margin: 1rem 0 0; }
.stats div { border-top: 1px solid var(--rule); padding-top: .4rem; }
.stats dt { font-size: 8pt; text-transform: uppercase; color: var(--muted); font-weight: 600; }
.stats dd { margin: .15rem 0 0; font-size: 9.5pt; }
.topic { margin-top: 1.6rem; }
h2 { font-size: 15pt; color: var(--accent); padding-bottom: .3rem; border-bottom: 1px solid var(--accent); break-after: avoid; display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; }
h2 span { font-size: 9pt; color: var(--muted); font-weight: 500; }
.q, .a { padding: .8rem 0 .9rem; border-bottom: 1px solid var(--rule); break-inside: avoid; }
.qh { display: flex; flex-wrap: wrap; align-items: baseline; gap: .2rem .7rem; font-size: 8.5pt; color: var(--muted); margin-bottom: .35rem; }
.qh .num { font-size: 10pt; color: #fff; background: var(--accent); border-radius: 3px; padding: 0 .4rem; min-width: 1.6rem; text-align: center; }
.qh .ref { font-weight: 600; color: var(--ink); }
.qh .also { font-style: normal; font-weight: 500; color: var(--muted); }
.qh .mine { font-weight: 600; color: var(--bad); }
.key s { color: var(--bad); margin-left: .3rem; font-size: 8pt; }
.qh .ans { font-weight: 600; color: var(--ok); }
.qt { overflow-wrap: anywhere; }
.fig { display: block; width: auto; height: auto; max-width: 100%; max-height: 150mm; margin: .5rem 0; }
.ofig { display: block; width: auto; height: auto; max-width: 100%; max-height: 60mm; margin: .2rem 0; }
.opts.grid { grid-template-columns: 1fr 1fr; gap: .4rem .8rem; }
.opts.grid li { align-items: start; border: 1px solid var(--rule); padding: .35rem .45rem; }
.opts.grid li.right, .opts.grid li.mine { border-color: transparent; }
.opts { list-style: none; margin: .5rem 0 0; padding: 0; display: grid; gap: .2rem; }
.opts li { display: grid; grid-template-columns: 1.6rem minmax(0,1fr) auto; gap: .4rem; align-items: baseline; padding: .15rem .45rem; border-radius: 4px; }
.opts .k { font-family: var(--label); font-weight: 600; color: var(--muted); }
.opts .k::before { content: "("; } .opts .k::after { content: ")"; }
.opts li.right { background: var(--okw); } .opts li.right .k { color: var(--ok); }
.opts li.mine { background: var(--badw); } .opts li.mine .k { color: var(--bad); }
.tag { font-family: var(--label); font-size: 7.5pt; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; }
.tag.ok { color: var(--ok); } .tag.bad { color: var(--bad); }
.exp { margin-top: .55rem; padding: .45rem .7rem; background: var(--wash); border-left: 3px solid var(--accent); border-radius: 0 4px 4px 0; font-size: 9.8pt; }
.lbl { margin: 0 0 .15rem; font-size: 7.5pt; text-transform: uppercase; font-weight: 600; color: var(--muted); letter-spacing: .1em; }
.answers { break-before: page; }
.ah { font-size: 18pt; }
.key { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.2rem, 1fr)); gap: .2rem .6rem; margin: .8rem 0 .6rem; font-size: 9pt; padding-bottom: .8rem; border-bottom: 1px solid var(--accent); }
.key b { display: inline-block; min-width: 1.6rem; color: var(--accent); }
.a { font-size: 9.8pt; }
.katex { font-size: 1.05em; } .tall { display: inline-block; margin: .25em 0; max-width: 100%; overflow-x: auto; overflow-y: hidden; vertical-align: middle; } .katex-display { margin: .4em 0; overflow-x: auto; overflow-y: hidden; }
@page { size: A4; margin: 14mm 14mm 15mm; }
@media print { .wrap { max-width: none; padding: 0; } }
</style></head><body><div class="wrap">
<header class="cover">
  <p class="eyebrow">MockMitra · BITSAT review</p>
  <h1>${esc(title)}</h1>
  <p class="intro">${esc(intro)}</p>
  <dl class="stats">
    <div><dt>Papers</dt><dd>${papers.map((p) => esc(p.paper)).join(', ')}</dd></div>
    <div><dt>Questions per paper</dt><dd>${perPaper.map(([p, c]) => `${esc(p)} ${c}`).join(' · ')}</dd></div>
    <div><dt>Topics</dt><dd>${topics.map((t) => `${esc(t.topic)} ${t.qs.length}`).join(' · ')}</dd></div>
    ${!MISTAKES && notTaken.length ? `<div><dt>Section not taken</dt><dd>${esc(notTaken.join(', '))}: you answered none of this section, so all its questions are here.</dd></div>` : ''}
  </dl>
</header>
${questionsHtml}
${answersHtml}
</div></body></html>`;

const htmlOut = OUT.replace(/\.pdf$/, '.html');
fs.writeFileSync(htmlOut, html);
execFileSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--virtual-time-budget=10000', `--print-to-pdf=${OUT}`, htmlOut], { stdio: 'ignore' });
const pages = execFileSync('pdfinfo', [OUT]).toString().match(/Pages:\s+(\d+)/)[1];
if (unused.length) console.log('FIX NOT APPLIED:\n  ' + unused.join('\n  '));
console.log(`${path.basename(OUT)}: ${doc.questions.length} questions, ${topics.length} topics, ${pages} pages${errors.length ? `\nKaTeX errors (${errors.length}):\n  ${errors.join('\n  ')}` : ', KaTeX OK'}`);
