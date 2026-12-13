"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import {
  LayoutDashboard,
  Camera,
  Settings,
  ChevronDown,
  BrainCircuit,
  Bell,
  History,
  ScanSearch,
  Cpu,
  Bug,
  Globe,
  MapPin,
  BarChart3,
  Radio,
} from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useState } from "react";

interface SidebarItem {
  title: string;
  href: string;
  icon: React.ReactNode;
  submenu?: SidebarItem[];
}

export default function Sidebar() {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    cameras: true,
  });

  const toggleGroup = (group: string) => {
    setOpenGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  const sidebarItems: SidebarItem[] = [
    {
      title: "Tổng quan",
      href: "/dashboard",
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      title: "Camera & Live AI",
      href: "/dashboard/cameras",
      icon: <Camera className="w-5 h-5" />,
      submenu: [
        {
          title: "Cam Live & Webcam AI",
          href: "/dashboard/cameras/live",
          icon: <ScanSearch className="w-4 h-4" />,
        },
        {
          title: "Danh sách Trạm Camera",
          href: "/dashboard/cameras",
          icon: <Camera className="w-4 h-4" />,
        },
      ],
    },
    {
      title: "Model AI & Loài Ong",
      href: "/dashboard/ai-model",
      icon: <Cpu className="w-5 h-5" />,
    },
    {
      title: "Cảnh báo (Alerts)",
      href: "/dashboard/notifications",
      icon: <Bell className="w-5 h-5" />,
    },
    {
      title: "Lịch sử Nhận diện",
      href: "/dashboard/detection-history",
      icon: <History className="w-5 h-5" />,
    },
    {
      title: "Trợ lý Chuyên gia AI",
      href: "/dashboard/ai-assistant",
      icon: <BrainCircuit className="w-5 h-5" />,
    },
    {
      title: "Cấu hình & Luật bảo vệ",
      href: "/dashboard/settings",
      icon: <Settings className="w-5 h-5" />,
    },
  ];

  return (
    <aside className="hidden md:flex fixed top-16 bottom-0 left-0 z-30 w-64 flex-col border-r bg-background/95 backdrop-blur">
      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1.5">
        {sidebarItems.map((item) => {
          const isExact = pathname === item.href;
          const isGroupActive =
            item.href !== "/dashboard" && pathname.startsWith(item.href);
          const isActive = isExact || isGroupActive;

          if (item.submenu) {
            const key = "cameras";
            return (
              <Collapsible
                key={item.href}
                open={openGroups[key] || isActive}
                onOpenChange={() => toggleGroup(key)}
              >
                <CollapsibleTrigger className="w-full">
                  <div
                    className={cn(
                      buttonVariants({ variant: "ghost" }),
                      "justify-between w-full hover:bg-muted/80",
                      isActive && "bg-forest/10 text-forest dark:text-primary font-semibold"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-amber-500">{item.icon}</span>
                      <span>{item.title}</span>
                    </div>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 transition-transform",
                        (openGroups[key] || isActive) && "rotate-180"
                      )}
                    />
                  </div>
                </CollapsibleTrigger>
                <CollapsibleContent className="pl-7 space-y-1 pt-1">
                  {item.submenu.map((sub) => {
                    const subActive = pathname === sub.href;
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        className={cn(
                          buttonVariants({ variant: "ghost", size: "sm" }),
                          "justify-start w-full gap-2",
                          subActive
                            ? "bg-forest text-[#F5F0E6] font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {sub.icon}
                        <span>{sub.title}</span>
                      </Link>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "justify-start w-full gap-2.5",
                isExact
                  ? "bg-forest text-[#F5F0E6] font-semibold"
                  : "hover:bg-muted/80"
              )}
            >
              <span className="text-amber-500">{item.icon}</span>
              <span>{item.title}</span>
            </Link>
          );
        })}
      </div>

      <div className="border-t p-3 space-y-1">
        <p className="px-2 pb-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          Cổng Giám Sát Sinh Thái
        </p>
        <Link
          href="/live-detection"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "justify-start w-full gap-2 text-muted-foreground"
          )}
        >
          <Radio className="w-4 h-4 text-[#E34635]" />
          Live Detection (7 Cam)
        </Link>
        <Link
          href="/map"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "justify-start w-full gap-2 text-muted-foreground"
          )}
        >
          <MapPin className="w-4 h-4 text-[#2DB370]" />
          Bản đồ Phân bố Loài
        </Link>
        <Link
          href="/analytics"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "justify-start w-full gap-2 text-muted-foreground"
          )}
        >
          <BarChart3 className="w-4 h-4 text-[#F3A516]" />
          Analytics &amp; Tổ Ong
        </Link>
        <Link
          href="/about"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "justify-start w-full gap-2 text-muted-foreground"
          )}
        >
          <Bug className="w-4 h-4 text-amber-500" />
          Công nghệ &amp; 7 Loài Ong
        </Link>
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "justify-start w-full gap-2 text-muted-foreground"
          )}
        >
          <Globe className="w-4 h-4 text-amber-500" />
          Trang chủ HornetAI
        </Link>
      </div>
    </aside>
  );
}
