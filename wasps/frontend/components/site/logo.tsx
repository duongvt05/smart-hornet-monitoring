import Link from "next/link";
import { cn } from "@/lib/utils";

export function HiveMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M16 2.5 27.7 9.25v13.5L16 29.5 4.3 22.75V9.25z" fill="#E8A317" />
      <path d="M10.5 13h11M9.5 16.5h13M10.5 20h11" stroke="#1B1A17" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ href = "/", className, subtitle }: { href?: string; className?: string; subtitle?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5", className)}>
      <HiveMark className="h-7 w-7" />
      <span className="leading-tight">
        <span className="block text-[17px] font-semibold tracking-tight">HornetAI</span>
        {subtitle && <span className="block text-xs text-muted-foreground">{subtitle}</span>}
      </span>
    </Link>
  );
}
