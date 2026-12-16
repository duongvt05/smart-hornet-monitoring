"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUp } from "lucide-react";
import SiteHeader from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";
import { LevelBadge } from "@/components/site/ui";
import { Reveal } from "@/components/site/motion";
import { LEVELS, SPECIES, fetchHistory, speciesOf } from "@/lib/hornet";
import { SPECIES_ARTICLES } from "@/lib/species-articles";
import { cn } from "@/lib/utils";

const ALERT_TEXT: Record<string, string> = {
  danger: "Trạm lưu ảnh và gửi cảnh báo nguy hiểm ngay.",
  watch: "Trạm lưu ảnh và gửi cảnh báo ở mức cần theo dõi.",
  low: "Trạm chỉ ghi vào nhật ký, không gửi cảnh báo.",
  good: "Trạm chỉ ghi nhận, không bao giờ cảnh báo.",
};

export default function SpeciesPage() {
  const [active, setActive] = useState(SPECIES[0].key);
  const [counts, setCounts] = useState<Map<string, number> | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    fetchHistory(1000)
      .then((list) => {
        const m = new Map<string, number>();
        list.forEach((e) => {
          const k = speciesOf(e.dominantSpecies).key;
          m.set(k, (m.get(k) || 0) + 1);
        });
        setCounts(m);
      })
      .catch(() => setCounts(null));
  }, []);

  // Mục lục: đánh dấu loài đang đọc
  useEffect(() => {
    const els = SPECIES.map((s) => document.getElementById(s.key)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -60% 0px" }
    );
    els.forEach((el) => io.observe(el));
    const onScroll = () => {
      const h = document.documentElement;
      setProgress(Math.min(1, h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      {/* Thanh tiến độ đọc */}
      <div className="fixed inset-x-0 top-16 z-40 h-[3px] bg-transparent">
        <div className="h-full origin-left bg-[#E8A317]" style={{ transform: `scaleX(${progress})` }} />
      </div>

      {/* ─── Mở đầu ─── */}
      <header className="border-b border-border">
        <div className="container-site max-w-4xl py-16 text-center lg:py-24">
          <p className="eyebrow hero-in">Cẩm nang</p>
          <h1 className="hero-in mt-4 text-4xl leading-[1.08] sm:text-6xl" style={{ ["--d" as string]: "100ms" }}>
            Bảy loài ong ở cửa tổ
          </h1>
          <p className="hero-in mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl" style={{ ["--d" as string]: "220ms" }}>
            Ba loài nguy hiểm cần xử lý ngay, một loài cần để mắt, một loài cướp mật ở đàn yếu, và hai loài có lợi mà hệ thống
            phải nhận đúng để không báo động nhầm. Bài viết này giúp bạn nhận ra từng loài bằng mắt, hiểu vì sao chúng đáng lo và
            biết nên làm gì khi trạm báo.
          </p>
          <div className="hero-in mt-8 flex flex-wrap justify-center gap-2" style={{ ["--d" as string]: "340ms" }}>
            {(["danger", "watch", "low", "good"] as const).map((l) => (
              <span key={l} className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: LEVELS[l].color }} />
                {LEVELS[l].label}: {SPECIES.filter((s) => s.level === l).length} loài
              </span>
            ))}
          </div>
        </div>
      </header>

      <div className="container-site grid grid-cols-1 gap-12 py-14 [&>*]:min-w-0 lg:grid-cols-[220px_minmax(0,1fr)] lg:py-20 xl:grid-cols-[240px_minmax(0,1fr)_200px]">
        {/* ─── Mục lục ─── */}
        <nav className="hidden lg:block" aria-label="Mục lục">
          <div className="sticky top-28">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Trong bài này</p>
            <ol className="mt-4 space-y-1 border-l border-border">
              {SPECIES.map((sp, i) => (
                <li key={sp.key}>
                  <a
                    href={`#${sp.key}`}
                    className={cn(
                      "-ml-px flex items-center gap-2.5 border-l-2 py-1.5 pl-4 text-sm transition-colors",
                      active === sp.key ? "border-[#E8A317] font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span className="w-5 tabular-nums text-xs text-muted-foreground">0{i + 1}</span>
                    {sp.name}
                  </a>
                </li>
              ))}
              <li>
                <a href="#so-sanh" className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-sm text-muted-foreground hover:text-foreground">
                  <span className="mr-2.5 inline-block w-5" />
                  So sánh nhanh
                </a>
              </li>
            </ol>
          </div>
        </nav>

        {/* ─── Bài viết ─── */}
        <article className="mx-auto w-full max-w-[720px]">
          {SPECIES.map((sp, i) => {
            const a = SPECIES_ARTICLES[sp.key];
            const seen = counts?.get(sp.key) || 0;
            return (
              <section key={sp.key} id={sp.key} className="scroll-mt-24 border-b border-border pb-16 pt-4 [&:not(:first-child)]:pt-16 last:border-0">
                <Reveal>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="font-semibold tabular-nums text-[#8A5A00]">0{i + 1}</span>
                    <span className="h-px w-8 bg-border" />
                    <LevelBadge level={sp.level} />
                  </div>
                  <h2 className="mt-4 text-3xl leading-tight sm:text-[40px]">{sp.name}</h2>
                  <p className="mt-2 text-lg text-muted-foreground">
                    <span className="italic">{sp.scientific}</span> · {a.english}
                  </p>
                </Reveal>

                <Reveal as="figure" from="zoom" className="mt-8">
                  <div className="overflow-hidden rounded-2xl bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sp.image}
                      alt={`${sp.name} (${sp.scientific})`}
                      className="aspect-[16/10] w-full object-cover transition-transform duration-[1200ms] hover:scale-[1.04]"
                      loading={i === 0 ? "eager" : "lazy"}
                    />
                  </div>
                  <figcaption className="mt-2.5 text-sm text-muted-foreground">
                    {sp.name}. {sp.look}
                  </figcaption>
                </Reveal>

                <Reveal as="p" className="mt-8 text-xl leading-relaxed text-foreground first-letter:float-left first-letter:mr-2 first-letter:text-[56px] first-letter:font-semibold first-letter:leading-[0.9] first-letter:text-[#8A5A00]">
                  {a.lead}
                </Reveal>

                <Reveal as="dl" className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border">
                  {a.facts.map((f) => (
                    <div key={f.label} className="bg-background px-4 py-3.5">
                      <dt className="text-xs text-muted-foreground">{f.label}</dt>
                      <dd className="mt-0.5 text-[15px] font-medium">{f.value}</dd>
                    </div>
                  ))}
                </Reveal>

                <Prose title="Nhận dạng" paragraphs={a.identify} />
                <Prose title="Tập tính" paragraphs={a.behavior} />
                <Prose title={a.impactTitle} paragraphs={a.impact} />

                <Reveal className="mt-10">
                  <h3 className="text-xl">Khi trạm phát hiện loài này</h3>
                  <p className="mt-2 text-muted-foreground">{ALERT_TEXT[sp.level]}</p>
                  <ol className="mt-4 space-y-3">
                    {a.actions.map((t, n) => (
                      <li key={n} className="flex gap-4 text-[17px] leading-relaxed">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FDF3DC] text-sm font-semibold text-[#8A5A00]">
                          {n + 1}
                        </span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ol>
                </Reveal>

                <Reveal as="aside" className="mt-10 rounded-2xl bg-secondary p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Mô hình nhận ra loài này thế nào</p>
                  <div className="mt-4 flex items-end gap-4">
                    <p className="text-4xl font-semibold tabular-nums">{Math.round(a.model.recall * 100)}%</p>
                    <p className="pb-1 text-sm text-muted-foreground">ảnh kiểm tra được nhận đúng loài</p>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E6E4DF]">
                    <div className="h-full rounded-full bg-[#1B1A17]" style={{ width: `${a.model.recall * 100}%` }} />
                  </div>
                  {a.model.confusedWith && (
                    <p className="mt-4 text-sm">
                      <span className="font-medium">Hay nhầm nhất với:</span> {a.model.confusedWith}
                    </p>
                  )}
                  <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{a.model.note}</p>
                  {counts && (
                    <p className="mt-4 border-t border-[#E6E4DF] pt-4 text-sm text-muted-foreground">
                      {seen ? (
                        <>
                          Các trạm đã ghi nhận loài này <span className="font-medium text-foreground">{seen} lần</span>.{" "}
                          <Link href={`/analytics?species=${sp.key}`} className="link-underline text-foreground">
                            Xem phân tích
                          </Link>
                        </>
                      ) : (
                        "Các trạm chưa ghi nhận loài này."
                      )}
                    </p>
                  )}
                </Reveal>
              </section>
            );
          })}

          {/* ─── So sánh ─── */}
          <section id="so-sanh" className="scroll-mt-24 pt-16">
            <Reveal>
              <h2 className="text-3xl">So sánh nhanh</h2>
              <p className="mt-3 text-lg text-muted-foreground">Ba câu hỏi để phân biệt khi thấy một con ong lạ ở cửa tổ: to cỡ nào, ngực màu gì, bụng có dấu hiệu gì.</p>
            </Reveal>
            <Reveal className="mt-8 overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-secondary text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Loài</th>
                    <th className="px-4 py-3 font-medium">Kích thước</th>
                    <th className="px-4 py-3 font-medium">Dấu hiệu nhận ra</th>
                    <th className="px-4 py-3 font-medium">Mức độ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {SPECIES.map((sp) => (
                    <tr key={sp.key} className="align-top">
                      <td className="px-4 py-3.5">
                        <a href={`#${sp.key}`} className="font-medium hover:underline">
                          {sp.name}
                        </a>
                        <p className="text-xs italic text-muted-foreground">{sp.scientific}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">{sp.size}</td>
                      <td className="px-4 py-3.5 text-muted-foreground">{sp.look}</td>
                      <td className="px-4 py-3.5">
                        <LevelBadge level={sp.level} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Reveal>
            <p className="mt-6 text-sm text-muted-foreground">
              Tỉ lệ nhận đúng lấy từ 135 ảnh kiểm tra mà mô hình chưa từng thấy khi huấn luyện. Xem cách mô hình được làm trong{" "}
              <Link href="/about" className="link-underline text-foreground">
                trang Giới thiệu
              </Link>
              .
            </p>
          </section>
        </article>

        {/* Cột phải trống trên màn hình rất rộng để cột chữ nằm giữa */}
        <div className="hidden xl:block">
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={cn(
              "sticky top-[calc(100vh-6rem)] inline-flex items-center gap-2 text-sm text-muted-foreground transition-opacity hover:text-foreground",
              progress > 0.08 ? "opacity-100" : "pointer-events-none opacity-0"
            )}
          >
            <ArrowUp className="h-4 w-4" /> Lên đầu trang
          </a>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
}

function Prose({ title, paragraphs }: { title: string; paragraphs: string[] }) {
  return (
    <Reveal className="mt-10">
      <h3 className="text-xl">{title}</h3>
      {paragraphs.map((p, i) => (
        <p key={i} className="mt-3 text-[17px] leading-[1.75] text-[#3D3B37]">
          {p}
        </p>
      ))}
    </Reveal>
  );
}
