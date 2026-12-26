"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

type Props = {
  href: string;
  /** Other pages in the same section. */
  also?: string[];
  children: ReactNode;
};

const isHere = (path: string, pages: string[]) => pages.some((page) => path === page || path.startsWith(`${page}/`));

/** A link of the main menu, with an icon on phones. It marks the page it belongs to. */
export function NavLink(props: Props & { icon: string }) {
  // The address is not known while a page with an id in it is being prepared.
  return (
    <Suspense fallback={<MenuLink {...props} here={false} />}>
      <MarkedLink {...props} />
    </Suspense>
  );
}

function MarkedLink(props: Props & { icon: string }) {
  return <MenuLink {...props} here={isHere(usePathname(), [props.href, ...(props.also ?? [])])} />;
}

const MenuLink = ({ href, here, icon, children }: Props & { icon: string; here: boolean }) => (
  <Link
    href={href}
    aria-current={here ? "page" : undefined}
    className={`flex min-h-15 flex-col items-center justify-center gap-0.5 text-[0.8125rem] font-semibold focus-visible:-outline-offset-3 md:min-h-11 md:flex-row md:rounded-full md:px-4 md:text-base md:focus-visible:outline-offset-2 ${
      here ? "bg-friend-soft" : "md:hover:bg-tint"
    }`}
  >
    <svg viewBox="0 0 24 24" aria-hidden className="size-5.5 fill-none stroke-current stroke-2 md:hidden" strokeLinecap="round" strokeLinejoin="round">
      <path d={icon} />
    </svg>
    {children}
  </Link>
);

/** Links between the pages of one section. */
export function TabLink(props: Props) {
  return (
    <Suspense fallback={<Tab {...props} here={false} />}>
      <MarkedTab {...props} />
    </Suspense>
  );
}

function MarkedTab(props: Props) {
  return <Tab {...props} here={isHere(usePathname(), [props.href])} />;
}

const Tab = ({ href, here, children }: Props & { here: boolean }) => (
  <Link
    href={href}
    aria-current={here ? "page" : undefined}
    className={`inline-flex min-h-11 items-center rounded-full border-2 border-ink px-4 font-bold ${here ? "bg-ink text-white" : "bg-white hover:bg-tint"}`}
  >
    {children}
  </Link>
);

export const ProfileLink = () => (
  <Link
    href="/profile"
    aria-label="Profile and settings"
    className="grid size-11.5 shrink-0 place-items-center rounded-full bg-interview-soft hover:bg-live"
  >
    <svg viewBox="0 0 24 24" aria-hidden className="size-5.5 fill-none stroke-current stroke-2" strokeLinecap="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-5 4-7 8-7s7 2 8 7" />
    </svg>
  </Link>
);
