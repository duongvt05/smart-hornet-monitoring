"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Boxes, Camera, Combine, Cpu, Database, Layers, MonitorSmartphone, ScanSearch, ShieldAlert, Sparkles } from "lucide-react";
import SiteHeader from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";
import { CountUp, Reveal } from "@/components/site/motion";
import { ModelInfo, fetchModelInfo, pct } from "@/lib/hornet";
import { cn } from "@/lib/utils";

/* Đếm từ train_hornet/master_7species_dataset */
const DATA = { train: 1156, val: 176, test: 135, background: 160, boxes: 1485 };
const TOTAL = DATA.train + DATA.val + DATA.test;

/* Ma trận nhầm lẫn trên ảnh kiểm tra (đã chuẩn hoá theo loài thật).
   Hàng: loài thật. Cột: mô hình đoán. Nguồn: runs_v2/hornet_7species_test_eval */
const CM_LABELS = ["V. velutina", "V. crabro", "V. mandarinia", "V. tropica", "Vespula", "Apis", "Bombus", "Nền"];
const CM: number[][] = [
  [0.53, 0.26, 0.05, 0.05, 0, 0, 0.05, 0.05],
  [0.11, 0.79, 0.05, 0.05, 0, 0, 0, 0],
  [0.06, 0.25, 0.44, 0.06, 0, 0.12, 0.06, 0],
  [0.06, 0, 0, 0.72, 0, 0, 0.06, 0.17],
  [0, 0, 0, 0, 0.86, 0, 0, 0.14],
  [0, 0.04, 0, 0, 0, 0.39, 0.13, 0.43],
  [0, 0, 0.06, 0.12, 0, 0.18, 0.29, 0.35],
];
const CM_COLORS = ["#FAFAF8", "#FDF3DC", "#F7D98F", "#E8A317", "#B87D0A", "#8A5A00"];
const cmColor = (v: number) => (v === 0 ? CM_COLORS[0] : CM_COLORS[Math.min(5, 1 + Math.floor(v * 5.5))]);

const PIPELINE = [
  {
    icon: Camera,
    t: "Nhận khung hình",
    d: "Từ camera IP, camera USB, video mẫu hoặc ảnh Raspberry Pi gửi lên. Ảnh được đưa về đúng kích thước mô hình cần.",
  },
  {
    icon: ScanSearch,
    t: "Mô hình 7 loài",
    d: "YOLOv8 tìm mọi con ong trong ảnh, khoanh khung và đoán loài. Giữ các khung có độ tin cậy từ 18% trở lên để chưa bỏ sót gì.",
  },
  {
    icon: ShieldAlert,
    t: "Mô hình chuyên",
    d: "Một mô hình thứ hai chỉ học ong bắp cày chân vàng, ong bắp cày châu Âu và ong vàng, chạy song song trên cùng khung hình.",
  },
  {
    icon: Combine,
    t: "Hợp nhất",
    d: "Hai khung trùng nhau ít nhất 30% được coi là cùng một con. Khi hai mô hình đồng ý, độ tin cậy được cộng thêm. Mô hình chuyên còn bổ sung ong bắp cày mà mô hình chính bỏ sót.",
  },
  {
    icon: Sparkles,
    t: "Xếp mức và báo",
    d: "Mỗi loài có một mức độ. Thấy loài nguy hiểm thì lưu ảnh có khung vào nhật ký, hiện cảnh báo và gửi Telegram.",
  },
];

const STACK = [
  { group: "Trí tuệ nhân tạo", icon: Cpu, items: ["Ultralytics YOLOv8", "PyTorch", "OpenCV", "NumPy"] },
  { group: "Dữ liệu và huấn luyện", icon: Database, items: ["iNaturalist API", "Google Colab (GPU)", "Gán nhãn có mô hình thầy"] },
  { group: "Máy chủ", icon: Layers, items: ["Python · Flask", "SQLAlchemy · SQLite / MySQL", "JWT", "Server-Sent Events"] },
  { group: "Giao diện", icon: MonitorSmartphone, items: ["Next.js 13", "TypeScript", "Tailwind CSS"] },
  { group: "Thiết bị", icon: Boxes, items: ["Raspberry Pi 4", "Camera CSI / USB", "Camera IP (RTSP)", "Telegram Bot API"] },
];

