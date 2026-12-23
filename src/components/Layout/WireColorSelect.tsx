import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface WireColorDropdownItem {
  value: string;
  label: string;
  hex: string;
  stripeHex?: string;
  sublabel?: string;
}

export const WireSwatch: React.FC<{
  hex: string;
  stripeHex?: string;
  className?: string;
}> = ({ hex, stripeHex, className = 'w-4 h-3' }) => {
  const style: React.CSSProperties = stripeHex
    ? {
        background: `repeating-linear-gradient(135deg, ${hex} 0px, ${hex} 4px, ${stripeHex} 4px, ${stripeHex} 8px)`,
      }
    : { backgroundColor: hex };

  return (
    <span
      className={`inline-block rounded-sm border border-slate-500/60 shrink-0 ${className}`}
      style={style}
    />
  );
};

interface WireColorSelectProps {
  value: string;
  options: WireColorDropdownItem[];
  onChange: (item: WireColorDropdownItem) => void;
  className?: string;
}

export const WireColorSelect: React.FC<WireColorSelectProps> = ({
  value,
  options,
  onChange,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const selected =
    options.find(
      (o) =>
        o.value.toLowerCase() === value.toLowerCase() ||
        o.label.toLowerCase() === value.toLowerCase()
    ) || options[0];

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 bg-cad-bg border border-cad-border rounded px-2 py-1 text-left text-slate-100 hover:border-slate-500 transition"
      >
        <span className="flex items-center gap-2 min-w-0">
          {selected && (
            <WireSwatch hex={selected.hex} stripeHex={selected.stripeHex} />
          )}
          <span className="truncate text-xs">
            {selected ? selected.label : value || 'Select color'}
          </span>
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute z-50 left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-cad-panel border border-cad-border rounded shadow-xl py-1">
          {options.map((opt) => {
            const active =
              opt.value.toLowerCase() === value.toLowerCase() ||
              opt.label.toLowerCase() === value.toLowerCase();
            return (
              <button
                key={`${opt.value}-${opt.label}-${opt.sublabel || ''}`}
                type="button"
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left text-xs transition ${
                  active
                    ? 'bg-blue-600/25 text-blue-300'
                    : 'text-slate-200 hover:bg-cad-hover'
                }`}
              >
                <WireSwatch hex={opt.hex} stripeHex={opt.stripeHex} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{opt.label}</div>
                  {opt.sublabel && (
                    <div className="truncate text-[10px] text-slate-400">
                      {opt.sublabel}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
