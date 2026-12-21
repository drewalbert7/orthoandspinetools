import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classifyBot, isHeadlineBotCategory } from './botClassify';
import { isScannerProbePath, shouldSkipBotIngestPath } from './botPathFilter';
import {
  categoryViewsSum,
  filterDisplayBotPaths,
  filterDisplayBotRecent,
  headlineByCategory,
  rollupFamilyWindow,
  scannerHitTotal,
} from './botStatsAggregate';
import {
  isDedupedPublicStatsPayload,
  unwrapPublicStatsPayload,
  wrapPublicStatsPayload,
} from './publicStatsPayload';

const ROOT = join(__dirname, '../../..');

test('/analytics HTTP redirects are declared in production and frontend nginx', () => {
  const prod = readFileSync(join(ROOT, 'nginx/nginx.conf'), 'utf8');
  const spa = readFileSync(join(ROOT, 'frontend/nginx.conf'), 'utf8');
  const app = readFileSync(join(ROOT, 'frontend/src/App.tsx'), 'utf8');

  for (const conf of [prod, spa]) {
    assert.match(conf, /location = \/analytics \{\s*return 301 \/stats;/);
    assert.match(conf, /location = \/analytics\/ \{\s*return 301 \/stats;/);
  }
  assert.match(app, /path="\/analytics" element=\{<Navigate to="\/stats" replace \/>\}/);
  assert.match(app, /path="\/analytics\/" element=\{<Navigate to="\/stats" replace \/>\}/);
});

test('public stats payload is nested once and legacy consumers still unwrap', () => {
  const data = {
    pageViews: 754,
    visitors: 328,
    bots: { hits: 122251, byCategory: [{ category: 'search', views: 10 }] },
  };
  const wrapped = wrapPublicStatsPayload(data);
  assert.equal(isDedupedPublicStatsPayload(wrapped as unknown as Record<string, unknown>), true);
  assert.deepEqual(Object.keys(wrapped).sort(), ['data', 'success']);
  assert.equal('pageViews' in wrapped, false);

  const nested = unwrapPublicStatsPayload<typeof data>(wrapped);
  assert.equal(nested.pageViews, 754);

  const legacy = { success: true, data, ...data };
  assert.equal(isDedupedPublicStatsPayload(legacy as unknown as Record<string, unknown>), false);
  const fromLegacy = unwrapPublicStatsPayload<typeof data>(legacy);
  assert.equal(fromLegacy.pageViews, 754);
  assert.equal(fromLegacy.bots.hits, 122251);

  const frontendRead = (body: { data?: typeof data } & Partial<typeof data>) =>
    (body?.data || body) as typeof data;
  assert.equal(frontendRead(wrapped).pageViews, 754);
  assert.equal(frontendRead(legacy).visitors, 328);
});

test('scanner probe paths from the live bot topPaths list are excluded', () => {
  const probes = [
    '/wp-content/plugins/hellopress/wp_filemanager.php',
    '/this_is_a_new_hello_world.php',
    '/.env',
    '/.env.local',
    '/.env.production',
    '/.env.backup',
    '/proxy',
    '/fetch',
    '/1.php',
    '/chosen.php',
    '/.git/config',
    '/admin.php',
    '/wp-content/themes/index.php',
    '/wp-json/wp/v2/users',
    '/.DS_Store',
    '/server-status',
    '/debug.log',
    '/wp-content/debug.log',
    '/phpinfo.php',
    '/.aws/credentials',
    '/xmlrpc.php',
    '/config.json',
    '/.npmrc',
    '/wp-login.php',
  ];
  for (const path of probes) {
    assert.equal(isScannerProbePath(path), true, path);
    assert.equal(shouldSkipBotIngestPath(path), true, path);
  }

  const keep = ['/', '/stats', '/implants', '/robots.txt', '/sitemap.xml', '/llms.txt', '/implants/prodisc-c.md', '/maude'];
  for (const path of keep) {
    assert.equal(isScannerProbePath(path), false, path);
    assert.equal(shouldSkipBotIngestPath(path), false, path);
  }
  assert.equal(shouldSkipBotIngestPath('/api/analytics/stats'), true);
  assert.equal(shouldSkipBotIngestPath('/assets/index.js'), true);
});

test('headline bot totals exclude scanners and category sums match hits', () => {
  const bots = [
    { family: 'scanner', category: 'scanner', views: 72747 },
    { family: 'Googlebot', category: 'search', views: 50195 },
    { family: 'bot', category: 'other', views: 25635 },
    { family: 'curl', category: 'tool', views: 15221 },
    { family: 'GPTBot', category: 'ai_crawl', views: 1828 },
    { family: 'ChatGPT-User', category: 'ai_agent', views: 1580 },
  ];
  const byCategory = headlineByCategory(bots);
  const hits = bots
    .filter((b) => isHeadlineBotCategory(b.category as Parameters<typeof isHeadlineBotCategory>[0]))
    .reduce((s, b) => s + b.views, 0);
  assert.equal(scannerHitTotal(bots), 72747);
  assert.equal(byCategory.some((c) => c.category === 'scanner'), false);
  assert.equal(categoryViewsSum(byCategory), hits);
  assert.equal(hits, 50195 + 25635 + 15221 + 1828 + 1580);
});

test('display paths and recent hits drop scanner probes without rewriting stored rows', () => {
  const paths = filterDisplayBotPaths(
    [
      { path: '/', views: 21515 },
      { path: '/.env', views: 579 },
      { path: '/robots.txt', views: 2582 },
      { path: '/wp-login.php', views: 40 },
      { path: '/stats', views: 17 },
    ],
    25
  );
  assert.deepEqual(
    paths.map((p) => p.path),
    ['/', '/robots.txt', '/stats']
  );

  const recent = filterDisplayBotRecent(
    [
      { family: 'curl', category: 'tool', path: '/.env' },
      { family: 'empty-ua', category: 'scanner', path: '/' },
      { family: 'Googlebot', category: 'search', path: '/implants' },
    ],
    20
  );
  assert.deepEqual(recent, [{ family: 'Googlebot', category: 'search', path: '/implants' }]);
});

test('windowed bot category and family rollups use the selected range', () => {
  const bots = [
    { family: 'Googlebot', category: 'search', views: 100 },
    { family: 'scanner', category: 'scanner', views: 900 },
    { family: 'GPTBot', category: 'ai_crawl', views: 20 },
  ];
  const today = new Date('2026-12-21T00:00:00.000Z');
  const week = new Date('2026-12-15T00:00:00.000Z');
  const dailyFamily = [
    { day: new Date('2026-12-21T00:00:00.000Z'), family: 'Googlebot', views: 3 },
    { day: new Date('2026-12-21T00:00:00.000Z'), family: 'scanner', views: 50 },
    { day: new Date('2026-12-16T00:00:00.000Z'), family: 'GPTBot', views: 4 },
    { day: new Date('2026-12-01T00:00:00.000Z'), family: 'Googlebot', views: 40 },
  ];

  const day = rollupFamilyWindow({ bots, dailyFamily, since: today });
  assert.deepEqual(day.topFamilies, [{ family: 'Googlebot', category: 'search', views: 3 }]);
  assert.equal(categoryViewsSum(day.byCategory), 3);

  const weekRollup = rollupFamilyWindow({ bots, dailyFamily, since: week });
  assert.equal(categoryViewsSum(weekRollup.byCategory), 7);
  assert.equal(weekRollup.topFamilies.some((f) => f.family === 'scanner'), false);

  const all = rollupFamilyWindow({ bots, dailyFamily, since: null });
  assert.equal(categoryViewsSum(all.byCategory), 120);
});

test('scanner user agents stay out of headline categories', () => {
  assert.deepEqual(classifyBot('zgrab/0.x'), { family: 'scanner', category: 'scanner' });
  assert.equal(isHeadlineBotCategory('scanner'), false);
  assert.equal(classifyBot('Mozilla/5.0'), null);
  assert.deepEqual(classifyBot('curl/8.5.0'), { family: 'curl', category: 'tool' });
});
