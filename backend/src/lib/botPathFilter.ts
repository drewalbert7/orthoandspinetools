/**
 * Bot ingest / display path filters.
 * Scanner probes often receive the SPA shell (HTTP 200), so status-based
 * skips in the log tailer do not catch them. Keep robots.txt, sitemap, and
 * real site routes.
 */

const STATIC_EXT =
  /\.(?:css|js|mjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|eot|mp4|webm|mp3|wav|pdf)(?:\?|#|$)/i;

const PROBE_EXT = /\.(?:php\d*|phtml|asp|aspx|jsp|cgi|env|sql|bak|old|swp|dist)$/i;

const PROBE_PATH =
  /(?:^|\/)(?:\.env(?:\.|$)|wp-login(?:\.php)?|wp-admin(?:\/|$)|wp-content(?:\/|$)|wp-includes(?:\/|$)|xmlrpc\.php|wp-json(?:\/|$)|wordpress(?:\/|$)|phpmyadmin|pma(?:\/|$)|adminer|phpinfo|\.git(?:\/|$)|\.svn(?:\/|$)|\.aws(?:\/|$)|\.ds_store$|server-status|debug\.log|error_log|\.npmrc$|\.htaccess$|\.htpasswd$|id_rsa|etc\/passwd|vendor\/phpunit|actuator(?:\/|$)|cgi-bin(?:\/|$)|boaform|hnap1|manager\/html|solr(?:\/|$)|owa(?:\/|$)|remote\/fgt_lang|\.vscode(?:\/|$)|config\.json$|credentials\.json$)/i;

const PROBE_EXACT = new Set([
  '/fetch',
  '/proxy',
  '/admin.php',
  '/config.json',
  '/credentials.json',
  '/.ds_store',
  '/server-status',
  '/debug.log',
  '/phpinfo.php',
  '/xmlrpc.php',
  '/wp-login.php',
]);

export function normalizeBotPath(rawPath: string): string {
  let p = (rawPath || '/').split('?')[0] || '/';
  if (!p.startsWith('/')) p = `/${p}`;
  if (p.length > 512) p = p.slice(0, 512);
  if (p !== '/' && p.endsWith('/')) p = p.slice(0, -1);
  return p;
}

/** Vulnerability probes and other non-content scanner URLs. */
export function isScannerProbePath(rawPath: string): boolean {
  const p = normalizeBotPath(rawPath).toLowerCase();
  if (p.includes('..')) return true;
  if (PROBE_EXACT.has(p)) return true;
  if (PROBE_EXT.test(p)) return true;
  if (PROBE_PATH.test(p)) return true;
  return false;
}

/** Paths the bot tailer should not record (analytics beacons, static assets, probes). */
export function shouldSkipBotIngestPath(rawPath: string): boolean {
  const p = normalizeBotPath(rawPath);
  if (p.startsWith('/api/analytics')) return true;
  if (STATIC_EXT.test(p)) return true;
  if (isScannerProbePath(p)) return true;
  return false;
}
