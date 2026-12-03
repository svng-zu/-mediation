'use client';
import { useEffect, useState } from 'react';
import { left } from '@/lib/fmt';
export default function Countdown({ end, className, style }: { end: string; className?: string; style?: React.CSSProperties }) {
  const t = new Date(end).getTime();
  const [s, setS] = useState(() => left(t - Date.now()));
  useEffect(() => { const i = setInterval(() => setS(left(t - Date.now())), 1000); return () => clearInterval(i); }, [t]);
  return <span className={className} style={style} suppressHydrationWarning>{s}</span>;
}
