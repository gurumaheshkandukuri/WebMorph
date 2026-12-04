import React from 'react';

interface IconProps {
  className?: string;
}

export const CloseMark: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter" className={className} aria-hidden="true">
    <path d="M3 3L13 13M13 3L3 13" />
  </svg>
);

export const SearchMark: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter" className={className} aria-hidden="true">
    <rect x="2.5" y="2.5" width="8" height="8" />
    <path d="M10.5 10.5L14 14" />
  </svg>
);

export const ChevronDownMark: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter" className={className} aria-hidden="true">
    <path d="M3.5 6L8 10.5L12.5 6" />
  </svg>
);

export const ChevronUpMark: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter" className={className} aria-hidden="true">
    <path d="M3.5 10.5L8 6L12.5 10.5" />
  </svg>
);
