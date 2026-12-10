import type { Metadata } from "next";
import { Architects_Daughter, JetBrains_Mono, Schibsted_Grotesk } from "next/font/google";
import Sidebar from "@/components/shell/Sidebar";
import MobileNav from "@/components/shell/MobileNav";
import ChatDock from "@/components/chat/ChatDock";
import { ChatProvider } from "@/components/chat/ChatProvider";
import { getNote } from "@/lib/content/load";
import { getServerEnv, ownerLoopReady } from "@/lib/server/env";
import "./globals.css";
import styles from "./layout.module.css";

const ui = Schibsted_Grotesk({ variable: "--font-ui", subsets: ["latin"] });
const hand = Architects_Daughter({ variable: "--font-hand", subsets: ["latin"], weight: "400" });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "500"] });

export function generateMetadata(): Metadata {
  const resume = getNote("resume");
  const title = resume.fullName ?? resume.title;
  return {
    // Link previews need absolute image URLs; the icon and preview image come from app/ file conventions.
    metadataBase: new URL("https://www.nishanthgandhe.live"),
    title: { default: title, template: `%s · ${title}` },
    description: resume.summary,
    openGraph: { title, description: resume.summary, type: "website", url: "/" },
    twitter: { card: "summary_large_image", title, description: resume.summary },
  };
}

/**
 * Runs before first paint. Marks the page as scripted, and on the first home-page load of a visit (no
 * question in the URL, motion allowed) starts the opening intro. If the app never takes over, a timer
 * ends the intro so the page can't stay hidden.
 */
const PRE_PAINT = `(function(){var d=document.documentElement;d.classList.add('js');try{
if(location.pathname==='/'&&!location.search&&!sessionStorage.getItem('ng-intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
sessionStorage.setItem('ng-intro','1');d.classList.add('intro');setTimeout(function(){d.classList.remove('intro')},6000);}
}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  const resume = getNote("resume");
  const name = resume.fullName ?? resume.title;
  return (
    // The inline script marks the page as scripted before first paint; collapsed project details and
    // not-yet-drawn diagrams only apply under `.js`, so without JavaScript everything is open and drawn.
    <html lang="en" className={`${ui.variable} ${hand.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT }} />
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
              <MobileNav name={name} links={resume.links} />
              <main id="main" className={styles.main}>{children}</main>
              <ChatDock ownerLoop={ownerLoopReady(getServerEnv())} />
            </div>
          </div>
        </ChatProvider>
      </body>
    </html>
  );
}
