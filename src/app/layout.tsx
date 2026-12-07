import type { Metadata } from "next";
import { Architects_Daughter, Schibsted_Grotesk } from "next/font/google";
import Sidebar from "@/components/shell/Sidebar";
import MobileNav from "@/components/shell/MobileNav";
import ChatDock from "@/components/chat/ChatDock";
import { ChatProvider } from "@/components/chat/ChatProvider";
import { getNote } from "@/lib/content/load";
import "./globals.css";
import styles from "./layout.module.css";

const ui = Schibsted_Grotesk({ variable: "--font-ui", subsets: ["latin"] });
const hand = Architects_Daughter({ variable: "--font-hand", subsets: ["latin"], weight: "400" });

export function generateMetadata(): Metadata {
  const resume = getNote("resume");
  const title = resume.fullName ?? resume.title;
  return {
    title: { default: title, template: `%s · ${title}` },
    description: resume.summary,
    openGraph: { title, description: resume.summary, type: "website" },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  const resume = getNote("resume");
  const name = resume.fullName ?? resume.title;
  return (
    // The inline script marks the page as scripted before first paint; collapsed project details and
    // not-yet-drawn diagrams only apply under `.js`, so without JavaScript everything is open and drawn.
    <html lang="en" className={`${ui.variable} ${hand.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>
        {/* Shared pencil wobble for blueprint diagram strokes */}
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
          <filter id="pencil">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={4} />
            <feDisplacementMap in="SourceGraphic" scale={2.2} />
          </filter>
        </svg>
        <ChatProvider>
          <div className={styles.app}>
            <Sidebar name={name} tagline={resume.tagline} links={resume.links} />
            <div className={styles.column}>
              <MobileNav name={name} />
              <main id="main" className={styles.main}>{children}</main>
              <ChatDock />
            </div>
          </div>
        </ChatProvider>
      </body>
    </html>
  );
}
