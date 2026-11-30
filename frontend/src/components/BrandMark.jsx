import React from "react";

export function BrandMark({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="brand-svg"
    >
      <rect width="64" height="64" rx="14" fill="#10141A" />
      <rect x="2.5" y="2.5" width="59" height="59" rx="11.5" stroke="#2B3544" strokeWidth="2" />
      <path
        d="M14 42 A 20 20 0 1 1 50 42"
        stroke="#2B3544"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M14 42 A 20 20 0 0 1 46 21"
        stroke="#F59E0B"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M46 21 A 20 20 0 0 1 50 42"
        stroke="#EA580C"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <line x1="32" y1="34" x2="43" y2="23" stroke="#F8FAFC" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="32" cy="34" r="4" fill="#F59E0B" />
    </svg>
  );
}
