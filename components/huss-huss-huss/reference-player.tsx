'use client';

import { useState } from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import { HUSS_REFERENCE_SOURCE, type HussCopy } from '@/content/huss-huss-huss';
import styles from './huss.module.css';

export function ReferencePlayer({ copy }: { copy: HussCopy }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  return <div className={styles.reference}>
    <div className={styles.referenceMedia}>
      {playing && !failed
        ? <video src="/templates/huss-huss-huss/preview.mp4" poster="/templates/huss-huss-huss/poster.jpg" controls autoPlay playsInline preload="metadata" aria-label={copy.playPreview} onError={() => setFailed(true)} />
        : <img src="/templates/huss-huss-huss/poster.jpg" alt={copy.previewCaption} />}
      {!playing && <button type="button" className={styles.playButton} aria-label={copy.playPreview} onClick={() => setPlaying(true)}><Play size={25} fill="currentColor" /></button>}
      {failed && <a className={styles.videoFallback} href={HUSS_REFERENCE_SOURCE} target="_blank" rel="noreferrer">{copy.exampleError}<ArrowUpRight size={15} /></a>}
      {!playing && <span className={styles.referenceBadge}>AI Viral Video · 15s · 480p</span>}
    </div>
    <div className={styles.referenceLinks}><a href={HUSS_REFERENCE_SOURCE} target="_blank" rel="noreferrer">{copy.sourceLink}<ArrowUpRight size={12} /></a><a href="/templates/huss-huss-huss/preview.mp4" target="_blank" rel="noreferrer">{copy.directVideo}<ArrowUpRight size={12} /></a></div>
  </div>;
}
