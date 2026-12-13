"use client";

import PublicNavbar from "@/components/layout/public-navbar";
import LoginForm from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicNavbar />
      <div className="flex-1 flex items-center justify-center px-4 py-12 apiary-paper-grid">
        <div className="w-full max-w-md border border-border bg-card p-8 space-y-6">
          <LoginForm />
          <div className="border-t border-border pt-4 font-mono text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">Tài khoản Quản lý Trại Mặc định:</p>
            <p className="mt-1">
              Tài khoản: <strong className="text-honey">admin</strong> • Mật khẩu:{" "}
              <strong className="text-honey">admin123</strong>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
