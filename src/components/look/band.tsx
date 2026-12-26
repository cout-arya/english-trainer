import type { ReactNode } from "react";

export type Tone = "friend" | "interview" | "warm" | "tint" | "dark" | "white";

const TONES: Record<Tone, string> = {
  friend: "bg-friend",
  interview: "bg-interview",
  warm: "bg-warm",
  tint: "bg-tint",
  dark: "bg-ink text-white",
  white: "",
};

/** A part of a page whose colour reaches both edges of the screen. */
export const Band = ({ tone = "white", className = "py-12", children }: { tone?: Tone; className?: string; children: ReactNode }) => (
  <div className={TONES[tone]}>
    <div className={`wrap ${className}`}>{children}</div>
  </div>
);

/** The top of a page: what it is for, on its own colour. */
export const PageHead = ({ title, tone, children }: { title: string; tone: Tone; children?: ReactNode }) => (
  <Band tone={tone} className="py-9 sm:py-12">
    <h1 className="max-w-[22ch] font-display text-[clamp(2.25rem,5vw,3.5rem)] font-extrabold leading-[1.05]">{title}</h1>
    {children && <div className="mt-3 max-w-[60ch] text-lg">{children}</div>}
  </Band>
);
