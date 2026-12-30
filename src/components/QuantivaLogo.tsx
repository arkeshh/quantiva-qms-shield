import React from 'react';

interface LogoMarkProps {
  size?: number;
  variant?: 'default' | 'mono' | 'light';
  className?: string;
}

/**
 * Custom geometric Quantiva Q-Shield emblem:
 * Hexagonal shield outer silhouette + circular Q ring + forward diagonal cut.
 */
export const QuantivaMark: React.FC<LogoMarkProps> = ({
  size = 36,
  variant = 'default',
  className = '',
}) => {
  const shieldPrimary =
    variant === 'mono' ? 'currentColor' : variant === 'light' ? '#0B1324' : '#3B82F6';
  const shieldAccent =
    variant === 'mono' ? 'currentColor' : variant === 'light' ? '#0891B2' : '#22D3EE';
  const shieldBack =
    variant === 'mono' ? 'currentColor' : variant === 'light' ? '#1E3A8A' : '#8B5CF6';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M32 4.5L9.5 17.5V40.8L32 58.2V50.2L16.5 38.2V21.5L32 12.6V4.5Z"
        fill={shieldPrimary}
      />
      <path
        d="M32 4.5L54.5 17.5V40.8L51.2 43.3L45.4 37.5L47.5 35.9V21.5L32 12.6V4.5Z"
        fill={shieldAccent}
      />
      <path
        d="M32 58.2L44.2 48.8L39.1 43.7L32 49.2V58.2Z"
        fill={shieldBack}
      />
      <path
        d="M31.6 20.5C24.5 20.5 19.5 25.4 19.5 31.8C19.5 38.2 24.5 43.1 31.6 43.1C33.8 43.1 35.8 42.6 37.5 41.7L32.4 36.6C32.1 36.7 31.9 36.7 31.6 36.7C28.3 36.7 26.2 34.6 26.2 31.8C26.2 29 28.3 26.9 31.6 26.9C34.9 26.9 37 29 37 31.8C37 32.6 36.8 33.4 36.5 34.1L41.4 39C42.9 37 43.7 34.5 43.7 31.8C43.7 25.4 38.7 20.5 31.6 20.5Z"
        fill={variant === 'mono' ? 'currentColor' : '#E2E8F0'}
        fillOpacity={variant === 'mono' ? '1' : '0.96'}
      />
      <path
        d="M29.4 34.1L34.3 29.2L51.5 46.4L46.6 51.3L29.4 34.1Z"
        fill={shieldPrimary}
      />
      <path
        d="M31.6 31.9L33.4 30.1L50.5 47.2L48.7 49L31.6 31.9Z"
        fill={shieldAccent}
        fillOpacity={variant === 'mono' ? '0' : '0.7'}
      />
    </svg>
  );
};

interface WordmarkProps {
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  showMark?: boolean;
  className?: string;
}

export const QuantivaWordmark: React.FC<WordmarkProps> = ({
  size = 'md',
  subtitle,
  showMark = true,
  className = '',
}) => {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 42 : 34;
  const textSize =
    size === 'sm' ? 'text-[16.5px]' : size === 'lg' ? 'text-[28px]' : 'text-[19px]';
  const dotSize = size === 'sm' ? 5 : size === 'lg' ? 8 : 6;

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {showMark && <QuantivaMark size={iconSize} />}
      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-[-0.03em] text-[var(--text-primary)] ${textSize} inline-flex items-baseline`}
        >
          <span>Quant</span>
          <span className="relative inline-block">
            <span className="sr-only">i</span>
            <span aria-hidden="true" className="inline-block">
              ı
            </span>
            <svg
              aria-hidden="true"
              width={dotSize}
              height={dotSize}
              viewBox="0 0 10 10"
              fill="none"
              style={{
                position: 'absolute',
                top: size === 'sm' ? '0px' : '-1px',
                left: '50%',
                transform: 'translateX(-48%) rotate(45deg)',
              }}
            >
              <rect x="1" y="1" width="8" height="8" rx="1.5" fill="var(--accent-cyan)" />
            </svg>
          </span>
          <span>va</span>
        </span>
        {subtitle && (
          <span
            className={`mt-1 uppercase tracking-[0.14em] text-[var(--text-muted)] font-medium ${
              size === 'lg' ? 'text-[10.5px]' : 'text-[9.5px]'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
