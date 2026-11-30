import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { OG_CARD_PATH, isBrandedCardUrl, postShareCardKey } from './ogCards';
import {
  buildCommunityShareHtml,
  buildImplantShareHtml,
  buildNotFoundShareHtml,
  buildPageShareHtml,
  buildPostShareHtml,
  buildUserShareHtml,
  defaultOgImage,
  type OgImplantPayload,
  type OgPostPayload,
} from './postOgPreviewHtml';

const ORIGIN = 'https://orthoandspinetools.com';
const PUBLIC_OG = join(__dirname, '../../../frontend/public/og');
const MAX_BYTES = 300 * 1024;

function decode(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function metaMap(html: string): Record<string, string> {
  const out: Record<string, string> = {};
  const tags = html.match(/<meta\s+[^>]*>/gi) || [];
  for (const tag of tags) {
    const key = /(?:property|name)="([^"]+)"/i.exec(tag)?.[1];
    const content = /content="([^"]*)"/i.exec(tag)?.[1];
    if (key && content != null) out[key] = decode(content);
  }
  return out;
}

function assertShareCard(html: string, imagePath: string): Record<string, string> {
  const meta = metaMap(html);
  const required = [
    'og:title',
    'og:description',
    'og:url',
    'og:type',
    'og:site_name',
    'og:image',
    'og:image:width',
    'og:image:height',
    'og:image:alt',
    'twitter:card',
    'twitter:title',
    'twitter:description',
    'twitter:image',
    'twitter:image:alt',
    'description',
  ];
  for (const key of required) {
    assert.ok(meta[key], `missing ${key}`);
  }
  assert.equal(meta['twitter:card'], 'summary_large_image');
  assert.equal(meta['twitter:site'], undefined);
  assert.equal(meta['og:site_name'], 'OrthoAndSpineTools');
  assert.match(meta['og:url'], /^https:\/\/orthoandspinetools\.com\//);
  assert.equal(meta['og:image'], meta['twitter:image']);
  assert.equal(meta['og:image:alt'], meta['twitter:image:alt']);
  assert.equal(meta['og:image:width'], '1200');
  assert.equal(meta['og:image:height'], '630');
  assert.equal(meta['og:image'], `${ORIGIN}${imagePath}`);
  assert.ok(isBrandedCardUrl(meta['og:image']));
  const canonical = /<link rel="canonical" href="([^"]+)"/i.exec(html)?.[1];
  assert.equal(decode(canonical || ''), meta['og:url']);
  return meta;
}

