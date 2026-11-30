import React from 'react';
import { BRANDING_CONFIG } from '../config/branding';

interface LogoPlaceholderProps {
  variant?: 'loader' | 'header' | 'default';
  className?: string;
  size?: number | string;
}

export const LogoPlaceholder: React.FC<LogoPlaceholderProps> = ({
  variant = 'default',
  className = '',
  size,
}) => {
  const customLogo = BRANDING_CONFIG.splashLogoUrl;
  const isCustomImage =
    customLogo &&
    customLogo !== '/logo-splash.svg' &&
    !customLogo.endsWith('.svg');

  if (isCustomImage) {
    return (
      <img
        src={customLogo}
        alt={BRANDING_CONFIG.appName}
        className={`object-contain select-none pointer-events-none ${className}`}
        style={{
          border: 'none',
          outline: 'none',
          boxShadow: 'none',
          background: 'transparent',
          width: size || 'auto',
          height: size || 'auto',
        }}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none pointer-events-none ${className}`}
      style={{
        border: 'none',
        outline: 'none',
        boxShadow: 'none',
        width: size || (variant === 'loader' ? '88px' : '36px'),
        height: size || (variant === 'loader' ? '88px' : '36px'),
      }}
      aria-label={BRANDING_CONFIG.appName}
    >
      <circle
        cx="50"
        cy="50"
        r="45.5"
        fill="#ffffff"
        strokeWidth="1.75"
        className="stroke-zinc-900/80 dark:stroke-transparent"
      />
      <circle cx="50" cy="50" r="36.2" fill="none" stroke="#09090b" strokeWidth="4.6" />
      <ellipse cx="39" cy="50" rx="4.7" ry="7.6" fill="#09090b" />
      <ellipse cx="61" cy="50" rx="4.7" ry="7.6" fill="#09090b" />
    </svg>
  );
};
