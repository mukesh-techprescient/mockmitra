// List every attempt: node --env-file=.env tools/question-review/list.mjs
const R = new URL('../../', import.meta.url).pathname;
const { connectDB } = await import(`${R}/server/db.js`);
const mongoose = (await import(`${R}/node_modules/mongoose/index.js`)).default;
const User = (await import(`${R}/server/models/User.js`)).default;
const Attempt = (await import(`${R}/server/models/Attempt.js`)).default;
const Test = (await import(`${R}/server/models/Test.js`)).default;
await connectDB();
const atts = await Attempt.find({}).select('user test status submittedAt startedAt result.score result.maxScore sectionsSubmitted answers').lean();
const users = Object.fromEntries((await User.find({ _id: { $in: atts.map((a) => a.user) } }).select('name role').lean()).map((u) => [u._id, u]));
const tests = Object.fromEntries((await Test.find({ _id: { $in: atts.map((a) => a.test) } }).select('title createdAt').lean()).map((t) => [t._id, t]));
for (const a of atts.sort((x, y) => (tests[x.test]?.createdAt - tests[y.test]?.createdAt)))
  console.log([users[a.user]?.name, users[a.user]?.role, tests[a.test]?.title, a.status, a.submittedAt?.toISOString().slice(0, 10), a.result?.score, a.answers?.filter((x) => x.selected).length, a._id].join(' | '));
await mongoose.disconnect();
