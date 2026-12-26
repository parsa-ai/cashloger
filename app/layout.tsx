import type { Metadata, Viewport } from "next";
import { Vazirmatn } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import AppShell from "@/components/web/AppShell";
import { AppSplash } from "@/components/web/AppSplash";
import { AppContent } from "@/components/web/AppContent";
import { Toaster } from "@/components/web/Toaster";
import { createClient } from "@/lib/supabase/server";
import { installPromptScript, splashScript } from "@/lib/pwa";
import { colorThemeScript } from "@/lib/themes";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-vazirmatn",
  display: "swap",
});

export const metadata: Metadata = {
  title: "کش لاگر",
  description: "ثبت درآمد و هزینه‌های روزانه",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    // نام زیر آیکون روی صفحهٔ اصلی آیفون
    title: "Cash Logger",
    statusBarStyle: "black-translucent"
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#08090b" },
  ],
};

async function getSession() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return !!user
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const signedIn = await getSession()

  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning className={vazirmatn.variable}>
      <head>
        {/* قبل از اجرای React؛ با next/script تا React دربارهٔ تگ script هشدار ندهد */}
        <Script id="boot" strategy="beforeInteractive">
          {colorThemeScript + installPromptScript + splashScript}
        </Script>
      </head>
      <body className="font-sans" suppressHydrationWarning>
        <AppSplash />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <AppShell signedIn={signedIn}>
            <Toaster />
            <AppContent>{children}</AppContent>
          </AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
