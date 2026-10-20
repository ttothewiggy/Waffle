"use client";
import { useEffect, useState } from 'react';
export default function WaffleWave({ levels, active }: { levels: number[]; active: boolean }) {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return;
    const change = () => setReduce(media.matches); change(); media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const values = Array.from({length: 25}, (_, i) => active && !reduce ? Math.max(0, Math.min(1, levels[i] || 0)) : 0);
  const height = (i: number) => 5 + values[i] * 19;
  return <svg className="waffle-wave" viewBox="0 0 264 64" aria-hidden="true" focusable="false">
    <polyline points={values.map((_, i) => `${12+i*10},${32-height(i)*0.58}`).join(' ')} />
    <polyline points={values.map((_, i) => `${12+i*10},${32+height(i)*0.58}`).join(' ')} />
    {values.map((_, i) => <line key={i} x1={12+i*10} x2={12+i*10} y1={32-height(i)} y2={32+height(i)} />)}
  </svg>;
}
