"use client";

import type { ReactNode } from "react";
import { beginTalk } from "@/app/talk-actions";
import { toDay } from "@/lib/review";
import { SubmitButton } from "../account/submit-button";

/** Starts a talk at once, without choosing anything first. */
export const QuickTalk = ({ partner, topic, className, children }: { partner: string; topic: string; className: string; children: ReactNode }) => (
  <form
    action={(form) => {
      form.set("day", toDay(new Date()));
      return beginTalk(form);
    }}
  >
    <input type="hidden" name="partner" value={partner} />
    <input type="hidden" name="topic" value={topic} />
    <SubmitButton className={className} waiting="Starting">{children}</SubmitButton>
  </form>
);
