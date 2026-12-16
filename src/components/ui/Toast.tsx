interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-full text-[13px] font-medium pointer-events-none transition-all duration-200 max-w-[calc(100vw-2.5rem)] truncate surface-glass ${
        message ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
      }`}
      style={{
        color: 'var(--ink-primary)',
      }}
    >
      {message}
    </div>
  );
}
