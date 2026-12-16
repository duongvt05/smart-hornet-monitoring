import Link from "next/link";
import { Logo } from "@/components/site/logo";

export default function SiteFooter() {
  return (
    <footer className="border-t border-border bg-secondary">
      <div className="container-site grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-sm text-muted-foreground">
            Đồ án giám sát vườn ong bằng camera và mô hình YOLOv8. Trạm nhận diện ong bắp cày ở cửa tổ và báo cho người
            nuôi ong.
          </p>
        </div>
        <div>
          <p className="text-sm font-medium">Xem</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link href="/live-detection" className="hover:text-foreground">Camera các trạm</Link></li>
            <li><Link href="/analytics" className="hover:text-foreground">Phân tích và nhật ký</Link></li>
            <li><Link href="/species" className="hover:text-foreground">Các loài ong</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-medium">Dự án</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><Link href="/about" className="hover:text-foreground">Giới thiệu dự án</Link></li>
            <li><Link href="/login" className="hover:text-foreground">Đăng nhập quản trị</Link></li>
            <li>
              <a href="https://github.com/duongvt05/smart-hornet-monitoring" target="_blank" rel="noreferrer" className="hover:text-foreground">
                Mã nguồn trên GitHub
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-site flex flex-col gap-1 py-5 text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} HornetAI</span>
          <span>Ảnh loài ong lấy từ bộ dữ liệu huấn luyện của dự án</span>
        </div>
      </div>
    </footer>
  );
}