export default function AboutPage() {
  const [model, setModel] = useState<ModelInfo | null>(null);
  useEffect(() => {
    fetchModelInfo().then(setModel);
  }, []);
  const m = model?.metrics;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      {/* ─── Mở đầu ─── */}
      <section className="relative overflow-hidden bg-[#0E0E0D] text-white">
        <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(232,163,23,0.25),transparent_65%)]" />
        <div className="container-site relative grid items-center gap-14 py-20 lg:grid-cols-[1fr_1.1fr] lg:py-28">
          <div>
            <p className="hero-in text-sm font-medium uppercase tracking-[0.16em] text-[#F0B43A]">Công nghệ phía sau HornetAI</p>
            <h1 className="hero-in mt-5 text-4xl font-semibold leading-[1.06] tracking-[-0.03em] sm:text-6xl" style={{ ["--d" as string]: "100ms" }}>
              Thị giác máy tính nhìn ra ong bắp cày trong từng khung hình
            </h1>
            <p className="hero-in mt-6 max-w-xl text-lg leading-relaxed text-[#C9C6BF]" style={{ ["--d" as string]: "240ms" }}>
              Hai mô hình YOLOv8 chạy song song trên máy chủ, được huấn luyện từ ảnh côn trùng thật ngoài tự nhiên. Trang này giải
              thích chúng làm việc thế nào, học từ dữ liệu gì và chính xác đến đâu.
            </p>
            <div className="hero-in mt-8 flex flex-wrap gap-3" style={{ ["--d" as string]: "380ms" }}>
              <Link href="/live-detection?tab=upload" className="btn group bg-[#E8A317] px-6 py-3.5 text-[#1B1A17] hover:bg-[#F0B43A]">
                Thử mô hình với ảnh của bạn
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <a href="#ket-qua" className="btn border border-[rgba(255,255,255,0.25)] px-6 py-3.5 text-white hover:bg-[rgba(255,255,255,0.08)]">
                Xem độ chính xác
              </a>
            </div>
          </div>
          <Reveal from="right">
            <figure className="overflow-hidden rounded-2xl border border-[#2A2925] bg-[#161615] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)]">
              <div className="flex items-center gap-1.5 border-b border-[#2A2925] px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#3A3934]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#3A3934]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#3A3934]" />
                <span className="ml-3 font-mono text-xs text-[#9C9890]">test_predictions.jpg</span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/ai/test-predictions.jpg" alt="Kết quả mô hình trên 16 ảnh kiểm tra" className="w-full" />
              <figcaption className="px-4 py-3 text-xs text-[#9C9890]">
                Kết quả thật của mô hình trên 16 ảnh kiểm tra. Mỗi khung là một con ong, kèm tên loài mô hình đoán và độ tin cậy.
              </figcaption>
            </figure>
          </Reveal>
        </div>
        <div className="border-t border-[#24231F]">
          <dl className="container-site grid grid-cols-2 lg:grid-cols-4">
            {[
              { l: "Mô hình chạy song song", v: <CountUp value={2} /> },
              { l: "Tham số mỗi mô hình", v: <CountUp value={3.0} decimals={1} suffix=" triệu" /> },
              { l: "Ảnh huấn luyện và kiểm tra", v: <CountUp value={TOTAL} /> },
              { l: "mAP50 trên ảnh kiểm tra", v: <CountUp value={m?.mAP50 != null ? m.mAP50 * 100 : null} decimals={1} suffix="%" /> },
            ].map((x, i) => (
              <div key={x.l} className={cn("py-6 lg:py-8", i % 2 === 1 && "pl-6", i >= 2 && "lg:pl-6", i > 0 && "lg:border-l lg:border-[#24231F]", i % 2 === 1 && "border-l border-[#24231F]")}>
                <dd className="text-3xl font-semibold sm:text-4xl">{x.v}</dd>
                <dt className="mt-1 text-sm text-[#9C9890]">{x.l}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ─── Quy trình ─── */}
      <section className="py-20 lg:py-28">
        <div className="container-site">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">Cách mô hình làm việc</p>
            <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">Một khung hình đi qua năm bước</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Toàn bộ chạy trên máy chủ. Trên máy thử nghiệm không có card đồ hoạ rời, cả hai mô hình xử lý xong một khung hình trong khoảng 80 mili giây. Camera chỉ việc gửi hình.
            </p>
          </Reveal>
          <Reveal as="ol" from="fade" className="relative mt-14 grid gap-4 md:grid-cols-5">
            <span className="step-line absolute left-[10%] right-[10%] top-7 hidden h-px bg-[#E8A317] md:block" aria-hidden />
            {PIPELINE.map((s, i) => (
              <Reveal as="li" key={s.t} delay={i * 140} className="relative">
                <span className="relative z-[1] flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1B1A17] text-[#F0B43A] ring-8 ring-background">
                  <s.icon className="h-6 w-6" />
                </span>
                <p className="mt-5 text-xs font-semibold tabular-nums text-[#8A5A00]">Bước {i + 1}</p>
                <h3 className="mt-1 text-lg">{s.t}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{s.d}</p>
              </Reveal>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ─── YOLOv8 ─── */}
      <section className="overflow-x-clip border-y border-border bg-[#FAFAF8] py-20 lg:py-28">
        <div className="container-site grid grid-cols-1 items-start gap-14 lg:grid-cols-2 [&>*]:min-w-0">
          <Reveal>
            <p className="eyebrow">Mô hình</p>
            <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">Vì sao chọn YOLOv8 bản nano</h2>
            <div className="mt-6 space-y-4 text-[17px] leading-[1.75] text-[#3D3B37]">
              <p>
                YOLO là viết tắt của &quot;You Only Look Once&quot;: mô hình nhìn toàn bộ ảnh một lần và cùng lúc trả về vị trí lẫn tên của mọi vật thể. Cách làm này nhanh
                hơn nhiều so với các mô hình phải đề xuất vùng rồi mới phân loại, nên phù hợp với video chạy liên tục.
              </p>
              <p>
                Hệ thống dùng bản nano, nhỏ nhất trong họ YOLOv8, chỉ khoảng 3 triệu tham số và 6 MB. Một máy tính bình thường không có card đồ hoạ vẫn
                xử lý kịp nhiều camera, và cùng tệp trọng số đó chạy được trên Raspberry Pi 4.
              </p>
              <p>
                Mô hình không học từ đầu. Nó bắt đầu từ trọng số đã học nhận dạng vật thể chung trên hàng trăm nghìn ảnh, rồi được dạy thêm để phân biệt các loài
                ong. Cách này gọi là học chuyển giao, giúp đạt kết quả tốt với vài nghìn ảnh thay vì hàng trăm nghìn.
              </p>
            </div>
          </Reveal>
          <Reveal from="right" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              { k: "Kiến trúc", v: "YOLOv8n", d: "Một giai đoạn, không dùng anchor" },
              { k: "Kích thước", v: m?.imgsz ? `${m.imgsz} px` : "480 px", d: "Cạnh ảnh đầu vào khi suy luận" },
              { k: "Mô hình chính", v: "7 loài", d: "5 loài ong bắp cày, ong vàng và 2 loài có lợi" },
              { k: "Mô hình chuyên", v: "3 loài", d: `Ong bắp cày chân vàng, châu Âu, ong vàng · mAP50 ${pct(m?.specialist_3class_mAP50)}` },
            ].map((x) => (
              <div key={x.k} className="lift rounded-2xl border border-border bg-background p-6">
                <p className="text-sm text-muted-foreground">{x.k}</p>
                <p className="mt-2 text-2xl font-semibold">{x.v}</p>
                <p className="mt-1 text-sm text-muted-foreground">{x.d}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ─── Dữ liệu và huấn luyện ─── */}
      <section className="py-20 lg:py-28">
        <div className="container-site">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">Dữ liệu và huấn luyện</p>
            <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">Học từ ảnh thật, kiểm tra trên ảnh chưa từng thấy</h2>
          </Reveal>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.2fr] [&>*]:min-w-0">
            <Reveal className="rounded-2xl border border-border p-6 sm:p-8">
              <h3 className="text-lg">Bộ dữ liệu</h3>
              <ul className="mt-4 space-y-3 text-[15px] leading-relaxed text-muted-foreground">
                <li>
                  <span className="font-medium text-foreground">Ảnh từ iNaturalist</span>, nơi ảnh côn trùng được cộng đồng nhà khoa học xác minh loài. Ảnh chụp ngoài tự
                  nhiên với đủ góc, ánh sáng và nền khác nhau.
                </li>
                <li>
                  <span className="font-medium text-foreground">{DATA.boxes.toLocaleString("vi-VN")} khung</span> được gán quanh từng con ong. Một mô hình &quot;thầy&quot; đã
                  học trước vẽ khung sát thân con ong, giúp gán nhãn nhanh và đều tay.
                </li>
                <li>
                  <span className="font-medium text-foreground">{DATA.background} ảnh không có côn trùng</span> như vỏ cây, lá, gỗ thùng ong, để mô hình học cách không báo nhầm.
                </li>
              </ul>
              <div className="mt-6 flex h-3 gap-[2px] overflow-hidden rounded-full">
                <div className="bg-[#1B1A17]" style={{ flexGrow: DATA.train }} />
                <div className="bg-[#E8A317]" style={{ flexGrow: DATA.val }} />
                <div className="bg-[#B42318]" style={{ flexGrow: DATA.test }} />
              </div>
              <ul className="mt-3 grid grid-cols-3 gap-2 text-sm">
                {[
                  { l: "Huấn luyện", n: DATA.train, c: "#1B1A17" },
                  { l: "Kiểm định", n: DATA.val, c: "#E8A317" },
                  { l: "Kiểm tra", n: DATA.test, c: "#B42318" },
                ].map((x) => (
                  <li key={x.l}>
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: x.c }} />
                      {x.l}
                    </span>
                    <span className="font-semibold tabular-nums">{x.n.toLocaleString("vi-VN")} ảnh</span>
                  </li>
                ))}
              </ul>
            </Reveal>

            <Reveal className="rounded-2xl bg-[#1B1A17] p-6 text-white sm:p-8" delay={100}>
              <h3 className="text-lg">Ba lần huấn luyện</h3>
              <ol className="relative mt-6 space-y-7 border-l border-[#3A3934] pl-7">
                {[
                  {
                    t: "Mô hình chuyên ong bắp cày",
                    meta: "100 vòng · ảnh 640 px · Google Colab",
                    d: "Học kỹ ba loài hay gặp nhất từ trọng số YOLOv8n gốc. Đây là mô hình chuyên chạy song song lúc nhận diện, đồng thời làm \"thầy\" cho các bước sau.",
                  },
                  {
                    t: "Mô hình 7 loài, giai đoạn 1",
                    meta: "16 vòng · ảnh 448 px · khoá 18 lớp đầu",
                    d: "Khoá phần lớn mạng đã biết nhìn ong bắp cày, chỉ dạy các lớp cuối nhận thêm bốn loài mới.",
                  },
                  {
                    t: "Mô hình 7 loài, giai đoạn 2",
                    meta: "10 vòng · ảnh 480 px · khoá 6 lớp đầu",
                    d: "Mở thêm nhiều lớp để mô hình tinh chỉnh chi tiết. Ảnh được xoay nhẹ, đổi màu, ghép mảnh để mô hình quen với điều kiện thật ở cửa tổ.",
                  },
                ].map((s, i) => (
                  <li key={s.t} className="relative">
                    <span className="absolute -left-[37px] top-0 flex h-5 w-5 items-center justify-center rounded-full bg-[#E8A317] text-[11px] font-semibold text-[#1B1A17]">
                      {i + 1}
                    </span>
                    <p className="font-medium">{s.t}</p>
                    <p className="mt-0.5 font-mono text-xs text-[#F0B43A]">{s.meta}</p>
                    <p className="mt-2 text-sm leading-relaxed text-[#C9C6BF]">{s.d}</p>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ─── Kết quả ─── */}
      <section id="ket-qua" className="scroll-mt-16 border-t border-border bg-[#FAFAF8] py-20 lg:py-28">
        <div className="container-site">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">Kết quả</p>
            <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">Chính xác đến đâu, nhầm ở chỗ nào</h2>
            <p className="mt-4 text-lg text-muted-foreground">Đo trên {DATA.test} ảnh kiểm tra mà mô hình chưa từng thấy khi học.</p>
          </Reveal>

          <Reveal as="dl" className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { k: "Precision", v: m?.precision, d: "Trong các lần mô hình báo thấy ong, bao nhiêu lần là đúng." },
              { k: "Recall", v: m?.recall, d: "Trong các con ong thật trong ảnh, mô hình tìm ra được bao nhiêu." },
              { k: "mAP50", v: m?.mAP50, d: "Điểm tổng hợp khi khung đoán trùng ít nhất một nửa với khung thật." },
              { k: "mAP50–95", v: m?.mAP50_95, d: "Như trên nhưng đòi khung khớp chặt hơn, khó đạt điểm cao hơn." },
            ].map((x) => (
              <div key={x.k} className="rounded-2xl border border-border bg-background p-6">
                <dt className="text-sm font-medium">{x.k}</dt>
                <dd className="mt-2 text-4xl font-semibold">
                  <CountUp value={x.v != null ? x.v * 100 : null} decimals={1} suffix="%" />
                </dd>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{x.d}</p>
              </div>
            ))}
          </Reveal>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr] [&>*]:min-w-0">
            <Reveal className="min-w-0 rounded-2xl border border-border bg-background p-6 sm:p-8">
              <h3 className="text-lg">Ma trận nhầm lẫn</h3>
              <p className="mt-1 text-sm text-muted-foreground">Mỗi hàng là loài thật. Ô cho biết bao nhiêu phần trăm ảnh của loài đó bị mô hình đoán thành loài ở cột.</p>
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[560px] border-separate border-spacing-[3px] text-center text-xs">
                  <thead>
                    <tr>
                      <th className="w-28" />
                      {CM_LABELS.map((l) => (
                        <th key={l} className="pb-2 align-bottom font-medium text-muted-foreground">
                          <span className="inline-block max-w-[64px] leading-tight">{l}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {CM.map((row, r) => (
                      <tr key={r}>
                        <th className="pr-2 text-right font-medium text-muted-foreground">{CM_LABELS[r]}</th>
                        {row.map((v, c) => (
                          <td
                            key={c}
                            className={cn("h-11 rounded-md tabular-nums", r === c && "ring-2 ring-[#1B1A17]")}
                            style={{ backgroundColor: cmColor(v), color: v >= 0.45 ? "#fff" : "#1B1A17" }}
                            title={`${CM_LABELS[r]} → ${CM_LABELS[c]}: ${Math.round(v * 100)}%`}
                          >
                            {v ? Math.round(v * 100) : ""}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">Ô có viền là dự đoán đúng. Cột &quot;Nền&quot; là trường hợp mô hình không thấy con ong nào.</p>
            </Reveal>

            <Reveal className="space-y-4" delay={100}>
              {[
                {
                  t: "Ong vàng và ong bắp cày châu Âu được nhận tốt nhất",
                  d: "86% và 79% ảnh được nhận đúng loài, nhờ màu sắc tương phản và hình dạng dễ phân biệt.",
                },
                {
                  t: "Các loài ong bắp cày hay nhầm với nhau",
                  d: "Ong bắp cày chân vàng và khổng lồ hay bị đoán thành ong bắp cày châu Âu. Vì loài nào trong nhóm này cũng được cảnh báo, kiểu nhầm này không làm bỏ sót cảnh báo.",
                },
                {
                  t: "Điểm yếu là ong có lợi",
                  d: "Ong mật và ong nghệ hay bị bỏ sót, nhất là khi nhiều con chồng lên nhau. Lỗi này không gây báo động sai, nhưng là việc cần cải thiện tiếp bằng thêm ảnh.",
                },
              ].map((x) => (
                <div key={x.t} className="rounded-2xl border border-border bg-background p-6">
                  <h3 className="font-medium">{x.t}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{x.d}</p>
                </div>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      {/* ─── Công nghệ ─── */}
      <section className="py-20 lg:py-28">
        <div className="container-site">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">Công nghệ sử dụng</p>
            <h2 className="mt-3 text-3xl leading-tight sm:text-4xl">Từ mô hình đến màn hình</h2>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {STACK.map((g, i) => (
              <Reveal key={g.group} delay={i * 90} className="lift rounded-2xl border border-border p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF3DC] text-[#8A5A00]">
                  <g.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-medium">{g.group}</h3>
                <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                  {g.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Lời mời ─── */}
      <section className="pb-20">
        <div className="container-site">
          <Reveal
            from="zoom"
            className="relative flex flex-col gap-6 overflow-hidden rounded-3xl bg-[#1B1A17] px-8 py-12 text-white md:flex-row md:items-center md:justify-between md:px-14"
          >
            <div className="honey-pattern pointer-events-none absolute inset-0" aria-hidden />
            <div className="relative max-w-xl">
              <h2 className="text-3xl">Tự kiểm tra mô hình</h2>
              <p className="mt-2 text-[#C9C6BF]">Tải lên một ảnh ong bất kỳ và xem mô hình khoanh vùng, đoán loài và độ tin cậy ngay trên ảnh.</p>
            </div>
            <div className="relative flex flex-wrap gap-3">
              <Link href="/live-detection?tab=upload" className="btn group bg-[#E8A317] px-6 py-3.5 text-[#1B1A17] hover:bg-[#F0B43A]">
                Thử với ảnh
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link href="/live-detection" className="btn border border-[rgba(255,255,255,0.3)] px-6 py-3.5 text-white hover:bg-[rgba(255,255,255,0.1)]">
                Phòng giám sát
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
