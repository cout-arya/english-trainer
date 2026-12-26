import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { countdown, type Countdown } from "@/lib/interview/countdown";
import { readProfile } from "@/lib/profile";
import { askedTopic } from "@/lib/quests/quests";
import { addDays, type Day } from "@/lib/review";
import { findPartner, TOPICS, type Partner, type Topic } from "@/lib/talk/topics";

/** The interview date in the learner's goal, with advice for the days until then. */
export async function readCountdown(userId: string, today: Day): Promise<Countdown> {
  const [profile, done] = await Promise.all([
    readProfile(userId),
    db().conversation.count({
      where: { userId, kind: "interview", day: { gte: addDays(today, -6), lte: today }, turns: { some: { speaker: "learner" } } },
    }),
  ]);
  return countdown(profile?.interviewDate ?? null, today, done);
}

/** A talk to begin with one tap: the last partner, and today's topic or the one talked about least. */
export const suggestTalk = cache(async (userId: string, today: Day): Promise<{ partner: Partner; topic: Topic }> => {
  const [last, counts] = await Promise.all([
    db().conversation.findFirst({ where: { userId, kind: "talk" }, orderBy: { startedAt: "desc" }, select: { partner: true } }),
    db().conversation.groupBy({ by: ["topic"], where: { userId, kind: "talk" }, _count: true }),
  ]);
  const times = (topic: Topic) => counts.find((c) => c.topic === topic.id)?._count ?? 0;
  const [least] = [...TOPICS].sort((a, b) => times(a) - times(b));
  return { partner: findPartner(last?.partner ?? ""), topic: askedTopic(today) ?? least };
});
