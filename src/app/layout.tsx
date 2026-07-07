import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PILK — kuro kainų alertai",
  description: "Gauk pranešimą, kai kuras netoliese atpinga.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="lt" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
