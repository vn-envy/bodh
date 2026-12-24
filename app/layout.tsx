import type { Metadata, Viewport } from "next";
import { SkipLink } from "./ui/SkipLink";
import "./app.css";

const title = "Bodh: fractions, one idea at a time";
const description = "Learn fractions by building them. Start with half, and every new idea is made from the one before it. In Hindi and English, for ages 8 to 12.";

export const metadata: Metadata = {
  metadataBase: new URL("https://bodh-learning.neekhil007.chatgpt.site"),
  title: { default: title, template: "%s · Bodh" },
  description,
  openGraph: { title, description, type: "website", images: [{ url: "/og.png", width: 1200, height: 630, alt: "A bar cut into two equal halves, one stacked on the other, beside Bodh the elephant" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fdf7ec" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="hi">
      <body>
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
