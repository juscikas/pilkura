import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "pilKura — kuro kainų alertai",
  description: "Gauk pranešimą, kai kuras netoliese atpinga.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

// Nustato dark/light temą PRIEŠ puslapio atvaizdavimą, kad nebūtų
// trumpo "blyksnio" su neteisinga tema (FOUC).
const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('pilk-theme');
    var theme = stored || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="lt" suppressHydrationWarning className={`h-full antialiased ${inter.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col font-sans bg-road text-ink"
      >
        {children}
      </body>
    </html>
  );
}