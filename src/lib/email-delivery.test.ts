import { readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { FROM, ownerCopy } from '../../supabase/functions/send-email/delivery';

const read = (path: string) => readFileSync(new URL(`../../supabase/functions/${path}`, import.meta.url), 'utf8');

describe('StartupBar email delivery', () => {
  it('uses the requested sender', () => { expect(FROM).toBe('StartupBar <hello@startupbar.co>'); });
  it('hides the owner copy from the founder', () => { expect(ownerCopy('founder@example.com')).toEqual({ bcc: 'danielabinav16@gmail.com' }); });
  it('does not copy the owner twice', () => { expect(ownerCopy(' DANIELABINAV16@gmail.com ')).toEqual({}); });
  it('does not duplicate an owner in a recipient array', () => { expect(ownerCopy(['founder@example.com', 'danielabinav16@gmail.com'])).toEqual({}); });
  it('never puts anyone in a visible cc', () => {
    for (const dir of ['send-email', 'send-weekly-digest'])
      for (const file of readdirSync(new URL(`../../supabase/functions/${dir}`, import.meta.url)).filter((f) => f.endsWith('.ts')))
        expect(read(`${dir}/${file}`), `${dir}/${file}`).not.toMatch(/\bcc\s*:/i);
  });
  it('does not copy weekly stats, reminders or bar alerts to the owner', () => {
    for (const file of ['index.ts', 'reminder.ts', 'pause.ts', 'delivery.ts']) expect(read(`send-weekly-digest/${file}`), file).not.toMatch(/\bbcc\b|ownerCopy|danielabinav/i);
  });
  it('copies the owner on the reminder someone asks for', () => {
    expect(read('send-email/index.ts')).toContain('scheduled_at: sendAt, ...ownerCopy(email)');
  });
  it('does not copy broadcasts to the owner', () => {
    const source = read('send-email/index.ts');
    const broadcast = source.slice(source.indexOf('async function sendOne('), source.indexOf('let res = await doFetch()'));
    expect(broadcast).toContain('to: toAddr');
    expect(broadcast).not.toMatch(/bcc|ownerCopy/);
  });
});
