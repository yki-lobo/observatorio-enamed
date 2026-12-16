import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  group?: string;
  hint?: string;
}

interface CustomSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  labelPrefix?: string;
  ariaLabel: string;
  className?: string;
}

export function CustomSelect({
  value,
  options,
  onChange,
  labelPrefix,
  ariaLabel,
  className = '',
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="ds-input w-full flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <span className="truncate text-[13px]">
          {labelPrefix ? <span className="text-muted mr-1">{labelPrefix}:</span> : null}
          <span className="font-medium text-primary">{selected?.label}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 mt-1.5 z-50 surface rounded-md py-1 max-h-72 overflow-y-auto min-w-[210px]"
          style={{ boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)' }}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const prevGroup = idx > 0 ? options[idx - 1].group : undefined;
            const showGroupHeader = opt.group && opt.group !== prevGroup;
            return (
              <div key={opt.value}>
                {showGroupHeader && (
                  <div className="px-3 pt-2 pb-1 text-[10px] font-mono-num uppercase tracking-wider text-muted hairline-t mt-1 first:mt-0 first:border-t-0">
                    {opt.group}
                  </div>
                )}
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[13px] flex items-center justify-between gap-2 cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]"
                  style={{
                    color: isSelected ? 'var(--accent-ink)' : 'var(--ink-primary)',
                    fontWeight: isSelected ? 600 : 400,
                  }}
                >
                  <span className="truncate">{opt.label}</span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {opt.hint && (
                      <span className="font-mono-num text-[11px] text-muted">{opt.hint}</span>
                    )}
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
