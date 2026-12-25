import type { Metadata, Viewport } from "next";
import { SkipLink } from "./ui/SkipLink";
import { openAgain } from "./ui/open-again";
import "./app.css";

/** Where Bodh lives. Shared links need the full address for their picture. */
const SITE = "https://bodh.neekhil-leadsy.workers.dev";

const title = "Bodh: fractions, one idea at a time";
const description = "Learn fractions by building them. Start with half, and every new idea is made from the one before it. In Hindi and English, for ages 8 to 12.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: title, template: "%s · Bodh" },
  description,
  openGraph: { title, description, type: "website", images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Bodh the elephant above a bar with six of its eight parts filled" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/og.jpg"] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#fdf7ec" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="hi">
      <head>
        {/* Written here because an icon in the metadata gets SITE in front of it, and must also work on a copy elsewhere. */}
        <link rel="icon" href="/icon.png" />
        <script dangerouslySetInnerHTML={{ __html: `(${openAgain.toString()})()` }} />
      </head>
      <body>
        <SkipLink />
        {children}
      </body>
    </html>
  );
}
