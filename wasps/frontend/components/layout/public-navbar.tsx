"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Radio,
  MapPin,
  Bell,
  BarChart3,
  Cpu,
  Home,
  SlidersHorizontal,
  LogIn,
} from "lucide-react";
import { ModeToggle } from "@/components/layout/mode-toggle";
import { useAuth } from "@/components/providers/auth-provider";
import { useNotifications } from "@/lib/hooks/use-notifications";
import { cn } from "@/lib/utils";

const MAIN_NAV = [
  { href: "/", label: "HOME", subVi: "Trang chủ", icon: Home },
  { href: "/live-detection", label: "LIVE DETECTION", subVi: "Camera AI", icon: Radio, isLive: true },
  { href: "/map", label: "MAP", subVi: "Bản đồ loài", icon: MapPin },
  { href: "/alerts", label: "ALERTS", subVi: "Cảnh báo", icon: Bell, showBadge: true },
  { href: "/analytics", label: "ANALYTICS", subVi: "Thống kê", icon: BarChart3 },
  { href: "/about", label: "ABOUT", subVi: "Công nghệ & Loài", icon: Cpu },
];

export default function PublicNavbar() {
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const { notifications } = useNotifications();
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-[#0D1F17]/95 text-white backdrop-blur-md">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 lg:px-8">
        {/* Brand Logo (Sensibee + AMI Inspired) */}
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3A516] text-[#0D1F17] font-display font-bold text-lg shadow-sm">
            H
            <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#2DB370] ring-2 ring-[#0D1F17]" />
          </div>
          <div className="leading-tight">
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Hornet<span className="text-[#F3A516]">AI</span>
            </span>
            <span className="block text-[10px] font-mono uppercase tracking-widest text-emerald-300/80">
              Pollinator &amp; Hornet Vision
            </span>
          </div>
        </Link>

        {/* 6 Core Platform Navigation Items */}
        <nav className="hidden xl:flex items-center gap-1">
          {MAIN_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href === "/live-detection" && pathname === "/live-demo") ||
              (item.href === "/about" && pathname === "/species");

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold tracking-wider transition-all",
                  active
                    ? "bg-[#1A3B2B] text-[#F3A516] shadow-inner ring-1 ring-[#F3A516]/35"
                    : "text-slate-200/80 hover:bg-white/10 hover:text-white"
                )}
              >
                {item.isLive ? (
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E34635] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E34635]" />
                  </span>
                ) : (
                  <Icon className="h-3.5 w-3.5 opacity-85" />
                )}
                <span>{item.label}</span>
                {item.showBadge && unreadCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-[#E34635] px-1.5 py-0.2 text-[10px] font-mono text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2.5">
          <div className="text-slate-900 dark:text-white">
            <ModeToggle />
          </div>
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F3A516] px-3.5 py-2 text-xs font-bold text-[#0D1F17] hover:bg-[#f6b43b] transition-colors"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quản trị Trạm</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
            >
              <LogIn className="h-3.5 w-3.5 text-[#F3A516]" />
              <span>Đăng nhập</span>
            </Link>
          )}
        </div>
      </div>

      {/* Tablet & Mobile Horizontal Bar */}
      <div className="flex xl:hidden border-t border-white/10 bg-[#0A1812] px-3 py-1.5 gap-1.5 overflow-x-auto">
        {MAIN_NAV.map((item) => {
          const active =
            pathname === item.href ||
            (item.href === "/live-detection" && pathname === "/live-demo");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "whitespace-nowrap rounded-md px-3 py-1.5 text-[11px] font-semibold tracking-wider flex items-center gap-1.5",
                active
                  ? "bg-[#1A3B2B] text-[#F3A516] ring-1 ring-[#F3A516]/30"
                  : "text-slate-300/80 hover:text-white"
              )}
            >
              {item.isLive && <span className="h-1.5 w-1.5 rounded-full bg-[#E34635]" />}
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
