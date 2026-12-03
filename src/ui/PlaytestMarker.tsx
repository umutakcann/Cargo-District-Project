import { useEffect, useRef, type ReactNode } from 'react';
import { useGame } from './context';

export function PlaytestMarker({ event, children }: { event: 'districtViewed' | 'estimateViewed'; children: ReactNode }) {
  const session = useGame().services.analytics.playtest;
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        session.mark(event);
        observer.disconnect();
      }
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [session, event]);
  return <span ref={ref}>{children}</span>;
}
