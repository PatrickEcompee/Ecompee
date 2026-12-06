import type { Metadata } from "next";
import { ThemeProvider } from "@/frontend/components/shared/theme-provider";
import { Toaster } from "@/frontend/components/feedback/toaster";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "@fontsource-variable/sora/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ECOMPEE — Let's Make It Easy", template: "%s | ECOMPEE" },
  description: "A secure foundation for contractor compliance and document workflows.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IE" suppressHydrationWarning className="h-full antialiased">
      <body className="bg-background text-foreground min-h-full">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          forcedTheme="dark"
          enableSystem={false}
        >
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
