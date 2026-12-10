import { useState, useEffect } from "react";
import { useLiveRefresh } from "./live";
import { api, tokenStore, API_URL } from "./api1";
import { AdminDepositDisputes } from "./CommerceScreens";
import { AdminExchangePanel } from "./ExchangeScreens";
import {
  AdminTransfersPanel,
  rentalOpsApi,
  type AdminStats,
  type AdminSetting,
} from "./RentalOps";
import {
  Routes,
  Route,
  NavLink,
  useNavigate,
  Navigate,
} from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
import {
  fmt,
  toDisplay,
  type User,
  type Item,
  type Rental,
  type KYCApplication,
  type Dispute,
  type RentalStatus,
  STATUS_LABELS,
} from "./data";

// ─── TYPES ────────────────────────────────────────────────────────────────────
interface Toast {
  id: number;
  message: string;
  type: "success" | "error" | "info" | "warning";
}

// ─── TINY ATOMS ───────────────────────────────────────────────────────────────
function Spinner({ sm }: { sm?: boolean }) {
  return (
    <div
      className={`border-2 border-current border-t-transparent rounded-full animate-spin inline-block ${sm ? "w-3.5 h-3.5" : "w-4 h-4"}`}
    />
  );
}

function Chip({ s }: { s: string }) {
  const m: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    pending_review: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
    inactive: "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
    verified: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    none: "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
    released: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    held: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    open: "bg-red-50 text-red-700 ring-1 ring-red-200",
    resolved: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    closed: "bg-slate-100 text-slate-500",
    escrow_held: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
    confirmed: "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
    item_received: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
    in_use: "bg-orange-50 text-orange-700 ring-1 ring-orange-200",
    returned: "bg-teal-50 text-teal-700 ring-1 ring-teal-200",
    deposit_refunded: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    cancelled: "bg-slate-100 text-slate-500",
    disputed: "bg-red-50 text-red-700 ring-1 ring-red-200",
  };
  const labels: Record<string, string> = {
    active: "Hoạt động",
    pending_review: "Chờ duyệt",
    rejected: "Từ chối",
    inactive: "Ẩn",
    verified: "Đã xác thực",
    pending: "Chờ duyệt",
    none: "Chưa xác thực",
    released: "Đã giải ngân",
    held: "Đang giữ",
    open: "Đang mở",
    resolved: "Đã xử lý",
    closed: "Đóng",
    ...Object.fromEntries(Object.entries(STATUS_LABELS)),
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide ${m[s] ?? "bg-slate-100 text-slate-500"}`}
    >
      {labels[s] ?? s}
    </span>
  );
}

function ToastBar({
  toasts,
  dismiss,
}: {
  toasts: Toast[];
  dismiss: (id: number) => void;
}) {
  return (
    <div className="fixed top-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl text-sm pointer-events-auto border ${t.type === "success" ? "bg-white border-emerald-200 text-emerald-800" : t.type === "error" ? "bg-white border-red-200 text-red-700" : t.type === "warning" ? "bg-white border-amber-200 text-amber-700" : "bg-white border-slate-200 text-slate-700"}`}
        >
          <span>
            {t.type === "success"
              ? "✓"
              : t.type === "error"
                ? "✕"
                : t.type === "warning"
                  ? "⚠"
                  : "ℹ"}
          </span>
          <span className="font-medium">{t.message}</span>
          <button
            onClick={() => dismiss(t.id)}
            className="ml-1 opacity-50 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

// ─── SIDEBAR NAV ──────────────────────────────────────────────────────────────
type BadgeKey = "kyc" | "products" | "disputes";
type Badges = Record<BadgeKey, number>;

const NAV_ITEMS: { to: string; label: string; icon: string; badgeKey?: BadgeKey }[] = [
  { to: "/admin/dashboard", label: "Tổng quan", icon: "▦" },
  {
    to: "/admin/kyc",
    label: "KYC",
    icon: "🪪",
    badgeKey: "kyc",
  },
  { to: "/admin/users", label: "Người dùng", icon: "👥" },
  {
    to: "/admin/products",
    label: "Sản phẩm",
    icon: "📦",
    badgeKey: "products",
  },
  { to: "/admin/transactions", label: "Giao dịch", icon: "💹" },
  { to: "/admin/transfers", label: "Chuyển tiền", icon: "💸" },
  {
    to: "/admin/disputes",
    label: "Tranh chấp",
    icon: "⚖",
    badgeKey: "disputes",
  },
  { to: "/admin/settings", label: "Cài đặt", icon: "⚙" },
];

