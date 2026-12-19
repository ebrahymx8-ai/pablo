import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "بابلو | PABLO — لعبة الاستنتاج الاجتماعي",
  description:
    "لعبة الاستنتاج الاجتماعي العربية المباشرة مع مكالمة صوتية جماعية وشات متزامن سحابياً — من هو بابلو في المدينة؟",
  applicationName: "بابلو",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "بابلو",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.svg", type: "image/svg+xml" },
      { url: "/icons/icon-512.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/icon-192.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#FAF6F0",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('pablo_theme_v1');if(t==='cartel-light'||t==='girls-pink-light'||t==='boys-noir-gold-light'||t==='village'){document.documentElement.setAttribute('data-theme',t);}else{document.documentElement.setAttribute('data-theme','cartel-light');}}catch(e){document.documentElement.setAttribute('data-theme','cartel-light');}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      data-theme="cartel-light"
      suppressHydrationWarning
      className={`${cairo.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-[var(--theme-bg)] text-[var(--theme-ink)] font-sans selection:bg-[var(--theme-accent-soft)] selection:text-[var(--theme-ink)]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
