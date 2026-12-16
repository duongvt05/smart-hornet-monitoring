"use client";

import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Cpu, LayoutGrid, LogOut, Menu, ScrollText, Users, Video, X } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/lib/hooks/use-notifications";
import { Logo } from "@/components/site/logo";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Tổng quan", icon: LayoutGrid },
  { href: "/dashboard/cameras", label: "Camera vườn", icon: Video },
  { href: "/dashboard/detection-history", label: "Nhật ký phát hiện", icon: ScrollText, badge: true },
  { href: "/dashboard/notifications", label: "Thông báo", icon: Bell },
  { href: "/dashboard/ai-model", label: "Mô hình nhận diện", icon: Cpu },
  { href: "/dashboard/users", label: "Tài khoản", icon: Users },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { unread, liveStatus } = useNotifications();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) router.push("/login");
  }, [user, isLoading, router]);

  useEffect(() => setMenuOpen(false), [pathname]);

  if (isLoading || !user) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Đang tải…</div>;
  }

  const isActive = (href: string) => (href === "/dashboard" ? pathname === href : pathname.startsWith(href));

  const nav = (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon, badge }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] transition-colors",
            isActive(href) ? "bg-secondary font-medium text-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
          )}
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
          <span className="flex-1">{label}</span>
          {badge && unread > 0 && (
            <span className="min-w-[22px] rounded-full bg-[#B42318] px-1.5 text-center text-xs leading-5 text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );

  const footer = (
    <div className="space-y-4">
      <Link
        href="/dashboard/notifications"
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-secondary"
        title="Kết nối nhận cảnh báo trực tiếp từ máy chủ"
      >
        <span
          className={cn(
            "h-2 w-2 rounded-full",
            liveStatus === "open" ? "bg-[#18794E]" : liveStatus === "connecting" ? "bg-[#B54708]" : "bg-[#B42318]"
          )}
        />
        {liveStatus === "open" ? "Đang nhận cảnh báo trực tiếp" : liveStatus === "connecting" ? "Đang kết nối máy chủ" : "Mất kết nối máy chủ"}
      </Link>
      <div className="flex items-center gap-3 border-t border-border px-1 pt-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FDF3DC] text-sm font-semibold text-[#8A5A00]">
          {(user.full_name || user.username).trim().split(" ").slice(-1)[0]?.[0]?.toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.full_name || user.username}</p>
          <p className="truncate text-xs text-muted-foreground">{user.role === "admin" ? "Quản trị viên" : "Người vận hành"}</p>
        </div>
        <button
          onClick={() => {
            logout();
            router.push("/");
          }}
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAFAF8]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col justify-between border-r border-border bg-background px-3 py-5 lg:flex">
        <div>
          <div className="mb-6 px-3">
            <Logo href="/dashboard" subtitle="Quản trị trạm canh" />
          </div>
          {nav}
        </div>
        <div>
          <Link href="/" className="mb-2 block px-3 text-xs text-muted-foreground hover:text-foreground">
            Xem trang công khai
          </Link>
          {footer}
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background px-4 lg:hidden">
        <Logo href="/dashboard" />
        <button
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>
      {menuOpen && (
        <div className="sticky top-14 z-30 space-y-4 border-b border-border bg-background px-3 py-4 lg:hidden">
          {nav}
          {footer}
        </div>
      )}

      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
