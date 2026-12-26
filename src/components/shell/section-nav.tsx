import type { ReactNode } from "react";
import { TabLink } from "./nav-link";

const Tabs = ({ label, children }: { label: string; children: ReactNode }) => (
  <nav aria-label={label} className="mb-7 flex flex-wrap gap-2">{children}</nav>
);

/** The pages that prepare for interviews. */
export const InterviewNav = () => (
  <Tabs label="Interview practice">
    <TabLink href="/interview">Mock interview</TabLink>
    <TabLink href="/rounds">Three rounds</TabLink>
    <TabLink href="/stories">My stories</TabLink>
    <TabLink href="/questions">Questions</TabLink>
  </Tabs>
);

/** The pages that show how far the learner has come. */
export const ProgressNav = () => (
  <Tabs label="Progress">
    <TabLink href="/progress">Overview</TabLink>
    <TabLink href="/reports">Reports</TabLink>
    <TabLink href="/badges">Badges</TabLink>
    <TabLink href="/baseline">Baseline test</TabLink>
  </Tabs>
);

/** The pages about the learner. */
export const ProfileNav = () => (
  <Tabs label="Profile and settings">
    <TabLink href="/profile">Profile</TabLink>
    <TabLink href="/welcome">My goal</TabLink>
    <TabLink href="/settings">Settings</TabLink>
  </Tabs>
);
