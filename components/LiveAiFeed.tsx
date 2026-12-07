import React, { useEffect, useRef } from 'react';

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
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [items]);

  return (
    <div className="w-full rounded-xl border border-slate-700/80 bg-slate-900/85 backdrop-blur-md p-3 shadow-[0_0_20px_rgba(0,245,212,0.08)]">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              isActive ? 'bg-[#00f5d4] animate-pulse shadow-[0_0_8px_#00f5d4]' : 'bg-sky-400'
            }`}
          />
          <span className="font-orbitron text-[11px] font-bold uppercase tracking-wider text-[#00f5d4]">
            {phaseTitle}
          </span>
        </div>
        <span className="text-[10px] font-mono text-slate-400">
          {items.length} telemetry signal{items.length === 1 ? '' : 's'}
        </span>
      </div>

      {isActive && (
        <div className="w-full h-1 bg-slate-950 rounded-full overflow-hidden mb-2">
          <div className="w-1/3 h-full rounded-full live-scan-bar" />
        </div>
      )}

      <div
        ref={scrollRef}
        className="max-h-24 overflow-y-auto space-y-1 pr-1 text-xs font-rajdhani"
      >
        {items.slice(-8).map((item) => (
          <div
            key={item.id}
            className={`flex items-baseline gap-2 px-2 py-1 rounded ${
              item.isSnippet
                ? 'bg-slate-800/85 border border-slate-700 text-slate-100'
                : 'text-slate-300'
            }`}
          >
            <span className="font-orbitron text-[10px] font-semibold uppercase tracking-wide text-sky-300 shrink-0">
              {item.label}:
            </span>
            <span className="truncate">{item.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default LiveAiFeed;
