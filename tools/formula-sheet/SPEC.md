# Formula sheet from missed questions — spec

A BITSAT student wants a compact, subject-wise formula sheet built ONLY from the questions he got wrong or did
not attempt (your input file: one block per question with the question, options, correct answer and the
official explanation).

## What to produce
For every question, work out the formula(s), law, identity, rule or key fact that is actually needed to solve it
(use the explanation, but verify it; explanations can be terse or occasionally wrong). Then merge: the sheet is
organised by **topic**, and inside a topic by **concept**; one concept entry may serve many questions.
Do NOT write question-specific working or numbers; write the general, reusable result.

Each entry = one concept:
- `concept`: short name, e.g. "Mirror formula", "Charging of a capacitor", "General term", "Nylon-6,6".
- `formula`: the formula / result itself, in KaTeX (`$...$`). Can hold 2–3 closely related results separated by
  `;` or a line break (`\n`). Keep it to what fits on one or two lines.
- `detail`: optional, at most ~15 words: the small detail that makes it usable (sign convention, condition,
  units, when it applies, the common trap). Plain text with `$...$` for maths. Leave empty if not needed.
- `from`: list of question refs it covers, e.g. ["FT3 Q12", "FT8 Q4"] (copy the paper tag and Q number from the
  block header exactly).

For chemistry, many questions test facts, not formulas (ores, monomers, reagents, named reactions, trends,
structures, colours). For those, `formula` is the key fact or reaction written compactly, e.g.
"Haematite $\mathrm{Fe_2O_3}$; Magnetite $\mathrm{Fe_3O_4}$; Siderite $\mathrm{FeCO_3}$".

## Rules
- Every input question must be covered by at least one entry's `from` (unless it is purely a reading/figure
  question with no reusable fact; list those under `uncovered` with a reason).
- Correctness matters more than anything: double-check constants, signs, factors of 2, conditions.
- Concise. No sentences of explanation in `formula`. No question-specific numbers.
- KaTeX only: `$inline$`; use `\dfrac`, `\vec{}`, `\hat{i}`, `\mathrm{}` for chemical formulas, `\rightarrow`.
  NEVER a single `*` anywhere (write `\times` or `\cdot`). No markdown in strings except `**bold**` (avoid it).
- Topic names: standard NCERT/JEE chapter names (e.g. "Current Electricity", "Ray Optics", "p-Block Elements",
  "Conic Sections"). Order topics in the usual syllabus order (Class 11 then Class 12). Order concepts logically.
- Aim for roughly 1 entry per 1.5–2 questions after merging; don't pad.

## Output
Write ONE JSON file (path in your task):
{ "subject": "Physics",
  "topics": [ { "topic": "Ray Optics", "entries": [ { "concept": "...", "formula": "...", "detail": "...", "from": ["FT3 Q12"] } ] } ],
  "uncovered": [ { "ref": "FT5 Q7", "reason": "..." } ] }
Validate: `node -e 'JSON.parse(require("fs").readFileSync(F,"utf8"))'`, and check with a script that every
"### <tag> Q<n>" in the input appears in some `from` or in `uncovered`.
Reply with: number of topics and entries, and any entry you are unsure about.
