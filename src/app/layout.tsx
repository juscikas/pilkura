import type { Metadata } from "next";
import { Inter, Baloo_2 } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

const baloo = Baloo_2({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "700"],
  variable: "--font-baloo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PILK — kuro kainų alertai",
  description: "Gauk pranešimą, kai kuras netoliese atpinga.",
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
    <html
      lang="lt"
      suppressHydrationWarning
      className={`h-full antialiased ${inter.variable} ${baloo.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-road text-ink">
        {children}
      </body>
    </html>
  );
}