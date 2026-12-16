"use client";

import Link from "next/link";
import { Logo } from "@/components/site/logo";
import LoginForm from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Logo />
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
            Về trang chủ
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-sm">
            <LoginForm />
            <p className="mt-8 rounded-lg bg-secondary px-4 py-3 text-sm text-muted-foreground">
              Tài khoản dùng thử: <span className="font-medium text-foreground">admin</span> /{" "}
              <span className="font-medium text-foreground">admin123</span>
            </p>
          </div>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-[#111110] lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/species/apis-mellifera-3.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-12 text-white">
          <p className="max-w-md text-2xl font-semibold leading-snug">
            Theo dõi các trạm, xem lại từng lần phát hiện và nhận cảnh báo ngay trên điện thoại.
          </p>
        </div>
      </div>
    </div>
  );
}
