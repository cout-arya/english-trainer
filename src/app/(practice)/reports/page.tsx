import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { TalkList } from "@/components/talk/talk-list";
import { requireUser } from "@/lib/accounts/user";
import { pastTalks } from "@/lib/talk/store";

export const metadata: Metadata = { title: "Reports" };

const PER_PAGE = 20;

export default function Page({ searchParams }: PageProps<"/reports">) {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">Reports</h1>
      <p className="mt-4 max-w-[60ch] text-lg">
        Every talk and interview is kept here with its full report. Open an old
        one to see how far you have come.
      </p>
      <Suspense fallback={<p className="mt-6 text-lg">Opening your reports.</p>}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Reports({ searchParams }: Pick<PageProps<"/reports">, "searchParams">) {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const page = Math.min(1000, Math.max(1, Math.floor(Number((await searchParams).page)) || 1));
  // One extra shows whether there is another page.
  const found = await pastTalks(user.id, { take: PER_PAGE + 1, skip: (page - 1) * PER_PAGE });
  const talks = found.slice(0, PER_PAGE);

  if (!talks.length) {
    return (
      <div className="mt-8 text-lg">
        <p>{page > 1 ? "There are no older reports." : "You have no reports yet. Have a talk to get your first one."}</p>
        <Link href={page > 1 ? "/reports" : "/talk"} className="btn mt-6 inline-flex items-center bg-ink">
          {page > 1 ? "Back to the newest" : "Start talking"}
        </Link>
      </div>
    );
  }
  return (
    <div className="mt-8 max-w-4xl">
      <TalkList talks={talks} />
      <nav aria-label="Pages" className="mt-6 flex gap-3">
        {page > 1 && <Link href={`/reports?page=${page - 1}`} className="btn-quiet inline-flex items-center">Newer reports</Link>}
        {found.length > PER_PAGE && <Link href={`/reports?page=${page + 1}`} className="btn-quiet inline-flex items-center">Older reports</Link>}
      </nav>
    </div>
  );
}
