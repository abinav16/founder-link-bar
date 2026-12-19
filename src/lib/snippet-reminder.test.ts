import { describe, it, expect } from 'vitest';
import { fetchText, safeSnippetUrl } from '../../supabase/functions/send-weekly-digest/snippet';
import { pausedEmail } from '../../supabase/functions/send-weekly-digest/pause-email';
import { reminderEmail } from '../../supabase/functions/send-weekly-digest/reminder-email';
import { submittedEmail } from '../../supabase/functions/send-email/bar-emails';
import { agentPrompt, developerMessage, installSnippet } from './install-snippet';

const id = 'ba821324-1867-4d95-abe2-8df138a22304';

describe('the install code', () => {
  const line = `<script async src="https://startupbar.co/widget/loader.js" data-startup-id="${id}"></script>`;
  it('is the script alone, with no hidden link', () => {
    expect(installSnippet(id)).toBe(line);
    expect(installSnippet(id, true)).toBe(line.replace('></script>', ' data-mode="track"></script>'));
    for (const text of [agentPrompt({ startupId: id, placement: 'top' }), agentPrompt({ startupId: id, placement: 'top', supporter: true }), developerMessage({ startupId: id, url: 'a.com', placement: 'top' })]) {
      expect(text).not.toMatch(/hidden link|<a /);
    }
  });
  it('is the same in every email', () => {
    const escaped = line.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const s = { firstName: 'Sara', startupId: id, name: 'Acme', choicesUrl: 'https://startupbar.co/u/tok' };
    for (const html of [
      pausedEmail({ ...s, websiteUrl: 'a.com', state: 'missing' }).html,
      reminderEmail({ ...s, switchedOff: false, last: false }).html,
      submittedEmail({ ...s, barFound: false }).bodyHtml,
    ]) {
      expect(html).toContain(`${escaped}</pre>`);
    }
  });
});

describe('reading a founder site safely', () => {
  it('rejects private targets and redirects', async () => {
    expect(safeSnippetUrl('http://127.0.0.1')).toBe(null);
    expect(safeSnippetUrl('http://169.254.169.254')).toBe(null);
    let calls = 0;
    const fetcher = (async () => { calls++; return new Response(null, { status: 302, headers: { location: 'http://127.0.0.1' } }); }) as typeof fetch;
    await expect(fetchText(new URL('https://example.com'), /text\/html/i, fetcher)).rejects.toThrow('redirect');
    expect(calls).toBe(1);
  });
  it('reports an unavailable page', async () => {
    const fetcher = (async () => new Response('', { status: 503 })) as typeof fetch;
    await expect(fetchText(new URL('https://example.com'), /text\/html/i, fetcher)).rejects.toThrow('unavailable');
  });
});
