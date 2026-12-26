import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { SectionNav } from "@/components/interview/section-nav";
import { StoryCard } from "@/components/interview/story-card";
import { requireUser } from "@/lib/accounts/user";
import { readStories } from "@/lib/interview/stories";
import { STORIES_GOAL, THEMES } from "@/lib/interview/themes";

export const metadata: Metadata = {
  title: "My stories",
  description: "True stories that are ready to tell in an interview.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">My stories</h1>
      <p className="mt-4 max-w-[62ch] text-lg">
        Many questions begin with &ldquo;Tell me about a time&rdquo;. Prepare a few
        true stories, and you will always have something to say.
      </p>
      <SectionNav />
      <Suspense fallback={<p className="mt-6 text-lg">Opening your stories.</p>}>
        <Stories />
      </Suspense>
    </main>
  );
}

async function Stories() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const stories = await readStories(user.id);
  const told = new Set(stories.map((s) => s.theme));
  const left = THEMES.filter((theme) => !told.has(theme.id));

  return (
    <>
      <p className="mt-7 text-lg font-bold" data-testid="count">
        {stories.length >= STORIES_GOAL
          ? `You have ${stories.length} stories ready. That is enough for most interviews.`
          : `${stories.length} of ${STORIES_GOAL} stories ready`}
      </p>
      {stories.length > 0 && (
        <ul className="mt-5 grid max-w-3xl gap-5">
          {stories.map((story) => <StoryCard key={story.id} story={story} />)}
        </ul>
      )}
      {left.length > 0 && (
        <section aria-labelledby="ideas" className="mt-12">
          <h2 id="ideas" className="font-display text-3xl font-semibold">{stories.length ? "Add another story" : "Start with one of these"}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {left.map((theme) => (
              <li key={theme.id}>
                <Link href={`/stories/new?theme=${theme.id}`} className="block h-full rounded-md border-2 border-line bg-white px-5 py-4 hover:border-ink">
                  <span className="block text-xl font-bold">{theme.name}</span>
                  <span className="mt-1 block text-soft">{theme.hint}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
