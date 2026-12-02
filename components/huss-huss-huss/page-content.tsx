'use client';

import { ArrowRight, Check, ChevronDown, Clapperboard, Download, ImagePlus, LockKeyhole, Sparkles, Undo2 } from 'lucide-react';
import Link from '@/components/i18n/localized-link';
import { useLocale } from '@/components/i18n/locale-provider';
import { getHussCopy } from '@/content/huss-huss-huss';
import { getHussCost } from '@/lib/huss-huss-huss';
import { HussGenerator } from './generator';
import { HussExamples } from './examples';
import styles from './huss.module.css';

const stepIcons = [ImagePlus, Clapperboard, Download];
const trustIcons = [LockKeyhole, Undo2, Download];

export function HussPage() {
  const copy = getHussCopy(useLocale());
  const price = copy.priceNote.replaceAll('{credits}', String(getHussCost('480p')));
  return <div className={styles.page}>
    <section className={styles.hero}><span className={styles.trendPill}><Sparkles size={13} />{copy.badge}</span><h1>{copy.heroTitle}<br /><span>{copy.heroAccent}</span></h1><p>{copy.heroDescription}</p><div className={styles.benefits}>{copy.heroBenefits.map(text => <span key={text}><Check size={14} />{text}</span>)}</div></section>
    <div className={styles.container}>
      <HussGenerator />
      <div className={styles.trust}>{copy.trust.map((text,index) => { const Icon = trustIcons[index] ?? Check; return <span key={text}><Icon size={15} />{text}</span>; })}</div>
      <HussExamples />
      <section className={styles.section} id="huss-about"><div className={styles.sectionHeading}><div><h2>{copy.introTitle}</h2></div><p>{copy.intro}</p></div><div className={styles.sequence}>{copy.sequence.map((item,index) => <article key={item.title}><span>0{index + 1}</span><h3>{item.title}</h3><p>{item.description}</p></article>)}</div></section>
      <section className={styles.section} id="huss-how-it-works"><div className={styles.sectionHeading}><div><span className={styles.kicker}>{copy.howKicker}</span><h2>{copy.howTitle}</h2></div></div><div className={styles.steps}>{copy.steps.map((step,index) => { const Icon = stepIcons[index] ?? Sparkles; return <article key={step.title}><span className={styles.stepArt}><Icon size={26} /><b>0{index + 1}</b></span><h3>{step.title}</h3><p>{step.description}</p></article>; })}</div><aside className={styles.photoTips}><span className={styles.tipIcon}><ImagePlus size={25} /></span><div><h3>{copy.tipsTitle}</h3><ul>{copy.tips.map(tip => <li key={tip}>{tip}</li>)}</ul></div></aside></section>
      <section className={`${styles.section} ${styles.faq}`} id="huss-faq"><div><span className={styles.kicker}>{copy.faqTitle}</span><h2>{copy.faqDescription}</h2><p>{price} <Link href="/pricing">{copy.buyCredits}<ArrowRight size={13} /></Link></p></div><div>{copy.faqs.map(faq => <details key={faq.question}><summary>{faq.question}<ChevronDown size={18} /></summary><p>{faq.answer}</p></details>)}</div></section>
      <section className={styles.lastCall}><span className={styles.ctaIcon}><Sparkles size={27} /></span><h2>{copy.ctaTitle}</h2><p>{copy.ctaDescription}</p><a className={styles.button} href="#huss-generator">{copy.ctaButton}<ArrowRight size={17} /></a><small>{price}</small></section>
      <nav className={styles.related} aria-label={copy.relatedTitle}><h2>{copy.relatedTitle}</h2><Link href="/gangnam-style-ai-video-generator">Gangnam Style<ArrowRight size={13} /></Link><Link href="/hotel-lobby-ai-video-generator">Hotel Lobby<ArrowRight size={13} /></Link><Link href="/stones-to-castle-ai">Stones to Castle<ArrowRight size={13} /></Link></nav>
    </div>
  </div>;
}
