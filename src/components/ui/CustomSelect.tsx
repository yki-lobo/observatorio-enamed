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
    <div ref={rootRef} className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="ds-input tactile w-full flex items-center justify-between gap-2 text-left cursor-pointer min-w-0"
      >
        <span className="truncate text-[13px] min-w-0">
          {labelPrefix ? <span className="text-muted mr-1">{labelPrefix}:</span> : null}
          <span className="font-medium text-primary">{selected?.label}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 mt-1.5 z-50 surface-glass rounded-[14px] p-1.5 max-h-72 overflow-y-auto min-w-full"
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const prevGroup = idx > 0 ? options[idx - 1].group : undefined;
            const showGroupHeader = opt.group && opt.group !== prevGroup;
            return (
              <div key={opt.value}>
                {showGroupHeader && (
                  <div className="px-2.5 pt-2.5 pb-1 text-[11px] font-semibold text-muted hairline-t mt-1.5 first:mt-0 first:border-t-0">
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
                  className="w-full px-2.5 py-2 rounded-[9px] text-left text-[13px] flex items-center justify-between gap-2 cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]"
                  style={{
                    color: isSelected ? 'var(--accent-ink)' : 'var(--ink-primary)',
                    fontWeight: isSelected ? 600 : 400,
                    backgroundColor: isSelected ? 'var(--accent-soft)' : undefined,
                  }}
                >
                  <span className="truncate min-w-0">{opt.label}</span>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                    {opt.hint && (
                      <span className="tabular-num text-[11px] text-muted">{opt.hint}</span>
                    )}
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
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
