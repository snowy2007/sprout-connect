import React from 'react';

interface SproutLogoProps {
  size?: number;
  className?: string;
}

export const SproutLogo: React.FC<SproutLogoProps> = ({ size = 34, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Sprout logo"
    >
      <rect width="40" height="40" rx="11" fill="#1E4D35" />
      <path
        d="M20 30V17.5"
        stroke="#E9F3EC"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M20 20C20 13.8 24.4 9.5 30.2 9.5C30.2 15.6 26.2 20 20 20Z"
        fill="#8FC8A2"
      />
      <path
        d="M20 22.5C20 17.3 16.2 13.5 11 13.5C11 18.8 14.7 22.5 20 22.5Z"
        fill="#E9F3EC"
      />
    </svg>
  );
};
