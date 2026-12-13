"use client";

import { useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/layout/mode-toggle";
import {
  Shield,
  Bell,
  Menu,
  LogOut,
  Settings as SettingsIcon,
  Globe,
  Bug,
  Video,
  LayoutDashboard,
  Cpu,
  History,
  BrainCircuit,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useNotifications } from "@/lib/hooks/use-notifications";
import { useGeneralSettings } from "@/hooks/use-general-settings";
import { resolveMediaUrl } from "@/lib/api-config";
import Link from "next/link";

const MOBILE_NAV = [
  { href: "/dashboard", label: "Tổng quan Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/cameras/live", label: "Cam Live & Webcam AI", icon: Video },
  { href: "/dashboard/ai-model", label: "Model AI & Loài Ong", icon: Cpu },
  { href: "/dashboard/detection-history", label: "Lịch sử Nhận diện", icon: History },
  { href: "/dashboard/notifications", label: "Cảnh báo Thời gian thực", icon: Bell },
  { href: "/dashboard/ai-assistant", label: "Trợ lý Chuyên gia AI", icon: BrainCircuit },
  { href: "/dashboard/settings", label: "Cấu hình Hệ thống", icon: SettingsIcon },
  { href: "/live-detection", label: "Live Detection (7 Camera AI)", icon: Video },
  { href: "/about", label: "Công nghệ & 7 Loài Ong", icon: Bug },
  { href: "/", label: "Trang chủ HornetAI", icon: Globe },
];

export default function Header() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { notifications } = useNotifications();
  const unreadCount = notifications.filter((n) => !n.read).length;
  const { systemName } = useGeneralSettings();

  const displayName = user?.full_name || "Quản trị viên";
  const avatarSrc = user?.avatar_url ? resolveMediaUrl(user.avatar_url) : undefined;

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  const getInitials = (name: string) =>
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center px-4 md:px-6">
        <div className="md:hidden mr-2">
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[280px]">
              <SheetHeader className="mb-5">
                <SheetTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-amber-500" />
                  {systemName || "HornetAI"}
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-1.5">
                {MOBILE_NAV.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted transition-colors"
                    >
                      <Icon className="h-4 w-4 text-amber-500" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </SheetContent>
          </Sheet>
        </div>

        <Link href="/dashboard" className="flex items-center gap-2.5 mr-6">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#18432E] text-[#F3A516] font-display font-bold text-sm">
            H
          </span>
          <span className="font-display text-lg font-bold tracking-tight">
            Hornet<span className="text-[#F3A516]">AI</span>{" "}
            <span className="hidden sm:inline text-xs font-mono uppercase text-muted-foreground">
              Admin Console
            </span>
          </span>
        </Link>

        <div className="hidden lg:flex items-center gap-2">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
              <Globe className="h-4 w-4" />
              HOME
            </Button>
          </Link>
          <Link href="/live-detection">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
              <Video className="h-4 w-4 text-[#E34635]" />
              LIVE DETECTION
            </Button>
          </Link>
          <Link href="/about">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
              <Bug className="h-4 w-4 text-[#F3A516]" />
              ABOUT &amp; LOÀI ONG
            </Button>
          </Link>
        </div>

        <div className="flex-1 flex items-center justify-end ml-auto gap-3">
          <Link href="/dashboard/notifications">
            <Button variant="outline" size="icon" className="relative">
              <Bell className="h-[1.15rem] w-[1.15rem]" />
              {unreadCount > 0 && (
                <Badge
                  variant="destructive"
                  className="absolute -top-1.5 -right-1.5 h-5 min-w-[20px] px-1 flex items-center justify-center text-[10px]"
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Badge>
              )}
            </Button>
          </Link>

          <ModeToggle />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" className="relative h-9 w-9 rounded-full">
                <Avatar className="h-9 w-9">
                  <AvatarImage src={avatarSrc} alt={displayName} />
                  <AvatarFallback className="bg-forest text-[#F5F0E6] font-semibold">
                    {getInitials(displayName)}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-semibold leading-none">{displayName}</p>
                  <p className="text-xs leading-none text-muted-foreground">@{user?.username}</p>
                  <Badge variant="outline" className="w-fit mt-1 uppercase text-[10px]">
                    {user?.role || "worker"}
                  </Badge>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push("/dashboard/ai-model")}>
                <Cpu className="h-4 w-4 mr-2" />
                Quản lý Model AI
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push("/dashboard/settings")}>
                <SettingsIcon className="h-4 w-4 mr-2" />
                Cấu hình hệ thống
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                Đăng xuất
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
