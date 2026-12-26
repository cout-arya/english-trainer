import type { ReactNode } from "react";
import { RememberZone } from "@/components/remember-zone";
import { Footer } from "@/components/shell/footer";
import { Header } from "@/components/shell/header";

export default function PracticeLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header practice />
      {children}
      <Footer practice />
      <RememberZone />
    </>
  );
}
