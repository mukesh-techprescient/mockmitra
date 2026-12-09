// node check.mjs <subject>   checks the updated <subject>.sym.json against base/<subject>.sym.json and <subject>-new.md
import fs from 'node:fs';
import { createRequire } from 'node:module';
const katex = createRequire(new URL('../../web/package.json', import.meta.url))('katex');
process.chdir(new URL('../../analysis/formula-sheet/', import.meta.url).pathname);
const subj = process.argv[2];
const base = JSON.parse(fs.readFileSync(`base/${subj}.sym.json`, 'utf8'));
const cur = JSON.parse(fs.readFileSync(`${subj}.sym.json`, 'utf8'));
const refs = [...fs.readFileSync(`${subj}-new.md`, 'utf8').matchAll(/^### (.+?) · /gm)].map((m) => m[1]);
const errs = [], notes = [];
const strCheck = (s, where) => {
  const plain = s.replace(/\$[^$]+?\$/g, '');
  if (plain.includes('$')) errs.push(`${where}: unbalanced $`);
  if (/(^|[^*])\*(?!\*)/.test(plain.replace(/\*\*/g, ''))) errs.push(`${where}: single *`);
  for (const m of s.matchAll(/\$([^$]+?)\$/g)) try { katex.renderToString(m[1], { throwOnError: true, strict: 'ignore' }); } catch (x) { errs.push(`${where}: KaTeX "${m[1]}": ${x.message.slice(0, 80)}`); }
};
const seen = new Set(), topics = new Set(), covered = new Set();
for (const t of cur.topics) {
  if (topics.has(t.topic)) errs.push(`duplicate topic ${t.topic}`); topics.add(t.topic);
  for (const e of t.entries) {
    const where = `${t.topic} / ${e.concept}`;
    if (seen.has(where)) errs.push(`duplicate concept ${where}`); seen.add(where);
    if (!e.concept || !e.formula || !Array.isArray(e.from) || !e.from.length) errs.push(`${where}: needs concept, formula, from`);
    strCheck(e.formula, `${where} formula`); strCheck(e.detail || '', `${where} detail`);
    if ((e.detail || '').split(/\s+/).length > 22) notes.push(`${where}: detail is long`);
    if (!Array.isArray(e.symbols)) errs.push(`${where}: symbols missing`);
    else e.symbols.forEach((p, k) => {
      if (!Array.isArray(p) || p.length !== 2 || !p[0] || !p[1]) return errs.push(`${where}: symbols[${k}] not [symbol, meaning]`);
      p.forEach((s) => strCheck(s, `${where} symbol`));
      if (!/^\$[^$]+\$$/.test(p[0].trim()) && !/^[A-Za-z]/.test(p[0])) errs.push(`${where}: symbol "${p[0]}" should be $...$`);
      if (p[1].length > 90) errs.push(`${where}: meaning too long: ${p[1]}`);
    });
    e.from.forEach((r) => covered.add(r));
  }
}
(cur.uncovered || []).forEach((u) => covered.add(u.ref));
for (const r of refs) if (!covered.has(r)) errs.push(`not covered: ${r}`);
// old entries must survive; report any change so it can be checked
for (const t of base.topics) for (const e of t.entries) {
  const nt = cur.topics.find((x) => x.topic === t.topic); const ne = nt?.entries.find((x) => x.concept === e.concept);
  if (!ne) { errs.push(`old entry removed or renamed: ${t.topic} / ${e.concept}`); continue; }
  for (const r of e.from) if (!ne.from.includes(r)) errs.push(`old ref dropped: ${r} from ${t.topic} / ${e.concept}`);
  for (const k of ['formula', 'detail']) if ((ne[k] || '') !== (e[k] || '')) notes.push(`changed ${k}: ${t.topic} / ${e.concept}`);
  if (JSON.stringify(ne.symbols) !== JSON.stringify(e.symbols)) notes.push(`changed symbols: ${t.topic} / ${e.concept}`);
}
const n = cur.topics.reduce((a, t) => a + t.entries.length, 0), nb = base.topics.reduce((a, t) => a + t.entries.length, 0);
console.log(`${cur.topics.length} topics (was ${base.topics.length}), ${n} entries (was ${nb}); ${refs.length} new questions`);
if (notes.length) console.log('NOTES:\n  ' + notes.join('\n  '));
console.log(errs.length ? `ERRORS (${errs.length}):\n  ` + errs.join('\n  ') : 'OK');
