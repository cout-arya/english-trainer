import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { StoryForm } from "@/components/interview/story-form";
import { Band } from "@/components/look/band";
import { requireUser } from "@/lib/accounts/user";
import { readStory } from "@/lib/interview/stories";
import { findTheme } from "@/lib/interview/themes";

export const metadata: Metadata = { title: "My story" };

/** Adds a story at /stories/new?theme=…, or changes one at /stories/its-id. */
export default function Page(props: PageProps<"/stories/[id]">) {
  return (
    <main>
      <Suspense fallback={<Band><p className="text-lg">Opening your story.</p></Band>}>
        <Edit {...props} />
      </Suspense>
    </main>
  );
}

async function Edit({ params, searchParams }: PageProps<"/stories/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) return <Band><NeedsAccount /></Band>;
  const story = id === "new" ? null : await readStory(user.id, id);
  const theme = findTheme(story?.theme ?? String((await searchParams).theme ?? ""));
  if (!theme || (id !== "new" && !story)) notFound();
  return <StoryForm key={story ? `${story.id}.${story.updated}` : theme.id} theme={theme} story={story} />;
}
