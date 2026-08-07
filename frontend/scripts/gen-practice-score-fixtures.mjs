import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('public/fixtures/practice-scores');

function staff(noteYs) {
  return noteYs
    .map(
      (y, i) =>
        `<circle cx="${170 + i * 80}" cy="${y}" r="8" fill="#1c1917" stroke="none"/>`,
    )
    .join('');
}

function page(title, subtitle, key, pageLabel, rows) {
  const staves = rows
    .map((ys, idx) => {
      const y = 220 + idx * 140;
      return `<g transform="translate(120,${y})">
      <line x1="0" y1="0" x2="960" y2="0"/><line x1="0" y1="16" x2="960" y2="16"/><line x1="0" y1="32" x2="960" y2="32"/><line x1="0" y1="48" x2="960" y2="48"/><line x1="0" y1="64" x2="960" y2="64"/>
      <text x="28" y="52" font-family="serif" font-size="40" fill="#1c1917" stroke="none">${key}</text>
      ${staff(ys)}
      <line x1="960" y1="0" x2="960" y2="64" stroke-width="4"/>
    </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600" viewBox="0 0 1200 1600">
  <rect width="1200" height="1600" fill="#f7f4ee"/>
  <text x="600" y="96" text-anchor="middle" font-family="Georgia, serif" font-size="42" fill="#1c1917">${title}</text>
  <text x="600" y="140" text-anchor="middle" font-family="Georgia, serif" font-size="22" fill="#57534e">${subtitle}</text>
  <g stroke="#1c1917" stroke-width="2" fill="none">
${staves}
  </g>
  <text x="600" y="1520" text-anchor="middle" font-family="Georgia, serif" font-size="20" fill="#78716c">${pageLabel}</text>
</svg>
`;
}

const files = {
  'ju-bosigie-p1.svg': page('Ju Bosigie', 'Key of G - q=72', 'G', '1 / 2', [
    [48, 32, 16, 32, 48, 40, 24, 16],
    [56, 40, 24, 40, 32, 16, 32, 48],
    [24, 16, 32, 48, 40, 24, 16, 32],
    [48, 32, 16, 32, 24, 40, 56, 40],
    [32, 16, 24, 40, 48, 32, 16, 32],
  ]),
  'ju-bosigie-p2.svg': page('Ju Bosigie - Chorus', 'Repeat to coda', 'G', '2 / 2', [
    [16, 8, 16, 32, 24, 8, 16, 40],
    [40, 24, 16, 32, 48, 32, 16, 24],
    [32, 16, 8, 24, 40, 48, 32, 16],
  ]),
  'eunhyeroman-p1.svg': page('Eunhyeroman', 'Key of D - q=68', 'D', '1 / 1', [
    [48, 32, 24, 40, 56, 40, 24, 32],
    [24, 16, 32, 48, 32, 16, 24, 40],
    [40, 24, 16, 32, 48, 32, 16, 24],
  ]),
  'mam-bateusoseo-p1.svg': page('Naui Mam Bateusoseo', 'Key of C - q=76', 'C', '1 / 1', [
    [56, 40, 24, 32, 16, 32, 48, 40],
    [32, 16, 24, 40, 48, 32, 16, 24],
  ]),
};

fs.mkdirSync(dir, { recursive: true });
for (const [name, body] of Object.entries(files)) {
  const filePath = path.join(dir, name);
  fs.writeFileSync(filePath, body, 'utf8');
  const buf = fs.readFileSync(filePath);
  const non = [...buf].filter((b) => b > 127).length;
  console.log(`${name} len=${buf.length} nonascii=${non}`);
}
