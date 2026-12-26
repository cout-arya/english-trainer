import { NavLink } from "../shell/nav-link";

/** Links between the pages that prepare for interviews. */
export const SectionNav = () => (
  <nav aria-label="Interview practice" className="mt-6 flex flex-wrap gap-x-6 gap-y-1 border-b border-line">
    <NavLink href="/interview">Mock interview</NavLink>
    <NavLink href="/rounds">Three rounds</NavLink>
    <NavLink href="/stories">My stories</NavLink>
    <NavLink href="/questions">Questions</NavLink>
  </nav>
);
