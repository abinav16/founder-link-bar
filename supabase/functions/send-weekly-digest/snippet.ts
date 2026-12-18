// Never follow stored or redirected URLs into local/private network addresses.
export function safeSnippetUrl(raw: string): URL | null {
  try {
    const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || (url.port && !['80', '443'].includes(url.port))) return null;
    if (!host.includes('.') || /^[\d.]+$/.test(host) || host.includes(':') || /(?:^|\.)(?:localhost|local|internal|test|invalid)$/.test(host)) return null;
    return url;
  } catch { return null; }
}

export class PageError extends Error {
  constructor(message: string, readonly status: number | null = null) { super(message); }
}

/** Reads one text file safely: checked redirects, a size cap and the final URL. */
export async function fetchText(start: URL, type: RegExp, fetcher: typeof fetch = fetch): Promise<{ text: string; url: URL }> {
  let url = start;
  for (let redirect = 0; redirect <= 3; redirect++) {
    const response = await fetcher(url.href, {
      redirect: 'manual',
      headers: { 'User-Agent': 'StartupBar-Verifier/1.0 (+https://startupbar.co)', Accept: 'text/html,*/*;q=0.5' },
      signal: AbortSignal.timeout(5000),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      const next = location ? safeSnippetUrl(new URL(location, url).href) : null;
      if (!next || redirect === 3) throw new PageError('Unsafe or excessive redirect');
      url = next;
      continue;
    }
    if (!response.ok || !type.test(response.headers.get('content-type') ?? '')) throw new PageError('Page unavailable', response.status);
    // Limit response reading, rather than buffering an arbitrary-size site.
    const reader = response.body?.getReader();
    if (!reader) throw new PageError('Empty response');
    const decoder = new TextDecoder();
    let text = '', bytes = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.byteLength;
        if (bytes > 2_000_000) throw new PageError('Page too large');
        text += decoder.decode(chunk.value, { stream: true });
      }
      text += decoder.decode();
    } finally { await reader.cancel(); }
    return { text, url };
  }
  throw new PageError('Unsafe or excessive redirect');
}