function pngSize(buf: Buffer): { width: number; height: number } {
  assert.equal(buf.toString('ascii', 1, 4), 'PNG');
  assert.equal(buf.toString('ascii', 12, 16), 'IHDR');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const postBase = (): OgPostPayload => ({
  id: 'post_1',
  title: 'ACDF graft choice',
  content: 'Fixture discussion of graft options. No images belong on the card.',
  createdAt: new Date('2026-01-02T00:00:00.000Z'),
  updatedAt: new Date('2026-01-03T00:00:00.000Z'),
  author: { firstName: 'CI', lastName: 'Admin', username: 'ci_admin' },
  community: { name: 'Spine', slug: 'spine' },
  type: 'discussion',
  tagNames: [],
  attachments: [
    {
      mimeType: 'image/jpeg',
      cloudinaryUrl: 'https://res.cloudinary.com/demo/image/upload/v1/radiograph.jpg',
      optimizedUrl: null,
      thumbnailUrl: 'https://cdn.example.com/thumb-radiograph.jpg',
      path: '/uploads/radiograph.jpg',
    },
  ],
});

test('home, case hub, implant, and fallback cards expose the full tag set', () => {
  const home = assertShareCard(buildPageShareHtml('home', ORIGIN), OG_CARD_PATH.home);
  assert.equal(home['og:title'], 'OrthoAndSpineTools: Hunt for the Best');
  assert.equal(home['og:type'], 'website');
  assert.equal(home['og:url'], `${ORIGIN}/`);

  const cases = assertShareCard(buildPageShareHtml('cases', ORIGIN), OG_CARD_PATH.cases);
  assert.match(cases['og:title'], /^Cases \| OrthoAndSpineTools$/);
  assert.equal(cases['og:url'], `${ORIGIN}/cases`);

  const implant = assertShareCard(
    buildImplantShareHtml(
      {
        slug: 'mobi-c',
        brandName: 'Mobi-C',
        systemName: 'Mobi-C Cervical Disc',
        company: 'Highridge Medical',
        specialty: 'spine',
        specialtyLabel: 'Spine',
        anatomy: 'cervical',
        deviceClass: 'cervical_disc',
        description: 'Cervical disc arthroplasty device.',
        seoTitle: null,
        seoDescription: 'Cervical disc listing in the Implant Directory.',
        aiRating: null,
        status: 'verified',
        productImageUrl: 'https://cdn.example.com/catalog/mobi-c-product.jpg',
        productImageAlt: 'Mobi-C product photo',
      } satisfies OgImplantPayload,
      ORIGIN
    ),
    OG_CARD_PATH.implant
  );
  assert.match(implant['og:title'], /Mobi-C/);
  assert.match(implant['og:image:alt'], /Mobi-C/);
  assert.equal(implant['og:url'], `${ORIGIN}/implants/mobi-c`);
  const implantHtml = buildImplantShareHtml(
    {
      slug: 'mobi-c',
      brandName: 'Mobi-C',
      systemName: null,
      company: null,
      specialty: 'spine',
      specialtyLabel: 'Spine',
      anatomy: null,
      deviceClass: 'cervical_disc',
      description: null,
      seoTitle: null,
      seoDescription: null,
      aiRating: null,
      status: 'published',
      productImageUrl: 'https://cdn.example.com/catalog/mobi-c-product.jpg',
      productImageAlt: null,
    },
    ORIGIN
  );
  assert.doesNotMatch(metaMap(implantHtml)['og:image'], /mobi-c-product/);

  const missing = assertShareCard(buildNotFoundShareHtml(ORIGIN, 'missing-id'), OG_CARD_PATH.default);
  assert.equal(missing['og:url'], `${ORIGIN}/post/missing-id`);
  assert.match(buildNotFoundShareHtml(ORIGIN, 'missing-id'), /noindex, nofollow/);
  assert.equal(defaultOgImage(ORIGIN), `${ORIGIN}${OG_CARD_PATH.default}`);
});

test('post and community cards never use uploads, banners, or profile photos', () => {
  const upload = 'radiograph.jpg';
  const caseHtml = buildPostShareHtml({ ...postBase(), type: 'case_study', tagNames: ['Case'] }, ORIGIN);
  assertShareCard(caseHtml, OG_CARD_PATH.cases);
  assert.equal(caseHtml.includes(upload), false);
  assert.equal(caseHtml.includes('cloudinary.com'), false);

  const postHtml = buildPostShareHtml(postBase(), ORIGIN);
  assertShareCard(postHtml, OG_CARD_PATH.post);
  assert.equal(postHtml.includes(upload), false);

  const bioHtml = buildPostShareHtml(
    { ...postBase(), community: { name: 'Biologics', slug: 'biologics' } },
    ORIGIN
  );
  assertShareCard(bioHtml, OG_CARD_PATH.biologics);

  const startupHtml = buildPostShareHtml({ ...postBase(), tagNames: ['Startup launch'] }, ORIGIN);
  assertShareCard(startupHtml, OG_CARD_PATH.startups);

  assert.equal(postShareCardKey({ type: 'discussion', tagNames: [], communitySlug: 'spine' }), 'post');

  const communityHtml = buildCommunityShareHtml(
    {
      name: 'Biologics',
      slug: 'biologics',
      description: 'Evidence and practical use of orthopedic biologics.',
      profileImage: 'https://cdn.example.com/banner-phi.jpg',
      bannerImage: 'https://cdn.example.com/banner-phi.jpg',
      memberCount: 12,
      postCount: 3,
    },
    ORIGIN
  );
  assertShareCard(communityHtml, OG_CARD_PATH.biologics);
  assert.equal(communityHtml.includes('banner-phi'), false);

  const otherHtml = buildCommunityShareHtml(
    {
      name: 'New Group',
      slug: 'new-group',
      description: null,
      profileImage: 'https://cdn.example.com/user-upload.jpg',
      bannerImage: null,
      memberCount: 1,
      postCount: 0,
    },
    ORIGIN
  );
  assertShareCard(otherHtml, OG_CARD_PATH.community);
  assert.equal(otherHtml.includes('user-upload'), false);

  const userHtml = buildUserShareHtml(
    {
      username: 'ci_admin',
      firstName: 'CI',
      lastName: 'Admin',
      specialty: 'Spine',
      bio: 'Fixture profile.',
      profileImage: 'https://cdn.example.com/avatar-upload.jpg',
      postsCount: 2,
      commentsCount: 4,
    },
    ORIGIN
  );
  assertShareCard(userHtml, OG_CARD_PATH.member);
  assert.equal(userHtml.includes('avatar-upload'), false);
});

test('static card files are 1200x630 and under 300 KB', () => {
  const expected = new Set(Object.values(OG_CARD_PATH).map((p) => p.replace('/og/', '')));
  const onDisk = readdirSync(PUBLIC_OG).filter((name) => name.endsWith('.png'));
  assert.deepEqual(onDisk.sort(), [...expected].sort());

  for (const name of onDisk) {
    const file = join(PUBLIC_OG, name);
    const buf = readFileSync(file);
    const { width, height } = pngSize(buf);
    assert.equal(width, 1200, name);
    assert.equal(height, 630, name);
    assert.ok(statSync(file).size <= MAX_BYTES, `${name} is ${statSync(file).size} bytes`);
    assert.ok(buf.length <= MAX_BYTES, name);
  }

  const legacy = readFileSync(join(__dirname, '../../../frontend/public/og-image.png'));
  const legacySize = pngSize(legacy);
  assert.equal(legacySize.width, 1200);
  assert.equal(legacySize.height, 630);
  assert.ok(legacy.length <= MAX_BYTES);

  const front = readFileSync(join(__dirname, '../../../frontend/src/lib/ogCards.ts'), 'utf8');
  const back = readFileSync(join(__dirname, './ogCards.ts'), 'utf8');
  const paths = (source: string) => [...source.matchAll(/'\/og\/[a-z0-9-]+\.png'/g)].map((m) => m[0]).sort();
  assert.deepEqual(paths(front), paths(back));

  const shell = readFileSync(join(__dirname, '../../../frontend/index.html'), 'utf8');
  const shellMeta = metaMap(shell);
  assert.equal(shellMeta['og:image'], 'https://orthoandspinetools.com/og/home.png');
  assert.equal(shellMeta['twitter:image'], shellMeta['og:image']);
  assert.equal(shellMeta['twitter:image:alt'], shellMeta['og:image:alt']);
  assert.equal(shellMeta['twitter:card'], 'summary_large_image');
  assert.equal(shellMeta['og:image:width'], '1200');
  assert.equal(shellMeta['og:image:height'], '630');
  assert.equal(shellMeta['twitter:site'], undefined);
});
