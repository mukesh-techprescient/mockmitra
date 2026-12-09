// Corrections from the per-document reviews, applied when a PDF is built (the database is not changed).
// ref → { text, explanation, options: { key: ... } } as [old, new] replacement pairs; topic, answer, note.
export const TOPIC_ALIAS = { idioms: 'Idioms & Phrases' };
export const FIXES = {
  'Mock 1 Q101': { options: { d: [['Both (2) and (3)', 'Both (b) and (c)']] } },
  'FT4 Q101': { explanation: [['— the standard meaning tested in this sentence.', '— the meaning this paper expects. Option (b) is also a dictionary meaning of the phrase, so your choice was defensible; in exams pick the stronger, more specific "regard with contempt".']] },
  'FT6 Q104': { text: [['underlined word', 'word in bold']] },
  'FT5 Q101': { text: [['which is underlined', 'which is in bold']] },
  'FT7 Q106': { text: [['written in italicised letter. For each italicised part', 'written in bold. For each bold part'], ['the italicised part', 'the bold part']] },
  'FT7 Q109': { text: [[" If all the words printed in bold are correctly spelt and also appropriate in the context of the sentence then mark (e) i.e., 'All Correct' as your answer.", '']] },
  'Mock 1 Q32': { topic: 'Biomolecules', explanation: [['(pKa ≈ 9.0) than\nY', '(pKa ≈ 9.0) than Y']] },
  'FT6 Q32': { explanation: [['carries CH₃ and Me', 'carries $\\mathrm{CH_3}$ and Me'], ['carries C₂H₅ and CH₂CH₃', 'carries $\\mathrm{C_2H_5}$ and $\\mathrm{CH_2CH_3}$'], ['H, CH₃, OH and Cl', 'H, $\\mathrm{CH_3}$, OH and Cl']] },
  'Mock 2 Q82': { explanation: [['For $x > 0$: $x > \\sin x$; for $x < 0$: $|x| - \\sin x = |x| + |\\sin x| > 0$.', 'For $x \\ne 0$, $|\\sin x| < |x|$, so $f\'(x) = |x| - \\sin x \\ge |x| - |\\sin x| > 0$.']] },
  'FT5 Q26': { explanation: [["$X \\to Y + Z$ doesn't even conserve A.", '$X \\to Y + Z$: 720 → 510 + 150 = 660 (absorbs).']] },
  'FT8 Q15': { topic: 'Electromagnetic Waves' },
  'Mock 2 Q20': { text: [['$\\frac{4a}{3}$', '$\\dfrac{4a}{3}$'], ['$\\frac{2Ma^2}{3}$', '$\\dfrac{2Ma^2}{3}$']] },
  'Mock 1 Q71': { text: [['^{\\frac{2}{1 + \\sin x - \\cos x}}', '^{2/(1 + \\sin x - \\cos x)}']] },
  'FT7 Q73': { explanation: [['with equality only if $s = 1$ and $c = \\tfrac12$ together — impossible.', 'for $s > 0$, with equality only if $s = 1$ and $c = \\tfrac12$ together — impossible. For $s < 0$ the bracket must be negative too ($c < \\tfrac{1-\\sqrt3}{2}$), and there the product is at most about $2.27$. (Overall the largest value of LHS is about $2.73$, at $x \\approx 69^\\circ$.)']] },
  'FT7 Q75': { note: 'The answer key assumes both roots are positive (and $a > 0$). If both roots are negative, $\\sqrt{\\alpha/\\beta} + \\sqrt{\\beta/\\alpha} = -\\dfrac{\\alpha + \\beta}{\\sqrt{\\alpha\\beta}} = \\dfrac{2b}{\\sqrt{ac}}$, which is option (b). So the question is ambiguous; the paper expects (c).' },
  'FT9 Q110': { topic: 'Idioms & Phrases' },
};
