"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/hooks/use-toast";
import { uploadTrainedModel } from "@/lib/data/species";
import { ModelInfo, SPECIES, fetchModelInfo, formatDateTime, pct } from "@/lib/hornet";
import { Btn, Field, LevelBadge, Notice, PageHeader, Panel, inputClass } from "@/components/admin/admin-ui";

const METRICS: { key: keyof ModelInfo["metrics"]; label: string; note: string }[] = [
  { key: "mAP50", label: "mAP50", note: "Độ chính xác tổng thể khi khung đoán trùng ít nhất một nửa khung thật" },
  { key: "mAP50_95", label: "mAP50–95", note: "Như trên nhưng đòi hỏi khung khớp chặt hơn" },
  { key: "precision", label: "Precision", note: "Trong các lần mô hình báo, bao nhiêu phần trăm là đúng" },
  { key: "recall", label: "Recall", note: "Trong các con ong thật, mô hình tìm thấy bao nhiêu phần trăm" },
];

export default function AiModelPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin";

  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [weights, setWeights] = useState<File | null>(null);
  const [catalog, setCatalog] = useState<File | null>(null);
  const [metrics, setMetrics] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const load = useCallback(async () => {
    setInfo(await fetchModelInfo());
    setLoaded(true);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weights) return;
    setUploading(true);
    try {
      const res = await uploadTrainedModel(weights, catalog, metrics);
      toast({ title: "Đã nạp mô hình mới", description: `${res.classCount} loài đang được nhận diện.` });
      setWeights(null);
      setCatalog(null);
      setMetrics(null);
      setFormKey((k) => k + 1);
      load();
    } catch (err: any) {
      toast({ title: "Không nạp được mô hình", description: err?.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const fileName = info?.weightsPath?.split(/[\\/]/).pop() || "best.pt";
  const classNames = info ? Object.values(info.classes || {}) : [];

  return (
    <div>
      <PageHeader title="Mô hình nhận diện" description="Mô hình YOLOv8 mà mọi trạm đang dùng để nhận ra từng loài ong." />

      {loaded && !info && (
        <div className="mb-6">
          <Notice tone="danger">Không lấy được thông tin mô hình. Kiểm tra backend đang chạy.</Notice>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Panel title="Đang dùng">
            <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Tệp trọng số</dt>
                <dd className="mt-0.5 font-medium">{info ? fileName : "…"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Dung lượng</dt>
                <dd className="mt-0.5 font-medium tabular-nums">{info ? `${info.weightsSizeMb} MB` : "…"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Nạp lúc</dt>
                <dd className="mt-0.5 font-medium">{info ? formatDateTime(info.loadedAt) : "…"}</dd>
              </div>
            </dl>
          </Panel>

          <Panel title="Kết quả trên tập kiểm tra" description={info?.metrics?.epochs_trained ? `Sau ${info.metrics.epochs_trained} vòng huấn luyện` : undefined} bodyClassName="p-0">
            <ul className="divide-y divide-border">
              {METRICS.map((m) => {
                const v = info?.metrics?.[m.key] as number | undefined;
                return (
                  <li key={m.key} className="grid grid-cols-[1fr_auto] items-center gap-4 px-5 py-3.5">
                    <div>
                      <p className="text-sm font-medium">{m.label}</p>
                      <p className="text-xs text-muted-foreground">{m.note}</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                        <div className="h-full rounded-full bg-[#1B1A17]" style={{ width: `${(v || 0) * 100}%` }} />
                      </div>
                    </div>
                    <p className="w-20 text-right text-2xl font-semibold tabular-nums">{pct(v)}</p>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel title={`Các loài mô hình nhận ra (${info?.classCount ?? SPECIES.length})`} bodyClassName="p-0">
            <ul className="divide-y divide-border">
              {SPECIES.map((sp) => {
                const active = !info || classNames.some((c) => c.toLowerCase().includes(sp.scientific.split(" ")[1]?.toLowerCase().replace(".", "") || sp.key.toLowerCase()));
                return (
                  <li key={sp.key} className="flex items-center gap-4 px-5 py-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sp.image} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{sp.name}</p>
                      <p className="text-xs italic text-muted-foreground">{sp.scientific}</p>
                    </div>
                    {!active && <span className="text-xs text-muted-foreground">Không có trong mô hình</span>}
                    <LevelBadge level={sp.level} />
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Nạp mô hình mới" description="Sau khi huấn luyện lại, tải tệp best.pt lên. Mọi trạm dùng mô hình mới ngay, không cần khởi động lại máy chủ.">
            {!isAdmin ? (
              <Notice>Chỉ quản trị viên được nạp mô hình.</Notice>
            ) : (
              <form key={formKey} onSubmit={upload} className="space-y-4">
                <Field label="Tệp trọng số (.pt)">
                  <input type="file" accept=".pt" onChange={(e) => setWeights(e.target.files?.[0] || null)} className={inputClass} />
                </Field>
                <Field label="Danh mục loài" hint="Không bắt buộc. Tệp species_catalog.json nếu danh sách loài thay đổi.">
                  <input type="file" accept=".json" onChange={(e) => setCatalog(e.target.files?.[0] || null)} className={inputClass} />
                </Field>
                <Field label="Kết quả kiểm tra" hint="Không bắt buộc. Tệp model_metrics.json của lần huấn luyện.">
                  <input type="file" accept=".json" onChange={(e) => setMetrics(e.target.files?.[0] || null)} className={inputClass} />
                </Field>
                <Btn type="submit" variant="primary" disabled={uploading || !weights} className="w-full">
                  {uploading ? "Đang kiểm tra và nạp…" : "Nạp mô hình"}
                </Btn>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Máy chủ thử mô hình mới trước khi thay. Nếu tệp hỏng, mô hình cũ vẫn được giữ. Bản cũ được lưu dự phòng thành best_backup.pt.
                </p>
              </form>
            )}
          </Panel>

          {info?.colabNotebookUrl && (
            <Panel title="Huấn luyện lại">
              <p className="text-sm text-muted-foreground">
                Quy trình huấn luyện nằm trong thư mục train_hornet và chạy được trên{" "}
                <a href={info.colabNotebookUrl} target="_blank" rel="noreferrer" className="link-underline text-foreground">
                  Google Colab
                </a>
                .
              </p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
