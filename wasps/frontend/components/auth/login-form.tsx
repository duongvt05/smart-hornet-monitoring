"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";

const inputCls =
  "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-[15px] focus:border-[#E8A317] focus:outline-none focus:ring-2 focus:ring-[#E8A317]/25";

export default function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Nhập tên đăng nhập và mật khẩu.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(username.trim(), password);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Sai tên đăng nhập hoặc mật khẩu.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div>
        <h1 className="text-3xl">Đăng nhập</h1>
        <p className="mt-1.5 text-muted-foreground">Vào trang quản trị trạm canh.</p>
      </div>

      <label className="block">
        <span className="text-sm font-medium">Tên đăng nhập</span>
        <input
          className={`${inputCls} mt-1.5`}
          value={username}
          autoComplete="username"
          autoFocus
          onChange={(e) => {
            setUsername(e.target.value);
            setError(null);
          }}
        />
      </label>

      <label className="block">
        <span className="text-sm font-medium">Mật khẩu</span>
        <div className="relative mt-1.5">
          <input
            type={showPass ? "text" : "password"}
            className={`${inputCls} pr-10`}
            value={password}
            autoComplete="current-password"
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
          />
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            aria-label={showPass ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </label>

      {error && <p className="text-sm text-[#B42318]">{error}</p>}

      <button type="submit" disabled={loading} className="btn-primary w-full py-3">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {loading ? "Đang đăng nhập…" : "Đăng nhập"}
      </button>

      <p className="text-sm text-muted-foreground">
        Chưa có tài khoản? Quản trị viên tạo tài khoản cho bạn trong mục Tài khoản.
      </p>
    </form>
  );
}
