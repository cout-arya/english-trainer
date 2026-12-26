import Link from "next/link";
import { Suspense } from "react";
import { accountsReady } from "@/lib/accounts/settings";
import { getUser } from "@/lib/accounts/user";
import { NavLink, ProfileLink } from "./nav-link";

const ICONS = {
  today: "M4 11l8-7 8 7v9h-6v-6h-4v6H4z",
  talk: "M4 5h16v11H10l-5 4v-4H4z",
  interview: "M5 4h14v16H5zM9 9h6M9 13h6",
  puzzles: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  progress: "M5 20V11M12 20V4M19 20v-6",
};

export function Header({ practice = false }: { practice?: boolean }) {
  return (
    <header className="mx-auto flex min-h-19.5 w-full max-w-[74rem] items-center justify-between gap-x-6 px-[clamp(1.125rem,4vw,2rem)] py-4">
      <Link href={practice ? "/today" : "/"} className="font-display text-2xl font-extrabold">
        <span className="text-esh">Well</span><span className="text-ess">Answered</span>
      </Link>
      {practice ? (
        <>
          {/* At the bottom of a phone, where a thumb can reach it. */}
          <nav
            aria-label="Main"
            className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t-2 border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:flex md:gap-0.5 md:border-0 md:p-0"
          >
            <NavLink href="/today" icon={ICONS.today}>Today</NavLink>
            <NavLink href="/talk" icon={ICONS.talk}>Talk</NavLink>
            <NavLink href="/interview" also={["/rounds", "/stories", "/questions"]} icon={ICONS.interview}>Interviews</NavLink>
            <NavLink href="/puzzles" icon={ICONS.puzzles}>Puzzles</NavLink>
            <NavLink href="/progress" also={["/reports", "/badges", "/baseline"]} icon={ICONS.progress}>Progress</NavLink>
          </nav>
          <ProfileLink />
        </>
      ) : (
        <nav aria-label="Main">
          <Suspense fallback={null}>
            <Entry />
          </Suspense>
        </nav>
      )}
    </header>
  );
}

/** Takes signed-in learners to practice and everyone else to sign-in. */
async function Entry() {
  const user = await getUser();
  const signedIn = user || !accountsReady();
  return <Link href={signedIn ? "/start" : "/sign-in"} className="btn-quiet inline-flex items-center">{signedIn ? "Practise" : "Sign in"}</Link>;
}
