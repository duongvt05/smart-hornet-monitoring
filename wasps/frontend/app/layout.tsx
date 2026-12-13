import "@/app/globals.css";
import type { Metadata } from "next";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/components/providers/auth-provider";
import { AuthGuard } from "@/components/auth/auth-guard";

export const metadata: Metadata = {
  title: "Trạm Quan Trắc Trại Ong HornetAI — Bảo vệ Đàn Ong Mật Bằng Thị Giác Máy Tính",
  description:
    "Hệ thống quan trắc vườn ong thời gian thực, nhận diện đa loài ong bắp cày xâm lấn và bảo vệ hệ sinh thái thụ phấn.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className="font-sans antialiased selection:bg-[#D6831E]/25 selection:text-[#15271B]">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <AuthProvider>
            <AuthGuard>{children}</AuthGuard>
            <Toaster />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
