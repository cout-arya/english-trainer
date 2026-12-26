import "server-only";
import { z } from "zod";
import type { Story as StoryRow } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { findTheme } from "./themes";

export type Story = {
  id: string;
  theme: string;
  title: string;
  situation: string;
  action: string;
  result: string;
  /** When it was last changed, in milliseconds. */
  updated: number;
};

export const show = ({ updatedAt, id, theme, title, situation, action, result }: StoryRow): Story => ({
  id, theme, title, situation, action, result, updated: updatedAt.getTime(),
});

export const MAX_STORIES = 30;

const part = (name: string, max: number) =>
  z.string().trim().min(1, `Add ${name}.`).max(max, `Use ${max} characters or fewer.`);

export const storyInput = z.object({
  theme: z.string().refine((id) => findTheme(id), "Choose what the story is about."),
  title: part("a name for the story", 100),
  situation: part("the situation", 1000),
  action: part("what you did", 1500),
  result: part("the result", 1000),
});

export const readStories = async (userId: string): Promise<Story[]> =>
  (await db().story.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } })).map(show);

export async function readStory(userId: string, id: string): Promise<Story | null> {
  const row = await db().story.findFirst({ where: { id, userId } });
  return row && show(row);
}

/** Adds a story, or changes the one with this `id`. */
export async function saveStory(userId: string, story: z.infer<typeof storyInput>, id?: string): Promise<boolean> {
  if (id) return (await db().story.updateMany({ where: { id, userId }, data: story })).count > 0;
  if ((await db().story.count({ where: { userId } })) >= MAX_STORIES) return false;
  await db().story.create({ data: { ...story, userId } });
  return true;
}

export const removeStory = (userId: string, id: string) => db().story.deleteMany({ where: { id, userId } });

/** What the learner has told the app about themselves, for better answers. */
export async function readFacts(userId: string) {
  const [background, stories] = await Promise.all([db().profile.findUnique({ where: { userId } }), readStories(userId)]);
  return { background, stories };
}
