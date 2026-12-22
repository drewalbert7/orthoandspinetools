import { isHeadlineBotCategory, type BotCategory } from './botClassify';
import { isScannerProbePath } from './botPathFilter';

export type BotFamilyRow = { family: string; category: string; views: number };
export type BotPathRow = { path: string; views: number };
export type BotDailyFamilyRow = { day: Date; family: string; views: number };

export function headlineBotFamilies(bots: BotFamilyRow[]): BotFamilyRow[] {
  return bots.filter((b) => isHeadlineBotCategory(b.category as BotCategory));
}

export function scannerHitTotal(bots: BotFamilyRow[]): number {
  return bots
    .filter((b) => b.category === 'scanner')
    .reduce((sum, b) => sum + b.views, 0);
}

/** Headline category totals. Scanner rows stay out so the sum matches hits. */
export function headlineByCategory(bots: BotFamilyRow[]): Array<{ category: string; views: number }> {
  const byCategoryMap = new Map<string, number>();
  for (const b of headlineBotFamilies(bots)) {
    byCategoryMap.set(b.category, (byCategoryMap.get(b.category) || 0) + b.views);
  }
  return [...byCategoryMap.entries()]
    .map(([category, views]) => ({ category, views }))
    .sort((a, b) => b.views - a.views);
}

export function filterDisplayBotPaths(paths: BotPathRow[], limit = 25): BotPathRow[] {
  return paths.filter((p) => !isScannerProbePath(p.path)).slice(0, limit);
}

export function filterDisplayBotRecent<T extends { category: string; path: string }>(
  rows: T[],
  limit = 20
): T[] {
  return rows
    .filter((r) => r.category !== 'scanner' && !isScannerProbePath(r.path))
    .slice(0, limit);
}

export function rollupFamilyWindow(opts: {
  bots: BotFamilyRow[];
  dailyFamily: BotDailyFamilyRow[];
  since: Date | null;
}): {
  byCategory: Array<{ category: string; views: number }>;
  topFamilies: Array<{ family: string; category: string; views: number }>;
} {
  const familyCat = new Map(opts.bots.map((b) => [b.family, b.category]));

  if (!opts.since) {
    const headline = headlineBotFamilies(opts.bots);
    return {
      byCategory: headlineByCategory(opts.bots),
      topFamilies: headline.slice(0, 15).map((b) => ({
        family: b.family,
        category: b.category,
        views: b.views,
      })),
    };
  }

  const viewsByFamily = new Map<string, number>();
  for (const row of opts.dailyFamily) {
    if (row.day < opts.since) continue;
    const cat = familyCat.get(row.family);
    if (!cat || !isHeadlineBotCategory(cat as BotCategory)) continue;
    viewsByFamily.set(row.family, (viewsByFamily.get(row.family) || 0) + row.views);
  }

  const families = [...viewsByFamily.entries()]
    .map(([family, views]) => ({
      family,
      category: familyCat.get(family) || 'other',
      views,
    }))
    .sort((a, b) => b.views - a.views);

  return {
    byCategory: headlineByCategory(families),
    topFamilies: families.slice(0, 15),
  };
}

export function categoryViewsSum(byCategory: Array<{ views: number }>): number {
  return byCategory.reduce((sum, row) => sum + row.views, 0);
}
