import type { Metadata } from "next";
import "@fontsource-variable/gabarito";
import "@fontsource-variable/nunito-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "WellAnswered",
    template: "%s | WellAnswered",
  },
  description: "Talk in interviews like you talk to friends. Spoken practice for students and working professionals.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
