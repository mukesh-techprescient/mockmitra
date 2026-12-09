// Dump a student's wrong / unattempted questions from submitted BITSAT attempts, one JSON per subject × kind.
//   node --env-file=.env tools/question-review/extract.mjs <student email>   → analysis/question-review/data/
import fs from 'node:fs';
const R = new URL('../../', import.meta.url).pathname, OUT = R + 'analysis/question-review/data/';
const { connectDB } = await import(`${R}/server/db.js`);
const mongoose = (await import(`${R}/node_modules/mongoose/index.js`)).default;
const User = (await import(`${R}/server/models/User.js`)).default;
const Attempt = (await import(`${R}/server/models/Attempt.js`)).default;
const Test = (await import(`${R}/server/models/Test.js`)).default;
const Asset = (await import(`${R}/server/models/Asset.js`)).default;
await connectDB();
const user = await User.findOne({ email: process.argv[2] }).lean();
if (!user) throw new Error('usage: extract.mjs <student email>');
const atts = await Attempt.find({ user: user._id, status: 'submitted' }).lean();
const tests = await Test.find({ _id: { $in: atts.map((a) => a.test) }, title: /BITSAT/ }).sort({ createdAt: 1 }).lean();
const short = (t) => t.title.match(/\((FT\d+)\)/)?.[1] || (/Mock Test 2/.test(t.title) ? 'Mock 2' : 'Mock 1');
const assetCache = new Map();
async function img(url) {
  if (!url) return null;
  const id = url.match(/assets\/([a-f0-9]{24})/)?.[1];
  if (!id) return url;
  if (!assetCache.has(id)) { const a = await Asset.findById(id).lean(); assetCache.set(id, a ? `data:${a.contentType};base64,${Buffer.from(a.data.buffer || a.data).toString('base64')}` : null); }
  return assetCache.get(id);
}
const docs = {};
const papers = [];
for (const t of tests) {
  const a = atts.filter((x) => String(x.test) === String(t._id)).sort((x, y) => y.submittedAt - x.submittedAt)[0];
  const byQ = new Map(a.answers.map((x) => [x.qid, x]));
  const sec = Object.fromEntries(t.sections.map((s) => [s.id, s.name]));
  const answered = Object.fromEntries(t.sections.map((s) => [s.id, 0]));
  for (const q of t.questions) if (byQ.get(q.qid)?.selected) answered[q.section]++;
  papers.push({ paper: short(t), title: t.title, date: a.submittedAt.toISOString().slice(0, 10), notTaken: t.sections.filter((s) => !answered[s.id]).map((s) => s.name) });
  let n = 0;
  for (const q of t.questions) {
    n++;
    const ans = byQ.get(q.qid); const sel = ans?.selected;
    if (sel === q.answer) continue;
    const kind = sel ? 'mistakes' : 'unattempted';
    const subject = sec[q.section];
    const key = `${subject}|${kind}`;
    (docs[key] ||= { subject, kind, questions: [] }).questions.push({
      ref: `${short(t)} Q${q.number || n}`, paper: short(t), number: q.number || n, topic: q.topic || '', difficulty: q.difficulty || '',
      sectionNotTaken: !answered[q.section],
      text: q.text || '', image: await img(q.image),
      options: await Promise.all(q.options.map(async (o) => ({ key: o.key, text: o.text || '', image: await img(o.image) }))),
      answer: q.answer, chosen: sel || null, timeSpentSec: ans?.timeSpentSec || 0,
      explanation: q.explanation || '', explanationImage: await img(q.explanationImage),
    });
  }
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(OUT + 'papers.json', JSON.stringify(papers, null, 1));
for (const d of Object.values(docs)) {
  const f = `${d.subject.toLowerCase().replace(/[^a-z]+/g, '-')}-${d.kind}.json`;
  fs.writeFileSync(OUT + f, JSON.stringify({ ...d, papers: papers.map((p) => p.paper) }, null, 1));
  const noExp = d.questions.filter((q) => !q.explanation.trim()).length;
  console.log(f.padEnd(40), d.questions.length, 'questions,', noExp, 'without explanation,', d.questions.filter((q) => q.image || q.options.some((o) => o.image)).length, 'with figures');
}
console.log(JSON.stringify(papers));
await mongoose.disconnect();
