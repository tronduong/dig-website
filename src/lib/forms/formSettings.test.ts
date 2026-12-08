import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

import { REQUIRED_FORM_SETTINGS, missingFormSettings, readFormSettings } from './formSettings';

const ALL_SET = {
  VERCEL_ENV: 'production',
  RESEND_API_KEY: 're_secret_value_1',
  FORM_SENDER: 'DIG <forms@dig.test>',
  DIG_LEAD_INBOX: 'leads@dig.test',
  PUBLIC_TURNSTILE_SITE_KEY: '0x_site_value_2',
  TURNSTILE_SECRET_KEY: 'ts_secret_value_3',
};

describe('the production settings check', () => {
  it('passes when every required setting is set', () => {
    expect(missingFormSettings(ALL_SET)).toEqual([]);
  });

  it.each(REQUIRED_FORM_SETTINGS)('refuses when %s is missing, and names only that setting', (name) => {
    const { [name]: _removed, ...rest } = ALL_SET as Record<string, string>;
    expect(missingFormSettings(rest)).toEqual([name]);
  });

  it('treats a blank or whitespace value as missing', () => {
    expect(missingFormSettings({ ...ALL_SET, DIG_LEAD_INBOX: '   ' })).toEqual(['DIG_LEAD_INBOX']);
    expect(missingFormSettings({ ...ALL_SET, RESEND_API_KEY: '' })).toEqual(['RESEND_API_KEY']);
  });

  it('names every missing setting when several are', () => {
    expect(missingFormSettings({ VERCEL_ENV: 'production' })).toEqual([...REQUIRED_FORM_SETTINGS]);
  });

  it('passes with no VERCEL_ENV (a local build) and on a preview build, whatever is set', () => {
    expect(missingFormSettings({})).toEqual([]);
    expect(missingFormSettings({ VERCEL_ENV: 'preview' })).toEqual([]);
    expect(missingFormSettings({ VERCEL_ENV: 'development' })).toEqual([]);
  });

  it('the names it returns hold no setting\'s value', () => {
    const result = JSON.stringify(missingFormSettings({ ...ALL_SET, TURNSTILE_SECRET_KEY: '' }));
    for (const value of ['re_secret_value_1', 'leads@dig.test', '0x_site_value_2']) expect(result).not.toContain(value);
  });
});

describe('the build script: scripts/check-form-settings.ts, run for real', () => {
  const script = path.resolve(process.cwd(), 'scripts/check-form-settings.ts');

  function run(env: Record<string, string>) {
    return spawnSync(process.execPath, ['--import', 'tsx', script], {
      env: { PATH: process.env.PATH ?? '', ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}), ...env },
      encoding: 'utf-8',
    });
  }

  it('a production build with a form setting unset still builds, names the setting and prints no value', () => {
    const { TURNSTILE_SECRET_KEY: _secret, ...rest } = ALL_SET;
    const result = run({ ...rest, PUBLIC_FILES_BASE_URL: 'https://files.dig.test' });
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('TURNSTILE_SECRET_KEY');
    for (const value of ['re_secret_value_1', 'leads@dig.test', '0x_site_value_2']) {
      expect(result.stdout + result.stderr).not.toContain(value);
    }
  });

  it('a production build with everything set exits 0', () => {
    expect(run({ ...ALL_SET, PUBLIC_FILES_BASE_URL: 'https://files.dig.test' }).status).toBe(0);
  });

  it('a local build with nothing set exits 0', () => {
    expect(run({}).status).toBe(0);
  });
});

describe('readFormSettings: what a route reads at request time', () => {
  it('reads the key, the sender, the inbox (split on commas) and the bot secret from the environment it is given', () => {
    const { settings, missing } = readFormSettings({
      RESEND_API_KEY: ' k ',
      FORM_SENDER: ' DIG <forms@dig.test> ',
      DIG_LEAD_INBOX: 'a@dig.test, b@dig.test,,',
      TURNSTILE_SECRET_KEY: 's',
    });
    expect(missing).toEqual([]);
    expect(settings).toEqual({ resendApiKey: 'k', sender: 'DIG <forms@dig.test>', leadInbox: ['a@dig.test', 'b@dig.test'], turnstileSecret: 's' });
  });

  it('names what is missing', () => {
    expect(readFormSettings({}).missing).toEqual(['RESEND_API_KEY', 'FORM_SENDER', 'DIG_LEAD_INBOX', 'TURNSTILE_SECRET_KEY']);
    expect(readFormSettings({ RESEND_API_KEY: 'k', FORM_SENDER: 'f', DIG_LEAD_INBOX: ' , ', TURNSTILE_SECRET_KEY: 's' }).missing).toEqual(['DIG_LEAD_INBOX']);
  });
});
