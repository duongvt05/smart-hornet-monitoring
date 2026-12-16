"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/hooks/use-toast";
import { API_BASE, API_V1, getAuthHeaders } from "@/lib/api-config";
import { Btn, EmptyState, Field, Modal, PageHeader, Panel, inputClass } from "@/components/admin/admin-ui";

interface UserRow {
  id: number;
  username: string;
  full_name: string;
  role: "admin" | "worker" | string;
  created_at: string;
}

const EMPTY_USER = { full_name: "", username: "", password: "", role: "worker" };

export default function UsersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin";

  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_USER);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<UserRow | null>(null);

  const [pw, setPw] = useState({ old_password: "", new_password: "", confirm: "" });
  const [pwSaving, setPwSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_V1}/users/profiles`, { headers: getAuthHeaders(), cache: "no-store" });
      if (res.ok) setUsers(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const addUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.username.trim().length < 3 || form.password.length < 6 || !form.full_name.trim()) {
      toast({
        title: "Thông tin chưa hợp lệ",
        description: "Cần họ tên, tên đăng nhập từ 3 ký tự và mật khẩu từ 6 ký tự.",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_V1}/users/profile`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...form, username: form.username.trim(), full_name: form.full_name.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      toast({ title: `Đã tạo tài khoản ${form.username}` });
      setAddOpen(false);
      setForm(EMPTY_USER);
      load();
    } catch (err: any) {
      toast({ title: "Không tạo được tài khoản", description: err?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const removeUser = async () => {
    if (!removing) return;
    try {
      const res = await fetch(`${API_V1}/users/profile/${encodeURIComponent(removing.username)}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      toast({ title: `Đã khoá tài khoản ${removing.username}` });
      setRemoving(null);
      load();
    } catch (err: any) {
      toast({ title: "Không khoá được", description: err?.message, variant: "destructive" });
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.new_password.length < 6) {
      toast({ title: "Mật khẩu mới phải từ 6 ký tự", variant: "destructive" });
      return;
    }
    if (pw.new_password !== pw.confirm) {
      toast({ title: "Mật khẩu nhập lại không khớp", variant: "destructive" });
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ old_password: pw.old_password, new_password: pw.new_password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.msg || `HTTP ${res.status}`);
      toast({ title: "Đã đổi mật khẩu" });
      setPw({ old_password: "", new_password: "", confirm: "" });
    } catch (err: any) {
      toast({ title: "Không đổi được mật khẩu", description: err?.message, variant: "destructive" });
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Tài khoản"
        description="Những người được đăng nhập vào trang quản trị."
        actions={
          isAdmin && (
            <Btn variant="primary" onClick={() => setAddOpen(true)}>
              Thêm người dùng
            </Btn>
          )
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title={`Người dùng (${users.length})`} bodyClassName="px-5 py-0">
          {loading ? (
            <p className="py-6 text-sm text-muted-foreground">Đang tải…</p>
          ) : users.length === 0 ? (
            <EmptyState title="Chưa có người dùng" />
          ) : (
            <ul className="divide-y divide-border">
              {users.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FDF3DC] text-sm font-semibold text-[#8A5A00]">
                      {(u.full_name || u.username).trim().split(" ").slice(-1)[0]?.[0]?.toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {u.full_name}
                        {u.username === user?.username && (
                          <span className="font-normal text-muted-foreground"> (bạn)</span>
                        )}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {u.username} · {u.role === "admin" ? "Quản trị viên" : "Người vận hành"}
                        {u.created_at ? ` · tạo ${new Date(u.created_at).toLocaleDateString("vi-VN")}` : ""}
                      </p>
                    </div>
                  </div>
                  {isAdmin && u.username !== "admin" && u.username !== user?.username && (
                    <Btn variant="ghost" className="text-[#B42318]" onClick={() => setRemoving(u)}>
                      Khoá
                    </Btn>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Đổi mật khẩu của bạn">
            <form onSubmit={changePassword} className="space-y-4">
              <Field label="Mật khẩu hiện tại">
                <input
                  type="password"
                  autoComplete="current-password"
                  className={inputClass}
                  value={pw.old_password}
                  onChange={(e) => setPw({ ...pw, old_password: e.target.value })}
                />
              </Field>
              <Field label="Mật khẩu mới" hint="Ít nhất 6 ký tự">
                <input
                  type="password"
                  autoComplete="new-password"
                  className={inputClass}
                  value={pw.new_password}
                  onChange={(e) => setPw({ ...pw, new_password: e.target.value })}
                />
              </Field>
              <Field label="Nhập lại mật khẩu mới">
                <input
                  type="password"
                  autoComplete="new-password"
                  className={inputClass}
                  value={pw.confirm}
                  onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                />
              </Field>
              <Btn type="submit" variant="primary" disabled={pwSaving} className="w-full">
                {pwSaving ? "Đang lưu…" : "Đổi mật khẩu"}
              </Btn>
            </form>
        </Panel>
      </div>

      <Modal open={addOpen} title="Thêm người dùng" onClose={() => setAddOpen(false)}>
        <form onSubmit={addUser} className="space-y-4">
          <Field label="Họ và tên">
            <input
              className={inputClass}
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              autoFocus
            />
          </Field>
          <Field label="Tên đăng nhập" hint="Ít nhất 3 ký tự, không dấu">
            <input
              className={inputClass}
              value={form.username}
              autoComplete="off"
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </Field>
          <Field label="Mật khẩu" hint="Ít nhất 6 ký tự">
            <input
              type="password"
              autoComplete="new-password"
              className={inputClass}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </Field>
          <Field label="Vai trò">
            <select className={inputClass} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="worker">Người vận hành — xem và quản lý trạm</option>
              <option value="admin">Quản trị viên — thêm cả nạp mô hình, xoá nhật ký</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Btn type="button" onClick={() => setAddOpen(false)}>
              Huỷ
            </Btn>
            <Btn type="submit" variant="primary" disabled={saving}>
              {saving ? "Đang tạo…" : "Tạo tài khoản"}
            </Btn>
          </div>
        </form>
      </Modal>

      <Modal open={!!removing} title="Khoá tài khoản này?" onClose={() => setRemoving(null)}>
        <p className="text-sm">
          <strong>{removing?.full_name}</strong> ({removing?.username}) sẽ không đăng nhập được nữa.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn onClick={() => setRemoving(null)}>Huỷ</Btn>
          <Btn variant="danger" onClick={removeUser}>
            Khoá tài khoản
          </Btn>
        </div>
      </Modal>
    </div>
  );
}
