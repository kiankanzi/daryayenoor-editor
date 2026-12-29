// One small GET helper: browser-like user agent (the site refuses others), three tries, 30 s limit.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';
export async function get(url, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(new URL(url).href, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000), redirect: 'follow' });
      const body = Buffer.from(await r.arrayBuffer());
      if (r.status >= 500 && i < tries - 1) throw new Error('HTTP ' + r.status);
      return { status: r.status, url: r.url, body };
    } catch (e) { last = e; await new Promise(k => setTimeout(k, 800 * (i + 1))); }
  }
  throw last;
}
export async function pool(items, n, fn) {
  const out = new Array(items.length); let k = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (k < items.length) { const i = k++; out[i] = await fn(items[i], i); } }));
  return out;
}
