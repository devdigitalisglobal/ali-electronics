import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ali Electronics",
  description: "Ali Electronics management system",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <ThemeProvider attribute="class" defaultTheme="system">{children}</ThemeProvider>
      </body>
    </html>
  );
}
