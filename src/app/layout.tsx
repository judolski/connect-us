import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import InstallPrompt from "@/components/appDownloadPrompt";
import ClientLayout from "@/components/myLayout";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ui/Toast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ContactUs",
  description: "Chat app",
  icons: {
    icon: "/images/connect-us-logo.png",
    apple: "/images/connect-us-logo.png",
  },
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <ThemeProvider>
          <div className="relative w-full min-h-screen bg-gradient-to-br from-slate-100 via-indigo-50/70 to-sky-50 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/40 flex justify-center sm:items-center sm:p-4">
            <InstallPrompt />

            <div className="relative w-full sm:max-w-lg min-h-screen sm:min-h-0 sm:h-[90vh] bg-white dark:bg-slate-900 sm:rounded-3xl sm:shadow-2xl sm:border sm:border-slate-200/80 dark:sm:border-slate-800 overflow-hidden flex flex-col">
              <ClientLayout>{children}</ClientLayout>
            </div>
          </div>
          <ToastProvider />
        </ThemeProvider>
      </body>
    </html>
  );
}