function Sidebar({
  admin,
  onLogout,
  collapsed,
  onToggle,
  badges,
}: {
  admin: User;
  onLogout: () => void;
  collapsed: boolean;
  onToggle: () => void;
  badges: Badges;
}) {
  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-30 flex flex-col bg-[#092B32] transition-all duration-300 ${collapsed ? "w-16" : "w-56"}`}
    >
      {/* Logo */}
      <div
        className={`flex items-center gap-3 px-4 py-5 border-b border-white/10 ${collapsed ? "justify-center" : ""}`}
      >
        <span className="text-[#FF5428] text-xl font-bold shrink-0">M</span>
        {!collapsed && (
          <div>
            <p className="text-white font-display font-extrabold text-sm leading-none">
              MƯỢN.CHỢ
            </p>
            <p className="text-slate-400 text-[9px] font-mono tracking-widest uppercase mt-0.5">
              Admin Panel
            </p>
          </div>
        )}
        <button
          onClick={onToggle}
          className={`ml-auto text-slate-600 hover:text-white transition-colors text-xs ${collapsed ? "hidden" : ""}`}
        >
          ◀
        </button>
      </div>
      {collapsed && (
        <button
          onClick={onToggle}
          className="py-2 text-slate-600 hover:text-white transition-colors text-xs text-center"
        >
          ▶
        </button>
      )}

      {/* Nav */}
      <nav className="flex-1 py-4 overflow-y-auto">
        {NAV_ITEMS.map((nav) => ({
          ...nav,
          badge: nav.badgeKey ? badges[nav.badgeKey] : undefined,
        })).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 mx-2 rounded-xl text-sm transition-all relative ${isActive ? "bg-[#FF5428] text-white font-medium shadow-lg shadow-[#FF5428]/20" : "text-slate-400 hover:text-white hover:bg-white/5"}`
            }
          >
            <span className="text-base shrink-0">{item.icon}</span>
            {!collapsed && <span className="truncate">{item.label}</span>}
            {!collapsed && item.badge != null && item.badge > 0 && (
              <span className="ml-auto bg-[#FF5428] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                {item.badge}
              </span>
            )}
            {collapsed && item.badge != null && item.badge > 0 && (
              <span className="absolute top-1 right-1 w-3 h-3 bg-[#FF5428] rounded-full" />
            )}
          </NavLink>
        ))}
      </nav>

      {/* Admin profile */}
      <div
        className={`border-t border-white/10 p-3 flex items-center gap-3 ${collapsed ? "justify-center" : ""}`}
      >
        <div className="w-8 h-8 rounded-full bg-[#FF5428]/20 flex items-center justify-center text-[#FF5428] font-bold text-sm shrink-0">
          {admin.avatar}
        </div>
        {!collapsed && (
          <div className="flex-1 min-w-0">
            <p className="text-white text-xs font-medium truncate">
              {admin.name}
            </p>
            <p className="text-slate-500 text-[10px] truncate">Super Admin</p>
          </div>
        )}
        {!collapsed && (
          <button
            onClick={onLogout}
            title="Đăng xuất"
            className="text-slate-600 hover:text-red-400 transition-colors text-xs"
          >
            ⏻
          </button>
        )}
      </div>
    </aside>
  );
}

// ─── TOP BAR ──────────────────────────────────────────────────────────────────
function TopBar({
  title,
  subtitle,
  collapsed,
}: {
  title: string;
  subtitle?: string;
  collapsed: boolean;
}) {
  const now = new Date().toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  // "ok": máy chủ báo UP · "warn": máy chủ có trả lời nhưng một thành phần (DB, email...) báo lỗi
  // "down": không gọi được máy chủ (mạng / backend tắt) · null: đang kiểm tra
  const [health, setHealth] = useState<"ok" | "warn" | "down" | null>(null);
  useEffect(() => {
    let alive = true;
    const check = () =>
      fetch(`${API_URL}/actuator/health`, { cache: "no-store" })
        .then(async (res) => {
          const body = await res.json().catch(() => null);
          if (alive) setHealth(res.ok && body?.status === "UP" ? "ok" : "warn");
        })
        .catch(() => alive && setHealth("down"));
    check();
    const t = setInterval(check, 60000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return (
    <header
      className={`sticky top-0 z-20 bg-white/80 backdrop-blur border-b border-slate-100 transition-all ${collapsed ? "ml-16" : "ml-56"}`}
    >
      <div className="px-8 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">{title}</h1>
          {subtitle && (
            <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span className="font-mono">{now}</span>
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${health === "down" ? "bg-red-500" : health === "warn" ? "bg-amber-400" : health === "ok" ? "bg-emerald-400 animate-pulse" : "bg-slate-300"}`}
            />
            <span
              className={`font-medium ${health === "down" ? "text-red-600" : health === "warn" ? "text-amber-600" : health === "ok" ? "text-emerald-600" : "text-slate-400"}`}
              title={health === "warn" ? "Máy chủ vẫn chạy nhưng /actuator/health không báo UP (thường do cấu hình email hoặc thiếu actuator)" : undefined}
            >
              {health === null
                ? "Đang kiểm tra hệ thống…"
                : health === "ok"
                  ? "Hệ thống ổn định"
                  : health === "warn"
                    ? "Máy chủ đang chạy · cần kiểm tra"
                    : "Mất kết nối máy chủ"}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

// ─── STAT CARD ────────────────────────────────────────────────────────────────
function StatCard({
  label,
  value,
  sub,
  color,
  icon,
  trend,
}: {
  label: string;
  value: string | number;
  sub?: string;
  color: string;
  icon: string;
  trend?: { dir: "up" | "down"; val: string };
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div
          className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl ${color}`}
        >
          {icon}
        </div>
        {trend && (
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${trend.dir === "up" ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"}`}
          >
            {trend.dir === "up" ? "↑" : "↓"} {trend.val}
          </span>
        )}
      </div>
      <p className="text-2xl font-bold text-[#0F172A] leading-none mb-1">
        {value}
      </p>
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
        {label}
      </p>
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  );
}

