import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X, Info } from 'lucide-react';

export type BadgeTone =
  | 'emerald'
  | 'mint'
  | 'cyan'
  | 'blue'
  | 'violet'
  | 'neutral'
  | 'warn'
  | 'danger'
  | 'demo';

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
  icon?: React.ReactNode;
}> = ({ children, tone = 'neutral', className = '', icon }) => {
  const styles: Record<BadgeTone, string> = {
    emerald:
      'bg-[var(--live-bg)] text-[var(--live-text)] border border-[var(--live-border)]',
    mint:
      'bg-[var(--live-bg)] text-[var(--live-text)] border border-[var(--live-border)]',
    cyan:
      'bg-[var(--accent-cyan-soft)] text-[var(--accent-cyan-text)] border border-[var(--accent-cyan)]/25',
    blue:
      'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent)]/25',
    violet:
      'bg-[var(--accent-violet-soft)] text-[var(--accent-violet-text)] border border-[var(--accent-violet)]/25',
    neutral:
      'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)]',
    warn:
      'bg-[var(--warn-bg)] text-[var(--warn-text)] border border-[var(--warn-border)]',
    danger:
      'bg-[var(--danger-bg)] text-[var(--danger-text)] border border-[var(--danger-border)]',
    demo:
      'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-dashed border-[var(--border-strong)]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-[0.01em] whitespace-nowrap ${styles[tone]} ${className}`}
    >
      {icon}
      {children}
    </span>
  );
};

export const StatusDot: React.FC<{
  status: 'live' | 'local' | 'simulated' | 'warn' | 'danger' | 'offline';
  label?: string;
}> = ({ status, label }) => {
  const colors = {
    live: 'bg-[#10B981]',
    local: 'bg-[#22D3EE]',
    simulated: 'bg-[#F59E0B]',
    warn: 'bg-[#F59E0B]',
    danger: 'bg-[#EF4444]',
    offline: 'bg-[#64748B]',
  };
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--text-secondary)]">
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${colors[status]}`} />
      {label && <span>{label}</span>}
    </span>
  );
};

export const MetricTile: React.FC<{
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  mono?: boolean;
  tone?: 'default' | 'cyan' | 'violet' | 'live';
}> = ({ label, value, sub, mono = true, tone = 'default' }) => {
  const valueTone = {
    default: 'text-[var(--text-primary)]',
    cyan: 'text-[var(--accent-cyan-text)]',
    violet: 'text-[var(--accent-violet-text)]',
    live: 'text-[var(--live-text)]',
  };
  return (
    <div className="surface-subtle p-3.5">
      <div className="text-[11px] uppercase tracking-[0.05em] text-[var(--text-muted)] font-medium">
        {label}
      </div>
      <div
        className={`mt-1 text-base sm:text-lg font-semibold leading-tight ${
          mono ? 'font-mono-num' : 'font-display'
        } ${valueTone[tone]}`}
      >
        {value}
      </div>
      {sub && <div className="mt-1 text-[11px] text-[var(--text-secondary)]">{sub}</div>}
    </div>
  );
};

export const KeyValueRow: React.FC<{
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  action?: React.ReactNode;
}> = ({ label, value, mono = false, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 py-2.5 border-b border-[var(--border-subtle)] last:border-b-0 text-xs">
    <span className="text-[var(--text-secondary)] shrink-0">{label}</span>
    <div className="flex items-center gap-2 min-w-0">
      <span
        className={`${mono ? 'font-mono-num' : ''} text-[var(--text-primary)] font-medium break-all sm:text-right`}
      >
        {value}
      </span>
      {action}
    </div>
  </div>
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  icon,
  children,
  className = '',
  disabled,
  ...props
}) => {
  const variants = {
    primary:
      'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white border border-transparent shadow-xs disabled:opacity-50',
    secondary:
      'bg-[var(--bg-surface-elevated)] hover:bg-[var(--border-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] disabled:opacity-50',
    outline:
      'bg-transparent hover:bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] border border-[var(--border-strong)] disabled:opacity-50',
    ghost:
      'bg-transparent hover:bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent disabled:opacity-50',
    danger:
      'bg-[var(--danger-bg)] hover:bg-[#ef4444]/20 text-[var(--danger-text)] border border-[var(--danger-border)] disabled:opacity-50',
  };

  const sizes = {
    sm: 'h-8 px-3 text-xs rounded-[9px] gap-1.5',
    md: 'h-10 px-4 text-sm rounded-[10px] gap-2',
    lg: 'h-11 px-5 text-sm rounded-[10px] gap-2 font-semibold',
  };

  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : icon}
      <span>{children}</span>
    </button>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}> = ({ children, className = '', elevated = false, padding = 'md' }) => {
  const paddings = {
    none: '',
    sm: 'p-4',
    md: 'p-5',
    lg: 'p-6',
  };
  return (
    <div
      className={`${elevated ? 'surface-elevated' : 'surface-card'} ${paddings[padding]} ${className}`}
    >
      {children}
    </div>
  );
};

export const SectionHeader: React.FC<{
  title: string;
  description?: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
}> = ({ title, description, badge, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-5">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="font-display text-xl sm:text-[23px] font-bold tracking-[-0.025em] text-[var(--text-primary)]">
          {title}
        </h1>
        {badge}
      </div>
      {description && (
        <p className="mt-1 text-[13.5px] text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          {description}
        </p>
      )}
    </div>
    {action && <div className="shrink-0 flex flex-wrap items-center gap-2">{action}</div>}
  </div>
);

export const NoticeBanner: React.FC<{
  tone?: 'info' | 'warn' | 'danger' | 'emerald' | 'cyan' | 'violet';
  title?: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}> = ({ tone = 'info', title, children, icon, className = '' }) => {
  const tones = {
    info: 'bg-[var(--bg-surface-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)]',
    warn: 'bg-[var(--warn-bg)] border-[var(--warn-border)] text-[var(--warn-text)]',
    danger: 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]',
    emerald: 'bg-[var(--live-bg)] border-[var(--live-border)] text-[var(--live-text)]',
    cyan: 'bg-[var(--accent-cyan-soft)] border-[var(--accent-cyan)]/25 text-[var(--accent-cyan-text)]',
    violet:
      'bg-[var(--accent-violet-soft)] border-[var(--accent-violet)]/25 text-[var(--accent-violet-text)]',
  };

  return (
    <div
      className={`flex items-start gap-3 p-3.5 rounded-[10px] border text-xs leading-relaxed ${tones[tone]} ${className}`}
    >
      <div className="shrink-0 mt-0.5">{icon ?? <Info className="w-4 h-4" />}</div>
      <div className="min-w-0 flex-1">
        {title && <div className="font-semibold mb-0.5 text-[12.5px]">{title}</div>}
        <div>{children}</div>
      </div>
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidth = 'max-w-lg' }) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--backdrop-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[88vh] flex flex-col border border-[var(--border-strong)] rounded-t-[18px] sm:rounded-[16px] shadow-2xl overflow-hidden animate-fade-in`}
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div
          className="flex items-start justify-between gap-4 px-5 pt-5 pb-3.5 sm:px-6 sm:pt-6 border-b border-[var(--border-subtle)] shrink-0"
          style={{ backgroundColor: 'var(--bg-surface)' }}
        >
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)] tracking-[-0.015em]">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 sm:px-6 sm:py-5 pb-safe">{children}</div>
      </div>
    </div>,
    document.body
  );
};

