"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** One closed part of a report. Opening one closes the others, so the page stays short. */
export const Part = ({ id, title, summary, tone, children }: { id: string; title: string; summary: string; tone: "warm" | "tint"; children: ReactNode }) => (
  <details id={id} name="report-part" className={`part scroll-mt-4 rounded-lg px-5 sm:px-7 ${tone === "warm" ? "bg-warm" : "bg-tint"}`}>
    <summary className="flex min-h-18 items-center gap-5 py-3">
      <h3 className="flex min-w-0 grow flex-wrap items-baseline gap-x-4 font-display text-2xl font-bold">
        {title} <span className="font-sans text-base font-normal text-soft">{summary}</span>
      </h3>
      <span aria-hidden className="part-sign shrink-0 text-4xl font-bold leading-none">+</span>
    </summary>
    <div className="pb-8">{children}</div>
  </details>
);

/** The parts of a report. A link on the page that points into a closed part opens it. */
export function Parts({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function open(hash: string) {
      // Pages that were visited before stay in the document, so only this report is searched.
      const target = hash.length > 1 ? box.current!.querySelector(`#${CSS.escape(hash.slice(1))}`) : null;
      const part = target?.closest<HTMLDetailsElement>("details[name]");
      if (!target || !part) return;
      part.open = true;
      // Waits until the part that was open has closed, because that moves the page.
      requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    }
    function follow(event: MouseEvent) {
      const link = (event.target as Element).closest('a[href^="#"]');
      if (link) open(link.getAttribute("href")!);
    }
    open(location.hash);
    document.addEventListener("click", follow);
    return () => document.removeEventListener("click", follow);
  }, []);
  return <div ref={box} className="mt-5 grid gap-2.5">{children}</div>;
}
