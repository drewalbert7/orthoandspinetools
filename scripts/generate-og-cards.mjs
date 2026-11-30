#!/usr/bin/env node
/**
 * Build the static Open Graph cards in frontend/public/og/.
 *
 * Run from the repo root after backend dependencies are installed:
 *   node scripts/generate-og-cards.mjs
 *
 * sharp is already a backend dependency. Cards are committed, so production
 * does not render them. nginx caches png for one year as immutable: ship a
 * new filename if the art changes. Do not put patient data or user uploads
 * on these cards.
 */
import { createRequire } from 'node:module';
import { mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'backend/package.json'));
const sharp = require('sharp');

const outDir = path.join(root, 'frontend/public/og');
const legacyOut = path.join(root, 'frontend/public/og-image.png');

const CARDS = [
  {
    file: 'home.png',
    title: 'OrthoAndSpineTools',
    tagline: 'Cases, implants, biologics, and startups.',
  },
  {
    file: 'cases.png',
    title: 'Cases',
    tagline: 'Surgical cases, discussed among peers.',
  },
  {
    file: 'biologics.png',
    title: 'Biologics',
    tagline: 'Adjuncts, evidence, and practical use.',
  },
  {
    file: 'startups.png',
    title: 'Startups',
    tagline: 'New products and companies, reviewed by peers.',
  },
  {
    file: 'implants.png',
    title: 'Implant Directory',
    tagline: 'Listings, scores, and technique references.',
  },
  {
    file: 'implant.png',
    title: 'Implant profile',
    tagline: 'A named device in the directory.',
  },
  {
    file: 'community.png',
    title: 'Community',
    tagline: 'Specialty discussion for surgeons.',
  },
  {
    file: 'post.png',
    title: 'Discussion',
    tagline: 'A post for orthopedic and spine peers.',
  },
  {
    file: 'maude.png',
    title: 'MAUDE trends',
    tagline: 'FDA device report volume, from openFDA.',
  },
  {
    file: 'popular.png',
    title: 'Popular',
    tagline: 'Posts drawing surgeon attention.',
  },
  {
    file: 'methodology.png',
    title: 'Directory Score',
    tagline: 'How the implant score is calculated.',
  },
  {
    file: 'member.png',
    title: 'Member',
    tagline: 'A profile on OrthoAndSpineTools.',
  },
  {
    file: 'default.png',
    title: 'OrthoAndSpineTools',
    tagline: 'Peer discussion for orthopedic and spine surgery.',
  },
  {
    file: 'community-spine.png',
    title: 'Spine',
    tagline: 'Spinal disorders, procedures, and implants.',
  },
  {
    file: 'community-sports.png',
    title: 'Sports',
    tagline: 'Athletic injuries and return to sport.',
  },
  {
    file: 'community-ortho-trauma.png',
    title: 'Ortho Trauma',
    tagline: 'Fractures and acute injury care.',
  },
  {
    file: 'community-ortho-peds.png',
    title: 'Ortho Peds',
    tagline: 'Musculoskeletal care in children.',
  },
  {
    file: 'community-ortho-onc.png',
    title: 'Ortho Onc',
    tagline: 'Bone and soft tissue tumors.',
  },
  {
    file: 'community-foot-ankle.png',
    title: 'Foot and Ankle',
    tagline: 'Reconstruction and sports injuries.',
  },
  {
    file: 'community-shoulder-elbow.png',
    title: 'Shoulder and Elbow',
    tagline: 'Arthroscopy and reconstruction.',
  },
  {
    file: 'community-hip-knee.png',
    title: 'Hip and Knee Arthroplasty',
    tagline: 'Technique and implants for hip and knee.',
  },
  {
    file: 'community-hand.png',
    title: 'Hand',
    tagline: 'Trauma, microsurgery, and reconstruction.',
  },
];

function xml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function titleSize(title) {
  if (title.length <= 18) return 76;
  if (title.length <= 22) return 66;
  return 54;
}

