import React from 'react';

interface LogoMarkProps {
  size?: number;
  variant?: 'default' | 'mono' | 'light';
  className?: string;
}

/**
 * Custom geometric Quantiva Q-Shield emblem:
 * 1. Hexagonal shield outer silhouette (protection)
 * 2. Bold circular Q inner form (Quantiva identity)
 * 3. Diagonal forward-pointing cut cutting through the lower-right shield border (progress)
 */
export const QuantivaMark: React.FC<LogoMarkProps> = ({
  size = 36,
  variant = 'default',
  className = '',
}) => {
  const shieldPrimary =
    variant === 'mono' ? 'currentColor' : variant === 'light' ? '#10251F' : '#16A878';
  const shieldAccent =
    variant === 'mono' ? 'currentColor' : variant === 'light' ? '#16A878' : '#B8F3D8';
  const shieldBack =
    variant === 'mono' ? 'currentColor' : variant === 'light' ? '#10251F' : '#0E7B57';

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
      {/* Left faceted half of hexagonal shield */}
      <path
        d="M32 4.5L9.5 17.5V40.8L32 58.2V50.2L16.5 38.2V21.5L32 12.6V4.5Z"
        fill={shieldPrimary}
      />
      {/* Right upper & side faceted shield with forward diagonal gap */}
      <path
        d="M32 4.5L54.5 17.5V40.8L51.2 43.3L45.4 37.5L47.5 35.9V21.5L32 12.6V4.5Z"
        fill={shieldAccent}
      />
      {/* Right lower shield facet beneath the diagonal tail cut */}
      <path
        d="M32 58.2L44.2 48.8L39.1 43.7L32 49.2V58.2Z"
        fill={shieldBack}
      />
      {/* Inner Q ring */}
      <path
        d="M31.6 20.5C24.5 20.5 19.5 25.4 19.5 31.8C19.5 38.2 24.5 43.1 31.6 43.1C33.8 43.1 35.8 42.6 37.5 41.7L32.4 36.6C32.1 36.7 31.9 36.7 31.6 36.7C28.3 36.7 26.2 34.6 26.2 31.8C26.2 29 28.3 26.9 31.6 26.9C34.9 26.9 37 29 37 31.8C37 32.6 36.8 33.4 36.5 34.1L41.4 39C42.9 37 43.7 34.5 43.7 31.8C43.7 25.4 38.7 20.5 31.6 20.5Z"
        fill={shieldAccent}
        fillOpacity={variant === 'mono' ? '1' : '0.95'}
      />
      {/* Diagonal forward-pointing Q tail slicing through the shield */}
      <path
        d="M29.4 34.1L34.3 29.2L51.5 46.4L46.6 51.3L29.4 34.1Z"
        fill={shieldPrimary}
      />
      <path
        d="M31.6 31.9L33.4 30.1L50.5 47.2L48.7 49L31.6 31.9Z"
        fill={shieldAccent}
        fillOpacity={variant === 'mono' ? '0' : '0.55'}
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
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 44 : 34;
  const textSize =
    size === 'sm' ? 'text-[17px]' : size === 'lg' ? 'text-[30px]' : 'text-[20px]';
  const leafWidth = size === 'sm' ? 5 : size === 'lg' ? 9 : 6;
  const leafHeight = size === 'sm' ? 7 : size === 'lg' ? 12 : 8;
  const leafTop = size === 'sm' ? '-1px' : size === 'lg' ? '-2px' : '-1px';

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
            {/* Brand emerald leaf dot above the i */}
            <svg
              aria-hidden="true"
              width={leafWidth}
              height={leafHeight}
              viewBox="0 0 10 12"
              fill="none"
              style={{
                position: 'absolute',
                top: leafTop,
                left: '50%',
                transform: 'translateX(-42%) rotate(14deg)',
              }}
            >
              <path
                d="M1 11C1 4.8 4.4 1.2 9.2 0.8C9.2 6.8 6 10.6 1 11Z"
                fill="#16A878"
              />
            </svg>
          </span>
          <span>va</span>
        </span>
        {subtitle && (
          <span
            className={`mt-1 uppercase tracking-[0.14em] text-[var(--text-secondary)] font-medium ${
              size === 'lg' ? 'text-[11px]' : 'text-[9.5px]'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