export const Toggle: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}> = ({ checked, onChange, label, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${
      checked
        ? 'bg-[var(--accent)] border-[var(--accent)]'
        : 'bg-[var(--bg-surface-subtle)] border-[var(--border-strong)]'
    }`}
  >
    <span
      className={`pointer-events-none inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform duration-150 mt-[2px] ${
        checked ? 'translate-x-[21px]' : 'translate-x-[2px]'
      }`}
    />
  </button>
);

export const Input: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string; hint?: string }
> = ({ label, error, hint, className = '', id, ...props }) => {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full h-10 px-3.5 rounded-[10px] text-sm bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border transition-colors ${
          error
            ? 'border-[#ef4444] focus-visible:outline-[#ef4444]'
            : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-[var(--danger-text)]">{error}</p>}
      {!error && hint && <p className="mt-1 text-[11px] text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-10 px-4">
    <div className="w-11 h-11 rounded-[10px] bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] mb-3">
      {icon}
    </div>
    <p className="text-sm font-semibold text-[var(--text-primary)]">{title}</p>
    <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-xs leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ScoreRing: React.FC<{
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  colorOverride?: string;
}> = ({ score, size = 76, strokeWidth = 6, label, colorOverride }) => {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const strokeColor =
    colorOverride ?? (clamped >= 75 ? '#22D3EE' : clamped >= 50 ? '#3B82F6' : '#F59E0B');

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 320ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-display text-lg font-bold text-[var(--text-primary)] tabular-nums">
          {clamped}
        </span>
        {label && (
          <span className="text-[9px] uppercase tracking-[0.06em] text-[var(--text-secondary)] mt-0.5">
            {label}
          </span>
        )}
      </div>
    </div>
  );
};

export const PageSkeleton: React.FC<{ label?: string }> = ({ label = 'Loading module' }) => (
  <div className="space-y-4 animate-pulse" aria-busy="true" aria-label={label}>
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-2">
        <div className="h-6 w-44 rounded-[8px] bg-[var(--bg-surface-elevated)]" />
        <div className="h-3.5 w-72 max-w-[70vw] rounded-[6px] bg-[var(--bg-surface-subtle)]" />
      </div>
      <div className="h-8 w-24 rounded-[9px] bg-[var(--bg-surface-elevated)]" />
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="surface-subtle h-20" />
      ))}
    </div>
    <div className="surface-card h-56" />
  </div>
);
