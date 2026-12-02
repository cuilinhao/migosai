import { getHussCopy, HUSS_REFERENCE_SOURCE } from '@/content/huss-huss-huss';
import { localeTags, type Locale } from '@/lib/i18n/routing';
import { buildAlternates } from '@/lib/seo';

export function HussSchema({ locale }: { locale: Locale }) {
  const copy = getHussCopy(locale);
  const url = buildAlternates('/huss-huss-huss-ai', locale).canonical;
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: copy.seoTitle, description: copy.seoDescription, inLanguage: localeTags[locale], citation: HUSS_REFERENCE_SOURCE },
      {
        '@type': 'FAQPage', '@id': `${url}#faq`, url: `${url}#huss-faq`, inLanguage: localeTags[locale],
        isPartOf: { '@id': `${url}#webpage` },
        mainEntity: copy.faqs.map(faq => ({ '@type': 'Question', name: faq.question, acceptedAnswer: { '@type': 'Answer', text: faq.answer } })),
      },
    ],
  };
  return <script id="huss-huss-huss-schema" type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
