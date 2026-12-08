// Targets are estimates for 99.99 percentile (CAT 2025 had 99.9 at about 115-122 of 204).
export const SUBJECTS = {
  varc: { name: 'Verbal & RC', short: 'VARC', color: '#5fd6c4', questions: 24, marks: 72, target: 54 },
  dilr: { name: 'DI & LR', short: 'DILR', color: '#ff5a1f', questions: 22, marks: 66, target: 48 },
  qa: { name: 'Quant', short: 'QA', color: '#ffb000', questions: 22, marks: 66, target: 52 },
};
export const SECTIONS = ['varc', 'dilr', 'qa']; // CAT paper order

// Listed in study order: each subject's list is spread over the Foundation phase.
const raw = {
  qa: [
    'Percentages', 'Profit, Loss & Discount', 'Ratio, Proportion & Partnership', 'Mixtures & Averages',
    'Simple & Compound Interest', 'Time & Work, Pipes', 'Time, Speed & Distance',
    'Linear & Quadratic Equations', 'Inequalities & Modulus', 'Functions & Polynomials', 'Logs, Surds & Indices', 'Progressions', 'Maxima & Minima',
    'Number System', 'Triangles', 'Circles', 'Quadrilaterals & Polygons', 'Coordinate Geometry & Trigonometry', 'Mensuration', 'P&C, Probability & Sets',
  ],
  dilr: [
    'Tables & Caselets', 'Bar, Line & Pie Charts', 'Linear & Circular Arrangements', 'Grid & Ranking Puzzles',
    'Distribution & Selection', 'Scheduling & Timetables', 'Games & Tournaments', 'Venn Diagram Sets',
    'Quant-based Sets', 'Routes & Networks', 'Binary Logic', 'Cubes & Max-Min Cases',
  ],
  varc: [
    'RC: Main Idea & Tone', 'RC: Inference', 'Para Jumbles', 'RC: Except / Not-true Questions', 'Odd Sentence Out',
    'RC: Philosophy & Abstract', 'Para Summary', 'RC: Economics & Sociology', 'Sentence Placement', 'RC: Science, History & Arts', 'RC: Applying the Argument',
  ],
};

export const TOPICS = Object.entries(raw).flatMap(([subject, names]) =>
  names.map((name, i) => ({ id: `${subject}-${i}`, subject, name }))
);
export const topicById = Object.fromEntries(TOPICS.map((t) => [t.id, t]));

export const ERROR_TAGS = [
  ['concept', 'Wrong concept'],
  ['silly', 'Silly mistake'],
  ['slow', 'Right but slow'],
  ['missed', 'Should have attempted'],
  ['skip', 'Should have skipped'],
];

export const PLAYBOOK = {
  'Exam rules': [
    'VARC: TITA verbal questions first (no negative), then passages. Drop a passage within 90 seconds if it is not clicking.',
    'DILR: spend 4–5 minutes reading every set, pick 3 and finish them before starting a 4th.',
    'QA: two rounds. First 25 minutes only what you can see how to solve; last 15 on marked ones.',
    'Always answer a TITA. Guess an MCQ only after ruling out 2 options.',
  ],
  'Mock analysis': [
    'Same day, untimed, redo every wrong or skipped question.',
    'Tag each: right-fast, right-slow, wrong concept, silly, should attempt, should skip.',
    'Log topic, tag and the one thing you will do differently.',
    'Analysis takes at least as long as the mock.',
  ],
  Resources: [
    'QA: Arun Sharma, Quantitative Aptitude. DILR: Arun Sharma or Nishit Sinha.',
    'VARC: Arun Sharma & Meenakshi Upadhyay. 45 min daily: Aeon, Psyche, Guardian Long Read, Scientific American.',
    'Every CAT slot 2017–2026 (2IIM, Cracku, iQuanta).',
    'One main mock series (AIMCAT, SimCAT or CL), a second from August.',
  ],
};
