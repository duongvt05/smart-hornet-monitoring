"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Logo } from "@/components/site/logo";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Trang chủ" },
  { href: "/live-detection", label: "Camera" },
  { href: "/analytics", label: "Phân tích" },
  { href: "/species", label: "Các loài ong" },
  { href: "/about", label: "Giới thiệu" },
];

/** overlay: nằm trong suốt trên video đầu trang, chuyển sang nền trắng khi cuộn xuống. */
export default function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  const clear = overlay && !scrolled && !open;

  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header
      className={cn(
        "top-0 z-50 border-b transition-[background-color,border-color,color,box-shadow] duration-300",
        overlay ? "fixed inset-x-0" : "sticky",
        clear
          ? "border-transparent bg-transparent text-white"
          : "border-border bg-[rgba(255,255,255,0.92)] text-foreground backdrop-blur-md"
      )}
    >
      <div className="container-site flex h-16 items-center justify-between gap-6">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-md px-3 py-2 text-[15px] transition-colors",
                clear
                  ? active(item.href)
                    ? "font-medium text-white"
                    : "text-[rgba(255,255,255,0.75)] hover:text-white"
                  : active(item.href)
                    ? "font-medium text-foreground"
                    : "text-muted-foreground hover:text-foreground"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:block">
          <Link
            href={user ? "/dashboard" : "/login"}
            className={cn(
              "btn py-2",
              clear ? "border border-[rgba(255,255,255,0.4)] text-white hover:bg-[rgba(255,255,255,0.12)]" : "btn-secondary"
            )}
          >
            {user ? "Trang quản trị" : "Đăng nhập"}
          </Link>
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "inline-flex h-10 w-10 items-center justify-center rounded-lg border md:hidden",
            clear ? "border-[rgba(255,255,255,0.4)]" : "border-border"
          )}
          aria-label={open ? "Đóng menu" : "Mở menu"}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-border bg-background md:hidden">
          <nav className="container-site flex flex-col py-3">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn("py-2.5 text-[15px]", active(item.href) ? "font-medium" : "text-muted-foreground")}
              >
                {item.label}
              </Link>
            ))}
            <Link href={user ? "/dashboard" : "/login"} className="btn-secondary mt-3">
              {user ? "Trang quản trị" : "Đăng nhập"}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
