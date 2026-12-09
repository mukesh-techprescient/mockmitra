// Rename old FT2 refs to Mock 2, then write <subject>-new.md with every missed question the sheet does not cover yet.
import fs from 'node:fs';
const { FIXES } = await import('../question-review/fixes.mjs');
const Q = new URL('../../analysis/question-review/data/', import.meta.url).pathname;
process.chdir(new URL('../../analysis/formula-sheet/', import.meta.url).pathname);
for (const [subj, file] of [['physics', 'physics'], ['chemistry', 'chemistry'], ['mathematics', 'mathematics']]) {
  const sheet = JSON.parse(fs.readFileSync(`${subj}.sym.json`, 'utf8'));
  for (const t of sheet.topics) for (const e of t.entries) e.from = e.from.map((r) => r.replace(/^FT2 /, 'Mock 2 '));
  for (const u of sheet.uncovered || []) u.ref = u.ref.replace(/^FT2 /, 'Mock 2 ');
  fs.writeFileSync(`${subj}.sym.json`, JSON.stringify(sheet, null, 1) + '\n');
  const covered = new Set([...sheet.topics.flatMap((t) => t.entries.flatMap((e) => e.from)), ...(sheet.uncovered || []).map((u) => u.ref)]);
  const out = [];
  for (const kind of ['mistakes', 'unattempted']) {
    const doc = JSON.parse(fs.readFileSync(`${Q}${file}-${kind}.json`, 'utf8'));
    for (const q of doc.questions) {
      const ref = `${q.paper} Q${q.number}`;
      if (covered.has(ref)) continue;
      covered.add(ref);
      const f = FIXES[ref] || {};
      const sw = (s, p) => (p || []).reduce((t, [a, b]) => t.split(a).join(b), s || '');
      const opts = q.options.map((o) => `(${o.key}) ${sw(o.text, f.options?.[o.key]) || '[figure]'}`).join('  ');
      out.push(`### ${ref} · ${f.topic || q.topic} · ${q.difficulty} · ${kind === 'mistakes' ? 'WRONG' : 'NOT ATTEMPTED'}\n${sw(q.text, f.text)}${q.image ? '\n[figure]' : ''}\nOptions: ${opts}\nAnswer: (${q.answer})\nExplanation: ${sw(q.explanation, f.explanation)}${q.explanationImage ? '\n[figure in explanation]' : ''}\n`);
    }
  }
  fs.writeFileSync(`${subj}-new.md`, out.join('\n'));
  console.log(subj, 'already covered', [...covered].length - out.length, 'new', out.length, [...new Set(out.map((b) => b.match(/^### (\S+ ?\d*) Q/)[1]))].join(','));
}
