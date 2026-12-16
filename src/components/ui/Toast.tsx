interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 px-3.5 py-2.5 rounded-[7px] text-[13px] font-medium pointer-events-none transition-all duration-200 ${
        message ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
      }`}
      style={{
        backgroundColor: 'var(--ink-primary)',
        color: 'var(--bg-canvas)',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.16)',
      }}
    >
      {message}
    </div>
  );
}
