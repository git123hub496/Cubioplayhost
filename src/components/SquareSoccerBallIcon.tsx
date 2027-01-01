import React from 'react';

interface SquareSoccerBallIconProps {
  className?: string;
}

/**
 * Flat, high-contrast rounded-square soccer ball SVG icon.
 * Matches Cubio's flat aesthetic (no gradients, no emojis).
 */
export const SquareSoccerBallIcon: React.FC<SquareSoccerBallIconProps> = ({
  className = 'w-6 h-6',
}) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Outer rounded square shell */}
    <rect
      x="5"
      y="5"
      width="54"
      height="54"
      rx="13"
      fill="#fffaf3"
      stroke="#291002"
      strokeWidth="4.5"
    />
    {/* Subtle flat lower bevel band */}
    <path
      d="M7.5 46.5C9.5 52 14.5 56 20.5 56.5H43.5C49.5 56 54.5 52 56.5 46.5V43C54.5 48.5 49.5 51.5 43.5 51.5H20.5C14.5 51.5 9.5 48.5 7.5 43V46.5Z"
      fill="#e5dccf"
    />
    {/* Corner dark patches clipped inside the square */}
    <path d="M5 18C5 10.8 10.8 5 18 5H21L13.5 14L5 19.5V18Z" fill="#291002" />
    <path d="M59 18C59 10.8 53.2 5 46 5H43L50.5 14L59 19.5V18Z" fill="#291002" />
    <path d="M5 46C5 53.2 10.8 59 18 59H21L13.5 50L5 44.5V46Z" fill="#291002" />
    <path d="M59 46C59 53.2 53.2 59 46 59H43L50.5 50L59 44.5V46Z" fill="#291002" />
    {/* Seam lines connecting center pentagon to edges */}
    <path
      d="M32 20V8.5M21 28L12.5 14M43 28L51.5 14M25 41.5L13 50M39 41.5L51 50"
      stroke="#291002"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    {/* Center pentagon */}
    <polygon
      points="32,18 44.5,27 39.8,42 24.2,42 19.5,27"
      fill="#291002"
      stroke="#291002"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Crisp top flat highlight */}
    <rect x="20" y="9.5" width="9" height="3.2" rx="1.6" fill="#ff9429" />
  </svg>
);
