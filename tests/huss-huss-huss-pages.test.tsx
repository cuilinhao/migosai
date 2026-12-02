import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import LocalizedPage, { generateMetadata } from '../app/[locale]/[[...path]]/page';
import sitemap from '../app/sitemap';
import { LocaleProvider } from '../components/i18n/locale-provider';
import { GeneratorMenu, GeneratorSpotlight } from '../components/generator-menu';
import { portalTools } from '../content/portal';
import { getHomeDiscoveryCards, getFooterDiscoveryColumns } from '../content/home-discovery';
import { getMessages } from '../lib/i18n';
import type { Locale } from '../lib/i18n/routing';

const request = vi.hoisted(() => ({ locale: 'en', path: '/huss-huss-huss-ai' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-migos-locale': request.locale, 'x-migos-pathname': request.path }) }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NOT_FOUND'); }, permanentRedirect: () => { throw new Error('REDIRECT'); } }));

const languages = {
  en: 'https://migosai.design/huss-huss-huss-ai',
  ko: 'https://migosai.design/ko/huss-huss-huss-ai',
  ja: 'https://migosai.design/ja/huss-huss-huss-ai',
  fr: 'https://migosai.design/fr/huss-huss-huss-ai',
  es: 'https://migosai.design/es/huss-huss-huss-ai',
  'zh-TW': 'https://migosai.design/zh-TW/huss-huss-huss-ai',
  'x-default': 'https://migosai.design/huss-huss-huss-ai',
};
const locales = ['en', 'ko', 'ja', 'fr', 'es', 'zh-TW'] as const;

describe('Huss Huss Huss localized public page', () => {
  it.each(locales)('resolves %s with its own metadata and reciprocal language links', async locale => {
    request.locale = locale;
    const props = { params: Promise.resolve({ locale, path: ['huss-huss-huss-ai'] }) };
    expect(await LocalizedPage(props)).toBeTruthy();
    const metadata = await generateMetadata(props);
    expect(metadata.alternates?.canonical).toBe(languages[locale]);
    expect(metadata.alternates?.languages).toEqual(languages);
    expect(metadata.description).toBeTruthy();
    expect(metadata.title).toMatchObject({ absolute: expect.stringContaining('MigosAI') });
    expect(metadata.openGraph).toMatchObject({ url: languages[locale] });
    if (locale !== 'en') {
      request.locale = 'en';
      const english = await generateMetadata(props);
      expect(metadata.description).not.toBe(english.description);
      expect(metadata.title).not.toEqual(english.title);
    }
  });

  it('rejects unknown nested routes instead of serving duplicate pages', async () => {
    await expect(LocalizedPage({ params: Promise.resolve({ locale: 'ja', path: ['huss-huss-huss-ai', 'missing'] }) })).rejects.toThrow('NOT_FOUND');
  });

  it.each(locales)('indexes the %s canonical once with all alternates', locale => {
    const matches = sitemap().filter(entry => entry.url === languages[locale]);
    expect(matches).toHaveLength(1);
    expect(matches[0].alternates?.languages).toEqual(languages);
  });
});

describe('Huss Huss Huss discovery', () => {
  it('is reachable from tools, homepage discovery and permanent footer', () => {
    expect(portalTools.some(tool => 'href' in tool && tool.href === '/huss-huss-huss-ai')).toBe(true);
    expect(getHomeDiscoveryCards(Date.parse('2026-12-02T12:00:00Z')).some(card => card.path === '/huss-huss-huss-ai')).toBe(true);
    expect(getFooterDiscoveryColumns().flatMap(column => column.links).some(link => link.path === '/huss-huss-huss-ai')).toBe(true);
  });

  it.each(locales)('offers a localized %s navigation link without changing the existing spotlight', locale => {
    const render = (node: React.ReactNode) => renderToStaticMarkup(<LocaleProvider locale={locale as Locale} messages={getMessages(locale)}>{node}</LocaleProvider>);
    const prefix = locale === 'en' ? '' : `/${locale}`;
    expect(render(<GeneratorMenu pathname="/huss-huss-huss-ai"/>)).toContain(`aria-current="page" href="${prefix}/huss-huss-huss-ai"`);
    expect(render(<GeneratorSpotlight pathname="/"/>)).toContain(`href="${prefix}/goodbye-2026-welcome-2027"`);
  });
});
