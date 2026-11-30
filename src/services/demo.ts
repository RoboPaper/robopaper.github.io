import { blankEditable } from './model';
import type { Library, Paper, Status } from './model';

const subjects = [
  ['vla', 'Vision-Language-Action', '#36866b'],
  ['dex', 'Dexterous Manipulation', '#7b68ad'],
  ['world', 'World Models', '#557faf'],
  ['sim', 'Simulation & Benchmark', '#ae7539'],
  ['planning', 'Task & Motion Planning', '#a36079'],
  ['real', 'Sim2Real', '#557f80'],
];
const labels = ['Foundation Model', 'Language', 'Tactile', 'RL', 'Prediction', 'Benchmark', 'Transfer', 'Imitation', 'Planning'];
const rows = [
  ['Fieldnotes: A Generalist Policy for Tabletop Robots', 'M. Chen, A. Patel, L. Park et al.', '2026', 'Robotics Workshop', 'vla', '0,1', 5, 'reading'],
  ['Touch before Motion: Tactile Priors for In-Hand Regrasping', 'S. Lin, I. Novak, K. Sato et al.', '2026', 'arXiv', 'dex', '2,3', 4, 'unread'],
  ['Learning Interactive World Models from Robot Play', 'R. Ahmed, J. Lee, V. Costa et al.', '2026', 'Robotics Workshop', 'world', '4,7', 4, 'completed'],
  ['DexBench: Evaluating Contact-Rich Manipulation Policies', 'A. Wu, Y. Tanaka, D. Rossi et al.', '2025', 'Benchmark Report', 'sim', '5,2', 3, 'completed'],
  ['Adapting Visuomotor Policies Across Robot Embodiments', 'L. Silva, K. Zhao, E. Kim et al.', '2025', 'arXiv', 'real', '6,7', 3, 'unread'],
  ['From Language Plans to Continuous Robot Actions', 'J. Ramirez, T. Yu, N. Ali et al.', '2025', 'Robotics Workshop', 'planning', '1,8', 4, 'reading'],
  ['Small Policies for Long-Horizon Assembly Tasks', 'H. Garcia, B. Wang, P. Singh et al.', '2025', 'arXiv', 'vla', '0,8', 2, 'unread'],
  ['Closing the Loop with Visual-Tactile Feedback', 'E. Moore, M. Ito, A. Zhang et al.', '2025', 'Robotics Workshop', 'dex', '2,7', 0, 'unread'],
] as const;

export const demoLibrary: Library = {
  categories: subjects.map(([id, name], order) => ({ id, name, parent_id: null, order })),
  tags: labels.map((name, i) => ({ id: 'tag-' + i, name, color: subjects[i % subjects.length][2] })),
  papers: rows.map(([title, authors, year, venue, category, tags, importance, status], i): Paper => ({
    ...blankEditable, id: `demo-${i+1}`, title, authors: authors.split(', '), year: Number(year), venue,
    abstract: 'This original sample document illustrates how RoboPaper organizes an abstract, metadata and a readable PDF. It is part of the read-only example library.',
    category_ids: [category], tag_ids: tags.split(',').map(tag => 'tag-' + tag), importance, status: status as Status,
    pdf: { repository: 'RoboPaper/paper-library', path: `pdfs/demo/demo-${i+1}.pdf`, sha256: i.toString().repeat(64), size_bytes: 1 },
    created_at: `2026-11-${24-i}T00:00:00.000Z`, updated_at: '2026-11-26T00:00:00.000Z',
    last_read_at: i % 2 === 0 ? '2026-11-27T00:00:00.000Z' : null,
    reading_progress: { page: 1, zoom: 'page-width' },
  })),
};

// A small original PDF also serves as a deterministic browser-test fixture.
export function makePdf(title: string, pages = 5, attachmentSize = 0) {
  const ascii = (value: string) => value.replace(/[^\x20-\x7e]/g, ' ').replace(/[()\\]/g, '\\$&');
  const headings = ['Abstract', 'Introduction', 'Method', 'Evaluation', 'Discussion'];
  const parts = [
    '<< /Type /Catalog /Pages 2 0 R /Outlines 4 0 R >>',
    `<< /Type /Pages /Kids [${Array.from({length: pages}, (_, i) => (6 + i * 2) + ' 0 R').join(' ')}] /Count ${pages} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Outlines /First 5 0 R /Last 5 0 R /Count 1 >>',
    '<< /Title (Introduction) /Parent 4 0 R /Dest [6 0 R /Fit] >>',
  ];
  for (let i = 0; i < pages; i++) {
    const titleLines = title.match(/.{1,50}(?:\s|$)|.{1,50}/g) ?? [title];
    const paragraphs = [
      [
        'We examine a manipulation task in a shared',
        'workspace with identical evaluation conditions.',
        'Each policy receives the same input data and',
        'follows a fixed protocol over repeated trials.',
      ],
      [
        'The reference environment contains a tabletop,',
        'two objects and a bounded goal region. A policy',
        'chooses an action after every observation and',
        'receives feedback following execution.',
      ],
      [
        'The next sections describe the benchmark,',
        'summarize the design choices and compare',
        'performance under three example settings.',
      ],
      [
        'The system logs pose, contact and task progress.',
        'Failed movements are retained in the record',
        'so the same analysis can be repeated later.',
      ],
      [
        'We report a small set of evaluation traces',
        'below. Each bar summarizes the outcome of',
        'one repeated condition under the same policy.',
      ],
      [
        'These measurements illustrate how a paper',
        'can combine text, figures and methodology.',
        'The example data are generated for RoboPaper.',
      ],
    ];
    const stream = [
      '0.12 0.36 0.29 rg 48 725 500 2 re f',
      '0.12 0.20 0.17 rg BT /F1 10 Tf 48 745 Td (ROBOPAPER EXAMPLE LIBRARY) Tj ET',
      'BT /F1 21 Tf 48 683 Td 27 TL',
      ...titleLines.map((line, n) => `${n ? 'T* ' : ''}(${ascii(line.trim())}) Tj`), 'ET',
      `BT /F1 15 Tf 48 586 Td (${headings[i % headings.length]}) Tj ET`,
      ...[0, 1].flatMap(col => [
        `BT /F1 9 Tf ${48 + 260 * col} 557 Td 15 TL`,
        ...paragraphs.slice(col * 3, (col + 1) * 3).flatMap(paragraph =>
          [...paragraph.map(line => `(${ascii(line)}) Tj T*`), 'T*']), 'ET',
      ]),
      '0.91 0.95 0.93 rg 48 171 500 105 re f',
      '0.22 0.46 0.37 rg 74 189 70 32 re f 173 189 70 55 re f 272 189 70 67 re f 371 189 70 43 re f',
      '0.12 0.20 0.17 rg BT /F1 9 Tf 48 150 Td (Example evaluation traces.) Tj ET',
      `BT /F1 10 Tf 302 43 Td (${i + 1}) Tj ET`,
    ].join('\n');
    parts.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${7 + i*2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  }
  if (attachmentSize) parts.push(`<< /Length ${attachmentSize} >>\nstream\n${'0'.repeat(attachmentSize)}\nendstream`);
  let result = '%PDF-1.4\n';
  const offsets = [0];
  parts.forEach((part, i) => {
    offsets.push(result.length);
    result += `${i + 1} 0 obj\n${part}\nendobj\n`;
  });
  const xref = result.length;
  result += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  result += offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  return new TextEncoder().encode(result + `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
}
