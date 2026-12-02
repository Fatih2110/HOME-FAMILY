import React from 'react';

export const BrandLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 34,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="16" fill="#162A45" className="dark:fill-[#1E3A5F]" />
    <path
      d="M32 14L14 29V49C14 50.6569 15.3431 52 17 52H47C48.6569 52 50 50.6569 50 49V29L32 14Z"
      stroke="#FAF8F5"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M25.5 52V37C25.5 35.3431 26.8431 34 28.5 34H35.5C37.1569 34 38.5 35.3431 38.5 37V52"
      stroke="#7EB2FF"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="32" cy="26" r="3.2" fill="#7EB2FF" />
  </svg>
);
