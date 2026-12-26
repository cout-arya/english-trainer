import Link from "next/link";

/** `practice` leaves room for the menu at the bottom of a phone. */
export const Footer = ({ practice = false }: { practice?: boolean }) => (
  <footer className={`wrap mt-6 pt-6 ${practice ? "pb-28 md:pb-10" : "pb-10"}`}>
    <div className="border-t-2 border-line pt-5 text-soft">
      <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">Privacy and terms</Link>
    </div>
  </footer>
);