// ─── TABLE ────────────────────────────────────────────────────────────────────
function Table({
  headers,
  children,
  empty,
}: {
  headers: string[];
  children: React.ReactNode;
  empty?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100">
              {headers.map((h) => (
                <th
                  key={h}
                  className="text-left px-5 py-3.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">{children}</tbody>
        </table>
      </div>
      {!children && empty && (
        <div className="py-16 text-center text-slate-400 text-sm">{empty}</div>
      )}
    </div>
  );
}

function Tr({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <tr
      className={`hover:bg-slate-50 transition-colors ${onClick ? "cursor-pointer" : ""}`}
      onClick={onClick}
    >
      {children}
    </tr>
  );
}
function Td({
  children,
  mono,
  muted,
  bold,
}: {
  children: React.ReactNode;
  mono?: boolean;
  muted?: boolean;
  bold?: boolean;
}) {
  return (
    <td
      className={`px-5 py-3.5 text-sm whitespace-nowrap ${mono ? "font-mono" : ""} ${muted ? "text-slate-400" : "text-slate-700"} ${bold ? "font-semibold text-slate-900" : ""}`}
    >
      {children}
    </td>
  );
}

// ─── SECTION HEADER ───────────────────────────────────────────────────────────
function SH({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between mb-5">
      <div>
        <h2 className="text-base font-bold text-[#0F172A]">{title}</h2>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

// ─── MODAL ────────────────────────────────────────────────────────────────────
function Modal({
  open,
  onClose,
  children,
  title,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title: string;
  wide?: boolean;
}) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <div
        className="absolute inset-0 bg-[#0F172A]/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className={`relative bg-white rounded-2xl shadow-2xl w-full ${wide ? "max-w-2xl" : "max-w-lg"} max-h-[90vh] overflow-y-auto`}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <h3 className="font-bold text-[#0F172A] text-base">{title}</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            ✕
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
const ACTIVE_STATUSES = [
  "escrow_held",
  "confirmed",
  "item_received",
  "in_use",
  "returned",
  "disputed",
];

function trendOf(pct: number | null | undefined) {
  if (pct == null || !isFinite(pct)) return undefined;
  return {
    dir: (pct >= 0 ? "up" : "down") as "up" | "down",
    val: `${Math.abs(pct).toLocaleString("vi-VN")}%`,
  };
}

function Dashboard({
  rentals,
  users,
  items,
  kycApps,
  disputes,
  stats,
  statsError,
}: {
  rentals: Rental[];
  users: User[];
  items: Item[];
  kycApps: KYCApplication[];
  disputes: Dispute[];
  stats: AdminStats | null;
  statsError: string;
}) {
  const pendingKyc = kycApps.filter((k) => k.status === "pending").length;
  const openDisputes = disputes.filter((d) => d.status === "open").length;
  const pendingItems = items.filter((i) => i.status === "pending_review").length;
  const activeRentals = rentals.filter((r) =>
    ACTIVE_STATUSES.includes(r.status),
  ).length;
  const monthly = stats?.monthly ?? [];
  const members = users.filter((u) => u.role !== "admin");

  return (
    <div className="space-y-8">
      {/* Stats */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Doanh thu nền tảng"
          value={stats ? fmt(stats.revenue) : "…"}
          sub={
            stats
              ? `Phí dịch vụ · tháng này ${fmt(stats.revenueThisMonth)} · GMV ${fmt(stats.gmv)}`
              : statsError || "Đang tải…"
          }
          color="bg-[#FF5428]/10 text-[#FF5428]"
          icon="💰"
          trend={trendOf(stats?.revenueTrendPct)}
        />
        <StatCard
          label="Người dùng"
          value={members.length}
          sub={`${members.filter((u) => u.isOwner).length} cho thuê · ${members.filter((u) => !u.isOwner).length} thuê${stats ? ` · +${stats.newUsersThisMonth} tháng này` : ""}`}
          color="bg-blue-50 text-blue-600"
          icon="👥"
          trend={trendOf(stats?.userTrendPct)}
        />
        <StatCard
          label="Đang thuê"
          value={activeRentals}
          sub="Đơn đang diễn ra"
          color="bg-violet-50 text-violet-600"
          icon="📦"
        />
        <StatCard
          label="Cần xử lý"
          value={pendingKyc + openDisputes + pendingItems}
          sub={`${pendingKyc} KYC · ${pendingItems} sản phẩm · ${openDisputes} tranh chấp`}
          color="bg-red-50 text-red-500"
          icon="⚠"
        />
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <SH title="Doanh thu nền tảng" sub="Phí dịch vụ 6 tháng gần nhất (VNĐ)" />
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={monthly}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FF5428" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#FF5428" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: "#94A3B8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) =>
                  v >= 1000000
                    ? (v / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + "M"
                    : v >= 1000
                      ? Math.round(v / 1000) + "K"
                      : String(v)
                }
                tick={{ fontSize: 10, fill: "#94A3B8" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(v) => [fmt(Number(v)), "Doanh thu"]}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #F1F5F9",
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#FF5428"
                strokeWidth={2.5}
                fill="url(#revGrad)"
                dot={{ fill: "#FF5428", r: 3, strokeWidth: 0 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <SH title="Số đơn theo tháng" sub="Đơn đã thanh toán, không tính đơn hủy" />
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={monthly} barSize={28}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: "#94A3B8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#94A3B8" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #F1F5F9",
                  fontSize: 12,
                }}
              />
              <Bar
                dataKey="orders"
                fill="#7B9E87"
                radius={[6, 6, 0, 0]}
                name="Số đơn"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quick tasks */}
      <div>
        <SH title="Cần xử lý ngay" sub="Các hạng mục đang chờ phê duyệt" />
        <div className="grid md:grid-cols-3 gap-4">
          {[
            {
              label: "KYC chờ duyệt",
              count: pendingKyc,
              to: "/admin/kyc",
              color: "from-amber-500/10 to-amber-500/5 border-amber-200",
              dot: "bg-amber-400",
              action: "Duyệt KYC →",
            },
            {
              label: "Sản phẩm chờ duyệt",
              count: pendingItems,
              to: "/admin/products",
              color: "from-blue-500/10 to-blue-500/5 border-blue-200",
              dot: "bg-blue-400",
              action: "Xem sản phẩm →",
            },
            {
              label: "Tranh chấp đang mở",
              count: openDisputes,
              to: "/admin/disputes",
              color: "from-red-500/10 to-red-500/5 border-red-200",
              dot: "bg-red-400",
              action: "Xử lý ngay →",
            },
          ].map((q) => (
            <NavLink
              key={q.label}
              to={q.to}
              className={`rounded-2xl border bg-gradient-to-br p-5 flex flex-col gap-3 hover:shadow-md transition-all group ${q.color}`}
            >
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${q.dot}`} />
                <span className="text-sm font-semibold text-slate-700">
                  {q.label}
                </span>
              </div>
              <p className="text-3xl font-bold text-[#0F172A]">{q.count}</p>
              <p className="text-xs text-slate-500 group-hover:text-[#FF5428] transition-colors font-medium">
                {q.action}
              </p>
            </NavLink>
          ))}
        </div>
      </div>

      {/* Recent rentals */}
      <div>
        <SH title="Đơn thuê gần đây" sub={`${rentals.length} đơn tổng cộng`} />
        <Table
          headers={[
            "Mã đơn",
            "Sản phẩm",
            "Renter",
            "Owner",
            "Tổng",
            "Trạng thái",
            "Ngày tạo",
          ]}
        >
          {rentals.slice(0, 6).map((r) => (
            <Tr key={r.id}>
              <Td mono muted>
                #{r.id}
              </Td>
              <Td bold>
                {r.itemTitle.slice(0, 28)}
                {r.itemTitle.length > 28 ? "…" : ""}
              </Td>
              <Td>{r.renterName}</Td>
              <Td muted>{r.ownerName}</Td>
              <Td mono bold>
                {fmt(r.total)}
              </Td>
              <Td>
                <Chip s={r.status} />
              </Td>
              <Td muted>{toDisplay(r.createdAt)}</Td>
            </Tr>
          ))}
        </Table>
      </div>
    </div>
  );
}

// ─── KYC REVIEW ───────────────────────────────────────────────────────────────
function KYCReview({
  apps,
  onDecide,
  toast,
}: {
  apps: KYCApplication[];
  onDecide: (
    userId: number,
    status: "verified" | "rejected",
    reason?: string,
  ) => void;
  toast: (m: string, t?: "success" | "error" | "warning") => void;
}) {
  const [sel, setSel] = useState<KYCApplication | null>(null);
  const [reason, setReason] = useState("");
  const [rejectMode, setRejectMode] = useState(false);

  const pending = apps.filter((a) => a.status === "pending");
  const done = apps.filter((a) => a.status !== "pending");

  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-6">
      <div className="space-y-3">
        {pending.length > 0 && (
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1 mb-2">
              Chờ duyệt ({pending.length})
            </p>
            {pending.map((a) => (
              <button
                key={a.userId}
                onClick={() => {
                  setSel(a);
                  setRejectMode(false);
                  setReason("");
                }}
                className={`w-full text-left p-4 rounded-xl border transition-all flex items-center gap-3 mb-1.5 ${sel?.userId === a.userId ? "bg-[#FF5428] border-[#FF5428] shadow-lg shadow-[#FF5428]/20" : "bg-white border-slate-100 hover:border-slate-300"}`}
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${sel?.userId === a.userId ? "bg-white/20 text-white" : "bg-amber-50 text-amber-600"}`}
                >
                  {a.userName[0]}
                </div>
                <div className="min-w-0">
                  <p
                    className={`font-semibold text-sm truncate ${sel?.userId === a.userId ? "text-white" : "text-slate-800"}`}
                  >
                    {a.userName}
                  </p>
                  <p
                    className={`text-xs truncate ${sel?.userId === a.userId ? "text-white/70" : "text-slate-400"}`}
                  >
                    {a.userEmail}
                  </p>
                </div>
                <div
                  className={`ml-auto shrink-0 w-2 h-2 rounded-full ${sel?.userId === a.userId ? "bg-white" : "bg-amber-400"}`}
                />
              </button>
            ))}
          </div>
        )}
        {done.length > 0 && (
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1 mb-2">
              Đã xử lý ({done.length})
            </p>
            {done.map((a) => (
              <button
                key={a.userId}
                onClick={() => {
                  setSel(a);
                  setRejectMode(false);
                  setReason("");
                }}
                className={`w-full text-left p-4 rounded-xl border transition-all flex items-center gap-3 mb-1.5 ${sel?.userId === a.userId ? "bg-slate-800 border-slate-800" : "bg-white border-slate-100 hover:border-slate-300"}`}
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${a.status === "verified" ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-500"}`}
                >
                  {a.userName[0]}
                </div>
                <div className="min-w-0">
                  <p
                    className={`font-semibold text-sm truncate ${sel?.userId === a.userId ? "text-white" : "text-slate-800"}`}
                  >
                    {a.userName}
                  </p>
                  <Chip s={a.status} />
                </div>
              </button>
            ))}
          </div>
        )}
        {apps.length === 0 && (
          <div className="bg-white rounded-xl border border-slate-100 p-8 text-center text-sm text-slate-400">
            Không có hồ sơ
          </div>
        )}
      </div>

      {sel ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#FF5428]/10 flex items-center justify-center text-[#FF5428] text-lg font-bold">
                {sel.userName[0]}
              </div>
              <div>
                <p className="font-bold text-slate-900">{sel.userName}</p>
                <p className="text-sm text-slate-400">{sel.userEmail}</p>
              </div>
            </div>
            <Chip s={sel.status} />
          </div>
          <div className="grid grid-cols-2 gap-4 mb-6">
            {[
              {
                label: "CCCD Mặt trước",
                url:
                  sel.idFrontUrl ||
                  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&h=200&fit=crop&auto=format",
              },
              {
                label: "CCCD Mặt sau",
                url:
                  sel.idBackUrl ||
                  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&h=200&fit=crop&auto=format",
              },
            ].map((doc) => (
              <div key={doc.label}>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                  {doc.label}
                </p>
                <div className="aspect-[16/9] rounded-xl overflow-hidden bg-slate-50 border border-slate-100">
                  <img
                    src={doc.url}
                    alt={doc.label}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            ))}
            <div className="col-span-2">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                Ảnh chân dung cầm giấy tờ
              </p>
              <img
                src={
                  sel.selfieUrl ||
                  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&h=200&fit=crop&auto=format"
                }
                alt="Selfie"
                className="h-36 rounded-xl object-cover border border-slate-100"
              />
            </div>
          </div>
          <div className="text-xs text-slate-400 font-mono mb-5">
            Nộp: {toDisplay(sel.submittedAt)}
          </div>

          {sel.status === "pending" && !rejectMode && (
            <div className="flex gap-3">
              <button
                onClick={() => {
                  onDecide(sel.userId, "verified");
                  setSel(null);
                  toast("Đã duyệt KYC ✓", "success");
                }}
                className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-3 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2"
              >
                ✓ Duyệt KYC
              </button>
              <button
                onClick={() => setRejectMode(true)}
                className="flex-1 border border-red-200 text-red-600 hover:bg-red-50 py-3 rounded-xl font-semibold text-sm transition-colors"
              >
                ✕ Từ chối
              </button>
            </div>
          )}
          {rejectMode && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                Lý do từ chối:
              </p>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="VD: Ảnh CCCD bị mờ, không đọc được số..."
                className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#FF5428] resize-none"
              />
              <div className="flex gap-3">
                <button
                  onClick={() => setRejectMode(false)}
                  className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-xl text-sm hover:bg-slate-50 transition-colors"
                >
                  Hủy
                </button>
                <button
                  onClick={() => {
                    if (reason) {
                      onDecide(sel.userId, "rejected", reason);
                      setSel(null);
                      toast("Đã từ chối hồ sơ", "warning");
                    }
                  }}
                  disabled={!reason}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-40"
                >
                  Gửi từ chối
                </button>
              </div>
            </div>
          )}
          {sel.status === "rejected" && sel.rejectedReason && (
            <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-sm text-red-700">
              <p className="font-semibold mb-1">Lý do đã từ chối:</p>
              <p>{sel.rejectedReason}</p>
            </div>
          )}
          {sel.status === "verified" && (
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 text-sm text-emerald-700 font-medium text-center">
              ✓ Hồ sơ đã được duyệt
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 flex items-center justify-center h-64">
          <div className="text-center">
            <p className="text-3xl mb-2">🪪</p>
            <p className="text-slate-400 text-sm">Chọn hồ sơ để xem</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── USER MANAGEMENT ──────────────────────────────────────────────────────────
function UserMgmt({
  users,
  onToggleLock,
  toast,
}: {
  users: User[];
  onToggleLock: (id: number) => void;
  toast: (m: string, t?: "success" | "error" | "warning") => void;
}) {
  const [role, setRole] = useState("ALL");
  const [kyc, setKyc] = useState("ALL");
  const [search, setSearch] = useState("");
  const [locked, setLocked] = useState("ALL");

  const filtered = users
    .filter((u) => u.role !== "admin")
    .filter(
      (u) => role === "ALL" || (role === "owner" ? u.isOwner : !u.isOwner),
    )
    .filter((u) => kyc === "ALL" || u.kycStatus === kyc)
    .filter(
      (u) =>
        locked === "ALL" || (locked === "locked" ? u.isLocked : !u.isLocked),
    )
    .filter(
      (u) =>
        !search ||
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.includes(search),
    );

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
        <div className="flex flex-wrap gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Tìm tên / email..."
            className="border border-slate-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-[#FF5428] flex-1 min-w-[200px]"
          />
          {[
            {
              val: role,
              set: setRole,
              opts: [
                ["ALL", "Tất cả vai trò"],
                ["renter", "Người thuê"],
                ["owner", "Người cho thuê"],
              ],
            },
            {
              val: kyc,
              set: setKyc,
              opts: [
                ["ALL", "Tất cả KYC"],
                ["verified", "Đã xác thực"],
                ["pending", "Chờ duyệt"],
                ["rejected", "Bị từ chối"],
                ["none", "Chưa xác thực"],
              ],
            },
            {
              val: locked,
              set: setLocked,
              opts: [
                ["ALL", "Tất cả"],
                ["active", "Đang hoạt động"],
                ["locked", "Đã bị khóa"],
              ],
            },
          ].map((f, i) => (
            <select
              key={i}
              value={f.val}
              onChange={(e) => f.set(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-[#FF5428]"
            >
              {f.opts.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          ))}
        </div>
      </div>

      <Table
        headers={[
          "Người dùng",
          "Vai trò",
          "Thành phố",
          "Tham gia",
          "KYC",
          "Trạng thái",
          "Hành động",
        ]}
        empty="Không tìm thấy người dùng"
      >
        {filtered.map((u) => (
          <Tr key={u.id}>
            <Td>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[#FF5428]/10 flex items-center justify-center text-[#FF5428] text-xs font-bold shrink-0">
                  {u.avatar}
                </div>
                <div>
                  <p className="font-semibold text-slate-900 text-sm">
                    {u.name}
                  </p>
                  <p className="text-xs text-slate-400">{u.email}</p>
                </div>
              </div>
            </Td>
            <Td>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${u.isOwner ? "bg-violet-50 text-violet-700" : "bg-blue-50 text-blue-700"}`}
              >
                {u.isOwner ? "Cho thuê" : "Người thuê"}
              </span>
            </Td>
            <Td muted>{u.city}</Td>
            <Td muted mono>
              {u.joinedAt}
            </Td>
            <Td>
              <Chip s={u.kycStatus} />
            </Td>
            <Td>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${u.isLocked ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}
              >
                {u.isLocked ? "Đã khóa" : "Hoạt động"}
              </span>
            </Td>
            <Td>
              <button
                onClick={() => {
                  onToggleLock(u.id);
                  toast(
                    u.isLocked ? "Đã mở khóa tài khoản" : "Đã khóa tài khoản",
                    u.isLocked ? "success" : "warning",
                  );
                }}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium border transition-colors ${u.isLocked ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50" : "border-red-200 text-red-600 hover:bg-red-50"}`}
              >
                {u.isLocked ? "Mở khóa" : "Khóa TK"}
              </button>
            </Td>
          </Tr>
        ))}
      </Table>
      <p className="text-xs text-slate-400 text-right font-mono">
        {filtered.length} tài khoản
      </p>
    </div>
  );
}

// ─── PRODUCT APPROVAL ─────────────────────────────────────────────────────────
function ProductApproval({
  items,
  onApprove,
  onReject,
  toast,
}: {
  items: Item[];
  onApprove: (id: number) => void;
  onReject: (id: number, r: string) => void;
  toast: (m: string, t?: "success" | "error" | "warning") => void;
}) {
  const [sel, setSel] = useState<Item | null>(null);
  const [reason, setReason] = useState("");
  const [rejectMode, setRejectMode] = useState(false);
  const [tab, setTab] = useState<"pending" | "all">("pending");

  const pending = items.filter((i) => i.status === "pending_review");
  const shown = tab === "pending" ? pending : items;

  return (
    <div className="grid lg:grid-cols-[320px_1fr] gap-6">
      <div>
        <div className="flex gap-1.5 mb-3 bg-slate-100 p-1 rounded-xl">
          {(["pending", "all"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${tab === t ? "bg-white shadow text-slate-900" : "text-slate-500"}`}
            >
              {t === "pending"
                ? `Chờ duyệt (${pending.length})`
                : `Tất cả (${items.length})`}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {shown.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setSel(item);
                setRejectMode(false);
                setReason("");
              }}
              className={`w-full text-left rounded-xl border transition-all flex gap-3 p-3 ${sel?.id === item.id ? "border-[#FF5428] bg-[#FF5428]/5" : "border-slate-100 bg-white hover:border-slate-300"}`}
            >
              <img
                src={item.images[0]}
                alt=""
                className="w-14 h-14 rounded-lg object-cover bg-slate-50 shrink-0"
              />
              <div className="min-w-0">
                <p className="font-semibold text-sm text-slate-900 truncate">
                  {item.title}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {item.ownerName} · {item.city}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <Chip s={item.status} />
                  <span className="text-xs font-mono text-[#FF5428]">
                    {fmt(item.dailyPrice)}/ngày
                  </span>
                </div>
              </div>
            </button>
          ))}
          {shown.length === 0 && (
            <div className="bg-white rounded-xl border border-slate-100 p-8 text-center text-sm text-slate-400">
              ✓ Không có sản phẩm chờ duyệt
            </div>
          )}
        </div>
      </div>

      {sel ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <div className="aspect-[16/9] rounded-xl overflow-hidden bg-slate-50 mb-5">
            <img
              src={sel.images[0]}
              alt={sel.title}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex flex-wrap gap-2 mb-1">
            <span className="text-xs bg-slate-100 text-slate-500 px-2.5 py-1 rounded-full">
              {sel.category}
            </span>
            <span className="text-xs bg-slate-100 text-slate-500 px-2.5 py-1 rounded-full">
              📍 {sel.city}
              {sel.district ? `, ${sel.district}` : ""}
            </span>
            {sel.ownerKyc === "verified" && (
              <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full">
                ✓ KYC Owner
              </span>
            )}
          </div>
          <h3 className="text-xl font-bold text-slate-900 mt-2 mb-2">
            {sel.title}
          </h3>
          <p className="text-sm text-slate-500 mb-4 leading-relaxed">
            {sel.description}
          </p>
          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="bg-slate-50 rounded-xl p-3 text-center">
              <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wide mb-1">
                GIÁ/NGÀY
              </p>
              <p className="font-mono font-bold text-[#FF5428]">
                {fmt(sel.dailyPrice)}
              </p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3 text-center">
              <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wide mb-1">
                CỌC
              </p>
              <p className="font-mono font-bold text-slate-900">
                {fmt(sel.deposit)}
              </p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3 text-center">
              <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wide mb-1">
                TAGS
              </p>
              <p className="text-xs text-slate-600 truncate">
                {sel.tags.slice(0, 2).join(", ")}
              </p>
            </div>
          </div>
          {sel.status === "pending_review" && !rejectMode && (
            <div className="flex gap-3">
              <button
                onClick={() => {
                  onApprove(sel.id);
                  toast("Đã duyệt sản phẩm!", "success");
                  setSel(null);
                }}
                className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-3 rounded-xl font-semibold text-sm transition-colors"
              >
                ✓ Duyệt đăng
              </button>
              <button
                onClick={() => setRejectMode(true)}
                className="flex-1 border border-red-200 text-red-600 hover:bg-red-50 py-3 rounded-xl font-semibold text-sm transition-colors"
              >
                ✕ Từ chối
              </button>
            </div>
          )}
          {rejectMode && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                Lý do từ chối:
              </p>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="VD: Ảnh sản phẩm không rõ nét..."
                className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#FF5428] resize-none"
              />
              <div className="flex gap-3">
                <button
                  onClick={() => setRejectMode(false)}
                  className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-xl text-sm hover:bg-slate-50 transition-colors"
                >
                  Hủy
                </button>
                <button
                  onClick={() => {
                    if (reason) {
                      onReject(sel.id, reason);
                      toast("Đã từ chối sản phẩm", "warning");
                      setSel(null);
                    }
                  }}
                  disabled={!reason}
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2.5 rounded-xl text-sm font-semibold transition-colors disabled:opacity-40"
                >
                  Gửi từ chối
                </button>
              </div>
            </div>
          )}
          {sel.status === "rejected" && sel.adminRejectReason && (
            <div className="bg-red-50 border border-red-100 rounded-xl p-4 text-sm text-red-700">
              <p className="font-semibold mb-1">Đã từ chối:</p>
              <p>{sel.adminRejectReason}</p>
            </div>
          )}
          {sel.status === "active" && (
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 text-sm text-emerald-700 text-center font-medium">
              ✓ Đã được duyệt — Đang hiển thị công khai
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 flex items-center justify-center h-64">
          <div className="text-center">
            <p className="text-3xl mb-2">📦</p>
            <p className="text-slate-400 text-sm">Chọn sản phẩm để xem</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── TRANSACTIONS ─────────────────────────────────────────────────────────────
function Transactions({
  rentals,
  stats,
}: {
  rentals: Rental[];
  stats: AdminStats | null;
}) {
  const [filter, setFilter] = useState("ALL");
  const filtered =
    filter === "ALL"
      ? rentals
      : filter === "pending"
        ? rentals.filter((r) => (r.status as string) === "pending_payment")
        : filter === "escrow"
          ? rentals.filter((r) => ACTIVE_STATUSES.includes(r.status))
          : filter === "done"
            ? rentals.filter((r) => r.status === "deposit_refunded")
            : rentals.filter((r) => r.status === "cancelled");

  const escrowOrders = rentals.filter((r) => ACTIVE_STATUSES.includes(r.status));
  const escrow = stats?.escrowHeld ?? escrowOrders.reduce((s, r) => s + r.total, 0);
  const released = stats?.payoutReleased;
  const refunded = stats?.refundTotal;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-blue-100 p-5 shadow-sm">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
            ĐANG GIỮ ESCROW
          </p>
          <p className="text-2xl font-bold text-blue-600">{fmt(escrow)}</p>
          <p className="text-xs text-slate-400 mt-1">
            {stats?.escrowOrders ?? escrowOrders.length} đơn đang diễn ra
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
            ĐÃ GIẢI NGÂN OWNER
          </p>
          <p className="text-2xl font-bold text-emerald-600">
            {released != null ? fmt(released) : "…"}
          </p>
          {stats && (
            <p className="text-xs text-slate-400 mt-1">
              Đã chuyển khoản {fmt(stats.payoutTransferred)}
            </p>
          )}
        </div>
        <div className="bg-white rounded-2xl border border-violet-100 p-5 shadow-sm">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
            HOÀN TIỀN RENTER
          </p>
          <p className="text-2xl font-bold text-violet-600">
            {refunded != null ? fmt(refunded) : "…"}
          </p>
          {stats && (
            <p className="text-xs text-slate-400 mt-1">
              Hoàn cọc + hoàn do hủy · đã chuyển {fmt(stats.refundTransferred)}
            </p>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <div className="flex gap-1.5 flex-wrap">
          {[
            ["ALL", "Tất cả"],
            ["pending", "Chờ thanh toán"],
            ["escrow", "Đang Escrow"],
            ["done", "Hoàn tất"],
            ["cancelled", "Đã hủy"],
          ].map(([v, l]) => (
            <button
              key={v}
              onClick={() => setFilter(v)}
              className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all ${filter === v ? "bg-[#0F172A] text-white" : "text-slate-500 hover:bg-slate-100"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <Table
        headers={[
          "Mã đơn",
          "Sản phẩm",
          "Renter",
          "Owner",
          "Thuê",
          "Cọc",
          "Phí DV",
          "Phí giao",
          "Tổng",
          "Trạng thái",
          "Ngày tạo",
        ]}
      >
        {filtered.map((r) => (
          <Tr key={r.id}>
            <Td mono muted>
              #{r.id}
            </Td>
            <Td>
              {r.itemTitle.slice(0, 24)}
              {r.itemTitle.length > 24 ? "…" : ""}
            </Td>
            <Td muted>{r.renterName}</Td>
            <Td muted>{r.ownerName}</Td>
            <Td mono>{fmt(r.rentalFee)}</Td>
            <Td mono muted>
              {fmt(r.deposit)}
            </Td>
            <Td mono muted>
              {fmt(r.serviceFee)}
            </Td>
            <Td mono muted>
              {fmt((r as Rental & { deliveryFee?: number }).deliveryFee ?? 0)}
            </Td>
            <Td mono bold>
              {fmt(r.total)}
            </Td>
            <Td>
              <Chip s={r.status} />
            </Td>
            <Td muted>{toDisplay(r.createdAt)}</Td>
          </Tr>
        ))}
      </Table>
    </div>
  );
}

// ─── DISPUTES ─────────────────────────────────────────────────────────────────
function DisputeMgmtInner({
  disputes,
  onResolve,
  toast,
}: {
  disputes: Dispute[];
  onResolve: (id: string, pct: number, res: string) => void;
  toast: (m: string, t?: "success" | "error" | "warning") => void;
}) {
  const [sel, setSel] = useState<Dispute | null>(null);
  const [pct, setPct] = useState(50);
  const [resolution, setResolution] = useState("");
  const [tab, setTab] = useState<"open" | "all">("open");

  const shown =
    tab === "open" ? disputes.filter((d) => d.status === "open") : disputes;

  return (
    <div className="grid lg:grid-cols-[300px_1fr] gap-6">
      <div>
        <div className="flex gap-1.5 mb-3 bg-slate-100 p-1 rounded-xl">
          {(["open", "all"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${tab === t ? "bg-white shadow text-slate-900" : "text-slate-500"}`}
            >
              {t === "open"
                ? `Đang mở (${disputes.filter((d) => d.status === "open").length})`
                : `Tất cả (${disputes.length})`}
            </button>
          ))}
        </div>
        {shown.map((d) => (
          <button
            key={d.id}
            onClick={() => {
              setSel(d);
              setPct(50);
              setResolution("");
            }}
            className={`w-full text-left rounded-xl border p-4 mb-2 transition-all ${sel?.id === d.id ? "border-[#FF5428] bg-[#FF5428]/5" : "border-slate-100 bg-white hover:border-slate-300"}`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono text-slate-400">{d.id}</span>
              <Chip s={d.status} />
            </div>
            <p className="font-semibold text-sm text-slate-900 truncate">
              {d.itemTitle}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              {d.renterName} vs {d.ownerName}
            </p>
            <p className="text-xs font-mono text-red-600 mt-1">
              {fmt(d.depositAmount)}
            </p>
          </button>
        ))}
        {shown.length === 0 && (
          <div className="bg-white rounded-xl border border-slate-100 p-8 text-center text-sm text-slate-400">
            ✓ Không có tranh chấp
          </div>
        )}
      </div>

      {sel ? (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <div className="flex items-start justify-between mb-5">
            <div>
              <h3 className="font-bold text-slate-900 text-lg">{sel.id}</h3>
              <p className="text-sm text-slate-400">{sel.itemTitle}</p>
            </div>
            <Chip s={sel.status} />
          </div>
          <div className="grid grid-cols-2 gap-4 mb-5">
            {[
              ["NGƯỜI THUÊ", sel.renterName, "blue"],
              ["CHỦ SỞ HỮU", sel.ownerName, "violet"],
            ].map(([l, v, c]) => (
              <div
                key={l as string}
                className={`bg-${c}-50 rounded-xl p-4 border border-${c}-100`}
              >
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                  {l}
                </p>
                <p className="font-semibold text-slate-900">{v}</p>
              </div>
            ))}
          </div>
          <div className="bg-red-50 border border-red-100 rounded-xl p-4 mb-5">
            <p className="text-[10px] font-bold text-red-400 uppercase tracking-widest mb-2">
              NỘI DUNG KHIẾU NẠI
            </p>
            <p className="text-sm text-red-800">{sel.description}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-4 mb-5">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
              TIỀN CỌC TRANH CHẤP
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {fmt(sel.depositAmount)}
            </p>
          </div>

          {sel.status === "open" ? (
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold text-slate-700">
                    Chia tiền cọc
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-4 mb-3">
                  <div className="flex justify-between text-sm mb-2">
                    <div className="text-center">
                      <p className="text-xs text-slate-400 mb-1">Renter nhận</p>
                      <p className="font-bold text-blue-600 text-lg">{pct}%</p>
                      <p className="text-xs font-mono text-blue-600">
                        {fmt(Math.round((sel.depositAmount * pct) / 100))}
                      </p>
                    </div>
                    <div className="text-center self-center text-slate-300 text-xl">
                      ⟺
                    </div>
                    <div className="text-center">
                      <p className="text-xs text-slate-400 mb-1">Owner giữ</p>
                      <p className="font-bold text-violet-600 text-lg">
                        {100 - pct}%
                      </p>
                      <p className="text-xs font-mono text-violet-600">
                        {fmt(
                          Math.round((sel.depositAmount * (100 - pct)) / 100),
                        )}
                      </p>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={pct}
                    onChange={(e) => setPct(Number(e.target.value))}
                    className="w-full accent-[#FF5428]"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                    <span>0% Renter</span>
                    <span>50/50</span>
                    <span>100% Renter</span>
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  placeholder="Ghi rõ căn cứ quyết định..."
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-[#FF5428] resize-none"
                />
                <button
                  onClick={() => {
                    if (resolution) {
                      onResolve(sel.id, pct, resolution);
                      toast("Đã xử lý tranh chấp!", "success");
                      setSel(null);
                    }
                  }}
                  disabled={!resolution}
                  className="w-full mt-3 bg-[#0F172A] hover:bg-[#1E293B] text-white py-3 rounded-xl font-semibold text-sm transition-colors disabled:opacity-40"
                >
                  Xác nhận quyết định
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 text-sm text-emerald-800">
              <p className="font-semibold mb-1">✓ Đã giải quyết</p>
              <p>
                Renter: {sel.renterRefundPct}% (
                {fmt(
                  Math.round(
                    (sel.depositAmount * (sel.renterRefundPct ?? 0)) / 100,
                  ),
                )}
                ) · Owner: {sel.ownerKeepPct}%
              </p>
              {sel.resolution && (
                <p className="text-emerald-700 mt-1 text-xs">
                  {sel.resolution}
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 flex items-center justify-center h-64">
          <div className="text-center">
            <p className="text-3xl mb-2">⚖</p>
            <p className="text-slate-400 text-sm">Chọn tranh chấp để xem</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── SETTINGS ─────────────────────────────────────────────────────────────────
function DisputeMgmt(props: Parameters<typeof DisputeMgmtInner>[0]) {
  return (
    <>
      <DisputeMgmtInner {...props} />
      <AdminDepositDisputes />
      <AdminExchangePanel />
    </>
  );
}

const FEE_KEY = "service_fee_rate";
const SETTING_LABELS: Record<string, string> = {
  min_rental_days: "Số ngày thuê tối thiểu",
  payout_delay_days: "Số ngày chờ trước khi giải ngân",
  payment_timeout_minutes: "Phút chờ thanh toán trước khi tự hủy",
  late_cancel_hours: "Hủy muộn nếu trong (giờ) trước ngày nhận",
  late_cancel_fee_pct: "Phí hủy muộn (% tiền thuê)",
  no_show_fee_pct: "Phí khách không đến nhận (% tiền thuê)",
  flake_limit: "Số lần vi phạm tối đa (0 = tắt)",
  flake_window_days: "Số ngày tính lần vi phạm",
};

function Settings({
  toast,
}: {
  toast: (m: string, t?: "success" | "error" | "warning") => void;
}) {
  const [list, setList] = useState<AdminSetting[] | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);

  function load() {
    setLoadError("");
    rentalOpsApi
      .adminSettings()
      .then((rows) => {
        setList(rows);
        setDraft(Object.fromEntries(rows.map((r) => [r.key, r.value ?? ""])));
      })
      .catch((e) => setLoadError(e.message));
  }
  useEffect(load, []);

  const feePct = Math.round(Number(draft[FEE_KEY] ?? 0) * 1000) / 10;
  const changed = (list ?? []).filter((r) => (draft[r.key] ?? "") !== (r.value ?? ""));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!changed.length) {
      toast("Không có thay đổi nào", "warning");
      return;
    }
    for (const r of changed) {
      const v = draft[r.key];
      if (v.trim() === "" || isNaN(Number(v)) || Number(v) < 0) {
        toast(`Giá trị không hợp lệ: ${SETTING_LABELS[r.key] ?? r.key}`, "error");
        return;
      }
    }
    setSaving(true);
    try {
      for (const r of changed) await rentalOpsApi.updateSetting(r.key, draft[r.key].trim());
      toast(`Đã lưu ${changed.length} cài đặt`, "success");
      load();
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  if (loadError)
    return (
      <div className="max-w-2xl bg-white rounded-2xl border border-red-100 p-6 text-sm text-red-600">
        Không tải được cài đặt: {loadError}{" "}
        <button onClick={load} className="underline ml-2">
          Thử lại
        </button>
      </div>
    );
  if (!list)
    return (
      <div className="max-w-2xl bg-white rounded-2xl border border-slate-100 p-6 text-sm text-slate-400 flex items-center gap-2">
        <Spinner /> Đang tải cài đặt…
      </div>
    );

  const others = list.filter((r) => r.key !== FEE_KEY);

  return (
    <div className="max-w-2xl space-y-6">
      <form
        onSubmit={save}
        className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6"
      >
        {draft[FEE_KEY] != null && (
          <div>
            <h3 className="font-bold text-slate-900 mb-4 pb-3 border-b border-slate-100">
              Phí & Hoa hồng
            </h3>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-slate-700">
                Phí dịch vụ nền tảng
              </label>
              <span className="text-2xl font-bold text-[#FF5428] font-mono">
                {feePct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={0.5}
              value={feePct}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  [FEE_KEY]: String(Math.round(Number(e.target.value) * 10) / 1000),
                }))
              }
              className="w-full accent-[#FF5428]"
            />
            <div className="flex justify-between text-xs text-slate-400 mt-1">
              <span>0%</span>
              <span>20%</span>
            </div>
            <div className="mt-4 bg-slate-50 rounded-xl p-4 text-sm">
              <p className="font-semibold text-slate-700 mb-2">
                Ví dụ đơn có tiền thuê 1.000.000₫:
              </p>
              <div className="space-y-1 text-slate-500">
                <div className="flex justify-between">
                  <span>Tiền thuê (chủ đồ nhận)</span>
                  <span className="font-mono">1.000.000₫</span>
                </div>
                <div className="flex justify-between text-[#FF5428]">
                  <span>Phí dịch vụ người thuê trả thêm ({feePct}%)</span>
                  <span className="font-mono">
                    {fmt(Math.round((1000000 * feePct) / 100))}
                  </span>
                </div>
                <div className="flex justify-between font-semibold border-t border-slate-200 pt-1 mt-1 text-slate-900">
                  <span>Người thuê trả (chưa tính cọc, phí giao)</span>
                  <span className="font-mono">
                    {fmt(Math.round(1000000 * (1 + feePct / 100)))}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">
                Áp dụng cho đơn đặt mới, đơn cũ giữ nguyên phí đã tính.
              </p>
            </div>
          </div>
        )}

        {others.length > 0 && (
          <div>
            <h3 className="font-bold text-slate-900 mb-4 pb-3 border-b border-slate-100">
              Quy định đơn thuê
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {others.map((r) => (
                <div key={r.key}>
                  <label className="text-xs font-bold text-slate-500 block mb-1">
                    {SETTING_LABELS[r.key] ?? r.key}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft[r.key] ?? ""}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, [r.key]: e.target.value }))
                    }
                    className={`w-full border rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[#FF5428] ${(draft[r.key] ?? "") !== (r.value ?? "") ? "border-amber-300 bg-amber-50/40" : "border-slate-200"}`}
                  />
                  {r.description && (
                    <p className="text-[11px] text-slate-400 mt-1">
                      {r.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving || !changed.length}
          className="w-full bg-[#0F172A] hover:bg-[#1E293B] text-white py-3 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-40"
        >
          {saving && <Spinner />}{" "}
          {changed.length ? `Lưu ${changed.length} thay đổi` : "Chưa có thay đổi"}
        </button>
      </form>
    </div>
  );
}

// ─── ROOT ADMIN APP ───────────────────────────────────────────────────────────
export default function AdminApp({
  admin,
  onLogout,
}: {
  admin: User;
  onLogout: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [kycApps, setKycApps] = useState<KYCApplication[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsError, setStatsError] = useState("");
  const toastId = { current: 0 };
  const nav = useNavigate();
  function loadAll() {
    api.admin.users().then(setUsers);
    api.admin.items().then(setItems);
    api.admin.rentals().then(setRentals);
    api.admin.kyc().then(setKycApps);
    api.admin.disputes().then(setDisputes);
    rentalOpsApi
      .adminStats()
      .then((st) => {
        setStats(st);
        setStatsError("");
      })
      .catch((e) => setStatsError("Không tải được số liệu: " + e.message));
  }
  const badges: Badges = {
    kyc: kycApps.filter((k) => k.status === "pending").length,
    products: items.filter((i) => i.status === "pending_review").length,
    disputes: disputes.filter((d) => d.status === "open").length,
  };
  useEffect(() => {
    loadAll();
  }, []);
  // Tự cập nhật 20 giây một lần khi tab đang mở (đơn mới, KYC, tranh chấp, số liệu) - không cần F5
  useLiveRefresh(loadAll, 20000, []);

  function toast(message: string, type: Toast["type"] = "success") {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }

  async function handleKYCDecide(
    userId: number,
    status: "verified" | "rejected",
    reason?: string,
  ) {
    try {
      await api.admin.decideKyc(userId, status, reason);
      loadAll();
    } catch (e: any) {
      toast(e.message, "error");
    }
  }
  async function handleToggleLock(id: number) {
    try {
      await api.admin.toggleLock(id);
      loadAll();
    } catch (e: any) {
      toast(e.message, "error");
    }
  }
  async function handleApprove(id: number) {
    try {
      await api.admin.approveItem(id);
      loadAll();
    } catch (e: any) {
      toast(e.message, "error");
    }
  }
  async function handleReject(id: number, reason: string) {
    try {
      await api.admin.rejectItem(id, reason);
      loadAll();
    } catch (e: any) {
      toast(e.message, "error");
    }
  }
  async function handleResolveDispute(
    id: string,
    pct: number,
    resolution: string,
  ) {
    try {
      await api.admin.resolveDispute(id, pct, resolution);
      loadAll();
    } catch (e: any) {
      toast(e.message, "error");
    }
  }

  const PAGE_TITLES: Record<string, { title: string; sub: string }> = {
    "/admin/dashboard": {
      title: "Tổng quan",
      sub: "Theo dõi chỉ số và hoạt động hệ thống",
    },
    "/admin/kyc": {
      title: "Duyệt KYC",
      sub: "Xác thực danh tính người cho thuê",
    },
    "/admin/users": {
      title: "Quản lý tài khoản",
      sub: "Xem và quản lý người dùng",
    },
    "/admin/products": {
      title: "Duyệt sản phẩm",
      sub: "Kiểm duyệt sản phẩm mới trước khi hiển thị",
    },
    "/admin/transactions": {
      title: "Giao dịch & Luồng tiền",
      sub: "Theo dõi Escrow và giải ngân",
    },
    "/admin/transfers": {
      title: "Chuyển tiền",
      sub: "Giải ngân cho chủ đồ và hoàn tiền cho người thuê",
    },
    "/admin/disputes": {
      title: "Xử lý tranh chấp",
      sub: "Phân xử và hoàn cọc",
    },
    "/admin/settings": {
      title: "Cài đặt",
      sub: "Phí dịch vụ và quy định đơn thuê (lưu vào hệ thống)",
    },
  };

  const ml = collapsed ? "ml-16" : "ml-56";

  return (
    <div className="admin-shell min-h-screen bg-[#F3F9FA]">
      <Sidebar
        admin={admin}
        onLogout={() => {
          onLogout();
          nav("/");
        }}
        collapsed={collapsed}
        onToggle={() => setCollapsed((v) => !v)}
        badges={badges}
      />

      <Routes>
        {Object.entries(PAGE_TITLES).map(([path, meta]) => (
          <Route
            key={path}
            path={path.replace("/admin/", "")}
            element={
              <>
                <TopBar
                  title={meta.title}
                  subtitle={meta.sub}
                  collapsed={collapsed}
                />
                <main className={`${ml} px-8 py-8 transition-all`}>
                  {path === "/admin/dashboard" && (
                    <Dashboard
                      rentals={rentals}
                      users={users}
                      items={items}
                      kycApps={kycApps}
                      disputes={disputes}
                      stats={stats}
                      statsError={statsError}
                    />
                  )}
                  {path === "/admin/kyc" && (
                    <KYCReview
                      apps={kycApps}
                      onDecide={handleKYCDecide}
                      toast={toast}
                    />
                  )}
                  {path === "/admin/users" && (
                    <UserMgmt
                      users={users}
                      onToggleLock={handleToggleLock}
                      toast={toast}
                    />
                  )}
                  {path === "/admin/products" && (
                    <ProductApproval
                      items={items}
                      onApprove={handleApprove}
                      onReject={handleReject}
                      toast={toast}
                    />
                  )}
                  {path === "/admin/transactions" && (
                    <Transactions rentals={rentals} stats={stats} />
                  )}
                  {path === "/admin/transfers" && <AdminTransfersPanel />}
                  {path === "/admin/disputes" && (
                    <DisputeMgmt
                      disputes={disputes}
                      onResolve={handleResolveDispute}
                      toast={toast}
                    />
                  )}
                  {path === "/admin/settings" && <Settings toast={toast} />}
                </main>
              </>
            }
          />
        ))}
        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Routes>

      <ToastBar
        toasts={toasts}
        dismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))}
      />
    </div>
  );
}