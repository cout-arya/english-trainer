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

/** A menu link that marks the page it belongs to. */
export function NavLink(props: Props) {
  // The address is not known while a page with an id in it is being prepared.
  return (
    <Suspense fallback={<MenuLink {...props} here={false} />}>
      <MarkedLink {...props} />
    </Suspense>
  );
}

function MarkedLink(props: Props) {
  const path = usePathname();
  return <MenuLink {...props} here={[props.href, ...(props.also ?? [])].some((page) => path === page || path.startsWith(`${page}/`))} />;
}

const MenuLink = ({ href, here, children }: Props & { here: boolean }) => (
  <Link
    href={href}
    aria-current={here ? "page" : undefined}
    className={`inline-flex min-h-11 items-center border-b-2 ${
      here ? "border-ink font-bold" : "border-transparent hover:border-line"
    }`}
  >
    {children}
  </Link>
);
