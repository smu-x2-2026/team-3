import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "서울 모두코스",
  description: "필요한 편의시설을 고르면 서울 여행 코스를 최대 3개 짜 줘요.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body className="font-sans leading-normal antialiased">{children}</body>
    </html>
  );
}
