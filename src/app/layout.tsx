import type { Metadata } from "next";
import { AppDataProvider } from "@/context/AppDataContext";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Safar Saathi · Smarter Routes, Faster Relief",
  description:
    "Humanitarian ration distribution management dashboard helping teams prioritize families, assign drivers, optimize routes, and monitor relief performance.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#F6F1E6] text-[#221E18] antialiased">
        <AppDataProvider>
          <AppShell>{children}</AppShell>
        </AppDataProvider>
      </body>
    </html>
  );
}
