import type { Metadata, Viewport } from "next";
import { brand } from "@/config/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: "Get your free 2027 Scaling Guide from Zach",
  description: "Answer 18 quick questions and Zach AI builds a plan made for you.",
  icons: { icon: "data:," }, // no icons, by design
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const vars = Object.entries(brand.colors).map(([k, v]) => `--${k}:${v}`).join(";");
  return (
    <html lang="en">
      <head><style dangerouslySetInnerHTML={{ __html: `:root{${vars};--font:${brand.font}}` }} /></head>
      <body>
        {children}
      </body>
    </html>
  );
}
