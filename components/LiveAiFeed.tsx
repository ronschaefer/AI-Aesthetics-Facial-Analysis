import React, { useEffect, useRef, useState } from 'react';

export interface LiveAiFeedItem {
  id: number;
  label: string;
  text: string;
  isSnippet: boolean;
}

interface LiveAiFeedProps {
  items: LiveAiFeedItem[];
  isActive: boolean;
  phaseTitle: string;
}

const LiveAiFeed: React.FC<LiveAiFeedProps> = ({ items, isActive, phaseTitle }) => {
  const [displayed, setDisplayed] = useState<LiveAiFeedItem | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const cursorRef = useRef<number>(0);
  const shownAtRef = useRef<number>(0);
  const swapTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isActive) {
      setElapsedSeconds(0);
      setDisplayed(null);
      setIsVisible(false);
      cursorRef.current = 0;
      shownAtRef.current = 0;
      if (swapTimerRef.current) window.clearTimeout(swapTimerRef.current);
      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
      return;
    }

    const start = Date.now();
    setElapsedSeconds(0);
    const interval = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - start) / 1000));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isActive]);

  useEffect(() => {
    if (!isActive) return;

    const scheduleNext = () => {
      if (cursorRef.current >= items.length) return;

      const nextItem = items[cursorRef.current];
      const now = Date.now();
      const elapsedSinceShown = now - shownAtRef.current;

      // Replace initial non-snippet status faster when a real AI observation arrives
      const minHoldMs =
        !displayed ? 0 : !displayed.isSnippet && nextItem.isSnippet ? 550 : 1850;
      const waitMs = Math.max(0, minHoldMs - elapsedSinceShown);

      if (swapTimerRef.current) window.clearTimeout(swapTimerRef.current);
      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);

      swapTimerRef.current = window.setTimeout(() => {
        const chosen = items[cursorRef.current];
        if (!chosen) return;
        cursorRef.current += 1;

        if (!displayed) {
          setDisplayed(chosen);
          shownAtRef.current = Date.now();
          requestAnimationFrame(() => setIsVisible(true));
          return;
        }

        // Briefly erase current text, then replace with the new AI text
        setIsVisible(false);
        fadeTimerRef.current = window.setTimeout(() => {
          setDisplayed(chosen);
          shownAtRef.current = Date.now();
          setIsVisible(true);
        }, 240);
      }, waitMs);
    };

    scheduleNext();

    return () => {
      if (swapTimerRef.current) window.clearTimeout(swapTimerRef.current);
      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    };
  }, [items, displayed, isActive]);

  if (!isActive) return null;

  return (
    <div
      className="w-full max-w-2xl mx-auto mt-4 rounded-xl border border-dashboard-accent-teal/40 bg-slate-900/80 backdrop-blur-md px-4 py-3.5 shadow-[0_0_24px_rgba(0,245,212,0.12)]"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-dashboard-accent-teal opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-dashboard-accent-teal"></span>
          </span>
          <span className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-dashboard-accent-teal font-orbitron">
            {phaseTitle}
          </span>
        </div>
        <span className="text-xs text-dashboard-text-secondary font-orbitron tabular-nums">
          {elapsedSeconds}s elapsed
        </span>
      </div>

      <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800 mb-3">
        <div className="h-full w-1/3 rounded-full live-scan-bar" />
      </div>

      <div className="min-h-[3.25rem] flex items-center">
        {displayed ? (
          <div
            className={`w-full transition-all duration-200 ease-out ${
              isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1'
            }`}
          >
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-dashboard-accent-blue font-orbitron shrink-0">
                {displayed.label}:
              </span>
              <span className="text-sm text-slate-200 leading-snug">
                {displayed.text}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-sm text-dashboard-text-secondary animate-pulse">
            Starting live AI facial evaluation...
          </p>
        )}
      </div>
    </div>
  );
};

export default LiveAiFeed;
