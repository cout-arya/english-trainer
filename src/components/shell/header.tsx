import Link from "next/link";
import { Suspense } from "react";
import { accountsReady } from "@/lib/accounts/settings";
import { getUser } from "@/lib/accounts/user";
import { NavLink } from "./nav-link";

export function Header({ practice = false }: { practice?: boolean }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 pt-6 sm:px-8">
      <Link href="/" className="font-display text-xl font-semibold">
        Interview English coach
      </Link>
      <nav aria-label="Main" className="flex flex-wrap items-center gap-x-6 gap-y-1">
        {practice && (
          <>
            <NavLink href="/talk">Talk</NavLink>
            <NavLink href="/interview" also={["/rounds", "/stories", "/questions"]}>Interviews</NavLink>
            <NavLink href="/quests" also={["/puzzles", "/badges"]}>Quests</NavLink>
            <NavLink href="/reports">Reports</NavLink>
            <NavLink href="/baseline">Baseline</NavLink>
            <NavLink href="/profile">Profile</NavLink>
            <NavLink href="/settings">Settings</NavLink>
          </>
        )}
        {!practice && (
          <Suspense fallback={null}>
            <Entry />
          </Suspense>
        )}
      </nav>
    </header>
  );
}

/** Takes signed-in learners to practice and everyone else to sign-in. */
async function Entry() {
  const user = await getUser();
  return user || !accountsReady() ? (
    <NavLink href="/start">Practise</NavLink>
  ) : (
    <NavLink href="/sign-in">Sign in</NavLink>
  );
}
