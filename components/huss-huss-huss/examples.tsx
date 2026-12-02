'use client';

import { useState } from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import { useLocale } from '@/components/i18n/locale-provider';
import { getHussExamplesCopy, hussExamples } from '@/content/huss-huss-huss-examples';
import styles from './examples.module.css';

export function HussExamples() {
  const copy = getHussExamplesCopy(useLocale());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);

  return <section className={styles.section} id="huss-examples" aria-labelledby="huss-examples-title">
    <div className={styles.heading}>
      <div><span className={styles.kicker}>{copy.kicker}</span><h2 id="huss-examples-title">{copy.title}</h2></div>
      <p>{copy.description}</p>
    </div>
    <div className={styles.grid}>
      {hussExamples.map((example, index) => {
        const clip = copy.clips[example.id];
        const active = activeId === example.id;
        const failed = failedId === example.id;
        return <figure className={styles.card} key={example.id}>
          <div className={styles.media}>
            {active && !failed
              ? <video src={example.video} poster={example.poster} controls autoPlay playsInline preload="metadata" aria-label={`${copy.watch}: ${clip.title}`} onError={() => setFailedId(example.id)} />
              : <img src={example.poster} alt={clip.title} loading="lazy" width="360" height="640" />}
            {(!active || failed) && <button className={styles.play} type="button" aria-label={`${copy.watch}: ${clip.title}`} onClick={() => { setFailedId(null); setActiveId(example.id); }}><Play size={23} fill="currentColor" /></button>}
            {failed && <a className={styles.fallback} href={example.source} target="_blank" rel="noreferrer">{copy.unavailable}<ArrowUpRight size={13} /></a>}
            {!active && <span className={styles.number}>{String(index + 1).padStart(2, '0')}</span>}
          </div>
          <figcaption>
            <span className={styles.kind}>{copy.kinds[example.kind]}</span>
            <h3>{clip.title}</h3><p>{clip.description}</p>
            <a className={styles.source} href={example.source} target="_blank" rel="noreferrer"><span>{example.author} · {copy.source}</span><ArrowUpRight size={13} /></a>
          </figcaption>
        </figure>;
      })}
    </div>
    <p className={styles.disclosure}>{copy.disclosure}</p>
  </section>;
}
