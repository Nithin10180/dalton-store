import { AnimatedBrandLogo } from "./AnimatedBrandLogo";

export function BrandMark({
  compact = false,
  animated = false,
}: {
  compact?: boolean;
  animated?: boolean;
}) {
  if (animated) {
    return <AnimatedBrandLogo compact={compact} />;
  }

  return (
    <span className="inline-flex items-center gap-1.5 font-extrabold tracking-tight text-[#191a16]">
      <svg
        viewBox="0 0 48 46"
        aria-hidden="true"
        className={compact ? "h-8 w-8 shrink-0" : "h-9 w-9 shrink-0 lg:h-10 lg:w-10"}
      >
        <path fill="#FFDA24" d="M7 5h18c27 0 26 36 0 36H2Z" />
        <path d="m17 15-2 16h9c12 0 14-16 2-16Z" fill="#191A16" />
      </svg>
      <span
        className={
          compact
            ? "text-[22px] leading-none tracking-[-0.055em]"
            : "text-[24px] leading-none tracking-[-0.06em] lg:text-[28px]"
        }
      >
        DALTON
      </span>
    </span>
  );
}
