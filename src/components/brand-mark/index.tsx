"use client";

type BrandMarkProps = {
  className?: string;
  title?: string;
};

/** Fox mark — matches app icon / favicon. */
export function BrandMark({ className, title = "Foxman" }: BrandMarkProps) {
  return (
    <img
      className={className}
      src="/foxman-icon.png"
      width={128}
      height={128}
      alt={title}
      draggable={false}
    />
  );
}
