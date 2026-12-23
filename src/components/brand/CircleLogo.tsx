import type { SVGProps } from "react";

export function CircleLogo({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label="MyCircle logo" className={className} {...props}>
      <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
        <path d="M32 32 14 14M32 32 50 14M32 32 32 53" />
      </g>
      <circle cx="14" cy="14" r="7" fill="#c0f477" stroke="currentColor" strokeWidth="3" />
      <circle cx="50" cy="14" r="7" fill="#ff879a" stroke="currentColor" strokeWidth="3" />
      <circle cx="32" cy="53" r="7" fill="#a99cff" stroke="currentColor" strokeWidth="3" />
      <circle cx="32" cy="32" r="11" fill="#f6f5ff" stroke="currentColor" strokeWidth="3.5" />
    </svg>
  );
}
