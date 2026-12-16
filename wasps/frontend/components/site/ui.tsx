"use client";

import { ReactNode, useEffect } from "react";
import { LEVELS, Level } from "@/lib/hornet";
import { cn } from "@/lib/utils";

/** Nhãn mức độ: dùng cho mọi nơi hiện loài hoặc lần phát hiện. */
export function LevelBadge({ level, className }: { level: Level; className?: string }) {
  const l = LEVELS[level];
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", className)}
      style={{ color: l.color, backgroundColor: l.bg }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: l.color }} />
      {l.label}
    </span>
  );
}

export function PageTitle({
  title,
  lead,
  aside,
}: {
  title: string;
  lead?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="border-b border-border">
      <div className="container-site flex flex-col gap-6 py-10 md:flex-row md:items-end md:justify-between md:py-12">
        <div className="max-w-2xl">
          <h1 className="text-3xl sm:text-4xl">{title}</h1>
          {lead && <p className="mt-3 text-[17px] leading-relaxed text-muted-foreground">{lead}</p>}
        </div>
        {aside}
      </div>
    </div>
  );
}

export function SectionHeading({ title, lead, action }: { title: string; lead?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <h2 className="text-2xl sm:text-[28px]">{title}</h2>
        {lead && <p className="mt-2 text-muted-foreground">{lead}</p>}
      </div>
      {action}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  size = "md",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: "md" | "lg";
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", h);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-background shadow-2xl sm:rounded-2xl",
          size === "lg" ? "sm:max-w-4xl" : "sm:max-w-md"
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-5 py-4">
          <h2 className="text-lg">{title}</h2>
          <button onClick={onClose} aria-label="Đóng" className="rounded-lg px-2 py-1 text-muted-foreground hover:bg-secondary hover:text-foreground">
            Đóng
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
