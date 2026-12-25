import type { ReactNode } from "react";
import { Footer } from "@/components/shell/footer";
import { Header } from "@/components/shell/header";

export default function PracticeLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header practice />
      {children}
      <Footer />
    </>
  );
}