function cardSvg(card) {
  const size = titleSize(card.title);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#0b1220"/>
  <rect width="14" height="630" fill="#2563eb"/>
  <text x="88" y="132" fill="#93c5fd" font-family="Inter, DejaVu Sans, sans-serif" font-size="22" font-weight="600" letter-spacing="3.2">${xml('ORTHOANDSPINETOOLS')}</text>
  <text x="88" y="292" fill="#ffffff" font-family="Inter, DejaVu Sans, sans-serif" font-size="${size}" font-weight="700">${xml(card.title)}</text>
  <text x="88" y="368" fill="#e2e8f0" font-family="Inter, DejaVu Sans, sans-serif" font-size="32" font-weight="400">${xml(card.tagline)}</text>
  <rect x="88" y="492" width="168" height="4" fill="#2563eb"/>
  <text x="88" y="552" fill="#ffffff" font-family="Inter, DejaVu Sans, sans-serif" font-size="30" font-weight="600">${xml('Hunt for the Best')}</text>
</svg>`;
}

async function renderCard(card) {
  const target = path.join(outDir, card.file);
  const buf = await sharp(Buffer.from(cardSvg(card))).png({ compressionLevel: 9 }).toBuffer();
  const meta = await sharp(buf).metadata();
  if (meta.width !== 1200 || meta.height !== 630) {
    throw new Error(`${card.file} is ${meta.width}x${meta.height}`);
  }
  if (buf.length > 300 * 1024) {
    throw new Error(`${card.file} is ${buf.length} bytes`);
  }
  await sharp(buf).toFile(target);
  console.log(`${card.file} ${buf.length} bytes`);
  return target;
}

function wrapLines(text, max) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > max && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

async function mockPreview({ imagePath, title, description, out }) {
  const width = 1200;
  const imageH = 630;
  const textH = 230;
  const titleLines = wrapLines(title, 62);
  const descLines = wrapLines(description, 90);
  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="36" y="${56 + i * 40}" fill="#0f1419" font-family="Inter, DejaVu Sans, sans-serif" font-size="32" font-weight="700">${xml(line)}</text>`
    )
    .join('');
  const descY = 56 + titleLines.length * 40 + 8;
  const descSvg = descLines
    .map(
      (line, i) =>
        `<text x="36" y="${descY + i * 32}" fill="#536471" font-family="Inter, DejaVu Sans, sans-serif" font-size="26">${xml(line)}</text>`
    )
    .join('');
  const domainY = textH - 28;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${textH}" viewBox="0 0 ${width} ${textH}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${width}" height="${textH}" fill="#ffffff"/>
  <line x1="0" y1="0" x2="${width}" y2="0" stroke="#eff3f4" stroke-width="2"/>
  ${titleSvg}
  ${descSvg}
  <text x="36" y="${domainY}" fill="#536471" font-family="Inter, DejaVu Sans, sans-serif" font-size="22">orthoandspinetools.com</text>
</svg>`;
  const textPng = await sharp(Buffer.from(svg)).png().toBuffer();
  const image = await sharp(imagePath).resize(width, imageH).png().toBuffer();
  await sharp({
    create: { width, height: imageH + textH, channels: 4, background: '#ffffff' },
  })
    .composite([
      { input: image, top: 0, left: 0 },
      { input: textPng, top: imageH, left: 0 },
    ])
    .png({ compressionLevel: 9 })
    .toFile(out);
  console.log(`preview ${path.basename(out)}`);
}

await mkdir(outDir, { recursive: true });
const written = new Map();
for (const card of CARDS) {
  written.set(card.file, await renderCard(card));
}
await copyFile(written.get('home.png'), legacyOut);
console.log('og-image.png (legacy alias of home.png)');

const artifactDir = process.env.OG_PREVIEW_DIR;
if (artifactDir) {
  await mkdir(artifactDir, { recursive: true });
  const copies = [
    ['home.png', 'og-card-home.png'],
    ['implant.png', 'og-card-implant.png'],
    ['cases.png', 'og-card-cases.png'],
    ['biologics.png', 'og-card-biologics.png'],
  ];
  for (const [src, name] of copies) {
    await copyFile(written.get(src), path.join(artifactDir, name));
  }
  await mockPreview({
    imagePath: written.get('home.png'),
    title: 'OrthoAndSpineTools: Hunt for the Best',
    description:
      'A professional community for orthopedic and spine surgeons to discuss cases, tools, biologics, and startups.',
    out: path.join(artifactDir, 'og-preview-home.png'),
  });
  await mockPreview({
    imagePath: written.get('implant.png'),
    title: 'Mobi-C · Implant Directory | OrthoAndSpineTools',
    description:
      'Cervical disc listing in the Implant Directory. Company, specialty, and cited sources are on the page.',
    out: path.join(artifactDir, 'og-preview-implant.png'),
  });
  await mockPreview({
    imagePath: written.get('cases.png'),
    title: 'ACDF graft choice · o/Spine | OrthoAndSpineTools',
    description: 'Single-level ACDF graft options, discussed with spine peers.',
    out: path.join(artifactDir, 'og-preview-case.png'),
  });
}
