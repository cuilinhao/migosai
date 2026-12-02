import { HussPage } from '@/components/huss-huss-huss/page-content';
import { HussSchema } from '@/components/huss-huss-huss/structured-data';
import { getHussCopy } from '@/content/huss-huss-huss';
import { getLocale, localizeMetadata } from '@/lib/i18n/server';

export async function generateMetadata() {
  const copy = getHussCopy(await getLocale());
  return localizeMetadata({
    title: { absolute: copy.seoTitle },
    description: copy.seoDescription,
    openGraph: {
      title: copy.seoTitle,
      description: copy.seoDescription,
      type: 'website',
      images: [{ url: '/templates/huss-huss-huss/poster.jpg', alt: copy.previewTitle }],
    },
    twitter: { card: 'summary_large_image', title: copy.seoTitle, description: copy.seoDescription, images: ['/templates/huss-huss-huss/poster.jpg'] },
  });
}

export default async function Page() {
  return <><HussSchema locale={await getLocale()} /><HussPage /></>;
}
