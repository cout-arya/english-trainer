import Link from "next/link";

export function Footer() {
  return (
    <footer className="mx-auto w-full max-w-6xl px-5 pb-10 sm:px-8">
      <div className="border-t border-line pt-5 text-soft">
        <Link href="/privacy" className="underline underline-offset-4">
          Privacy and terms
        </Link>
      </div>
    </footer>
  );
}
