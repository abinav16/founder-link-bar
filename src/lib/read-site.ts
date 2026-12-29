/** "myapp.com", "@myapp.com" or a full link -> a loadable URL, or null while it is still being typed. */
export function readSite(input: string): { href: string; host: string } | null {
  const raw = input.trim().replace(/^@/, "").replace(/\s+/g, "");
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    // Require label(s) + a TLD of at least 2 letters, e.g. "acme.co", "a.b.io".
    if (!/^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/i.test(url.hostname)) return null;
    return { href: url.toString(), host: url.hostname.replace(/^www\./, "") };
  } catch {
    return null;
  }
}

/** "my-app.co.uk" -> "My App": a first guess at a startup's name, until its founder types the real one. */
export function nameFromHost(host: string): string {
  const parts = host.replace(/^(www|app|get|try)\./, "").split(".");
  const last = parts.length > 2 && /^(co|com|org|net|ac|gov)$/.test(parts[parts.length - 2]) ? parts.length - 3 : parts.length - 2;
  return (parts[Math.max(0, last)] ?? host).split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}
