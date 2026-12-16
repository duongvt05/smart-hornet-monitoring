"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/hooks/use-toast";
import { API_V1, getAuthHeaders } from "@/lib/api-config";
import { NotifyConfig, fetchNotifyConfig, formatDateTime, timeAgo } from "@/lib/hornet";
import { playAlertSound, setLocalPrefs, useNotifications } from "@/lib/hooks/use-notifications";
import { Btn, Field, Notice, PageHeader, Panel, Switch, inputClass } from "@/components/admin/admin-ui";
import { cn } from "@/lib/utils";

const COOLDOWNS = [
  { v: 15, l: "15 giây" },
  { v: 30, l: "30 giây" },
  { v: 60, l: "1 phút" },
  { v: 300, l: "5 phút" },
  { v: 900, l: "15 phút" },
];

type Permission = "default" | "granted" | "denied" | "unsupported";

export default function NotificationsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const { toast } = useToast();
  const { notifications, unread, liveStatus, prefs, markAllAsRead } = useNotifications();

  const [cfg, setCfg] = useState<NotifyConfig | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [chatId, setChatId] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [minSeverity, setMinSeverity] = useState<"warning" | "critical">("warning");
  const [cooldown, setCooldown] = useState(30);
  const [saving, setSaving] = useState<"telegram" | "rules" | null>(null);
  const [testing, setTesting] = useState(false);
  const [permission, setPermission] = useState<Permission>("default");
  const [showGuide, setShowGuide] = useState(false);

  const apply = (c: NotifyConfig) => {
    setCfg(c);
    setChatId(c.telegramChatId || "");
    setEnabled(c.telegramEnabled);
    setMinSeverity(c.minSeverity);
    setCooldown(c.cooldownSeconds);
    setToken("");
  };

  const load = useCallback(async () => {
    try {
      apply(await fetchNotifyConfig());
      setLoadError(null);
    } catch (err: any) {
      setLoadError(err?.message || "Không tải được cài đặt.");
    }
  }, []);

  useEffect(() => {
    load();
    if (typeof window === "undefined" || !("Notification" in window)) setPermission("unsupported");
    else setPermission(window.Notification.permission as Permission);
  }, [load]);

  const save = async (part: "telegram" | "rules") => {
    setSaving(part);
    try {
      const body =
        part === "telegram"
          ? { telegramEnabled: enabled, telegramChatId: chatId, ...(token.trim() ? { telegramToken: token.trim() } : {}) }
          : { minSeverity, cooldownSeconds: cooldown };
      const res = await fetch(`${API_V1}/notify/config`, { method: "PUT", headers: getAuthHeaders(), body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.msg || `HTTP ${res.status}`);
      apply(data);
      toast({ title: "Đã lưu" });
    } catch (err: any) {
      toast({ title: "Không lưu được", description: err?.message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const sendTest = async () => {
    setTesting(true);
    try {
      const res = await fetch(`${API_V1}/notify/test`, { method: "POST", headers: getAuthHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      toast({ title: "Đã gửi tin thử", description: "Mở Telegram để kiểm tra." });
    } catch (err: any) {
      toast({ title: "Gửi thử không thành công", description: err?.message, variant: "destructive" });
    } finally {
      setTesting(false);
      load();
    }
  };

  const toggleDesktop = async (on: boolean) => {
    if (!on) return setLocalPrefs({ desktop: false });
    if (permission === "unsupported") return;
    let p = window.Notification.permission as Permission;
    if (p === "default") p = (await window.Notification.requestPermission()) as Permission;
    setPermission(p);
    setLocalPrefs({ desktop: p === "granted" });
    if (p === "denied") {
      toast({ title: "Trình duyệt đang chặn thông báo", description: "Cho phép thông báo cho trang này trong cài đặt của trình duyệt.", variant: "destructive" });
    }
  };

  const testDesktop = () => {
    if (permission !== "granted") return;
    new window.Notification("Nguy hiểm: Ong bắp cày chân vàng", { body: "Đây là thông báo thử từ HornetAI.", tag: "hornet-test" });
    if (prefs.sound) playAlertSound();
  };

  const telegramReady = !!cfg?.hasTelegramToken && !!cfg?.telegramChatId;
  const telegramActive = telegramReady && cfg?.telegramEnabled;
  const levelText = minSeverity === "critical" ? "loài nguy hiểm" : "loài nguy hiểm hoặc cần theo dõi";
  const cooldownText = COOLDOWNS.find((c) => c.v === cfg?.cooldownSeconds)?.l || `${cfg?.cooldownSeconds ?? 30} giây`;

  return (
    <div>
      <PageHeader title="Thông báo" description="Cảnh báo ong bắp cày được gửi đi đâu, khi nào và tới ai." />

      {loadError && (
        <div className="mb-6">
          <Notice tone="danger">{loadError}</Notice>
        </div>
      )}

      {/* ─── Đường đi của một cảnh báo ─── */}
      <Panel title="Đường đi của một cảnh báo" description="Mọi bước đều chạy trên máy chủ, kể cả khi không ai mở trang web.">
        <ol className="grid gap-3 md:grid-cols-4">
          {[
            { t: "Camera thấy ong", d: "Máy chủ nhận diện từng khung hình của các trạm, hoặc ảnh Raspberry Pi gửi về." },
            {
              t: "Kiểm tra điều kiện",
              d: `Chỉ báo khi thấy ${cfg ? levelText : "…"}, và trạm đó đã không báo trong ${cfg ? cooldownText : "…"}.`,
            },
            { t: "Lưu vào nhật ký", d: "Ảnh có khung nhận diện được lưu lại để xem trong Nhật ký phát hiện." },
            { t: "Gửi đi", d: null },
          ].map((s, i) => (
            <li key={s.t} className="relative rounded-lg bg-secondary p-4">
              <span className="text-xs font-medium text-muted-foreground">Bước {i + 1}</span>
              <p className="mt-1 font-medium">{s.t}</p>
              {s.d ? (
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-sm">
                  <li className="flex items-center gap-2">
                    <span className={cn("h-2 w-2 rounded-full", liveStatus === "open" ? "bg-[#18794E]" : "bg-[#B54708]")} />
                    Trang quản trị đang mở
                    {cfg && <span className="text-muted-foreground">({cfg.liveListeners} kết nối)</span>}
                  </li>
                  <li className="flex items-center gap-2">
                    <span className={cn("h-2 w-2 rounded-full", telegramActive ? "bg-[#18794E]" : "bg-[#9C9890]")} />
                    Telegram {telegramActive ? "" : <span className="text-muted-foreground">(chưa bật)</span>}
                  </li>
                </ul>
              )}
            </li>
          ))}
        </ol>
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* ─── Telegram ─── */}
        <Panel
          title="Gửi về điện thoại qua Telegram"
          description="Tin nhắn kèm ảnh có khung nhận diện, tên loài, trạm và việc nên làm."
          action={
            cfg && (
              <span
                className="whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium"
                style={telegramActive ? { color: "#18794E", backgroundColor: "#EAF6EF" } : { color: "#5D5A54", backgroundColor: "#F2F1EE" }}
              >
                {telegramActive ? "Đang gửi" : telegramReady ? "Đang tắt" : "Chưa cài"}
              </span>
            )
          }
        >
          {!isAdmin && (
            <div className="mb-4">
              <Notice>Chỉ quản trị viên được đổi cài đặt này.</Notice>
            </div>
          )}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium">Gửi cảnh báo qua Telegram</p>
                <p className="text-xs text-muted-foreground">Tắt tạm thời mà không phải xoá mã bot.</p>
              </div>
              <Switch checked={enabled} onChange={setEnabled} label="Gửi cảnh báo qua Telegram" disabled={!isAdmin} />
            </div>
            <Field
              label="Mã bot"
              hint={
                cfg?.tokenSource === "env"
                  ? "Đang dùng mã trong tệp .env của máy chủ. Nhập mã ở đây để thay."
                  : cfg?.hasTelegramToken
                    ? `Đã lưu mã kết thúc bằng ${cfg.telegramTokenMasked.slice(-4)}. Để trống nếu không đổi.`
                    : "Mã do @BotFather cấp, dạng 123456789:AA…"
              }
            >
              <input
                type="password"
                autoComplete="off"
                className={inputClass}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder={cfg?.hasTelegramToken ? cfg.telegramTokenMasked : "123456789:AAH…"}
                disabled={!isAdmin}
              />
            </Field>
            <Field label="Mã cuộc trò chuyện (chat id)" hint="Người hoặc nhóm nhận tin. Mã nhóm bắt đầu bằng dấu trừ.">
              <input className={inputClass} value={chatId} onChange={(e) => setChatId(e.target.value)} placeholder="-1001234567890" disabled={!isAdmin} />
            </Field>
            <div className="flex flex-wrap gap-2 pt-1">
              <Btn variant="primary" onClick={() => save("telegram")} disabled={!isAdmin || saving === "telegram"}>
                {saving === "telegram" ? "Đang lưu…" : "Lưu"}
              </Btn>
              <Btn onClick={sendTest} disabled={testing || !telegramReady}>
                {testing ? "Đang gửi…" : "Gửi tin thử"}
              </Btn>
            </div>

            {cfg?.lastTelegram?.at && (
              <Notice tone={cfg.lastTelegram.ok ? "ok" : "danger"}>
                Lần gửi gần nhất {timeAgo(cfg.lastTelegram.at)}:{" "}
                {cfg.lastTelegram.ok ? "thành công." : `không thành công. ${cfg.lastTelegram.error || ""}`}
              </Notice>
            )}

            <div className="border-t border-border pt-4">
              <button onClick={() => setShowGuide((v) => !v)} className="text-sm font-medium hover:underline">
                {showGuide ? "Ẩn hướng dẫn" : "Cách lấy mã bot và mã cuộc trò chuyện"}
              </button>
              {showGuide && (
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
                  <li>
                    Trong Telegram, nhắn <span className="font-medium text-foreground">@BotFather</span> lệnh{" "}
                    <code className="rounded bg-secondary px-1">/newbot</code> và đặt tên. BotFather gửi lại mã bot.
                  </li>
                  <li>Nhắn một tin bất kỳ cho bot vừa tạo. Muốn cả nhóm nhận, thêm bot vào nhóm rồi nhắn trong nhóm.</li>
                  <li>
                    Mở <code className="rounded bg-secondary px-1">https://api.telegram.org/bot&lt;mã bot&gt;/getUpdates</code> trong
                    trình duyệt, tìm <code className="rounded bg-secondary px-1">&quot;chat&quot;:{"{"}&quot;id&quot;</code>. Số đó là mã
                    cuộc trò chuyện.
                  </li>
                  <li>Dán hai mã vào đây, bấm Lưu rồi Gửi tin thử.</li>
                </ol>
              )}
            </div>
          </div>
        </Panel>

        <div className="space-y-6">
          {/* ─── Điều kiện gửi ─── */}
          <Panel title="Khi nào thì gửi" description="Áp dụng cho cả trang quản trị và Telegram.">
            <fieldset disabled={!isAdmin} className="space-y-4">
              <div className="space-y-2">
                {[
                  { v: "critical" as const, t: "Chỉ loài nguy hiểm", d: "Ong bắp cày chân vàng, khổng lồ, vò vẽ dải vàng." },
                  { v: "warning" as const, t: "Cả loài cần theo dõi", d: "Thêm ong bắp cày châu Âu." },
                ].map((o) => (
                  <label
                    key={o.v}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-lg border p-3",
                      minSeverity === o.v ? "border-foreground" : "border-border hover:bg-secondary"
                    )}
                  >
                    <input type="radio" name="minSeverity" checked={minSeverity === o.v} onChange={() => setMinSeverity(o.v)} className="mt-1 accent-[#1B1A17]" />
                    <span>
                      <span className="block text-sm font-medium">{o.t}</span>
                      <span className="block text-xs text-muted-foreground">{o.d}</span>
                    </span>
                  </label>
                ))}
              </div>
              <Field label="Mỗi trạm báo tối đa một lần trong" hint="Ong bắp cày thường lượn lâu trước cửa tổ. Khoảng chờ giúp không bị gửi hàng chục tin cho cùng một con.">
                <select className={inputClass} value={cooldown} onChange={(e) => setCooldown(Number(e.target.value))}>
                  {COOLDOWNS.map((c) => (
                    <option key={c.v} value={c.v}>
                      {c.l}
                    </option>
                  ))}
                  {!COOLDOWNS.some((c) => c.v === cooldown) && <option value={cooldown}>{cooldown} giây</option>}
                </select>
              </Field>
              <Btn variant="primary" onClick={() => save("rules")} disabled={!isAdmin || saving === "rules"}>
                {saving === "rules" ? "Đang lưu…" : "Lưu điều kiện"}
              </Btn>
            </fieldset>
          </Panel>

          {/* ─── Trên máy này ─── */}
          <Panel title="Trên máy tính này" description="Chỉ hoạt động khi trang quản trị đang mở trong một tab.">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Thông báo của hệ điều hành</p>
                  <p className="text-xs text-muted-foreground">
                    {permission === "unsupported"
                      ? "Trình duyệt này không hỗ trợ."
                      : permission === "denied"
                        ? "Trình duyệt đang chặn. Cho phép trong cài đặt trang web."
                        : "Hiện ở góc màn hình kể cả khi bạn đang ở tab khác."}
                  </p>
                </div>
                <Switch
                  checked={prefs.desktop && permission === "granted"}
                  onChange={toggleDesktop}
                  label="Thông báo của hệ điều hành"
                  disabled={permission === "unsupported" || permission === "denied"}
                />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">Âm báo</p>
                  <p className="text-xs text-muted-foreground">Hai tiếng bíp ngắn khi có cảnh báo mới.</p>
                </div>
                <Switch checked={prefs.sound} onChange={(v) => setLocalPrefs({ sound: v })} label="Âm báo" />
              </div>
              <div className="flex flex-wrap gap-2">
                <Btn onClick={testDesktop} disabled={permission !== "granted"}>
                  Thử thông báo
                </Btn>
                <Btn onClick={playAlertSound}>Nghe thử âm báo</Btn>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      {/* ─── Đã nhận trên trình duyệt này ─── */}
      <Panel
        className="mt-6"
        title="Đã nhận trên trình duyệt này"
        description={unread ? `${unread} cảnh báo chưa xem` : "Không có cảnh báo chưa xem"}
        action={
          unread > 0 && (
            <Btn variant="ghost" onClick={markAllAsRead}>
              Đánh dấu đã xem
            </Btn>
          )
        }
        bodyClassName="p-0"
      >
        {notifications.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">
            Chưa nhận cảnh báo nào kể từ khi mở trang. Mở một trạm trong mục Camera vườn để thử.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {notifications.slice(0, 8).map((n) => (
              <li key={n.id}>
                <Link href={n.link || "/dashboard/detection-history"} className="flex items-center gap-4 px-5 py-3 hover:bg-secondary">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: n.read ? "transparent" : n.type === "alert" ? "#B42318" : "#B54708" }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate text-sm", !n.read && "font-medium")}>{n.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{n.message}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground" title={formatDateTime(n.timestamp)}>
                    {timeAgo(n.timestamp)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
