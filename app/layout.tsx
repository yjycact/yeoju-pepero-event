import type { Metadata, Viewport } from "next";
import { Gowun_Dodum, Jua } from "next/font/google";
import "./globals.css";

const jua = Jua({ weight: "400", subsets: ["latin"], variable: "--font-jua", display: "swap", preload: false });
const gowun = Gowun_Dodum({ weight: "400", subsets: ["latin"], variable: "--font-gowun", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "미션 3개 달성하고 빼빼로를 완성하라! | 여주시청소년수련관",
  description: "여주시청소년수련관 청소년전용공간 11월 빼빼로 미션 이벤트",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fdf6ea",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${jua.variable} ${gowun.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
