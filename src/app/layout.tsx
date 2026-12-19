import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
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
    statusBarStyle: "black-translucent",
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
  themeColor: "#0E1318",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${cairo.variable} h-full antialiased dark`}
    >
      <body className="min-h-full bg-[#0E1318] text-[#F4EFE6] font-sans selection:bg-[#C9A24B]/30 selection:text-[#F4EFE6]">
        {children}
      </body>
    </html>
  );
}
