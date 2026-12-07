import type { Metadata } from "next";
import { Architects_Daughter, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

const ui = Schibsted_Grotesk({ variable: "--font-ui", subsets: ["latin"] });
const hand = Architects_Daughter({ variable: "--font-hand", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "Nishanth Gandhe",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${ui.variable} ${hand.variable}`}>
      <body>
        {/* Shared pencil wobble for blueprint diagram strokes */}
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
          <filter id="pencil">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={4} />
            <feDisplacementMap in="SourceGraphic" scale={2.2} />
          </filter>
        </svg>
        <noscript>
          {/* Without JavaScript nothing triggers the draw-in, so show diagrams fully drawn. */}
          <style>{"[data-drawn] .ln{visibility:visible!important;stroke-dashoffset:0!important}[data-drawn] svg text{opacity:1!important}"}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
