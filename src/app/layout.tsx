import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/fraunces/full-italic.css";
import "@fontsource-variable/instrument-sans/index.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource-variable/lexend/index.css";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { StoreProvider } from "@/components/store";

export const metadata: Metadata = {
  title: { default: "Tidewise: plan the day you actually have", template: "%s · Tidewise" },
  description:
    "A study planner that starts from how much energy you have today, then shrinks, shifts and forecasts your coursework around it.",
};

export const viewport: Viewport = {
  themeColor: "#06151b",
  width: "device-width",
  initialScale: 1,
};

const boot = `try{var p=JSON.parse(localStorage.getItem('tw_prefs')||'{}'),d=document.documentElement;if(p.theme)d.dataset.theme=p.theme;if(p.font)d.dataset.font=p.font;if(p.motion)d.dataset.motion=p.motion;if(p.textScale)d.style.setProperty('--scale',p.textScale/100)}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="night" data-font="default" data-motion="auto" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body>
        <StoreProvider>
          <Shell>{children}</Shell>
        </StoreProvider>
      </body>
    </html>
  );
}
