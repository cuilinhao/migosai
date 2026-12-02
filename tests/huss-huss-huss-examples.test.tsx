import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HussExamples } from '@/components/huss-huss-huss/examples';
import { LocaleProvider } from '@/components/i18n/locale-provider';
import { getHussExamplesCopy, hussExamples } from '@/content/huss-huss-huss-examples';
import type { Locale } from '@/lib/i18n/routing';

const locales: Locale[] = ['en', 'ko', 'ja', 'fr', 'es', 'zh-TW'];

describe('Huss example gallery', () => {
  it('provides five distinct sourced clips rather than counting reposts twice', () => {
    expect(hussExamples).toHaveLength(5);
    expect(new Set(hussExamples.map(example => example.id)).size).toBe(5);
    expect(new Set(hussExamples.map(example => example.video)).size).toBe(5);
    expect(new Set(hussExamples.map(example => example.contentHash)).size).toBe(5);
    for (const example of hussExamples) {
      expect(example.source).toMatch(/^https:\/\//);
      expect(example.author).toBeTruthy();
      expect(example.contentHash).toMatch(/^[a-f0-9]{64}$/);
    }
  });

  it.each(locales)('renders all five %s cases with credits and source links before any video is loaded', locale => {
    const copy = getHussExamplesCopy(locale);
    const html = renderToStaticMarkup(<LocaleProvider locale={locale} messages={{}}><HussExamples /></LocaleProvider>);
    expect(html).toContain(copy.title);
    expect(html).toContain(copy.disclosure);
    expect(html.match(/<figure\b/g)).toHaveLength(5);
    expect(html.match(/loading="lazy"/g)).toHaveLength(5);
    expect(html).not.toContain('<video');
    expect(html).not.toContain('role="radio"');
    for (const example of hussExamples) {
      expect(html).toContain(`href="${example.source}"`);
      expect(html).toContain(copy.clips[example.id].title);
      expect(html).toContain(copy.clips[example.id].description);
    }
  });
});
