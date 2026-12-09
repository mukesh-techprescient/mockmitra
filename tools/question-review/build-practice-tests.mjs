// One untimed BITSAT-marked practice test per subject: the mistakes and unattempted questions merged, grouped by topic.
import fs from 'node:fs';
//   node tools/question-review/build-practice-tests.mjs   → analysis/practice-tests/practice-<section>.json (import with scripts/import-test.js)
const Q = new URL('../../analysis/question-review/data/', import.meta.url).pathname;
const OUT = new URL('../../analysis/practice-tests/', import.meta.url).pathname;
const { FIXES, TOPIC_ALIAS } = await import('./fixes.mjs');
const { testFileSchema, formatZodError } = await import('../../server/lib/testSchema.js');
const papers = JSON.parse(fs.readFileSync(Q + 'papers.json', 'utf8')).map((p) => p.paper);
const SUBJECTS = [
  ['physics', 'physics', 'Physics'], ['chemistry', 'chemistry', 'Chemistry'], ['mathematics', 'mathematics', 'Mathematics'],
  ['english-proficiency', 'english', 'English Proficiency'], ['logical-reasoning', 'lr', 'Logical Reasoning'],
];
const swap = (s, pairs) => (pairs || []).reduce((t, [a, b]) => t.split(a).join(b), s || '');
const norm = (q) => [q.text, q.image, ...q.options.map((o) => `${o.text}${o.image || ''}`)].join('|').replace(/\\ldots/g, '\\dots').replace(/\s+/g, '');
for (const [file, sid, name] of SUBJECTS) {
  const all = [];
  for (const kind of ['mistakes', 'unattempted']) {
    for (const q of JSON.parse(fs.readFileSync(`${Q}${file}-${kind}.json`, 'utf8')).questions) {
      const f = FIXES[q.ref] || {};
      q.text = swap(q.text, f.text); q.explanation = swap(q.explanation, f.explanation);
      for (const o of q.options) o.text = swap(o.text, f.options?.[o.key]);
      q.topic = f.topic || TOPIC_ALIAS[(q.topic || '').trim().toLowerCase()] || (q.topic || 'Untagged').trim();
      if (f.answer) q.answer = f.answer;
      if (f.note) q.explanation += `\n\n**Note:** ${f.note}`;
      q.kind = kind; all.push(q);
    }
  }
  // the same question can appear in two papers: keep one copy
  const seen = new Map(), qs = [];
  for (const q of all) { const k = norm(q); if (seen.has(k)) { seen.get(k).also.push(q); continue; } q.also = []; seen.set(k, q); qs.push(q); }
  const groups = new Map();
  for (const q of qs) { const k = q.topic.toLowerCase(); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
  const ordered = [...groups.values()].sort((a, b) => b.length - a.length || a[0].topic.localeCompare(b[0].topic))
    .flatMap((g) => g.sort((a, b) => papers.indexOf(a.paper) - papers.indexOf(b.paper) || a.number - b.number));
  const how = (q) => (q.kind === 'mistakes' ? `you answered (${q.chosen})` : q.sectionNotTaken ? 'section not taken' : 'not attempted');
  const test = {
    schemaVersion: 1,
    title: `BITSAT Practice: ${name} Mistakes & Unattempted`,
    category: 'bitsat',
    description: `Every ${name} question answered wrong or left unattempted in BITSAT Mock 1, Mock 2 and FT3 to FT9, grouped by topic. No time limit.`,
    durationMinutes: 600,
    untimed: true,
    marking: { correct: 3, incorrect: -1, unattempted: 0 },
    instructions: [
      `${ordered.length} ${name} questions from earlier BITSAT papers, grouped by topic.`,
      'Each question has four options, of which only one is correct.',
      'Marking: +3 for a correct answer, −1 for a wrong answer, 0 if not attempted.',
      'There is no time limit. You can pause and come back later.',
      'Your score and the solutions are shown after you submit the whole test.',
    ],
    sections: [{ id: sid, name }],
    questions: ordered.map((q, i) => ({
      id: `${q.paper.toLowerCase().replace(/\s+/g, '')}-q${q.number}`,
      number: i + 1,
      section: sid,
      topic: q.topic,
      ...(q.difficulty && { difficulty: q.difficulty }),
      text: q.text,
      image: q.image || null,
      options: q.options.map((o) => ({ key: o.key, text: o.text || '', image: o.image || null })),
      answer: q.answer,
      explanation: `${q.explanation}\n\n**Source:** ${[q, ...q.also].map((x) => `${x.paper} Q${x.number} (${how(x)})`).join('; ')}`,
      explanationImage: q.explanationImage || null,
    })),
  };
  const r = testFileSchema.safeParse(test);
  if (!r.success) { console.log(sid, formatZodError(r.error)); process.exit(1); }
  const singleStar = test.questions.filter((q) => [q.text, q.explanation, ...q.options.map((o) => o.text)].some((s) => /(^|[^*])\*(?!\*)/.test(s.replace(/\*\*/g, ''))));
  fs.writeFileSync(`${OUT}practice-${sid}.json`, JSON.stringify(test));
  console.log(`${sid}: ${test.questions.length} questions (${all.length - qs.length} duplicates merged), ${groups.size} topics, max ${test.questions.length * 3} marks${singleStar.length ? ', single * in ' + singleStar.map((q) => q.id).join(',') : ''}`);
}
