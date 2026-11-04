import { useState, useEffect, useRef, useCallback } from "react"
import { api, tokenStore, ApiError, imgUrl } from "./api1"
import { getGoogleAccessToken, getFacebookAccessToken } from "./Social"
import { Routes, Route, useNavigate, Navigate } from "react-router-dom"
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
} from "recharts"
import AdminApp from "./AdminApp1"
import { CartScreen, ShopScreen, OrderExtras } from "./CommerceScreens"
import { ExchangeScreen } from "./ExchangeScreens"
import {
  fmt,
  daysBetween,
  toDisplay,
  genId,
  USERS,
  ITEMS,
  RENTALS,
  REVIEWS,
  PAYOUTS,
  DISPUTES,
  KYC_APPLICATIONS,
  REVENUE_DATA,
  OWNER_PROFILES,
  CITIES,
  CATEGORIES,
  EVENT_TYPES,
  AI_MAP,
  PAYMENT_METHODS,
  BOOKED_DAYS,
  STATUS_LABELS,
  type User,
  type Item,
  type Rental,
  type Review,
  type Payout,
  type Dispute,
  type KYCApplication,
  type OwnerProfile,
  type KYCStatus,
  type RentalStatus,
  type ItemStatus,
} from "./data"

// ═══════════════════════════════════════════════════════════════════════════════
// SHARED ATOMS
// ═══════════════════════════════════════════════════════════════════════════════
type Screen = "home" | "products" | "detail" | "checkout" | "booking_success" | "my_orders" | "auth" | "account" | "kyc" | "owner_products" | "owner_add" | "owner_edit" | "owner_orders" | "owner_payouts" | "owner_account" | "inbox" | "cart" | "shop" | "exchange" | "admin_login" | "admin_dash" | "admin_kyc" | "admin_users" | "admin_products" | "admin_transactions" | "admin_disputes" | "admin_settings"

interface Toast {
  id: number
  type: "success" | "error" | "info" | "warning"
  message: string
}

function Spinner({ sm }: { sm?: boolean }) {
  return (
    <div
      className={`border-2 border-current border-t-transparent rounded-full animate-spin inline-block ${
        sm ? "w-3.5 h-3.5" : "w-4 h-4"
      }`}
    />
  )
}

function Stars({
  n,
  interactive,
  onChange,
}: {
  n: number
  interactive?: boolean
  onChange?: (v: number) => void
}) {
  const [hov, setHov] = useState(0)
  return (
    <span className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          onClick={() => interactive && onChange?.(i)}
          onMouseEnter={() => interactive && setHov(i)}
          onMouseLeave={() => interactive && setHov(0)}
          className={`text-lg transition-colors ${
            interactive ? "cursor-pointer" : ""
          } ${(hov || n) >= i ? "text-amber-500" : "text-[#D4BFA8]"}`}
        >
          ★
        </span>
      ))}
    </span>
  )
}

function Badge({ s }: { s: string }) {
  const m: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-800",
    pending_review: "bg-amber-100 text-amber-800",
    rejected: "bg-red-100 text-red-700",
    inactive: "bg-gray-100 text-gray-500",
    available: "bg-emerald-100 text-emerald-700",
    almost_full: "bg-amber-100 text-amber-700",
    unavailable: "bg-red-100 text-red-700",
    verified: "bg-emerald-100 text-emerald-700",
    pending: "bg-amber-100 text-amber-800",
    none: "bg-gray-100 text-gray-500",
    released: "bg-emerald-100 text-emerald-700",
    held: "bg-amber-100 text-amber-800",
    open: "bg-red-100 text-red-700",
    resolved: "bg-emerald-100 text-emerald-700",
    closed: "bg-gray-100 text-gray-500",
    escrow_held: "bg-blue-100 text-blue-700",
    confirmed: "bg-indigo-100 text-indigo-700",
    item_received: "bg-violet-100 text-violet-700",
    in_use: "bg-orange-100 text-orange-700",
    returned: "bg-teal-100 text-teal-700",
    deposit_refunded: "bg-emerald-100 text-emerald-700",
    cancelled: "bg-gray-100 text-gray-500",
    disputed: "bg-red-100 text-red-700",
  }
  const labels: Record<string, string> = {
    active: "Hoạt động",
    pending_review: "Chờ duyệt",
    rejected: "Từ chối",
    inactive: "Ẩn",
    available: "Còn trống",
    almost_full: "Sắp hết chỗ",
    unavailable: "Hết hàng",
    verified: "Đã xác thực",
    pending: "Chờ duyệt",
    none: "Chưa xác thực",
    released: "Đã giải ngân",
    held: "Đang giữ",
    open: "Đang mở",
    resolved: "Đã giải quyết",
    closed: "Đóng",
    ...Object.fromEntries(Object.entries(STATUS_LABELS)),
  }
  return (
    <span
      className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${m[s] ?? "bg-gray-100 text-gray-500"}`}
    >
      {labels[s] ?? s}
    </span>
  )
}

function Modal({
  open,
  onClose,
  children,
  wide,
  xl,
}: {
  open: boolean
  onClose: () => void
  children: React.ReactNode
  wide?: boolean
  xl?: boolean
}) {
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#1A1A1A]/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className={`relative bg-[#F5F5F5] rounded-3xl shadow-2xl w-full ${
          xl ? "max-w-4xl" : wide ? "max-w-2xl" : "max-w-md"
        } max-h-[92vh] overflow-y-auto`}
      >
        {children}
      </div>
    </div>
  )
}

function ToastContainer({
  toasts,
  dismiss,
}: {
  toasts: Toast[]
  dismiss: (id: number) => void
}) {
  return (
    <div className="fixed top-4 right-4 z-[100] flex w-[min(420px,calc(100vw-2rem))] flex-col gap-2 pointer-events-none sm:top-5 sm:right-5">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex max-w-full items-start gap-3 px-4 py-3 rounded-xl shadow-lg text-sm pointer-events-auto animate-[slideIn_0.2s_ease] ${
            t.type === "success"
              ? "bg-[#092B32] text-white"
              : t.type === "error"
                ? "bg-red-600 text-white"
                : t.type === "warning"
                  ? "bg-amber-600 text-white"
                  : "bg-[#092B32] text-white"
          }`}
        >
          <span className="font-mono">
            {t.type === "success"
              ? "✓"
              : t.type === "error"
                ? "✕"
                : t.type === "warning"
                  ? "⚠"
                  : "ℹ"}
          </span>
          <span className="min-w-0 flex-1 break-words">{t.message}</span>
          <button
            onClick={() => dismiss(t.id)}
            className="ml-2 opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// TERMS MODAL
// ═══════════════════════════════════════════════════════════════════════════════
function TermsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} wide>
      <div className="p-8">
        <h2 className="font-display text-2xl text-[#1A1A1A] mb-5">
          Điều khoản thuê đồ
        </h2>
        <div className="space-y-5 text-sm text-[#4A4A4A] leading-relaxed">
          {[
            {
              title: "1. Trách nhiệm bồi thường",
              body: "Người thuê chịu hoàn toàn trách nhiệm đối với mọi hư hỏng, mất mát xảy ra trong thời gian thuê. Mức bồi thường do hai bên thỏa thuận hoặc Admin quyết định trong trường hợp tranh chấp.",
            },
            {
              title: "2. Phí phạt trễ hạn",
              body: "Trả trễ mỗi ngày sẽ bị tính thêm 1,5× giá thuê/ngày. Sau 3 ngày trễ không liên hệ, nền tảng có quyền giữ toàn bộ tiền cọc và báo cáo vi phạm.",
            },
            {
              title: "3. Chính sách hoàn cọc",
              body: "Tiền cọc được giải ngân trong vòng 24–48 giờ sau khi Chủ sở hữu xác nhận đã nhận lại đồ nguyên vẹn. Nếu có tranh chấp, Admin sẽ can thiệp và quyết định tỷ lệ hoàn cọc.",
            },
            {
              title: "4. Cơ chế giữ tiền (Escrow)",
              body: "Tiền thanh toán không chuyển trực tiếp cho Chủ sở hữu. Nền tảng giữ tiền qua cơ chế Escrow cho đến khi Người thuê xác nhận đã nhận đồ, sau đó giải ngân cho Chủ trong 24–48h.",
            },
            {
              title: "5. Phạm vi thuê",
              body: "Nền tảng chỉ hỗ trợ giao nhận trong cùng thành phố/khu vực. Hiện chưa hỗ trợ thuê liên tỉnh.",
            },
          ].map((s) => (
            <div key={s.title}>
              <p className="font-semibold text-[#1A1A1A] mb-1">{s.title}</p>
              <p>{s.body}</p>
            </div>
          ))}
        </div>
        <button
          onClick={onClose}
          className="mt-6 w-full bg-[#1A1A1A] text-white py-3 rounded-xl font-medium hover:bg-[#3D2E26] transition-colors"
        >
          Đã hiểu
        </button>
      </div>
    </Modal>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// NAVBAR
// ═══════════════════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════════════════════
// SHARED NOTIF BELL — used by both navbars
// ═══════════════════════════════════════════════════════════════════════════════
function NotifBell({
  unreadCount,
  notifs,
  onNotifClick,
  dark,
}: {
  unreadCount: number;
  notifs: { message: string; read: boolean; time: string }[];
  onNotifClick: () => void;
  dark?: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", h)
    return () => document.removeEventListener("mousedown", h)
  }, [])
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
          dark
            ? "bg-white/10 text-white hover:bg-white/20"
            : "bg-[#F5F5F5] text-[#4A4A4A] hover:bg-[#EBEBEB]"
        }`}
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#FF5428] text-white text-[9px] rounded-full flex items-center justify-center font-mono">
            {unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-11 w-72 bg-white rounded-2xl shadow-xl border border-[#EBEBEB] z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EBEBEB] flex justify-between items-center">
            <span className="font-semibold text-sm text-[#1A1A1A]">
              Thông báo
            </span>
            <button
              onClick={onNotifClick}
              className="text-xs text-[#FF5428] hover:underline"
            >
              Đánh dấu đã đọc
            </button>
          </div>
          <div className="max-h-60 overflow-y-auto divide-y divide-[#EBEBEB]">
            {notifs.length === 0 ? (
              <p className="p-4 text-center text-sm text-[#737373]">
                Không có thông báo
              </p>
            ) : (
              notifs.slice(0, 8).map((n, i) => (
                <div
                  key={i}
                  className={`px-4 py-3 text-sm ${
                    n.read ? "text-[#737373]" : "text-[#1A1A1A] font-medium"
                  }`}
                >
                  <p>{n.message}</p>
                  <p className="text-xs text-[#737373] mt-0.5 font-mono">
                    {n.time}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// RENTER NAVBAR — white, clean, marketplace feel
// ═══════════════════════════════════════════════════════════════════════════════
type RenterNavbarProps = {
  user: User | null;
  screen: Screen;
  setScreen: (s: Screen) => void;
  onAuthClick: () => void;
  onLogout: () => void;
  onBecomeOwner: () => void;
  unreadCount: number;
  onNotifClick: () => void;
  notifs: { message: string; read: boolean; time: string }[];
  favorites: number[]
  cartCount?: number
}
function RenterNavbar({
  user,
  screen,
  setScreen,
  onAuthClick,
  onLogout,
  onBecomeOwner,
  unreadCount,
  onNotifClick,
  notifs,
  favorites,
  cartCount = 0,
}: RenterNavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        setMenuOpen(false)
    }
    document.addEventListener("mousedown", h)
    return () => document.removeEventListener("mousedown", h)
  }, [])

  const links: [Screen, string][] = [
    ["home", "Khám phá"],
    ["products", "Danh mục"],
    ["my_orders", "Đơn thuê"],
    ["account", "Tài khoản"],
  ]

  return (
    <nav className="market-navbar sticky top-0 z-40 bg-white/95 border-b border-[#E7EEF2] shadow-sm backdrop-blur">
      <div className="max-w-7xl mx-auto px-5 flex items-center justify-between gap-4">
        {/* Logo */}
        <button
          onClick={() => setScreen("home")}
          className="flex items-center gap-2.5 shrink-0"
        >
          <span className="text-[#071C24] text-[26px] font-display font-extrabold tracking-tight">
            MƯỢN<span className="text-[#FF5428]">.CHỢ</span>
          </span>
        </button>

        {/* Desktop links */}
        {
          <div className="hidden md:flex items-center gap-1 flex-1 ml-6">
            {links.map(([s, l]) => (
              <button
                key={s}
                onClick={() => setScreen(s)}
                className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${
                  screen === s
                    ? "bg-[#FFF3EE] text-[#E8451D]"
                    : "text-[#405A67] hover:text-[#E8451D] hover:bg-[#FFF8F5]"
                }`}
              >
                {l}
              </button>
            ))}
            <button
              onClick={() => setScreen("inbox")}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${
                screen === "inbox"
                  ? "bg-[#FFF3EE] text-[#E8451D]"
                  : "text-[#405A67] hover:text-[#E8451D] hover:bg-[#FFF8F5]"
              }`}
            >
              Tin nhắn
            </button>
          </div>
        }

        {/* Right side */}
        <div className="flex items-center gap-2 ml-auto">
          {user ? (
            <>
              {/* "Cho thuê đồ" CTA */}
              <button
                onClick={onBecomeOwner}
                className="hidden sm:flex items-center gap-1.5 bg-[#FF5428] hover:bg-[#E8451D] text-white text-sm font-semibold px-4 py-2 rounded-full transition-all shadow-sm hover:shadow"
              >
                <span className="text-base leading-none">+</span> Cho thuê đồ
                của bạn
              </button>

              {/* Trao đổi */}
              <button
                onClick={() => setScreen("exchange")}
                title="Trao đổi đồ"
                className="flex items-center justify-center w-9 h-9 rounded-full bg-[#F5F5F5] hover:bg-[#EBEBEB] transition-colors text-sm"
              >
                🔄
              </button>

              {/* Giỏ hàng */}
              <button
                onClick={() => setScreen("cart")}
                title="Giỏ hàng"
                className="relative flex items-center justify-center w-9 h-9 rounded-full bg-[#F5F5F5] hover:bg-[#EBEBEB] transition-colors text-sm"
              >
                🛒
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 bg-[#FF5428] text-white text-[9px] rounded-full flex items-center justify-center font-mono">
                    {cartCount}
                  </span>
                )}
              </button>

              {/* Favorites */}
              {favorites.length > 0 && (
                <button
                  onClick={() => setScreen("account")}
                  className="relative hidden sm:flex items-center justify-center w-9 h-9 rounded-full bg-[#F5F5F5] hover:bg-[#EBEBEB] transition-colors text-[#FF5428] text-sm"
                >
                  ♥
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#FF5428] text-white text-[9px] rounded-full flex items-center justify-center font-mono">
                    {favorites.length}
                  </span>
                </button>
              )}

              {/* Notification bell */}
              <NotifBell
                unreadCount={unreadCount}
                notifs={notifs}
                onNotifClick={onNotifClick}
              />

              {/* Avatar + dropdown */}
              <div ref={menuRef} className="relative">
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                >
                  <div className="w-8 h-8 rounded-full bg-[#FFF3EE] flex items-center justify-center text-[#FF5428] text-sm font-bold ring-2 ring-[#FF5428]/20">
                    {user.avatar}
                  </div>
                  <span className="text-sm text-[#1A1A1A] font-medium hidden md:inline max-w-[90px] truncate">
                    {user.name}
                  </span>
                </button>
                {menuOpen && (
                  <div
                    className="absolute right-0 top-11 w-52 bg-white rounded-2xl shadow-xl border border-[#EBEBEB] z-50 overflow-hidden"
                    onClick={() => setMenuOpen(false)}
                  >
                    <div className="px-4 py-3 border-b border-[#EBEBEB]">
                      <p className="text-sm font-semibold text-[#1A1A1A] truncate">
                        {user.name}
                      </p>
                      <p className="text-xs text-[#737373] mt-0.5">
                        {user.email}
                      </p>
                    </div>
                    <button
                      onClick={() => setScreen("account")}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#1A1A1A] hover:bg-[#F5F5F5] transition-colors"
                    >
                      👤 Tài khoản
                    </button>
                    <button
                      onClick={() => setScreen("my_orders")}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#1A1A1A] hover:bg-[#F5F5F5] transition-colors"
                    >
                      📋 Đơn thuê của tôi
                    </button>
                    <button
                      onClick={() => setScreen("inbox")}
                      className="w-full text-left px-4 py-2.5 text-sm text-[#1A1A1A] hover:bg-[#F5F5F5] transition-colors border-t border-[#EBEBEB]"
                    >
                      💬 Tin nhắn
                    </button>
                    <button
                      onClick={onLogout}
                      className="w-full text-left px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors border-t border-[#EBEBEB]"
                    >
                      🚪 Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <button
                onClick={onAuthClick}
                className="text-sm text-[#405A67] hover:text-[#E8451D] transition-colors font-medium"
              >
                Đăng nhập
              </button>
              <button
                onClick={onAuthClick}
                className="bg-[#FF5428] text-white text-sm px-5 py-2.5 rounded-full hover:bg-[#E8451D] transition-colors font-semibold shadow-sm"
              >
                Đăng ký
              </button>
            </>
          )}

          {/* Hamburger */}
          <button
            className="md:hidden w-9 h-9 flex flex-col items-center justify-center gap-1.5"
            onClick={() => setMobileOpen((v) => !v)}
          >
            <span
              className={`block w-5 h-0.5 bg-[#1A1A1A] transition-all origin-center ${
                mobileOpen ? "rotate-45 translate-y-[7px]" : ""
              }`}
            />
            <span
              className={`block w-5 h-0.5 bg-[#1A1A1A] transition-all ${
                mobileOpen ? "opacity-0" : ""
              }`}
            />
            <span
              className={`block w-5 h-0.5 bg-[#1A1A1A] transition-all origin-center ${
                mobileOpen ? "-rotate-45 -translate-y-[7px]" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-[#EBEBEB] px-4 py-3 flex flex-col gap-1 shadow-lg">
          {user ? (
            <>
              {links.map(([s, l]) => (
                <button
                  key={s}
                  onClick={() => {
                    setScreen(s)
                    setMobileOpen(false)
                  }}
                  className={`text-left py-2.5 px-3 rounded-xl text-sm font-medium ${
                    screen === s
                      ? "bg-[#FFF3EE] text-[#FF5428]"
                      : "text-[#1A1A1A] hover:bg-[#F5F5F5]"
                  }`}
                >
                  {l}
                </button>
              ))}
              <button
                onClick={() => {
                  setScreen("inbox")
                  setMobileOpen(false)
                }}
                className={`text-left py-2.5 px-3 rounded-xl text-sm font-medium ${
                  screen === "inbox"
                    ? "bg-[#FFF3EE] text-[#FF5428]"
                    : "text-[#1A1A1A] hover:bg-[#F5F5F5]"
                }`}
              >
                💬 Tin nhắn
              </button>
              <button
                onClick={() => {
                  onBecomeOwner()
                  setMobileOpen(false)
                }}
                className="mt-1 bg-[#FF5428] text-white text-sm font-semibold py-2.5 px-3 rounded-xl text-center"
              >
                + Cho thuê đồ của bạn
              </button>
              <button
                onClick={() => {
                  onLogout()
                  setMobileOpen(false)
                }}
                className="text-left py-2.5 px-3 rounded-xl text-sm text-red-500 hover:bg-red-50 mt-1"
              >
                🚪 Đăng xuất
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                onAuthClick()
                setMobileOpen(false)
              }}
              className="btn-primary text-center"
            >
              Đăng nhập / Đăng ký
            </button>
          )}
        </div>
      )}
    </nav>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// OWNER NAVBAR — dark zinc, clearly distinct "owner mode" feel
// ═══════════════════════════════════════════════════════════════════════════════
type OwnerNavbarProps = {
  user: User;
  screen: Screen;
  setScreen: (s: Screen) => void;
  onLogout: () => void;
  onBackToRenter: () => void;
  unreadCount: number;
  onNotifClick: () => void;
  notifs: { message: string; read: boolean; time: string }[];
}
function OwnerNavbar({
  user,
  screen,
  setScreen,
  onLogout,
  onBackToRenter,
  unreadCount,
  onNotifClick,
  notifs,
}: OwnerNavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        setMenuOpen(false)
    }
    document.addEventListener("mousedown", h)
    return () => document.removeEventListener("mousedown", h)
  }, [])

  const ownerLinks: [Screen, string][] = [
    ["owner_products", "Sản phẩm"],
    ["owner_orders", "Đơn đến"],
    ["owner_payouts", "Giải ngân"],
    ["owner_account", "Tài khoản"],
  ]

  return (
    <nav className="sticky top-0 z-40 bg-[#092B32] border-b border-white/10">
      <div
        className="max-w-7xl mx-auto px-5 flex items-center justify-between gap-4"
        style={{ height: 60 }}
      >
        {/* Logo + mode badge */}
        <button
          onClick={() => setScreen("owner_products")}
          className="flex items-center gap-2.5 shrink-0"
        >
          <span className="text-white text-2xl font-display font-extrabold tracking-tight">
            MƯỢN<span className="text-[#FF704B]">.CHỢ</span>
          </span>
          <span className="text-[10px] font-mono bg-[#FF5428] text-white px-2 py-0.5 rounded-full uppercase tracking-wide">
            Chủ đồ
          </span>
        </button>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-1 flex-1 ml-6">
          {ownerLinks.map(([s, l]) => (
            <button
              key={s}
              onClick={() => setScreen(s)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                screen === s
                  ? "bg-white/15 text-white"
                  : "text-white/60 hover:text-white hover:bg-white/10"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2 ml-auto">
          {/* Back to renter */}
          <button
            onClick={onBackToRenter}
            className="hidden sm:flex items-center gap-1.5 text-white/70 hover:text-white border border-white/20 hover:border-white/40 text-sm font-medium px-4 py-2 rounded-full transition-all"
          >
            ← Trang thuê đồ
          </button>

          {/* Notif bell (dark variant) */}
          <NotifBell
            unreadCount={unreadCount}
            notifs={notifs}
            onNotifClick={onNotifClick}
            dark
          />

          {/* Avatar + dropdown */}
          <div ref={menuRef} className="relative">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity"
            >
              <div className="w-8 h-8 rounded-full bg-[#FF5428]/30 flex items-center justify-center text-white text-sm font-bold ring-2 ring-[#FF5428]/50">
                {user.avatar}
              </div>
              <span className="text-sm text-white font-medium hidden md:inline max-w-[90px] truncate">
                {user.name}
              </span>
            </button>
            {menuOpen && (
              <div
                className="absolute right-0 top-11 w-52 bg-white rounded-2xl shadow-xl border border-[#EBEBEB] z-50 overflow-hidden"
                onClick={() => setMenuOpen(false)}
              >
                <div className="px-4 py-3 border-b border-[#EBEBEB]">
                  <p className="text-sm font-semibold text-[#1A1A1A] truncate">
                    {user.name}
                  </p>
                  <p className="text-xs text-[#737373] mt-0.5">
                    Người cho thuê
                  </p>
                </div>
                <button
                  onClick={() => setScreen("owner_products")}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#1A1A1A] hover:bg-[#F5F5F5] transition-colors"
                >
                  🏪 Sản phẩm của tôi
                </button>
                <button
                  onClick={() => setScreen("owner_account")}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#1A1A1A] hover:bg-[#F5F5F5] transition-colors"
                >
                  ⚙ Tài khoản gian hàng
                </button>
                <button
                  onClick={() => setScreen("kyc")}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#1A1A1A] hover:bg-[#F5F5F5] transition-colors border-t border-[#EBEBEB]"
                >
                  📄 Xác thực KYC
                </button>
                <button
                  onClick={onBackToRenter}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#4A4A4A] hover:bg-[#F5F5F5] transition-colors"
                >
                  ← Trang thuê đồ
                </button>
                <button
                  onClick={onLogout}
                  className="w-full text-left px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors border-t border-[#EBEBEB]"
                >
                  🚪 Đăng xuất
                </button>
              </div>
            )}
          </div>

          {/* Hamburger */}
          <button
            className="md:hidden w-9 h-9 flex flex-col items-center justify-center gap-1.5"
            onClick={() => setMobileOpen((v) => !v)}
          >
            <span
              className={`block w-5 h-0.5 bg-white transition-all origin-center ${
                mobileOpen ? "rotate-45 translate-y-[7px]" : ""
              }`}
            />
            <span
              className={`block w-5 h-0.5 bg-white transition-all ${
                mobileOpen ? "opacity-0" : ""
              }`}
            />
            <span
              className={`block w-5 h-0.5 bg-white transition-all origin-center ${
                mobileOpen ? "-rotate-45 -translate-y-[7px]" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#0D3941] border-t border-white/10 px-4 py-3 flex flex-col gap-1">
          {ownerLinks.map(([s, l]) => (
            <button
              key={s}
              onClick={() => {
                setScreen(s)
                setMobileOpen(false)
              }}
              className={`text-left py-2.5 px-3 rounded-xl text-sm font-medium ${
                screen === s
                  ? "bg-white/15 text-white"
                  : "text-white/60 hover:text-white hover:bg-white/10"
              }`}
            >
              {l}
            </button>
          ))}
          <button
            onClick={() => {
              setScreen("kyc")
              setMobileOpen(false)
            }}
            className="text-left py-2.5 px-3 rounded-xl text-sm text-white/60 hover:text-white hover:bg-white/10"
          >
            📄 Xác thực KYC
          </button>
          <div className="border-t border-white/10 mt-1 pt-1" />
          <button
            onClick={() => {
              onBackToRenter()
              setMobileOpen(false)
            }}
            className="text-left py-2.5 px-3 rounded-xl text-sm text-white/70 hover:text-white hover:bg-white/10"
          >
            ← Trang thuê đồ
          </button>
          <button
            onClick={() => {
              onLogout()
              setMobileOpen(false)
            }}
            className="text-left py-2.5 px-3 rounded-xl text-sm text-red-400 hover:bg-white/5"
          >
            🚪 Đăng xuất
          </button>
        </div>
      )}
    </nav>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// AUTH SCREEN (with OTP)
// ═══════════════════════════════════════════════════════════════════════════════
type AuthStep = "form" | "otp_register" | "forgot_email" | "forgot_otp" | "forgot_reset"

function OtpBoxes({
  otp,
  refs,
  onChange,
  onKeyDown,
}: {
  otp: string[]
  refs: React.MutableRefObject<(HTMLInputElement | null)[]>
  onChange: (i: number, v: string) => void
  onKeyDown: (i: number, e: React.KeyboardEvent) => void
}) {
  return (
    <div className="flex gap-2 justify-center">
      {otp.map((v, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          value={v}
          onChange={(e) => onChange(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          maxLength={1}
          inputMode="numeric"
          className="w-11 h-12 text-center text-xl font-bold border-2 border-[#E2E2E2] rounded-xl outline-none focus:border-[#FF5428] transition-colors bg-white"
        />
      ))}
    </div>
  )
}

function SocialBtn({
  icon,
  label,
  onClick,
  loading,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  loading?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="flex items-center justify-center gap-3 w-full border border-[#E2E2E2] rounded-xl py-2.5 text-sm text-[#1A1A1A] font-medium hover:bg-[#F5F5F5] hover:border-[#FF5428]/40 transition-all disabled:opacity-60"
    >
      {loading ? <Spinner sm /> : icon}
      {label}
    </button>
  )
}

function AuthScreen({
  onAuth,
  mode,
  onModeChange,
}: {
  onAuth: (u: User) => void
  mode: "renter" | "owner"
  onModeChange: (mode: "renter" | "owner") => void
}) {
  const [tab, setTab] = useState<"login" | "register">("login")
  const [step, setStep] = useState<AuthStep>("form")
  const [showPw, setShowPw] = useState(false)
  // login
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  // register
  const [phone, setPhone] = useState("")
  const [name, setName] = useState("")
  const [regEmail, setRegEmail] = useState("")
  const [regPw, setRegPw] = useState("")
  const [city, setCity] = useState(CITIES[0])
  // otp
  const [otp, setOtp] = useState(["", "", "", "", "", ""])
  const [timer, setTimer] = useState(60)
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])
  // forgot
  const [forgotEmail, setForgotEmail] = useState("")
  const [newPw, setNewPw] = useState("")
  const [newPw2, setNewPw2] = useState("")
  const [forgotOtp, setForgotOtp] = useState(["", "", "", "", "", ""])
  const [forgotTimer, setForgotTimer] = useState(60)
  const forgotRefs = useRef<(HTMLInputElement | null)[]>([])
  // social
  const [socialLoading, setSocialLoading] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (step !== "otp_register" && step !== "forgot_otp") return
    const setter = step === "otp_register" ? setTimer : setForgotTimer
    const t = setInterval(() => setter((v) => (v > 0 ? v - 1 : 0)), 1000)
    return () => clearInterval(t)
  }, [step])

  function changeOtp(
    arr: string[],
    setArr: (v: string[]) => void,
    refs: React.MutableRefObject<(HTMLInputElement | null)[]>,
    i: number,
    v: string,
  ) {
    if (!/^\d*$/.test(v)) return
    const next = [...arr]
    next[i] = v.slice(-1)
    setArr(next)
    if (v && i < 5) refs.current[i + 1]?.focus()
  }
  function keyOtp(
    arr: string[],
    refs: React.MutableRefObject<(HTMLInputElement | null)[]>,
    i: number,
    e: React.KeyboardEvent,
  ) {
    if (e.key === "Backspace" && !arr[i] && i > 0) refs.current[i - 1]?.focus()
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const { user } = await api.auth.login(email, password)
      if (user.role === "admin") {
        api.auth.logout()
        setError("Tài khoản Admin vui lòng đăng nhập tại /admin/login")
        return
      }
      onAuth(user)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleRegisterForm(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      await api.auth.sendOtp(regEmail, "REGISTER")
      setStep("otp_register")
      setTimer(60)
      setOtp(["", "", "", "", "", ""])
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleOtpVerify() {
    if (otp.join("").length < 6) return
    setLoading(true)
    try {
      const { user } = await api.auth.register({
        name,
        email: regEmail,
        password: regPw,
        otp: otp.join(""),
        phone,
        city,
      })
      onAuth(user)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleSocial(provider: string) {
    if (provider === "zalo") {
      setError(
        "Đăng nhập bằng Zalo sắp ra mắt. Vui lòng dùng Google, Facebook hoặc email.",
      )
      return
    }
    setError("")
    setSocialLoading(provider)
    try {
      const token =
        provider === "google"
          ? await getGoogleAccessToken()
          : await getFacebookAccessToken()
      const { user } =
        provider === "google"
          ? await api.auth.googleLogin(token)
          : await api.auth.facebookLogin(token)

      if (user.role === "admin") {
        api.auth.logout()
        setError("Tài khoản Admin vui lòng đăng nhập tại /admin/login")
        return
      }
      onAuth(user)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSocialLoading(null)
    }
  }

  async function handleForgotSend(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      await api.auth.sendOtp(forgotEmail, "RESET_PASSWORD")
      setStep("forgot_otp")
      setForgotTimer(60)
      setForgotOtp(["", "", "", "", "", ""])
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function handleForgotOtp() {
    if (forgotOtp.join("").length < 6) return
    setStep("forgot_reset")
    setError("")
  }

  async function handleForgotReset(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    if (newPw.length < 6) {
      setError("Mật khẩu tối thiểu 6 ký tự.")
      return
    }
    if (newPw !== newPw2) {
      setError("Mật khẩu xác nhận không khớp.")
      return
    }
    setLoading(true)
    try {
      await api.auth.resetPassword(forgotEmail, forgotOtp.join(""), newPw)
      setStep("form")
      setTab("login")
      setEmail(forgotEmail)
      setError("")
    } catch (err: any) {
      setError(err.message)
      setStep("forgot_otp") // OTP sai/hết hạn -> quay lại nhập lại
    } finally {
      setLoading(false)
    }
  }

  function resetToForm() {
    setStep("form")
    setError("")
    setOtp(["", "", "", "", "", ""])
    setForgotOtp(["", "", "", "", "", ""])
  }

  const SOCIAL_BTNS = [
    {
      id: "google",
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
      ),
      label: "Tiếp tục với Google",
    },
    {
      id: "facebook",
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#1877F2]">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      ),
      label: "Tiếp tục với Facebook",
    },
    {
      id: "zalo",
      icon: (
        <span className="w-4 h-4 bg-blue-500 rounded text-white text-[8px] font-bold flex items-center justify-center">
          Z
        </span>
      ),
      label: "Tiếp tục với Zalo",
    },
  ]

  return (
    <div
      className={`auth-screen ${
        mode === "owner" ? "auth-owner" : "auth-renter"
      } min-h-screen flex items-center justify-center px-4 py-8 sm:px-6`}
    >
      <div className="w-full max-w-md">
        <div className="auth-story auth-story-pattern relative overflow-hidden rounded-3xl p-6 sm:p-8 mb-5 text-white">
          <span className="text-2xl font-display font-extrabold tracking-tight">
            MƯỢN<span className="text-[#FFD76A]">.CHỢ</span>
          </span>
          <p className="mt-3 text-[10px] font-mono uppercase tracking-[0.16em] text-white/65">
            {mode === "owner" ? "Không gian chủ đồ" : "Chợ thuê đồ theo ngày"}
          </p>
          <h1 className="mt-2 text-5xl sm:text-6xl font-extrabold uppercase leading-[0.86]">
            {mode === "owner" ? (
              <>
                Đồ của bạn{" "}
                <span className="text-[#FFD76A]">có thêm giá trị.</span>
              </>
            ) : (
              <>
                Dùng đúng món cần{" "}
                <span className="text-[#FFD76A]">hôm nay.</span>
              </>
            )}
          </h1>
          <p className="mt-3 text-sm text-white/75">
            {mode === "owner"
              ? "Quản lý sản phẩm, đơn thuê và khoản thu tại gian hàng riêng."
              : "Tìm món đồ phù hợp, xem giá rõ ràng và chọn lịch thuê."}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              onClick={() => onModeChange("renter")}
              className={`rounded-full border px-3.5 py-2 text-xs font-semibold ${
                mode === "renter"
                  ? "border-white bg-white text-[#092B32]"
                  : "border-white/35 text-white hover:bg-white/10"
              }`}
            >
              Tôi muốn thuê
            </button>
            <button
              onClick={() => onModeChange("owner")}
              className={`rounded-full border px-3.5 py-2 text-xs font-semibold ${
                mode === "owner"
                  ? "border-white bg-white text-[#E8451D]"
                  : "border-white/35 text-white hover:bg-white/10"
              }`}
            >
              Tôi có đồ cho thuê
            </button>
          </div>
        </div>
        <div className="text-center mb-5">
          <span className="text-[#071C24] text-2xl font-display font-extrabold tracking-tight">
            {mode === "owner" ? "ĐĂNG NHẬP GIAN HÀNG" : "ĐĂNG NHẬP ĐỂ THUÊ"}
          </span>
          <p className="text-sm text-[#70838A] mt-1">
            {mode === "owner"
              ? "Dùng tài khoản Mượn.Chợ của bạn"
              : "Tiếp tục khám phá món đồ yêu thích"}
          </p>
        </div>
        <div className="auth-card bg-white rounded-3xl border border-[#DCE8E9] shadow-lg p-6 sm:p-8">
          {/* ── FORGOT EMAIL ── */}
          {step === "forgot_email" && (
            <div className="flex flex-col gap-4">
              <button
                onClick={resetToForm}
                className="text-sm text-[#737373] hover:text-[#FF5428] transition-colors self-start"
              >
                ← Quay lại đăng nhập
              </button>
              <div className="text-center mb-2">
                <div className="w-14 h-14 rounded-full bg-[#FF5428]/10 flex items-center justify-center text-2xl mx-auto mb-3">
                  🔑
                </div>
                <h3 className="font-display text-xl text-[#1A1A1A]">
                  Quên mật khẩu?
                </h3>
                <p className="text-sm text-[#737373] mt-1">
                  Nhập email tài khoản để nhận mã xác thực OTP
                </p>
              </div>
              <form onSubmit={handleForgotSend} className="flex flex-col gap-4">
                <Field
                  label="EMAIL TÀI KHOẢN"
                  value={forgotEmail}
                  onChange={setForgotEmail}
                  type="email"
                  placeholder="ban@email.com"
                />
                {error && <p className="text-red-600 text-xs">{error}</p>}
                <button
                  type="submit"
                  disabled={loading || !forgotEmail}
                  className="btn-primary flex items-center justify-center gap-2 disabled:opacity-40"
                >
                  {loading && <Spinner />} Gửi mã OTP
                </button>
              </form>
            </div>
          )}

          {/* ── FORGOT OTP ── */}
          {step === "forgot_otp" && (
            <div className="flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#FF5428]/10 flex items-center justify-center text-2xl">
                📧
              </div>
              <div className="text-center">
                <h3 className="font-display text-xl text-[#1A1A1A]">
                  Nhập mã OTP
                </h3>
                <p className="text-sm text-[#737373] mt-1">
                  Mã 6 chữ số đã gửi đến <strong>{forgotEmail}</strong>
                </p>
              </div>
              <OtpBoxes
                otp={forgotOtp}
                refs={forgotRefs}
                onChange={(i, v) => {
                  const n = [...forgotOtp]
                  n[i] = v.slice(-1)
                  if (!/^\d*$/.test(v)) return
                  setForgotOtp(n)
                  if (v && i < 5) forgotRefs.current[i + 1]?.focus()
                }}
                onKeyDown={(i, e) => {
                  if (e.key === "Backspace" && !forgotOtp[i] && i > 0)
                    forgotRefs.current[i - 1]?.focus()
                }}
              />
              <p className="text-xs text-[#737373]">
                {forgotTimer > 0 ? (
                  <>
                    Gửi lại sau{" "}
                    <strong className="text-[#FF5428]">{forgotTimer}s</strong>
                  </>
                ) : (
                  <button
                    className="text-[#FF5428] underline"
                    onClick={async () => {
                      try {
                        await api.auth.sendOtp(regEmail, "REGISTER")
                        setTimer(60)
                      } catch (e: any) {
                        setError(e.message)
                      }
                    }}
                  >
                    Gửi lại OTP
                  </button>
                )}
              </p>
              <p className="text-xs text-[#737373] bg-[#F5F5F5] rounded-lg px-3 py-1.5 w-full text-center">
                Xác thực email
              </p>
              <button
                onClick={handleForgotOtp}
                disabled={forgotOtp.join("").length < 6}
                className="btn-primary w-full disabled:opacity-40"
              >
                Xác nhận
              </button>
              <button
                onClick={resetToForm}
                className="text-sm text-[#737373] hover:text-[#FF5428]"
              >
                ← Quay lại
              </button>
            </div>
          )}

          {/* ── FORGOT RESET ── */}
          {step === "forgot_reset" && (
            <div className="flex flex-col gap-4">
              <div className="text-center mb-2">
                <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-2xl mx-auto mb-3">
                  🔒
                </div>
                <h3 className="font-display text-xl text-[#1A1A1A]">
                  Đặt mật khẩu mới
                </h3>
              </div>
              <form
                onSubmit={handleForgotReset}
                className="flex flex-col gap-4"
              >
                <Field
                  label="MẬT KHẨU MỚI"
                  value={newPw}
                  onChange={setNewPw}
                  type="password"
                  placeholder="Tối thiểu 6 ký tự"
                />
                <Field
                  label="XÁC NHẬN MẬT KHẨU"
                  value={newPw2}
                  onChange={setNewPw2}
                  type="password"
                  placeholder="Nhập lại mật khẩu mới"
                />
                {error && <p className="text-red-600 text-xs">{error}</p>}
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary flex items-center justify-center gap-2 disabled:opacity-40"
                >
                  {loading && <Spinner />} Đặt lại mật khẩu
                </button>
              </form>
            </div>
          )}

          {/* ── OTP REGISTER ── */}
          {step === "otp_register" && (
            <div className="flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#FF5428]/10 flex items-center justify-center text-2xl">
                📱
              </div>
              <div className="text-center">
                <h3 className="font-display text-xl text-[#1A1A1A]">
                  Xác thực số điện thoại
                </h3>
                <p className="text-sm text-[#737373] mt-1">
                  Mã OTP đã gửi đến <strong>{phone}</strong>
                </p>
              </div>
              <OtpBoxes
                otp={otp}
                refs={otpRefs}
                onChange={(i, v) => changeOtp(otp, setOtp, otpRefs, i, v)}
                onKeyDown={(i, e) => keyOtp(otp, otpRefs, i, e)}
              />
              {error && <p className="text-red-600 text-xs">{error}</p>}
              <p className="text-xs text-[#737373]">
                {timer > 0 ? (
                  <>
                    Gửi lại sau{" "}
                    <strong className="text-[#FF5428]">{timer}s</strong>
                  </>
                ) : (
                  <button
                    className="text-[#FF5428] underline"
                    onClick={async () => {
                      try {
                        await api.auth.sendOtp(forgotEmail, "RESET_PASSWORD")
                        setForgotTimer(60)
                      } catch (e: any) {
                        setError(e.message)
                      }
                    }}
                  >
                    Gửi lại
                  </button>
                )}
              </p>
              <p className="text-xs text-[#737373] bg-[#F5F5F5] rounded-lg px-3 py-1.5 w-full text-center"></p>
              <button
                onClick={handleOtpVerify}
                disabled={loading || otp.join("").length < 6}
                className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-40"
              >
                {loading && <Spinner />} Xác thực & Tạo tài khoản
              </button>
              <button
                onClick={() => setStep("form")}
                className="text-sm text-[#737373] hover:text-[#FF5428]"
              >
                ← Quay lại
              </button>
            </div>
          )}

          {/* ── MAIN FORM ── */}
          {step === "form" && (
            <>
              <div className="flex rounded-xl bg-[#F0F0F0] p-1 mb-5">
                {(["login", "register"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setTab(t)
                      setError("")
                    }}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                      tab === t
                        ? "bg-white shadow text-[#1A1A1A]"
                        : "text-[#737373]"
                    }`}
                  >
                    {t === "login" ? "Đăng nhập" : "Đăng ký"}
                  </button>
                ))}
              </div>

              {/* Social buttons */}
              <div className="flex flex-col gap-2 mb-5">
                {SOCIAL_BTNS.map((s) => (
                  <SocialBtn
                    key={s.id}
                    icon={s.icon}
                    label={s.label}
                    loading={socialLoading === s.id}
                    onClick={() => handleSocial(s.id)}
                  />
                ))}
              </div>
              <div className="flex items-center gap-3 mb-5">
                <div className="flex-1 h-px bg-[#F0F0F0]" />
                <span className="text-xs text-[#737373]">hoặc dùng email</span>
                <div className="flex-1 h-px bg-[#F0F0F0]" />
              </div>

              {tab === "login" ? (
                <form onSubmit={handleLogin} className="flex flex-col gap-4">
                  <Field
                    label="EMAIL"
                    value={email}
                    onChange={setEmail}
                    type="email"
                    placeholder="ban@email.com"
                  />
                  <div>
                    <label className="text-xs font-mono text-[#737373] block mb-1.5">
                      MẬT KHẨU
                    </label>
                    <div className="relative">
                      <input
                        type={showPw ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••"
                        className="input w-full pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#FF5428] text-xs"
                      >
                        {showPw ? "Ẩn" : "Hiện"}
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    {error ? (
                      <p className="text-red-600 text-xs">{error}</p>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setStep("forgot_email")
                        setForgotEmail(email)
                        setError("")
                      }}
                      className="text-xs text-[#FF5428] hover:underline"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                  <div className="text-xs text-[#737373] bg-[#F5F5F5] rounded-xl p-3">
                    <p className="font-semibold text-[#4A4A4A] mb-1"></p>
                    <p></p>
                    <p></p>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary flex items-center justify-center gap-2"
                  >
                    {loading && <Spinner />} Đăng nhập
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={handleRegisterForm}
                  className="flex flex-col gap-4"
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <Field
                        label="HỌ TÊN *"
                        value={name}
                        onChange={setName}
                        placeholder="Nguyễn Văn A"
                      />
                    </div>
                    <Field
                      label="EMAIL *"
                      value={regEmail}
                      onChange={setRegEmail}
                      type="email"
                      placeholder="ban@email.com"
                    />
                    <Field
                      label="SỐ ĐIỆN THOẠI *"
                      value={phone}
                      onChange={setPhone}
                      type="tel"
                      placeholder="09xxxxxxxx"
                    />
                    <div className="relative">
                      <label className="text-xs font-mono text-[#737373] block mb-1.5">
                        MẬT KHẨU *
                      </label>
                      <input
                        type={showPw ? "text" : "password"}
                        value={regPw}
                        onChange={(e) => setRegPw(e.target.value)}
                        placeholder="••••••"
                        className="input w-full pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        className="absolute right-3 bottom-2.5 text-[#737373] text-xs"
                      >
                        {showPw ? "Ẩn" : "Hiện"}
                      </button>
                    </div>
                    <div>
                      <label className="text-xs font-mono text-[#737373] block mb-1.5">
                        THÀNH PHỐ
                      </label>
                      <select
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="input w-full"
                      >
                        {CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="bg-[#F5F5F5] rounded-xl p-3 text-xs text-[#4A4A4A]">
                    💡 Mọi tài khoản mặc định là Người thuê. Sau khi đăng ký,
                    bạn có thể bật tính năng <strong>Cho thuê đồ</strong> bất cứ
                    lúc nào.
                  </div>
                  {error && <p className="text-red-600 text-xs">{error}</p>}
                  <button
                    type="submit"
                    disabled={loading || !name || !regEmail || !phone || !regPw}
                    className="btn-primary flex items-center justify-center gap-2 disabled:opacity-40"
                  >
                    {loading && <Spinner />} Tiếp theo — Xác thực OTP
                  </button>
                  <p className="text-center text-xs text-[#737373]">
                    Bằng cách đăng ký, bạn đồng ý với{" "}
                    <span className="text-[#FF5428] cursor-pointer hover:underline">
                      Điều khoản dịch vụ
                    </span>{" "}
                    và{" "}
                    <span className="text-[#FF5428] cursor-pointer hover:underline">
                      Chính sách bảo mật
                    </span>
                  </p>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  placeholder?: string
}) {
  return (
    <div>
      <label className="text-xs font-mono text-[#737373] block mb-1.5">
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input w-full"
      />
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// HOME SCREEN (A1)
// ═══════════════════════════════════════════════════════════════════════════════
function HomeScreen({
  items,
  user,
  onSelect,
  favorites,
  onToggleFav,
  onAuthClick,
  setScreen,
  userCity,
  onSearch,
}: {
  items: Item[]
  user: User | null
  onSelect: (i: Item) => void
  favorites: number[]
  onToggleFav: (id: number) => void
  onAuthClick: () => void
  setScreen: (s: Screen) => void
  userCity: string
  onSearch: (query: string, city: string, category?: string) => void
}) {
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null)
  const [aiResult, setAiResult] = useState<string[] | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [city, setCity] = useState(userCity)
  const [keyword, setKeyword] = useState("")

  function handleAI(ev: string) {
    if (selectedEvent === ev) {
      setSelectedEvent(null)
      setAiResult(null)
      return
    }
    setSelectedEvent(ev)
    setAiLoading(true)
    setAiResult(null)
    setTimeout(() => {
      setAiResult(AI_MAP[ev] ?? [])
      setAiLoading(false)
    }, 1100)
  }

  const displayed = items
    .filter((i) => i.status === "active" && i.ownerKyc === "verified")
    .filter((i) => i.city === city)
    .filter((i) => (aiResult ? aiResult.includes(i.category) : true))
    .slice(0, 6)
  const visualCatalog = items.length > 0 ? items : ITEMS
  const visualItems = [
    visualCatalog.find(
      (item) => item.category === "Máy ảnh" && item.status === "active",
    ),
    visualCatalog.find(
      (item) => item.category === "Đồ cắm trại" && item.status === "active",
    ),
    visualCatalog.find(
      (item) => item.category === "Váy & Đầm" && item.status === "active",
    ),
  ].filter((item): item is Item => Boolean(item))
  const categoryCards = [
    {
      label: "Tất cả",
      category: "",
      description: "Khám phá mọi món",
      icon: "✦",
    },
    ...CATEGORIES.map((category) => ({
      label: category,
      category,
      description:
        category === "Váy & Đầm"
          ? "Dự tiệc, sự kiện"
          : category === "Máy ảnh"
            ? "Chụp ảnh, quay phim"
            : category === "Đồ cắm trại"
              ? "Du lịch, dã ngoại"
              : category === "Âm thanh"
                ? "Đàn, âm thanh"
                : category === "Phụ kiện chụp ảnh"
                  ? "Thiết bị chụp hình"
                  : "Trang trí, tổ chức",
      icon:
        category === "Váy & Đầm"
          ? "👗"
          : category === "Máy ảnh"
            ? "📷"
            : category === "Đồ cắm trại"
              ? "⛺"
              : category === "Âm thanh"
                ? "🎸"
                : category === "Phụ kiện chụp ảnh"
                  ? "💡"
                  : "🎉",
    })),
  ]
  const verifiedOwners = new Set(
    items
      .filter(
        (item) => item.status === "active" && item.ownerKyc === "verified",
      )
      .map((item) => item.ownerId),
  ).size
  const ratedItems = items.filter((item) => item.reviewCount > 0)
  const averageRating = ratedItems.length
    ? (
        ratedItems.reduce((total, item) => total + item.rating, 0) /
        ratedItems.length
      ).toFixed(1)
    : "—"

  return (
    <div className="min-h-screen bg-[#F3F9FA]">
      <section className="market-hero relative overflow-hidden px-5 pb-8 pt-10 sm:px-8 sm:pt-12 lg:pb-10 lg:pt-14">
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-4">
          <div className="relative z-10">
            <p className="mb-4 text-xs font-mono uppercase tracking-[0.18em] text-[#45616B]">
              CHỢ THUÊ THEO NGÀY <span className="text-[#FF5428]">·</span> KÝ
              QUỸ BẢO VỆ
            </p>
            <h1 className="max-w-3xl text-6xl font-extrabold uppercase leading-[0.88] text-[#071C24] sm:text-7xl lg:text-[clamp(4.5rem,7.6vw,7rem)]">
              Đồ cần dùng
              <br />
              <span className="text-[#FF5428]">săn lịch</span>
              <br className="hidden sm:block" /> ngay hôm nay
            </h1>
            <p className="mb-6 mt-5 max-w-xl text-base leading-relaxed text-[#45616B] sm:text-lg">
              Váy dự tiệc, máy ảnh, đồ cắm trại — xem lịch trống và giá thuê mỗi
              ngày.
            </p>
            <div className="mb-7 flex flex-wrap gap-2">
              {[
                ["✓", "Ký quỹ an toàn"],
                ["↗", "Linh hoạt nhận/trả"],
                ["♥", "Đa dạng lựa chọn"],
              ].map(([icon, label]) => (
                <div
                  key={label}
                  className="flex items-center gap-2 rounded-2xl border border-white/80 bg-white/80 px-3 py-2 text-xs font-semibold text-[#183B48] shadow-sm backdrop-blur"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E4F5EF] text-sm text-[#16845B]">
                    {icon}
                  </span>
                  {label}
                </div>
              ))}
            </div>
          </div>

          <div className="market-showcase relative mx-auto h-[340px] w-full max-w-[570px] sm:h-[430px] lg:h-[460px]">
            <div className="market-showcase-orbit" />
            {visualItems.length > 0 ? (
              visualItems.map((item, index) => (
                <div
                  key={item.id}
                  className={`market-showcase-card market-showcase-card-${index + 1} group`}
                  aria-label={item.title}
                  role="img"
                >
                  <img src={item.images[0]} alt={item.title} />
                  <span className="market-showcase-caption">
                    <strong>{item.category}</strong>
                    <span>Từ {fmt(item.dailyPrice)}/ngày</span>
                  </span>
                </div>
              ))
            ) : (
              <div className="market-showcase-empty">
                <span>✦</span>
                <p>Món đồ cho mọi dịp</p>
              </div>
            )}
            <p className="market-showcase-note">
              Sử dụng thông minh
              <br />
              Sống tiện hơn
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSearch(keyword, city)
          }}
          className="market-search relative z-20 mx-auto mt-4 grid max-w-7xl gap-0 overflow-hidden rounded-[28px] border border-white bg-white/95 sm:grid-cols-[1fr_0.55fr_auto] sm:rounded-full"
        >
          <label className="flex min-w-0 items-center gap-3 px-5 py-4 sm:px-7">
            <span className="text-xl text-[#FF5428]" aria-hidden="true">
              ⌕
            </span>
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full min-w-0 bg-transparent text-sm text-[#071C24] outline-none placeholder:text-[#70838A]"
              placeholder="Bạn muốn thuê món gì?"
              aria-label="Tìm sản phẩm"
            />
          </label>
          <label className="flex items-center gap-3 border-t border-[#E6EEF1] px-5 py-4 text-sm text-[#45616B] sm:border-l sm:border-t-0 sm:px-6">
            <span className="text-lg text-[#FF5428]" aria-hidden="true">
              ⌖
            </span>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full bg-transparent outline-none"
              aria-label="Chọn thành phố"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c === "TP.HCM" ? "TP. Hồ Chí Minh" : c}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="market-search-submit flex items-center justify-center gap-2 bg-[#FF5428] px-8 py-4 text-sm font-semibold text-white transition-colors hover:bg-[#E8451D] sm:m-1.5 sm:rounded-full"
          >
            <span aria-hidden="true">⌕</span> Tìm thuê
          </button>
        </form>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-4 sm:px-8">
        <div className="market-category-list">
          {categoryCards.map((category, index) => {
            const item = visualCatalog.find(
              (candidate) =>
                candidate.status === "active" &&
                (!category.category ||
                  candidate.category === category.category),
            )
            const count = items.filter(
              (candidate) =>
                candidate.status === "active" &&
                (!category.category ||
                  candidate.category === category.category),
            ).length
            return (
              <button
                key={category.label}
                onClick={() => onSearch("", city, category.category)}
                className={`market-category-tile ${
                  index === 0 ? "is-active" : ""
                }`}
              >
                <span className="market-category-art">
                  {item ? <img src={item.images[0]} alt="" /> : category.icon}
                </span>
                <span className="market-category-copy">
                  <strong>{category.label}</strong>
                  <span>{category.description}</span>
                  <small>
                    {items.length > 0 ? `${count} món` : "Khám phá ngay"}
                  </small>
                </span>
                <span className="market-category-arrow" aria-hidden="true">
                  ›
                </span>
              </button>
            )
          })}
        </div>

        <div className="market-trust-strip" aria-label="Thông tin nền tảng">
          <div>
            <span className="market-trust-icon trust-orange">♥</span>
            <p>
              <strong>
                {items.length > 0
                  ? `${items.filter((item) => item.status === "active").length}+`
                  : "Escrow"}
              </strong>
              <span>
                {items.length > 0 ? "Món đồ đang cho thuê" : "Bảo vệ giao dịch"}
              </span>
            </p>
          </div>
          <div>
            <span className="market-trust-icon trust-green">✓</span>
            <p>
              <strong>{items.length > 0 ? `${verifiedOwners}+` : "KYC"}</strong>
              <span>Chủ đồ đã xác thực</span>
            </p>
          </div>
          <div>
            <span className="market-trust-icon trust-blue">⌖</span>
            <p>
              <strong>{CITIES.length}</strong>
              <span>Thành phố phục vụ</span>
            </p>
          </div>
          <div>
            <span className="market-trust-icon trust-purple">★</span>
            <p>
              <strong>
                {ratedItems.length > 0 ? `${averageRating}/5` : "AI"}
              </strong>
              <span>
                {ratedItems.length > 0
                  ? "Đánh giá cộng đồng"
                  : "Gợi ý theo dịp"}
              </span>
            </p>
          </div>
        </div>
      </section>

      <section
        id="event-suggestions"
        className="border-y border-[#DCE8E9] bg-white/70 px-5 py-6 sm:px-8"
      >
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-[#70838A]">
                Gợi ý theo dịp
              </p>
              <h2 className="text-2xl font-bold uppercase text-[#071C24]">
                Bạn sắp có kế hoạch gì?
              </h2>
            </div>
            {aiResult && (
              <button
                onClick={() => {
                  setAiResult(null)
                  setSelectedEvent(null)
                }}
                className="text-sm font-semibold text-[#E8451D]"
              >
                Xóa gợi ý
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {EVENT_TYPES.map((ev) => (
              <button
                key={ev}
                onClick={() => handleAI(ev)}
                className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                  selectedEvent === ev
                    ? "border-[#FF5428] bg-[#FF5428] text-white"
                    : "border-[#DCE8E9] bg-white text-[#45616B] hover:border-[#FF5428] hover:text-[#E8451D]"
                }`}
              >
                {ev === "Đám cưới"
                  ? "💍"
                  : ev === "Cắm trại"
                    ? "⛺"
                    : ev === "Chụp ảnh"
                      ? "📷"
                      : ev === "Sinh nhật"
                        ? "🎂"
                        : ev === "Dã ngoại"
                          ? "🌿"
                          : "🎊"}{" "}
                {ev}
              </button>
            ))}
          </div>
          {aiLoading && (
            <div className="flex items-center gap-2 mt-3 text-sm text-[#70838A]">
              <Spinner sm /> Đang tìm món phù hợp với dịp {selectedEvent}...
            </div>
          )}
          {aiResult && !aiLoading && (
            <p className="mt-3 text-xs text-[#56827F]">
              Đã lọc theo danh mục phù hợp: {aiResult.join(" · ")}
            </p>
          )}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 py-10 sm:px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-3xl font-bold uppercase text-[#071C24]">
              {selectedEvent
                ? `Gợi ý cho ${selectedEvent}`
                : "Đang được quan tâm tại " + city}
            </h2>
            <p className="text-sm text-[#70838A] mt-1">
              {displayed.length} sản phẩm · Ưu tiên món còn lịch và chủ đã xác
              minh
            </p>
          </div>
          <button
            onClick={() => onSearch("", city)}
            className="hidden sm:block text-sm font-semibold text-[#E8451D] hover:underline"
          >
            Xem tất cả →
          </button>
        </div>
        {displayed.length === 0 ? (
          <div className="text-center py-16 text-[#737373]">
            <p className="text-4xl mb-3">🔍</p>
            <p className="font-display text-xl text-[#1A1A1A] mb-2">
              Chưa có sản phẩm tại {city}
            </p>
            <p className="text-sm">Thử đổi thành phố hoặc bỏ lọc sự kiện</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayed.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onSelect={onSelect}
                favorites={favorites}
                onToggleFav={onToggleFav}
                onAuthClick={onAuthClick}
                user={user}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// ITEM CARD (shared)
// ═══════════════════════════════════════════════════════════════════════════════
function ItemCard({
  item,
  onSelect,
  favorites,
  onToggleFav,
  onAuthClick,
  user,
  layout = "grid",
}: {
  item: Item
  onSelect: (i: Item) => void
  favorites: number[]
  onToggleFav: (id: number) => void
  onAuthClick: () => void
  user: User | null
  layout?: "grid" | "list"
}) {
  const avLabels: Record<string, string> = {
    available: "Còn trống",
    almost_full: "Sắp hết chỗ",
    unavailable: "Hết hàng",
  }
  const avCls: Record<string, string> = {
    available: "bg-emerald-500",
    almost_full: "bg-amber-500",
    unavailable: "bg-red-500",
  }
  return (
    <article
      className={`group overflow-hidden rounded-2xl border border-[#DCE8E9] bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FFB39E] hover:shadow-lg ${
        layout === "list" ? "sm:flex" : ""
      }`}
    >
      <div
        className={`relative overflow-hidden bg-[#EAF3F4] cursor-pointer ${
          layout === "list"
            ? "aspect-[4/3] sm:aspect-auto sm:h-48 sm:w-64 sm:flex-none"
            : "aspect-[4/3]"
        }`}
        onClick={() => onSelect(item)}
      >
        <img
          src={item.images[0]}
          alt={item.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute top-3 left-3 flex gap-1.5">
          <span
            className={`flex items-center gap-1 text-[10px] font-mono text-white px-2 py-0.5 rounded-full ${avCls[item.availability]}`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-white/70 inline-block" />
            {avLabels[item.availability]}
          </span>
          {item.ownerKyc === "verified" && (
            <span className="text-[10px] font-mono bg-white/90 text-emerald-700 px-2 py-0.5 rounded-full">
              ✓ Chủ xác thực
            </span>
          )}
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation()
            if (!user) {
              onAuthClick()
              return
            }
            onToggleFav(item.id)
          }}
          className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-base shadow transition-all ${
            favorites.includes(item.id)
              ? "bg-[#FF5428] text-white"
              : "bg-white/80 text-[#737373] hover:bg-white hover:text-[#FF5428]"
          }`}
        >
          {favorites.includes(item.id) ? "♥" : "♡"}
        </button>
      </div>
      <div
        className={`cursor-pointer p-4 ${
          layout === "list" ? "flex flex-1 flex-col justify-center sm:px-6" : ""
        }`}
        onClick={() => onSelect(item)}
      >
        <p className="text-[10px] font-mono text-[#737373] uppercase tracking-wider mb-1">
          {item.category} · {item.city}
        </p>
        <h3 className="mb-2 truncate font-display text-base leading-snug text-[#102832]">
          {item.title}
        </h3>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Stars n={item.rating} />
            <span className="text-xs text-[#737373] font-mono">
              {item.rating} ({item.reviewCount})
            </span>
          </div>
          <div className="text-right">
            <p className="font-mono text-sm font-semibold text-[#E8451D]">
              {fmt(item.dailyPrice)}
            </p>
            <p className="text-[10px] text-[#737373]">/ngày</p>
          </div>
        </div>
      </div>
    </article>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// PRODUCT LIST (A2)
// ═══════════════════════════════════════════════════════════════════════════════
function ProductsScreen({
  items,
  user,
  onSelect,
  favorites,
  onToggleFav,
  onAuthClick,
  initialSearch = "",
  initialCity = "",
  initialCategory = "",
}: {
  items: Item[]
  user: User | null
  onSelect: (i: Item) => void
  favorites: number[]
  onToggleFav: (id: number) => void
  onAuthClick: () => void
  initialSearch?: string
  initialCity?: string
  initialCategory?: string
}) {
  const [cat, setCat] = useState(initialCategory)
  const [city, setCity] = useState(initialCity)
  const [avail, setAvail] = useState("")
  const [priceMin, setPriceMin] = useState("")
  const [priceMax, setPriceMax] = useState("")
  const [sortBy, setSortBy] = useState("rating")
  const [search, setSearch] = useState(initialSearch)
  const [tag, setTag] = useState("")
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")

  const filtered = items
    .filter((i) => i.status === "active" && i.ownerKyc === "verified")
    .filter((i) => !cat || i.category === cat)
    .filter((i) => !city || i.city === city)
    .filter((i) => !avail || i.availability === avail)
    .filter((i) => !priceMin || i.dailyPrice >= Number(priceMin))
    .filter((i) => !priceMax || i.dailyPrice <= Number(priceMax))
    .filter((i) => !tag || i.tags.includes(tag))
    .filter(
      (i) =>
        !search ||
        [i.title, i.category, i.city, ...i.tags].some((value) =>
          value.toLowerCase().includes(search.toLowerCase()),
        ),
    )
    .sort((a, b) =>
      sortBy === "rating"
        ? b.rating - a.rating
        : sortBy === "price_asc"
          ? a.dailyPrice - b.dailyPrice
          : sortBy === "price_desc"
            ? b.dailyPrice - a.dailyPrice
            : b.id - a.id,
    )
  const categoryItems = items.filter(
    (item) => item.status === "active" && item.ownerKyc === "verified",
  )
  const visualCategoryItems = CATEGORIES.map(
    (category) =>
      categoryItems.find((item) => item.category === category) ??
      ITEMS.find(
        (item) =>
          item.category === category &&
          item.status === "active" &&
          item.ownerKyc === "verified",
      ),
  ).filter((item): item is Item => Boolean(item))
  const categoryImage =
    visualCategoryItems.find((item) => item.category === cat)?.images[0] ??
    visualCategoryItems[0]?.images[0]
  const availableTags = Array.from(
    new Set(
      categoryItems
        .filter((item) => !cat || item.category === cat)
        .flatMap((item) => item.tags),
    ),
  )
  const activeFilters = [
    cat && { label: cat, clear: () => setCat("") },
    city && { label: city, clear: () => setCity("") },
    avail && {
      label:
        avail === "available"
          ? "Còn trống"
          : avail === "almost_full"
            ? "Sắp hết chỗ"
            : "Hết hàng",
      clear: () => setAvail(""),
    },
    (priceMin || priceMax) && {
      label: `${priceMin || "0"} – ${priceMax || "Không giới hạn"} ₫`,
      clear: () => {
        setPriceMin("")
        setPriceMax("")
      },
    },
    tag && { label: tag, clear: () => setTag("") },
  ].filter((filter): filter is { label: string; clear: () => void } =>
    Boolean(filter),
  )
  const resetFilters = () => {
    setCat("")
    setCity("")
    setAvail("")
    setPriceMin("")
    setPriceMax("")
    setSearch("")
    setTag("")
  }

  return (
    <div className="min-h-screen bg-[#F3F9FA]">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-8">
        <nav
          aria-label="Đường dẫn"
          className="mb-4 flex items-center gap-2 text-xs text-[#70838A]"
        >
          <span>Trang chủ</span>
          <span>›</span>
          <span>Danh mục</span>
          {cat && (
            <>
              <span>›</span>
              <span className="font-semibold text-[#183B48]">{cat}</span>
            </>
          )}
        </nav>

        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1 text-xs font-mono uppercase tracking-[0.16em] text-[#70838A]">
              Muốn thuê · Muốn chợ
            </p>
            <h1 className="font-display text-3xl font-bold text-[#071C24] sm:text-4xl">
              {cat || "Danh mục sản phẩm"}
            </h1>
            <p className="mt-1 text-sm text-[#45616B]">
              {cat
                ? `Tìm món ${cat.toLowerCase()} phù hợp cho kế hoạch của bạn`
                : "Khám phá món đồ cho thuê phù hợp với nhu cầu của bạn"}
            </p>
          </div>
          <label className="flex w-full items-center gap-3 rounded-2xl border border-[#DCE8E9] bg-white px-4 py-3 shadow-sm sm:max-w-sm">
            <span className="text-lg text-[#FF5428]" aria-hidden="true">
              ⌕
            </span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={
                cat ? `Tìm trong danh mục ${cat}...` : "Tìm kiếm sản phẩm..."
              }
              aria-label="Tìm kiếm sản phẩm"
              className="w-full bg-transparent text-sm outline-none placeholder:text-[#9AA9AE]"
            />
          </label>
        </div>

        {categoryImage && (
          <section className="relative mb-6 flex min-h-36 items-center overflow-hidden rounded-3xl bg-[#FFF0E8] sm:min-h-40">
            <div className="relative z-10 max-w-xl px-6 py-6 sm:px-9">
              <p className="mb-2 text-xs font-mono uppercase tracking-[0.15em] text-[#C4602A]">
                Gợi ý dành cho bạn
              </p>
              <h2 className="max-w-md text-2xl font-bold leading-tight text-[#102832] sm:text-3xl">
                {cat
                  ? `Tìm đúng món ${cat.toLowerCase()} bạn cần`
                  : "Tìm đúng món đồ bạn cần"}
              </h2>
              <p className="mt-1 text-sm text-[#526C75]">
                Lựa chọn đa dạng, giá thuê tốt, gần bạn
              </p>
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById("rental-results")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
                className="mt-4 rounded-full bg-[#FF5428] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#E8451D]"
              >
                Khám phá ngay <span aria-hidden="true">→</span>
              </button>
            </div>
            <img
              src={categoryImage}
              alt=""
              className="absolute inset-y-0 right-0 h-full w-2/3 object-cover object-center opacity-25 sm:w-1/2 sm:opacity-90"
            />
            <div className="absolute inset-y-0 right-0 w-3/4 bg-gradient-to-r from-[#FFF0E8] via-[#FFF0E8]/75 to-transparent sm:w-2/3" />
          </section>
        )}

        <section aria-labelledby="browse-categories" className="mb-7">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2
                id="browse-categories"
                className="text-xl font-bold text-[#102832]"
              >
                {cat ? "Khám phá danh mục khác" : "Tất cả danh mục"}
              </h2>
              <p className="text-xs text-[#70838A]">
                Khám phá theo nhu cầu của bạn
              </p>
            </div>
            <span className="text-xs font-semibold text-[#C4602A]">
              {CATEGORIES.length} danh mục
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CATEGORIES.map((category) => {
              const example = visualCategoryItems.find(
                (item) => item.category === category,
              )
              const count = categoryItems.filter(
                (item) => item.category === category,
              ).length
              const selected = cat === category
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCat(selected ? "" : category)}
                  className={`group overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                    selected
                      ? "border-[#FF5428] ring-2 ring-[#FF5428]/15"
                      : "border-[#DCE8E9] hover:border-[#FFB39E]"
                  }`}
                >
                  <div className="h-24 overflow-hidden bg-[#EAF3F4]">
                    {example ? (
                      <img
                        src={example.images[0]}
                        alt=""
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="grid h-full place-items-center text-3xl text-[#FF5428]">
                        ✦
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-semibold text-[#183B48]">
                      {category}
                    </p>
                    <p className="mt-1 text-xs text-[#70838A]">
                      {count} sản phẩm
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        <div
          id="rental-results"
          className="grid items-start gap-5 lg:grid-cols-[250px_minmax(0,1fr)]"
        >
          <aside className="rounded-2xl border border-[#DCE8E9] bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold text-[#102832]">
                ⚑ Bộ lọc tìm kiếm
              </h2>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#FF5428] hover:underline"
              >
                Xóa tất cả
              </button>
            </div>
            <div className="space-y-4">
              <label className="block">
                <span className="label">DANH MỤC</span>
                <select
                  value={cat}
                  onChange={(event) => setCat(event.target.value)}
                  className="input mt-1 w-full"
                >
                  <option value="">Tất cả danh mục</option>
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label">THÀNH PHỐ / KHU VỰC</span>
                <select
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                  className="input mt-1 w-full"
                >
                  <option value="">Tất cả thành phố</option>
                  {CITIES.map((place) => (
                    <option key={place} value={place}>
                      {place}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset>
                <legend className="label mb-2">TÌNH TRẠNG</legend>
                {[
                  ["", "Tất cả"],
                  ["available", "Còn trống"],
                  ["almost_full", "Sắp hết chỗ"],
                  ["unavailable", "Đang được thuê"],
                ].map(([value, label]) => (
                  <label
                    key={value}
                    className="flex cursor-pointer items-center gap-2 py-1.5 text-sm text-[#45616B]"
                  >
                    <input
                      type="radio"
                      name="availability"
                      checked={avail === value}
                      onChange={() => setAvail(value)}
                      className="accent-[#FF5428]"
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <div>
                <span className="label">KHOẢNG GIÁ (₫/NGÀY)</span>
                <div className="mt-1 flex gap-2">
                  <input
                    type="number"
                    min="0"
                    value={priceMin}
                    onChange={(event) => setPriceMin(event.target.value)}
                    placeholder="Từ"
                    className="input w-full"
                    aria-label="Giá tối thiểu"
                  />
                  <input
                    type="number"
                    min="0"
                    value={priceMax}
                    onChange={(event) => setPriceMax(event.target.value)}
                    placeholder="Đến"
                    className="input w-full"
                    aria-label="Giá tối đa"
                  />
                </div>
              </div>
              {availableTags.length > 0 && (
                <label className="block">
                  <span className="label">DỊP SỬ DỤNG</span>
                  <select
                    value={tag}
                    onChange={(event) => setTag(event.target.value)}
                    className="input mt-1 w-full"
                  >
                    <option value="">Tất cả nhu cầu</option>
                    {availableTags.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById("rental-results")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
                className="w-full rounded-xl bg-[#FF5428] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#E8451D]"
              >
                ⌕ Xem kết quả
              </button>
              <button
                type="button"
                onClick={resetFilters}
                className="w-full rounded-xl border border-[#DCE8E9] px-4 py-2.5 text-sm text-[#45616B] transition hover:border-[#FF5428] hover:text-[#E8451D]"
              >
                ↺ Xóa bộ lọc
              </button>
              <div className="rounded-xl bg-[#FFF7E9] p-3 text-xs leading-relaxed text-[#775A2D]">
                💡 Mẹo nhỏ
                <br />
                Chọn khu vực và mức giá để tìm món đồ gần bạn hơn.
              </div>
            </div>
          </aside>

          <section aria-label="Kết quả thuê">
            <div className="mb-4 rounded-2xl border border-[#DCE8E9] bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#102832]">
                    {cat ? `${cat} cho thuê` : "Tất cả sản phẩm cho thuê"}
                  </h2>
                  <p className="text-sm text-[#70838A]">
                    Tìm thấy{" "}
                    <strong className="text-[#FF5428]">
                      {filtered.length}
                    </strong>{" "}
                    sản phẩm phù hợp
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-xs text-[#70838A]">
                    Sắp xếp
                    <select
                      value={sortBy}
                      onChange={(event) => setSortBy(event.target.value)}
                      className="input py-2"
                    >
                      <option value="rating">Phổ biến nhất</option>
                      <option value="price_asc">Giá tăng dần</option>
                      <option value="price_desc">Giá giảm dần</option>
                      <option value="newest">Mới nhất</option>
                    </select>
                  </label>
                  <div
                    className="hidden rounded-xl border border-[#DCE8E9] p-1 sm:flex"
                    aria-label="Kiểu hiển thị"
                  >
                    <button
                      type="button"
                      aria-label="Hiển thị dạng lưới"
                      aria-pressed={viewMode === "grid"}
                      onClick={() => setViewMode("grid")}
                      className={`rounded-lg px-2.5 py-1.5 ${
                        viewMode === "grid"
                          ? "bg-[#FF5428] text-white"
                          : "text-[#70838A]"
                      }`}
                    >
                      ▦
                    </button>
                    <button
                      type="button"
                      aria-label="Hiển thị dạng danh sách"
                      aria-pressed={viewMode === "list"}
                      onClick={() => setViewMode("list")}
                      className={`rounded-lg px-2.5 py-1.5 ${
                        viewMode === "list"
                          ? "bg-[#FF5428] text-white"
                          : "text-[#70838A]"
                      }`}
                    >
                      ☰
                    </button>
                  </div>
                </div>
              </div>
              {activeFilters.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E6EEF1] pt-3">
                  <span className="text-xs font-semibold text-[#45616B]">
                    Bộ lọc đang áp dụng:
                  </span>
                  {activeFilters.map((filter) => (
                    <button
                      key={filter.label}
                      type="button"
                      onClick={filter.clear}
                      className="rounded-full border border-[#DCE8E9] bg-[#F3F9FA] px-3 py-1 text-xs text-[#45616B] hover:border-[#FF5428]"
                    >
                      {filter.label}{" "}
                      <span className="ml-1 text-[#70838A]">×</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="ml-auto text-xs font-semibold text-[#FF5428] hover:underline"
                  >
                    Xóa tất cả
                  </button>
                </div>
              )}
            </div>
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#DCE8E9] bg-white py-16 text-center">
                <p className="mb-3 text-4xl">🔍</p>
                <p className="font-display text-xl text-[#102832]">
                  Không tìm thấy sản phẩm phù hợp
                </p>
                <p className="mt-1 text-sm text-[#70838A]">
                  Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-xl bg-[#FF5428] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              <div
                className={
                  viewMode === "grid"
                    ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
                    : "grid gap-3"
                }
              >
                {filtered.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onSelect={onSelect}
                    favorites={favorites}
                    onToggleFav={onToggleFav}
                    onAuthClick={onAuthClick}
                    user={user}
                    layout={viewMode}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// INTERACTIVE CALENDAR
// ═══════════════════════════════════════════════════════════════════════════════
const MONTH_NAMES = [
  "Tháng 1",
  "Tháng 2",
  "Tháng 3",
  "Tháng 4",
  "Tháng 5",
  "Tháng 6",
  "Tháng 7",
  "Tháng 8",
  "Tháng 9",
  "Tháng 10",
  "Tháng 11",
  "Tháng 12",
]
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

function RentalCalendar({
  itemId,
  start,
  end,
  onSelect,
}: {
  itemId: number
  start: string
  end: string
  onSelect: (s: string, e: string) => void
}) {
  const booked = BOOKED_DAYS[itemId] ?? []
  const [selecting, setSelecting] = useState<"start" | "end">("start")
  const [hov, setHov] = useState<string | null>(null)
  const [year, setYear] = useState(2026)
  const [month, setMonth] = useState(9) // 1-indexed

  function isoDate(y: number, m: number, d: number) {
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
  }
  function isBooked(d: number) {
    return booked.includes(d) && month === 9 && year === 2026
  }
  function isInRange(iso: string) {
    if (!start) return false
    const hi = end || hov || start
    const [lo, hiS] = [start, hi].sort()
    return iso > lo && iso < hiS
  }
  const today = isoDate(2026, 9, 19)

  function click(d: number) {
    const iso = isoDate(year, month, d)
    if (isBooked(d)) return
    if (selecting === "start") {
      onSelect(iso, "")
      setSelecting("end")
    } else {
      if (iso <= start) {
        onSelect(iso, "")
      } else {
        onSelect(start, iso)
        setSelecting("start")
      }
    }
  }
  function prevMonth() {
    if (month === 1) {
      setYear((y) => y - 1)
      setMonth(12)
    } else {
      setMonth((m) => m - 1)
    }
  }
  function nextMonth() {
    if (month === 12) {
      setYear((y) => y + 1)
      setMonth(1)
    } else {
      setMonth((m) => m + 1)
    }
  }

  const daysInMonth = DAYS_IN_MONTH[month - 1]
  const firstDow = new Date(year, month - 1, 1).getDay() // 0=Sun

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <button
          onClick={prevMonth}
          className="w-8 h-8 rounded-lg hover:bg-[#F0F0F0] flex items-center justify-center text-[#4A4A4A] transition-colors"
        >
          ‹
        </button>
        <p className="text-sm font-semibold text-[#1A1A1A]">
          {MONTH_NAMES[month - 1]} / {year}
        </p>
        <button
          onClick={nextMonth}
          className="w-8 h-8 rounded-lg hover:bg-[#F0F0F0] flex items-center justify-center text-[#4A4A4A] transition-colors"
        >
          ›
        </button>
      </div>
      <p className="text-xs font-mono text-[#FF5428] text-center mb-3">
        {selecting === "start" ? "→ Chọn ngày bắt đầu" : "→ Chọn ngày kết thúc"}
      </p>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-[#737373] font-mono mb-1.5">
        {["CN", "T2", "T3", "T4", "T5", "T6", "T7"].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: firstDow }).map((_, i) => (
          <div key={`e${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
          const iso = isoDate(year, month, d)
          const bk = isBooked(d)
          const isStart = iso === start
          const isEnd = iso === end
          const inR = isInRange(iso)
          const isToday = iso === today
          return (
            <button
              key={d}
              onClick={() => click(d)}
              onMouseEnter={() => setHov(iso)}
              onMouseLeave={() => setHov(null)}
              disabled={bk}
              className={`h-9 flex items-center justify-center rounded-lg text-sm transition-all
                ${
                  bk
                    ? "bg-[#FF5428]/15 text-[#FF5428] line-through cursor-not-allowed opacity-60"
                    : "cursor-pointer"
                }
                ${isStart || isEnd ? "bg-[#FF5428] text-white font-bold" : ""}
                ${inR && !bk ? "bg-[#FF5428]/10 text-[#FF5428]" : ""}
                ${
                  isToday && !isStart && !isEnd
                    ? "ring-2 ring-[#FF5428] font-semibold"
                    : ""
                }
                ${
                  !bk && !isStart && !isEnd && !inR
                    ? "hover:bg-[#F0F0F0] text-[#1A1A1A]"
                    : ""
                }`}
            >
              {d}
            </button>
          )
        })}
      </div>
      <div className="flex gap-4 mt-3 text-xs text-[#737373]">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-[#FF5428]/20 inline-block" />
          Đã đặt
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-[#FF5428] inline-block" />
          Đã chọn
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded ring-2 ring-[#FF5428] inline-block" />
          Hôm nay
        </span>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// DETAIL SCREEN (A3)
// ═══════════════════════════════════════════════════════════════════════════════
function DetailScreen({
  item,
  reviews,
  user,
  onBack,
  onCheckout,
  favorites,
  onToggleFav,
  onAuthClick,
  onAddToCart,
  onOpenShop,
}: {
  item: Item
  reviews: Review[]
  user: User | null
  onBack: () => void
  onCheckout: (item: Item, start: string, end: string) => void
  favorites: number[]
  onToggleFav: (id: number) => void
  onAuthClick: () => void
  onAddToCart: (item: Item, start: string, end: string) => void
  onOpenShop: (ownerId: number) => void
}) {
  const [mainImg, setMainImg] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const [start, setStart] = useState("")
  const [end, setEnd] = useState("")
  const [aiChecked, setAiChecked] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiWarn, setAiWarn] = useState(false)
  const [msgOpen, setMsgOpen] = useState(false)
  const [msgSent, setMsgSent] = useState(false)
  const [msg, setMsg] = useState("")
  const booked = BOOKED_DAYS[item.id] ?? []
  const days = daysBetween(start, end)
  const rental = days * item.dailyPrice
  const service = Math.round(rental * 0.05)
  const itemReviews = reviews.filter((r) => r.itemId === item.id)
  const availabilityLabel = {
    available: "Còn hàng",
    almost_full: "Sắp hết chỗ",
    unavailable: "Hết hàng",
  }[item.availability]

  function checkAI() {
    if (!start) return
    setAiLoading(true)
    setAiChecked(false)
    setTimeout(() => {
      const d = +start.split("-")[2]
      setAiWarn(booked.includes(d) || booked.includes(d + 1))
      setAiChecked(true)
      setAiLoading(false)
    }, 800)
  }

  return (
    <div className="detail-page min-h-screen">
      <div className="detail-layout max-w-7xl mx-auto px-6 py-8 grid lg:grid-cols-[minmax(0,1.12fr)_minmax(360px,0.88fr)] gap-8">
        <div>
          <button
            onClick={onBack}
            className="detail-back-link flex items-center gap-2 text-sm text-[#4A4A4A] hover:text-[#FF5428] mb-5 transition-colors"
          >
            <span aria-hidden="true">‹</span> Trang chủ{" "}
            <span aria-hidden="true">›</span> Máy ảnh{" "}
            <span aria-hidden="true">›</span> {item.title}
          </button>
          {/* Gallery */}
          <div className="detail-gallery mb-6">
            <div
              className="detail-gallery-main aspect-[16/10] rounded-3xl overflow-hidden bg-[#F0F0F0] mb-3 cursor-zoom-in relative group"
              onClick={() => setLightbox(true)}
            >
              <img
                src={item.images[mainImg]}
                alt={item.title}
                className="w-full h-full object-cover transition-transform group-hover:scale-[1.02]"
              />
              {item.images.length > 1 && (
                <>
                  <button
                    aria-label="Ảnh trước"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMainImg(
                        (i) =>
                          (i - 1 + item.images.length) % item.images.length,
                      )
                    }}
                    className="detail-gallery-arrow detail-gallery-arrow-prev"
                  >
                    ‹
                  </button>
                  <button
                    aria-label="Ảnh tiếp theo"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMainImg((i) => (i + 1) % item.images.length)
                    }}
                    className="detail-gallery-arrow detail-gallery-arrow-next"
                  >
                    ›
                  </button>
                </>
              )}
              <span className="detail-gallery-count">
                {mainImg + 1} / {item.images.length}
              </span>
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-all flex items-center justify-center">
                <span className="opacity-0 group-hover:opacity-100 bg-black/60 text-white text-xs px-3 py-1.5 rounded-full transition-all">
                  🔍 Phóng to
                </span>
              </div>
            </div>
            {item.images.length > 1 && (
              <div className="detail-gallery-thumbnails flex gap-2">
                {item.images.map((img, i) => (
                  <button
                    key={i}
                    aria-label={`Xem ảnh ${i + 1}`}
                    onClick={() => setMainImg(i)}
                    className={`detail-gallery-thumbnail w-16 h-16 rounded-xl overflow-hidden border-2 transition-all ${
                      mainImg === i
                        ? "border-[#FF5428]"
                        : "border-transparent hover:border-[#E2E2E2]"
                    }`}
                  >
                    <img
                      src={img}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
          {/* Lightbox */}
          {lightbox && (
            <div
              className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
              onClick={() => setLightbox(false)}
            >
              <button className="absolute top-4 right-4 text-white text-2xl w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center">
                ✕
              </button>
              <button
                className="absolute left-4 text-white text-3xl w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                onClick={(e) => {
                  e.stopPropagation()
                  setMainImg(
                    (i) => (i - 1 + item.images.length) % item.images.length,
                  )
                }}
              >
                ‹
              </button>
              <img
                src={item.images[mainImg]}
                alt=""
                className="max-w-[90vw] max-h-[90vh] object-contain rounded-2xl shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              />
              <button
                className="absolute right-4 text-white text-3xl w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                onClick={(e) => {
                  e.stopPropagation()
                  setMainImg((i) => (i + 1) % item.images.length)
                }}
              >
                ›
              </button>
              <div className="absolute bottom-4 flex gap-2">
                {item.images.map((_, i) => (
                  <button
                    key={i}
                    onClick={(e) => {
                      e.stopPropagation()
                      setMainImg(i)
                    }}
                    className={`w-2 h-2 rounded-full transition-all ${
                      i === mainImg ? "bg-white" : "bg-white/40"
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
          {/* Owner */}
          <div className="detail-owner-card bg-white rounded-2xl border border-[#EBEBEB] p-4 mb-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-[#FF5428]/10 flex items-center justify-center font-bold text-[#FF5428]">
                {item.ownerName[0]}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenShop(item.ownerId)}
                    className="font-semibold text-sm text-[#1A1A1A] hover:text-[#FF5428] hover:underline"
                    title="Xem trang shop"
                  >
                    {item.ownerName} ›
                  </button>
                  {item.ownerKyc === "verified" && (
                    <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-mono">
                      ✓ Đã xác thực KYC
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#737373]">
                  Phản hồi trong ~2 giờ · Tỷ lệ tích cực 98%
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                if (!user) {
                  onAuthClick()
                  return
                }
                setMsgOpen(true)
              }}
              className="text-sm border border-[#E2E2E2] text-[#4A4A4A] px-4 py-2 rounded-xl hover:border-[#FF5428] hover:text-[#FF5428] transition-colors shrink-0"
            >
              {msgSent ? "✓ Đã gửi" : "Nhắn tin"}
            </button>
          </div>
          {/* Description */}
          <div
            id="detail-description"
            className="detail-description bg-white rounded-2xl border border-[#EBEBEB] p-5 mb-5"
          >
            <h2 className="font-display text-lg text-[#1A1A1A] mb-3">Mô tả</h2>
            <p className="text-sm text-[#4A4A4A] leading-relaxed">
              {item.description}
            </p>
            <div className="flex gap-3 flex-wrap mt-3">
              {item.tags.map((t) => (
                <span
                  key={t}
                  className="text-xs bg-[#F0F0F0] text-[#4A4A4A] px-2.5 py-1 rounded-full"
                >
                  {t}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-4 mt-5 pt-5 border-t border-[#EBEBEB]">
              <div>
                <p className="label mb-1">GIÁ / NGÀY</p>
                <p className="font-mono text-[#FF5428] font-bold text-xl">
                  {fmt(item.dailyPrice)}
                </p>
              </div>
              <div>
                <p className="label mb-1">ĐẶT CỌC</p>
                <p className="font-mono text-[#1A1A1A] font-bold text-xl">
                  {fmt(item.deposit)}
                </p>
              </div>
            </div>
          </div>
          {/* Calendar */}
          <div
            id="rental-calendar"
            className="detail-calendar bg-white rounded-2xl border border-[#EBEBEB] p-5 mb-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg text-[#1A1A1A]">
                Chọn ngày thuê
              </h2>
              <span className="text-xs font-mono text-[#7B9E87] bg-[#7B9E87]/10 px-2.5 py-1 rounded-full">
                ✦ AI dự đoán
              </span>
            </div>
            <RentalCalendar
              itemId={item.id}
              start={start}
              end={end}
              onSelect={(s, e) => {
                setStart(s)
                setEnd(e)
                setAiChecked(false)
              }}
            />
            {start && end && (
              <div className="mt-4 flex items-center justify-between bg-[#F5F5F5] rounded-xl p-3 text-sm">
                <span className="text-[#4A4A4A]">
                  {toDisplay(start)} → {toDisplay(end)} ·{" "}
                  <strong>{days} ngày</strong>
                </span>
                <button
                  onClick={checkAI}
                  disabled={aiLoading}
                  className="text-xs text-[#FF5428] font-medium flex items-center gap-1 hover:underline disabled:opacity-50"
                >
                  {aiLoading ? <Spinner sm /> : "✦"} Kiểm tra AI
                </button>
              </div>
            )}
            {aiChecked && (
              <div
                className={`mt-3 p-4 rounded-xl text-sm border ${
                  aiWarn
                    ? "bg-amber-50 border-amber-200"
                    : "bg-emerald-50 border-emerald-200"
                }`}
              >
                {aiWarn ? (
                  <>
                    <p className="font-semibold text-amber-800 mb-1">
                      ⚠️ Ngày này thường hết chỗ sớm!
                    </p>
                    <p className="text-amber-700 text-xs">
                      Lịch sử đặt thuê &gt;80%. Cuối tuần thường kín trước 3–5
                      ngày.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-emerald-800 mb-1">
                      ✓ Khả năng còn hàng cao
                    </p>
                    <p className="text-emerald-700 text-xs">
                      AI xác nhận khoảng ngày này có tỷ lệ đặt thấp. Đặt ngay!
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
          {/* Reviews */}
          <div
            id="detail-reviews"
            className="detail-reviews bg-white rounded-2xl border border-[#EBEBEB] p-5"
          >
            <h2 className="font-display text-lg text-[#1A1A1A] mb-4">
              Đánh giá ({itemReviews.length})
            </h2>
            {itemReviews.length === 0 ? (
              <p className="text-sm text-[#737373]">Chưa có đánh giá.</p>
            ) : (
              <div className="space-y-4">
                {itemReviews.map((r) => (
                  <div
                    key={r.id}
                    className="pb-4 border-b border-[#EBEBEB] last:border-0 last:pb-0"
                  >
                    <div className="flex justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-[#F0F0F0] flex items-center justify-center text-xs font-bold text-[#4A4A4A]">
                          {r.reviewerName[0]}
                        </div>
                        <span className="text-sm font-medium text-[#1A1A1A]">
                          {r.reviewerName}
                        </span>
                      </div>
                      <span className="text-xs text-[#737373] font-mono">
                        {r.date}
                      </span>
                    </div>
                    <Stars n={r.rating} />
                    <p className="text-sm text-[#4A4A4A] mt-1 leading-relaxed">
                      {r.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Booking panel */}
        <div className="detail-booking-column lg:sticky lg:top-24 h-fit space-y-4">
          <div className="detail-booking-card bg-white rounded-3xl border border-[#EBEBEB] p-6 shadow-lg">
            <div className="detail-product-summary">
              <div className="flex items-center justify-between gap-3 mb-4">
                <span
                  className={`detail-availability ${
                    item.availability === "available"
                      ? "detail-availability-ready"
                      : item.availability === "almost_full"
                        ? "detail-availability-limited"
                        : "detail-availability-unavailable"
                  }`}
                >
                  <span aria-hidden="true">●</span> {availabilityLabel}
                </span>
                <button
                  aria-label={
                    favorites.includes(item.id)
                      ? "Bỏ yêu thích"
                      : "Thêm vào yêu thích"
                  }
                  onClick={() => {
                    if (!user) {
                      onAuthClick()
                      return
                    }
                    onToggleFav(item.id)
                  }}
                  className={`detail-favorite ${
                    favorites.includes(item.id) ? "detail-favorite-active" : ""
                  }`}
                >
                  {favorites.includes(item.id) ? "♥" : "♡"}
                </button>
              </div>
              <h1 className="font-display text-3xl leading-tight text-[#10233E]">
                {item.title}
              </h1>
              <p className="detail-product-subtitle">{item.description}</p>
              <div className="detail-product-meta">
                <span className="detail-product-rating">
                  <span aria-hidden="true">★</span> {item.rating}{" "}
                  <span>({item.reviewCount} đánh giá)</span>
                </span>
                <span>
                  {item.city}
                  {item.district ? ` · ${item.district}` : ""}
                </span>
                <span>{item.category}</span>
              </div>
              <div className="detail-price-row">
                <strong>{fmt(item.dailyPrice)}</strong>
                <span>/ ngày</span>
              </div>
              <p className="detail-deposit-note">
                Đặt cọc hoàn trả: {fmt(item.deposit)}
              </p>
              {item.tags.length > 0 && (
                <div className="detail-feature-list">
                  {item.tags.map((tag) => (
                    <span key={tag}>
                      <span aria-hidden="true">✓</span> {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-baseline gap-2 mb-4">
              <h2 className="font-display text-lg text-[#10233E]">
                Chọn thời gian thuê
              </h2>
            </div>
            <div className="detail-date-fields mb-4">
              <button
                onClick={() =>
                  document
                    .getElementById("rental-calendar")
                    ?.scrollIntoView({ behavior: "smooth", block: "center" })
                }
                className="detail-date-field"
              >
                <span>Từ ngày</span>
                <strong>
                  {start ? toDisplay(start) : "Chọn ngày bắt đầu"}
                </strong>
              </button>
              <button
                onClick={() =>
                  document
                    .getElementById("rental-calendar")
                    ?.scrollIntoView({ behavior: "smooth", block: "center" })
                }
                className="detail-date-field"
              >
                <span>Đến ngày</span>
                <strong>{end ? toDisplay(end) : "Chọn ngày kết thúc"}</strong>
              </button>
              <div className="detail-date-field detail-date-duration">
                <span>Số ngày</span>
                <strong>{start && end ? `${days} ngày` : "—"}</strong>
              </div>
            </div>
            <div className="detail-total-row">
              <strong>Tổng tiền thuê</strong>
              <span>{fmt(rental + item.deposit + service)}</span>
            </div>
            <p className="detail-total-note">
              {start && end
                ? `${days} ngày × ${fmt(item.dailyPrice)} + đặt cọc + phí dịch vụ`
                : "Chọn ngày thuê để xem chi phí"}
            </p>
            <div className="border-t border-[#EBEBEB] pt-4 space-y-2 text-sm mb-4">
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">
                  {fmt(item.dailyPrice)} × {days} ngày
                </span>
                <span className="font-mono">{fmt(rental)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Đặt cọc (hoàn trả)</span>
                <span className="font-mono">{fmt(item.deposit)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Phí dịch vụ (5%)</span>
                <span className="font-mono">{fmt(service)}</span>
              </div>
              <div className="flex justify-between font-semibold border-t border-[#EBEBEB] pt-2">
                <span>Tổng</span>
                <span className="font-mono text-[#FF5428]">
                  {fmt(rental + item.deposit + service)}
                </span>
              </div>
            </div>
            <button
              onClick={() => {
                if (!user) {
                  onAuthClick()
                  return
                }
                if (start && end) onCheckout(item, start, end)
              }}
              disabled={!start || !end}
              className="btn-primary w-full disabled:opacity-40"
            >
              {!user
                ? "Đăng nhập để đặt thuê"
                : !start || !end
                  ? "Chọn ngày trên lịch"
                  : "Thuê ngay →"}
            </button>
            <button
              onClick={() => {
                if (!user) {
                  onAuthClick()
                  return
                }
                if (start && end) onAddToCart(item, start, end)
              }}
              disabled={!start || !end}
              className="w-full mt-2 border border-[#FF5428] text-[#FF5428] rounded-xl py-2.5 text-sm font-semibold hover:bg-[#FFF3EE] disabled:opacity-40"
            >
              🛒 Thêm vào giỏ
            </button>
            <p className="text-center text-xs text-[#737373] mt-2">
              Chưa bị trừ tiền. Tiền thuê và tiền cọc đều qua Escrow, hoàn nếu hủy.
            </p>
            <button
              onClick={() =>
                document
                  .getElementById("detail-description")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
              className="detail-secondary-action mt-3"
            >
              Xem thông tin sản phẩm
            </button>
            <div className="detail-trust-row">
              <span>
                <strong>✓</strong> Đặt thuê an toàn
              </span>
              <span>
                <strong>↗</strong> Hỗ trợ linh hoạt
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Message modal */}
      <Modal open={msgOpen} onClose={() => setMsgOpen(false)}>
        <div className="p-7">
          <h2 className="font-display text-xl text-[#1A1A1A] mb-4">
            Nhắn tin cho {item.ownerName}
          </h2>
          <textarea
            rows={4}
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            placeholder="Xin chào, tôi muốn hỏi về..."
            className="input w-full resize-none mb-4"
          />
          <div className="flex gap-3">
            <button
              onClick={() => setMsgOpen(false)}
              className="btn-outline flex-1"
            >
              Hủy
            </button>
            <button
              onClick={async () => {
                if (!msg) return
                try {
                  const c = await api.conversations.start(item.id)
                  await api.conversations.send(c.id, msg)
                  setMsgSent(true)
                  setMsgOpen(false)
                  setMsg("")
                } catch (e: any) {
                  alert(e.message)
                }
              }}
              disabled={!msg}
              className="btn-primary flex-1 disabled:opacity-40"
            >
              Gửi tin nhắn
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// CHECKOUT (A4)
// ═══════════════════════════════════════════════════════════════════════════════
function CheckoutScreen({
  item,
  start,
  end,
  user,
  onConfirm,
  onBack,
}: {
  item: Item
  start: string
  end: string
  user: User
  onConfirm: (r: Rental) => void
  onBack: () => void
}) {
  const [payMethod, setPayMethod] = useState("momo")
  const [agree, setAgree] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [eventType, setEventType] = useState("")
  const days = daysBetween(start, end)
  const rentalFee = days * item.dailyPrice
  const serviceFee = Math.round(rentalFee * 0.05)
  const total = rentalFee + item.deposit + serviceFee

  async function handleConfirm() {
    if (!agree) return
    setLoading(true)
    try {
      const rental = await api.rentals.create({
        itemId: item.id,
        startDate: start,
        endDate: end,
        paymentMethod: payMethod,
        eventType: eventType || "Không xác định",
      })
      onConfirm(rental)
    } catch (err: any) {
      alert(err.message)
    } finally {
      // hoac dung addToast neu truyen xuong
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-[#4A4A4A] hover:text-[#FF5428] mb-6 transition-colors"
        >
          ← Quay lại
        </button>
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Xác nhận đặt thuê
        </h1>

        <div className="grid md:grid-cols-[1fr_320px] gap-6">
          <div className="space-y-5">
            {/* Item summary */}
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-5 flex gap-4">
              <img
                src={item.images[0]}
                alt={item.title}
                className="w-20 h-20 object-cover rounded-xl bg-[#F0F0F0] shrink-0"
              />
              <div>
                <p className="text-xs font-mono text-[#737373]">
                  {item.category}
                </p>
                <h3 className="font-display text-[#1A1A1A] text-lg leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-[#737373] mt-1">
                  📍 {item.city} · Chủ: {item.ownerName}
                </p>
              </div>
            </div>

            {/* Dates */}
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-5">
              <h3 className="font-semibold text-[#1A1A1A] mb-3">
                Thời gian thuê
              </h3>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div className="bg-[#F5F5F5] rounded-xl p-3 text-center">
                  <p className="label mb-1">BẮT ĐẦU</p>
                  <p className="font-semibold">{toDisplay(start)}</p>
                </div>
                <div className="bg-[#F5F5F5] rounded-xl p-3 text-center">
                  <p className="label mb-1">KẾT THÚC</p>
                  <p className="font-semibold">{toDisplay(end)}</p>
                </div>
                <div className="bg-[#F5F5F5] rounded-xl p-3 text-center">
                  <p className="label mb-1">SỐ NGÀY</p>
                  <p className="font-semibold">{days}</p>
                </div>
              </div>
            </div>

            {/* Event type */}
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-5">
              <label className="label mb-2 block">
                LOẠI SỰ KIỆN (tùy chọn)
              </label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="input w-full"
              >
                <option value="">-- Chọn sự kiện --</option>
                {EVENT_TYPES.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </div>

            {/* Payment method */}
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-5">
              <h3 className="font-semibold text-[#1A1A1A] mb-3">
                Phương thức thanh toán
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.filter((pm) => pm.id !== "vnpay").map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPayMethod(pm.id)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-sm text-left transition-all ${
                      payMethod === pm.id
                        ? "border-[#FF5428] bg-[#FF5428]/5 text-[#FF5428]"
                        : "border-[#E2E2E2] text-[#4A4A4A] hover:border-[#FF5428]/50"
                    }`}
                  >
                    <span className="text-xl">{pm.icon}</span>
                    <span className="font-medium leading-tight">
                      {pm.label}
                    </span>
                    {payMethod === pm.id && (
                      <span className="ml-auto font-mono text-xs">✓</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Escrow notice */}
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-sm text-blue-800">
              <p className="font-semibold mb-1">
                🔒 Thanh toán qua Escrow — an toàn cho cả hai bên
              </p>
              <p className="text-xs">
                Tiền của bạn được giữ tạm thời bởi nền tảng. Chỉ giải ngân cho
                chủ sau khi bạn xác nhận đã nhận đồ. Tiền cọc hoàn trong 24–48h
                sau khi trả đồ nguyên vẹn.
              </p>
            </div>

            {/* Terms */}
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-5">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                  className="mt-0.5 accent-[#FF5428] w-4 h-4"
                />
                <span className="text-sm text-[#4A4A4A]">
                  Tôi đã đọc và đồng ý{" "}
                  <button
                    type="button"
                    onClick={() => setTermsOpen(true)}
                    className="text-[#FF5428] underline font-medium"
                  >
                    Điều khoản thuê đồ
                  </button>{" "}
                  — bao gồm trách nhiệm bồi thường, phí phạt trễ hạn và chính
                  sách hoàn cọc.
                </span>
              </label>
            </div>
          </div>

          {/* Summary */}
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-5 h-fit lg:sticky lg:top-24">
            <h3 className="font-semibold text-[#1A1A1A] mb-4">Tổng chi phí</h3>
            <div className="space-y-3 text-sm mb-5">
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">
                  {fmt(item.dailyPrice)} × {days} ngày
                </span>
                <span className="font-mono">{fmt(rentalFee)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Đặt cọc (sẽ hoàn trả)</span>
                <span className="font-mono">{fmt(item.deposit)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Phí dịch vụ (5%)</span>
                <span className="font-mono">{fmt(serviceFee)}</span>
              </div>
              <div className="border-t border-[#EBEBEB] pt-3 flex justify-between font-bold">
                <span>Tổng thanh toán</span>
                <span className="font-mono text-[#FF5428] text-lg">
                  {fmt(total)}
                </span>
              </div>
              <p className="text-xs text-[#737373] bg-[#F5F5F5] rounded-lg p-2">
                Trong đó {fmt(item.deposit)} là tiền cọc sẽ được hoàn lại sau
                khi trả đồ nguyên vẹn.
              </p>
            </div>
            <button
              onClick={handleConfirm}
              disabled={!agree || loading}
              className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {loading && <Spinner />}{" "}
              {agree ? "Xác nhận thanh toán" : "Vui lòng đồng ý điều khoản"}
            </button>
          </div>
        </div>
      </div>
      <TermsModal open={termsOpen} onClose={() => setTermsOpen(false)} />
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// MY ORDERS (A5) — Timeline with Escrow steps
// ═══════════════════════════════════════════════════════════════════════════════
const TIMELINE_STEPS: { key: RentalStatus; label: string; icon: string }[] = [
  {
    key: "escrow_held",
    label: "Đã đặt cọc\n— Đang giữ tiền (Escrow)",
    icon: "🔒",
  },
  { key: "confirmed", label: "Đã xác nhận", icon: "✅" },
  { key: "item_received", label: "Đã nhận đồ", icon: "📦" },
  { key: "in_use", label: "Đang sử dụng", icon: "🎉" },
  { key: "returned", label: "Đã trả đồ", icon: "🔄" },
  { key: "deposit_refunded", label: "Đã hoàn cọc", icon: "💰" },
]

function MyOrdersScreen({
  rentals,
  user,
  onReport,
  onReview,
  reviewedRentals,
  onUpdate,
}: {
  rentals: Rental[]
  user: User
  onReport: (id: string, msg: string) => void
  onReview: (r: Rental, rating: number, comment: string) => void
  reviewedRentals: Set<string>
  onUpdate: (id: string, s: RentalStatus) => void
}) {
  const [filter, setFilter] = useState("ALL")
  const [reportId, setReportId] = useState<string | null>(null)
  const [reportMsg, setReportMsg] = useState("")
  const [reviewTarget, setReviewTarget] = useState<Rental | null>(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState("")

  const myRentals = rentals.filter((r) => r.renterId === user.id)
  const filtered =
    filter === "ALL" ? myRentals : myRentals.filter((r) => r.status === filter)

  const statusOrder: Record<string, number> = {
    escrow_held: 0,
    confirmed: 1,
    item_received: 2,
    in_use: 3,
    returned: 4,
    deposit_refunded: 5,
    cancelled: 6,
    disputed: 7,
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-6">
          Đơn thuê của tôi
        </h1>
        <div className="flex flex-wrap gap-1.5 mb-6">
          {[
            ["ALL", "Tất cả"],
            ["escrow_held", "Đang giữ tiền"],
            ["in_use", "Đang sử dụng"],
            ["deposit_refunded", "Hoàn thành"],
            ["cancelled", "Đã hủy"],
          ].map(([v, l]) => (
            <button
              key={v}
              onClick={() => setFilter(v)}
              className={`px-3 py-1.5 rounded-full text-sm border transition-all ${
                filter === v
                  ? "bg-[#1A1A1A] text-white border-[#2A1F1A]"
                  : "border-[#E2E2E2] text-[#4A4A4A] hover:border-[#6B5347]"
              }`}
            >
              {l}{" "}
              <span className="font-mono text-[10px] opacity-70">
                (
                {
                  (v === "ALL"
                    ? myRentals
                    : myRentals.filter((r) => r.status === v)
                  ).length
                }
                )
              </span>
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#EBEBEB] py-16 text-center">
            <p className="text-4xl mb-3">📭</p>
            <p className="font-display text-xl text-[#1A1A1A]">
              Chưa có đơn thuê
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filtered.map((rental) => {
              const stepIdx = TIMELINE_STEPS.findIndex(
                (s) => s.key === rental.status,
              )
              const canReview =
                rental.status === "deposit_refunded" &&
                !reviewedRentals.has(rental.id)
              return (
                <div
                  key={rental.id}
                  className="bg-white rounded-2xl border border-[#EBEBEB] overflow-hidden"
                >
                  {/* Header */}
                  <div className="px-5 py-3 bg-[#F5F5F5] border-b border-[#EBEBEB] flex items-center justify-between">
                    <div className="flex items-center gap-3 text-xs text-[#737373] font-mono">
                      <span className="font-semibold text-[#1A1A1A]">
                        {rental.id}
                      </span>
                      <span>·</span>
                      <span>{toDisplay(rental.createdAt)}</span>
                      {rental.hasDispute && (
                        <span className="text-red-600 font-semibold">
                          ⚠ Có tranh chấp
                        </span>
                      )}
                    </div>
                    <Badge s={rental.status} />
                  </div>
                  {/* Item */}
                  <div className="p-5 flex gap-4">
                    <img
                      src={rental.itemImg}
                      alt={rental.itemTitle}
                      className="w-20 h-20 object-cover rounded-xl bg-[#F0F0F0] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display text-[#1A1A1A] text-base leading-snug truncate">
                        {rental.itemTitle}
                      </h3>
                      <p className="text-xs text-[#737373] mt-1">
                        📅 {toDisplay(rental.startDate)} →{" "}
                        {toDisplay(rental.endDate)} · {rental.days} ngày · 🎉{" "}
                        {rental.eventType}
                      </p>
                      <p className="text-xs text-[#737373] mt-0.5">
                        Chủ:{" "}
                        <strong className="text-[#1A1A1A]">
                          {rental.ownerName}
                        </strong>{" "}
                        · 💳{" "}
                        {
                          PAYMENT_METHODS.find(
                            (p) => p.id === rental.paymentMethod,
                          )?.label
                        }
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-[#FF5428] font-semibold">
                        {fmt(rental.rentalFee)}
                      </p>
                      <p className="text-xs text-[#737373]">
                        +cọc {fmt(rental.deposit)}
                      </p>
                    </div>
                  </div>

                  <OrderExtras rental={rental} role="renter" />

                  {/* Timeline */}
                  {rental.status !== "cancelled" &&
                    rental.status !== "disputed" && (
                      <div className="px-5 pb-4">
                        <div className="flex items-start gap-0 overflow-x-auto pb-1">
                          {TIMELINE_STEPS.map((step, i) => {
                            const done = i <= stepIdx
                            const current = i === stepIdx
                            return (
                              <div
                                key={step.key}
                                className="flex flex-col items-center flex-1 min-w-[70px]"
                              >
                                <div className="flex items-center w-full">
                                  {i > 0 && (
                                    <div
                                      className={`h-0.5 flex-1 ${
                                        i <= stepIdx
                                          ? "bg-[#FF5428]"
                                          : "bg-[#F0F0F0]"
                                      }`}
                                    />
                                  )}
                                  <div
                                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm border-2 transition-all shrink-0 ${
                                      current
                                        ? "border-[#FF5428] bg-[#FF5428] text-white scale-110"
                                        : done
                                          ? "border-[#FF5428] bg-[#FF5428]/10 text-[#FF5428]"
                                          : "border-[#EBEBEB] bg-white text-[#737373]"
                                    }`}
                                  >
                                    {done ? (
                                      current ? (
                                        step.icon
                                      ) : (
                                        "✓"
                                      )
                                    ) : (
                                      <span className="text-xs font-mono">
                                        {i + 1}
                                      </span>
                                    )}
                                  </div>
                                  {i < TIMELINE_STEPS.length - 1 && (
                                    <div
                                      className={`h-0.5 flex-1 ${
                                        i < stepIdx
                                          ? "bg-[#FF5428]"
                                          : "bg-[#F0F0F0]"
                                      }`}
                                    />
                                  )}
                                </div>
                                <p
                                  className={`text-[9px] text-center mt-1.5 leading-tight whitespace-pre-line ${
                                    done
                                      ? "text-[#FF5428] font-medium"
                                      : "text-[#737373]"
                                  }`}
                                >
                                  {step.label}
                                </p>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                  {/* Actions */}
                  <div className="px-5 py-3 border-t border-[#EBEBEB] flex gap-2 flex-wrap justify-end">
                    {canReview && (
                      <button
                        onClick={() => {
                          setReviewTarget(rental)
                          setRating(5)
                          setComment("")
                        }}
                        className="text-xs bg-[#FF5428] text-white px-3 py-1.5 rounded-lg hover:bg-[#E8451D] transition-colors"
                      >
                        ★ Viết đánh giá
                      </button>
                    )}
                    {reviewedRentals.has(rental.id) &&
                      rental.status === "deposit_refunded" && (
                        <span className="text-xs text-[#7B9E87] font-medium self-center">
                          ✓ Đã đánh giá
                        </span>
                      )}

                    {rental.status === "item_received" && (
                      <button
                        onClick={() => onUpdate(rental.id, "in_use")}
                        className="text-xs bg-[#FF5428] text-white px-3 py-1.5 rounded-lg"
                      >
                        📦 Đã nhận đồ
                      </button>
                    )}
                    {rental.status === "in_use" && (
                      <button
                        onClick={() => onUpdate(rental.id, "returned")}
                        className="text-xs bg-[#FF5428] text-white px-3 py-1.5 rounded-lg"
                      >
                        🔄 Đã trả đồ
                      </button>
                    )}
                    {["escrow_held", "confirmed"].includes(rental.status) && (
                      <button
                        onClick={() =>
                          confirm("Hủy đơn này?") &&
                          onUpdate(rental.id, "cancelled")
                        }
                        className="text-xs border border-gray-300 text-gray-600 px-3 py-1.5 rounded-lg"
                      >
                        Hủy đơn
                      </button>
                    )}
                    {!["cancelled", "deposit_refunded", "disputed"].includes(
                      rental.status,
                    ) && (
                      <button
                        onClick={() => {
                          setReportId(rental.id)
                          setReportMsg("")
                        }}
                        className="text-xs border border-red-300 text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-colors"
                      >
                        ⚑ Báo cáo sự cố
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Report modal */}
      <Modal open={!!reportId} onClose={() => setReportId(null)}>
        <div className="p-7">
          <h2 className="font-display text-xl text-[#1A1A1A] mb-2">
            Báo cáo sự cố
          </h2>
          <p className="text-sm text-[#737373] mb-4">
            Đơn {reportId} — Admin sẽ xem xét trong 24h.
          </p>
          <textarea
            rows={4}
            value={reportMsg}
            onChange={(e) => setReportMsg(e.target.value)}
            placeholder="Mô tả vấn đề bạn gặp phải..."
            className="input w-full resize-none mb-4"
          />
          <div className="flex gap-3">
            <button
              onClick={() => setReportId(null)}
              className="btn-outline flex-1"
            >
              Hủy
            </button>
            <button
              onClick={() => {
                if (reportMsg && reportId) {
                  onReport(reportId, reportMsg)
                  setReportId(null)
                }
              }}
              disabled={!reportMsg}
              className="btn-primary flex-1 disabled:opacity-40 bg-red-600 hover:bg-red-700"
            >
              Gửi báo cáo
            </button>
          </div>
        </div>
      </Modal>

      {/* Review modal */}
      <Modal open={!!reviewTarget} onClose={() => setReviewTarget(null)}>
        <div className="p-7">
          <h2 className="font-display text-xl text-[#1A1A1A] mb-1">
            Đánh giá sản phẩm
          </h2>
          <p className="text-sm text-[#737373] mb-4">
            {reviewTarget?.itemTitle}
          </p>
          <div className="mb-4">
            <label className="label mb-2 block">XẾP HẠNG</label>
            <Stars n={rating} interactive onChange={setRating} />
          </div>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Chia sẻ trải nghiệm..."
            className="input w-full resize-none mb-4"
          />
          <div className="flex gap-3">
            <button
              onClick={() => setReviewTarget(null)}
              className="btn-outline flex-1"
            >
              Hủy
            </button>
            <button
              onClick={() => {
                if (reviewTarget && comment) {
                  onReview(reviewTarget, rating, comment)
                  setReviewTarget(null)
                }
              }}
              disabled={!comment}
              className="btn-primary flex-1 disabled:opacity-40"
            >
              Gửi đánh giá
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// RENTER ACCOUNT (A6 — profile + favorites)
// ═══════════════════════════════════════════════════════════════════════════════
function AccountScreen({
  user,
  onUpdate,
  favorites,
  onToggleFav,
  items,
  onSelect,
  rentals,
}: {
  user: User
  onUpdate: (u: User) => void
  favorites: number[]
  onToggleFav: (id: number) => void
  items: Item[]
  onSelect: (i: Item) => void
  rentals: Rental[]
}) {
  const [tab, setTab] = useState<"profile" | "favorites">("profile")
  const [edit, setEdit] = useState(false)
  const [form, setForm] = useState({
    name: user.name,
    phone: user.phone,
    city: user.city,
    address: "123 Nguyễn Huệ, Q.1",
    bio: "",
  })
  const [saving, setSaving] = useState(false)
  const favItems = items.filter((i) => favorites.includes(i.id))
  const myRentals = rentals.filter((r) => r.renterId === user.id)

  function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setTimeout(() => {
      onUpdate({
        ...user,
        name: form.name,
        phone: form.phone,
        city: form.city,
        avatar: form.name[0]?.toUpperCase() || user.avatar,
      })
      setSaving(false)
      setEdit(false)
    }, 700)
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="flex items-center gap-4 mb-7 p-5 bg-white rounded-2xl border border-[#EBEBEB]">
          <div className="w-16 h-16 rounded-full bg-[#FF5428]/15 flex items-center justify-center text-2xl font-bold text-[#FF5428]">
            {user.avatar}
          </div>
          <div>
            <h2 className="font-display text-2xl text-[#1A1A1A]">
              {user.name}
            </h2>
            <p className="text-sm text-[#737373]">
              {user.email} · {user.city}
            </p>
            <div className="flex gap-3 mt-2 text-xs text-[#737373]">
              <span className="font-mono">{myRentals.length} đơn thuê</span>
              <span>·</span>
              <span className="font-mono">
                {
                  myRentals.filter((r) => r.status === "deposit_refunded")
                    .length
                }{" "}
                hoàn thành
              </span>
              <span>·</span>
              <span className="font-mono">{favorites.length} yêu thích</span>
            </div>
          </div>
        </div>

        <div className="flex gap-2 mb-6">
          {[
            ["profile", "Thông tin"] as const,
            ["favorites", "Yêu thích"] as const,
          ].map(([t, l]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-5 py-2 rounded-full text-sm border transition-all ${
                tab === t
                  ? "bg-[#1A1A1A] text-white border-[#2A1F1A]"
                  : "border-[#E2E2E2] text-[#4A4A4A]"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {tab === "profile" && (
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6">
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-display text-xl text-[#1A1A1A]">
                Thông tin tài khoản
              </h3>
              {!edit && (
                <button
                  onClick={() => setEdit(true)}
                  className="btn-outline text-sm"
                >
                  ✎ Chỉnh sửa
                </button>
              )}
            </div>
            {edit ? (
              <form onSubmit={save} className="grid sm:grid-cols-2 gap-4">
                <Field
                  label="HỌ TÊN"
                  value={form.name}
                  onChange={(v) => setForm((f) => ({ ...f, name: v }))}
                />
                <Field
                  label="SỐ ĐIỆN THOẠI"
                  value={form.phone}
                  onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
                  type="tel"
                />
                <div>
                  <label className="label mb-1.5 block">THÀNH PHỐ</label>
                  <select
                    value={form.city}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, city: e.target.value }))
                    }
                    className="input w-full"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <Field
                  label="ĐỊA CHỈ NHẬN ĐỒ"
                  value={form.address}
                  onChange={(v) => setForm((f) => ({ ...f, address: v }))}
                />
                <div className="sm:col-span-2">
                  <label className="label mb-1.5 block">GIỚI THIỆU</label>
                  <textarea
                    rows={2}
                    value={form.bio}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, bio: e.target.value }))
                    }
                    className="input w-full resize-none"
                  />
                </div>
                <div className="sm:col-span-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setEdit(false)}
                    className="btn-outline flex-1"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn-primary flex-1 flex items-center justify-center gap-2"
                  >
                    {saving && <Spinner />}Lưu
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid sm:grid-cols-2 gap-5 text-sm">
                {[
                  ["HỌ TÊN", form.name],
                  ["EMAIL", user.email],
                  ["ĐIỆN THOẠI", form.phone],
                  ["THÀNH PHỐ", form.city],
                  ["ĐỊA CHỈ NHẬN ĐỒ", form.address],
                ].map(([l, v]) => (
                  <div key={l}>
                    <p className="label mb-1">{l}</p>
                    <p className="text-[#1A1A1A] font-medium">{v}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "favorites" && (
          <div>
            {favItems.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#EBEBEB] py-16 text-center">
                <p className="text-4xl mb-3">♡</p>
                <p className="font-display text-xl text-[#1A1A1A]">
                  Chưa có sản phẩm yêu thích
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {favItems.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-[#EBEBEB] flex overflow-hidden"
                  >
                    <div
                      className="w-28 shrink-0 overflow-hidden bg-[#F0F0F0] cursor-pointer"
                      onClick={() => onSelect(item)}
                    >
                      <img
                        src={item.images[0]}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 flex-1 min-w-0">
                      <p className="text-[10px] font-mono text-[#737373] mb-1">
                        {item.category}
                      </p>
                      <h3
                        className="font-display text-[#1A1A1A] text-sm leading-snug truncate cursor-pointer hover:text-[#FF5428]"
                        onClick={() => onSelect(item)}
                      >
                        {item.title}
                      </h3>
                      <p className="font-mono text-[#FF5428] text-sm font-semibold mt-2">
                        {fmt(item.dailyPrice)}
                        <span className="text-xs text-[#737373] font-normal">
                          /ngày
                        </span>
                      </p>
                      <div className="flex gap-2 mt-2">
                        <button
                          onClick={() => onToggleFav(item.id)}
                          className="text-xs border border-red-200 text-red-500 px-2 py-1 rounded-lg"
                        >
                          ✕ Bỏ lưu
                        </button>
                        <button
                          onClick={() => onSelect(item)}
                          className="text-xs bg-[#FF5428] text-white px-2 py-1 rounded-lg"
                        >
                          Thuê
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// KYC SCREEN (B7)
// ═══════════════════════════════════════════════════════════════════════════════
function KYCScreen({ user, onSubmit }: { user: User; onSubmit: () => void }) {
  const [images, setImages] = useState({ front: "", back: "", selfie: "" })
  const [uploading, setUploading] = useState({
    front: false,
    back: false,
    selfie: false,
  })
  const [uploadError, setUploadError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const ready = Boolean(images.front && images.back && images.selfie)

  async function handleImageUpload(key: keyof typeof images, file?: File) {
    if (!file) return
    if (!file.type.startsWith("image/")) {
      setUploadError("Vui lòng chọn tệp hình ảnh.")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Ảnh không được vượt quá 5MB.")
      return
    }
    setUploadError("")
    setUploading((current) => ({ ...current, [key]: true }))
    try {
      const url = await api.upload(file)
      setImages((current) => ({ ...current, [key]: url }))
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : "Không thể tải ảnh lên.",
      )
    } finally {
      setUploading((current) => ({ ...current, [key]: false }))
    }
  }

  function handleSubmit() {
    setSubmitting(true)
    api.kyc
      .submit({
        idFrontUrl: images.front,
        idBackUrl: images.back,
        selfieUrl: images.selfie,
      })
      .then(() => {
        onSubmit()
        setSubmitting(false)
      })
      .catch((error: unknown) => {
        setUploadError(
          error instanceof Error ? error.message : "Không thể gửi hồ sơ KYC.",
        )
        setSubmitting(false)
      })
  }

  const StatusInfo: Record<KYCStatus, {
    icon: string
    title: string
    desc: string
    cls: string
  }> = {
    none: {
      icon: "📋",
      title: "Chưa gửi hồ sơ",
      desc: "Upload giấy tờ để được xác thực và đăng sản phẩm",
      cls: "bg-gray-50 border-gray-200 text-gray-700",
    },
    pending: {
      icon: "⏳",
      title: "Đang chờ duyệt",
      desc: "Admin sẽ xem xét hồ sơ của bạn trong 1–2 ngày làm việc",
      cls: "bg-amber-50 border-amber-200 text-amber-800",
    },
    verified: {
      icon: "✅",
      title: "Đã xác thực",
      desc: "Tài khoản của bạn đã được xác thực. Bạn có thể đăng sản phẩm.",
      cls: "bg-emerald-50 border-emerald-200 text-emerald-800",
    },
    rejected: {
      icon: "❌",
      title: "Bị từ chối",
      desc: user.kycRejectedReason || "Hồ sơ không hợp lệ",
      cls: "bg-red-50 border-red-200 text-red-800",
    },
  }
  const info = StatusInfo[user.kycStatus]

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-2xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-2">
          Xác thực danh tính (KYC)
        </h1>
        <p className="text-sm text-[#737373] mb-7">
          Bắt buộc trước khi đăng sản phẩm cho thuê. Thông tin được bảo mật theo
          quy định pháp luật.
        </p>

        {/* Status card */}
        <div className={`rounded-2xl border p-5 mb-7 ${info.cls}`}>
          <div className="flex items-start gap-3">
            <span className="text-2xl">{info.icon}</span>
            <div>
              <p className="font-semibold">{info.title}</p>
              <p className="text-sm mt-0.5">{info.desc}</p>
            </div>
          </div>
        </div>

        {(user.kycStatus === "none" || user.kycStatus === "rejected") && (
          <div className="space-y-4">
            {[
              {
                key: "front" as const,
                label: "CCCD / CMND Mặt trước",
                hint: "Ảnh rõ nét, đủ 4 góc, không bị chói",
              },
              {
                key: "back" as const,
                label: "CCCD / CMND Mặt sau",
                hint: "Ảnh rõ nét, đủ 4 góc",
              },
              {
                key: "selfie" as const,
                label: "Ảnh chân dung cầm giấy tờ",
                hint: "Cầm CCCD/CMND sát mặt, ánh sáng tốt, không đeo kính đen",
              },
            ].map(({ key, label, hint }) => (
              <div
                key={label}
                className="bg-white rounded-2xl border border-[#EBEBEB] p-5"
              >
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="font-medium text-[#1A1A1A] text-sm">
                      {label}
                    </p>
                    <p className="text-xs text-[#737373] mt-0.5">{hint}</p>
                  </div>
                  {images[key] && (
                    <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-mono">
                      ✓ Đã tải lên
                    </span>
                  )}
                </div>
                {images[key] ? (
                  <div className="relative aspect-[16/7] bg-[#F0F0F0] rounded-xl overflow-hidden">
                    <img
                      src={imgUrl(images[key])}
                      alt={label}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setImages((current) => ({ ...current, [key]: "" }))
                      }
                      className="absolute top-2 right-2 w-7 h-7 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-sm hover:bg-red-200 transition-colors"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <label className="w-full aspect-[16/7] border-2 border-dashed border-[#E2E2E2] rounded-xl flex flex-col items-center justify-center gap-2 hover:border-[#FF5428] transition-colors group cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploading[key]}
                      onChange={(event) => {
                        void handleImageUpload(key, event.target.files?.[0])
                        event.currentTarget.value = ""
                      }}
                    />
                    <div className="w-10 h-10 rounded-full bg-[#F5F5F5] group-hover:bg-[#FF5428]/10 flex items-center justify-center transition-colors">
                      {uploading[key] ? (
                        <Spinner />
                      ) : (
                        <svg
                          className="w-5 h-5 text-[#737373] group-hover:text-[#FF5428] transition-colors"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.5}
                            d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                          />
                        </svg>
                      )}
                    </div>
                    <p className="text-sm text-[#4A4A4A] group-hover:text-[#FF5428] transition-colors font-medium">
                      {uploading[key]
                        ? "Đang tải ảnh lên..."
                        : "Nhấn để chọn ảnh"}
                    </p>
                    <p className="text-xs text-[#737373]">
                      JPG, PNG — tối đa 5MB
                    </p>
                  </label>
                )}
              </div>
            ))}

            {uploadError && (
              <p role="alert" className="text-sm text-red-600">
                {uploadError}
              </p>
            )}
            <button
              onClick={handleSubmit}
              disabled={
                !ready || submitting || Object.values(uploading).some(Boolean)
              }
              className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {submitting && <Spinner />}{" "}
              {ready
                ? "Gửi hồ sơ xác thực"
                : `Còn ${Object.values(images).filter((url) => !url).length} ảnh chưa tải`}
            </button>
          </div>
        )}

        {user.kycStatus === "pending" && (
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6 text-center">
            <p className="text-4xl mb-3">⏳</p>
            <p className="font-display text-xl text-[#1A1A1A] mb-2">
              Hồ sơ đang được xem xét
            </p>
            <p className="text-sm text-[#737373]">
              Thường mất 1–2 ngày làm việc. Bạn sẽ nhận thông báo khi có kết
              quả.
            </p>
          </div>
        )}

        {user.kycStatus === "verified" && (
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6 text-center">
            <p className="text-4xl mb-3">✅</p>
            <p className="font-display text-xl text-[#1A1A1A] mb-2">
              Tài khoản đã được xác thực
            </p>
            <p className="text-sm text-[#737373]">
              Badge "Đã xác thực" sẽ hiển thị trên tất cả sản phẩm của bạn.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// OWNER PRODUCTS (B8)
// ═══════════════════════════════════════════════════════════════════════════════
function OwnerProductsScreen({
  items,
  user,
  setScreen,
  onDelete,
  onToggleStatus,
  onEdit,
}: {
  items: Item[]
  user: User
  setScreen: (s: Screen) => void
  onDelete: (id: number) => void
  onToggleStatus: (id: number) => void
  onEdit: (item: Item) => void
}) {
  const mine = items.filter((i) => i.ownerId === user.id)
  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-7">
          <div>
            <h1 className="font-display text-3xl text-[#1A1A1A]">
              Sản phẩm của tôi
            </h1>
            <p className="text-sm text-[#737373] mt-1">
              {mine.length} sản phẩm
            </p>
          </div>
          {user.kycStatus === "verified" ? (
            <button
              onClick={() => setScreen("owner_add")}
              className="btn-primary"
            >
              + Đăng sản phẩm mới
            </button>
          ) : (
            <button
              onClick={() => setScreen("kyc")}
              className="btn-outline text-amber-700 border-amber-400"
            >
              ⚠ Xác thực KYC trước
            </button>
          )}
        </div>
        {mine.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#EBEBEB] py-16 text-center">
            <p className="text-4xl mb-3">📦</p>
            <p className="font-display text-xl text-[#1A1A1A] mb-2">
              Chưa có sản phẩm nào
            </p>
            <button
              onClick={() =>
                user.kycStatus === "verified"
                  ? setScreen("owner_add")
                  : setScreen("kyc")
              }
              className="btn-primary mt-2"
            >
              Đăng sản phẩm đầu tiên
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {mine.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-[#EBEBEB] overflow-hidden"
              >
                <div className="aspect-[16/9] overflow-hidden bg-[#F0F0F0] relative">
                  <img
                    src={item.images[0]}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    <Badge s={item.status} />
                  </div>
                  {item.status === "rejected" && item.adminRejectReason && (
                    <div className="absolute bottom-0 left-0 right-0 bg-red-600/90 text-white text-xs px-3 py-2">
                      Lý do từ chối: {item.adminRejectReason}
                    </div>
                  )}
                </div>
                <div className="p-5">
                  <p className="text-xs font-mono text-[#737373] mb-1">
                    {item.category} · {item.city}
                  </p>
                  <h3 className="font-display text-[#1A1A1A] text-lg leading-snug mb-3">
                    {item.title}
                  </h3>
                  <div className="grid grid-cols-3 gap-2 text-center py-3 border-t border-b border-[#EBEBEB] mb-4">
                    <div>
                      <p className="label">GIÁ/NGÀY</p>
                      <p className="font-mono text-[#FF5428] font-semibold text-sm">
                        {fmt(item.dailyPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="label">RATING</p>
                      <p className="font-semibold text-sm">
                        {item.rating > 0 ? `${item.rating} ★` : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="label">LƯỢT THUÊ</p>
                      <p className="font-semibold text-sm">
                        {item.reviewCount}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => onToggleStatus(item.id)}
                      className={`flex-1 text-sm py-2 rounded-xl border transition-colors ${
                        item.status === "inactive"
                          ? "border-emerald-400 text-emerald-700 hover:bg-emerald-50"
                          : "border-[#E2E2E2] text-[#4A4A4A] hover:border-[#FF5428]"
                      }`}
                    >
                      {item.status === "inactive" ? "Kích hoạt" : "Ẩn sản phẩm"}
                    </button>
                    <button
                      onClick={() => onEdit(item)}
                      className="px-4 text-sm py-2 rounded-xl border border-[#E2E2E2] text-[#4A4A4A] hover:border-[#FF5428] transition-colors"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() =>
                        confirm("Xóa sản phẩm này?") && onDelete(item.id)
                      }
                      className="px-4 text-sm py-2 rounded-xl border border-[#E2E2E2] text-[#737373] hover:border-red-400 hover:text-red-600 transition-colors"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// ADD PRODUCT (B9) — with image selector
// ═══════════════════════════════════════════════════════════════════════════════
const SAMPLE_IMAGES = [
  "https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=600&h=750&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600&h=750&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=600&h=750&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600&h=750&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?w=600&h=750&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=600&h=750&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1607082349566-187342175e2f?w=600&h=750&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=600&h=750&fit=crop&auto=format",
]

function AddProductScreen({
  user,
  onSave,
  onBack,
}: {
  user: User
  onSave: (item: Partial<Item>) => Promise<void>
  onBack: () => void
}) {
  const [form, setForm] = useState({
    title: "",
    category: CATEGORIES[0],
    description: "",
    dailyPrice: "",
    deposit: "",
    city: user.city,
    district: "",
    tags: "",
  })
  const [selectedImgs, setSelectedImgs] = useState<string[]>([])
  const [mainImg, setMainImg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploadingImages, setUploadingImages] = useState(false)
  const [imageError, setImageError] = useState("")

  async function handleImageFiles(files: FileList | null) {
    if (!files?.length) return
    const selectedFiles = Array.from(files)
    const availableSlots = 5 - selectedImgs.length
    if (selectedFiles.length > availableSlots) {
      setImageError(`Bạn chỉ có thể chọn thêm tối đa ${availableSlots} ảnh.`)
      return
    }
    if (selectedFiles.some((file) => !file.type.startsWith("image/"))) {
      setImageError("Vui lòng chỉ chọn tệp hình ảnh.")
      return
    }
    if (selectedFiles.some((file) => file.size > 5 * 1024 * 1024)) {
      setImageError("Mỗi ảnh không được vượt quá 5MB.")
      return
    }
    setImageError("")
    setUploadingImages(true)
    const uploaded: string[] = []
    try {
      for (const file of selectedFiles) uploaded.push(await api.upload(file))
      setSelectedImgs((current) => [...current, ...uploaded])
      if (!mainImg && uploaded.length) setMainImg(uploaded[0])
    } catch (error) {
      setImageError(
        error instanceof Error ? error.message : "Không thể tải ảnh lên.",
      )
    } finally {
      setUploadingImages(false)
    }
  }

  function toggleImg(img: string) {
    if (uploadingImages) return
    setSelectedImgs((prev) => {
      if (prev.includes(img)) {
        const next = prev.filter((i) => i !== img)
        if (mainImg === img) setMainImg(next[0] ?? null)
        return next
      }
      if (prev.length >= 5) return prev
      if (!mainImg) setMainImg(img)
      return [...prev, img]
    })
  }

  function setAsMain(img: string) {
    if (selectedImgs.includes(img)) setMainImg(img)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (selectedImgs.length === 0) {
      alert("Vui lòng chọn ít nhất 1 ảnh")
      return
    }
    if (uploadingImages) return
    setSaving(true)
    const orderedImgs = mainImg
      ? [mainImg, ...selectedImgs.filter((i) => i !== mainImg)]
      : selectedImgs
    try {
      await onSave({
        ...form,
        dailyPrice: Number(form.dailyPrice),
        deposit: Number(form.deposit),
        images: orderedImgs,
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        ownerId: user.id,
        ownerName: user.name,
        ownerKyc: user.kycStatus,
        status: "pending_review",
        availability: "available",
        rating: 0,
        reviewCount: 0,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-[#4A4A4A] hover:text-[#FF5428] mb-5 transition-colors"
        >
          ← Quay lại
        </button>
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Đăng sản phẩm mới
        </h1>
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Image selector */}
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-5">
            <h3 className="font-semibold text-[#1A1A1A] mb-1">Ảnh sản phẩm</h3>
            <p className="text-xs text-[#737373] mb-4">
              Chọn 1–5 ảnh. Nhấn vào ảnh đã chọn để đặt làm{" "}
              <span className="text-[#FF5428] font-medium">ảnh đại diện</span>.
            </p>
            <div className="grid grid-cols-4 gap-2 mb-3">
              {SAMPLE_IMAGES.map((img) => {
                const selected = selectedImgs.includes(img)
                const isMain = mainImg === img
                return (
                  <div
                    key={img}
                    className="relative cursor-pointer group"
                    onClick={() => toggleImg(img)}
                  >
                    <div
                      className={`aspect-square rounded-xl overflow-hidden border-3 transition-all ${
                        selected ? "border-[#FF5428]" : "border-transparent"
                      }`}
                      style={{
                        borderWidth: selected ? 3 : 2,
                        borderColor: selected ? "#FF5428" : "#EDE7DF",
                      }}
                    >
                      <img
                        src={img}
                        alt=""
                        className={`w-full h-full object-cover transition-opacity ${
                          selected
                            ? "opacity-100"
                            : "opacity-70 group-hover:opacity-100"
                        }`}
                      />
                    </div>
                    {selected && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setAsMain(img)
                        }}
                        className={`absolute top-1.5 left-1.5 text-[10px] font-mono px-1.5 py-0.5 rounded font-bold transition-all ${
                          isMain
                            ? "bg-[#FF5428] text-white"
                            : "bg-white/90 text-[#FF5428] hover:bg-[#FF5428] hover:text-white"
                        }`}
                      >
                        {isMain ? "★ CHÍNH" : "Đặt chính"}
                      </button>
                    )}
                    {selected && (
                      <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#FF5428] text-white flex items-center justify-center text-xs font-bold">
                        {selectedImgs.indexOf(img) + 1}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            <label
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-[#FF5428] text-sm text-[#FF5428] hover:bg-[#FF5428]/5 cursor-pointer ${
                uploadingImages || selectedImgs.length >= 5
                  ? "opacity-50 pointer-events-none"
                  : ""
              }`}
            >
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                disabled={uploadingImages || selectedImgs.length >= 5}
                onChange={(event) => {
                  void handleImageFiles(event.target.files)
                  event.currentTarget.value = ""
                }}
              />
              {uploadingImages ? <Spinner sm /> : <span>＋</span>}
              {uploadingImages ? "Đang tải ảnh lên..." : "Tải ảnh từ thiết bị"}
              <span className="text-xs text-[#737373]">
                Tối đa 5 ảnh, 5MB/ảnh
              </span>
            </label>
            {imageError && (
              <p role="alert" className="mt-2 text-sm text-red-600">
                {imageError}
              </p>
            )}
            {selectedImgs.length > 0 && (
              <div className="flex gap-2 flex-wrap">
                <p className="text-xs text-[#737373] self-center">
                  Thứ tự hiển thị:
                </p>
                {selectedImgs.map((img) => (
                  <div
                    key={img}
                    className={`relative w-12 h-12 rounded-lg overflow-hidden border-2 ${
                      img === mainImg ? "border-[#FF5428]" : "border-[#E2E2E2]"
                    }`}
                  >
                    <button
                      type="button"
                      title="Đặt làm ảnh đại diện"
                      onClick={() => setAsMain(img)}
                      className="w-full h-full"
                    >
                      <img
                        src={imgUrl(img)}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                      {img === mainImg && (
                        <span className="absolute inset-0 flex items-center justify-center bg-[#FF5428]/30 text-white text-[8px] font-bold">
                          CHÍNH
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="Bỏ chọn ảnh"
                      onClick={() => toggleImg(img)}
                      className="absolute top-0 right-0 w-4 h-4 rounded-bl bg-white/90 text-red-600 text-xs leading-none"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-5 grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Field
                label="TÊN SẢN PHẨM *"
                value={form.title}
                onChange={(v) => setForm((f) => ({ ...f, title: v }))}
                placeholder="VD: Váy dạ hội đuôi cá..."
              />
            </div>
            <div>
              <label className="label mb-1.5 block">DANH MỤC *</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value }))
                }
                className="input w-full"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label mb-1.5 block">THÀNH PHỐ *</label>
              <select
                value={form.city}
                onChange={(e) =>
                  setForm((f) => ({ ...f, city: e.target.value }))
                }
                className="input w-full"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <Field
              label="QUẬN / HUYỆN"
              value={form.district}
              onChange={(v) => setForm((f) => ({ ...f, district: v }))}
              placeholder="Quận 1, Hoàn Kiếm..."
            />
            <Field
              label="GIÁ THUÊ / NGÀY (₫) *"
              value={form.dailyPrice}
              onChange={(v) => setForm((f) => ({ ...f, dailyPrice: v }))}
              type="number"
              placeholder="450000"
            />
            <div className="sm:col-span-2">
              <Field
                label="ĐẶT CỌC (₫)"
                value={form.deposit}
                onChange={(v) => setForm((f) => ({ ...f, deposit: v }))}
                type="number"
                placeholder="1500000"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label mb-1.5 block">MÔ TẢ *</label>
              <textarea
                required
                rows={4}
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder="Mô tả chi tiết sản phẩm, tình trạng, phụ kiện kèm theo..."
                className="input w-full resize-none"
              />
            </div>
            <div className="sm:col-span-2">
              <Field
                label="TAGS SỰ KIỆN (phân cách bằng dấu phẩy)"
                value={form.tags}
                onChange={(v) => setForm((f) => ({ ...f, tags: v }))}
                placeholder="Đám cưới, Sinh nhật, Chụp ảnh"
              />
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
            <p className="font-semibold mb-1">ℹ Lưu ý:</p>
            <p>
              Sản phẩm sẽ được Admin duyệt trước khi hiển thị công khai. Thường
              mất 1–2 ngày. Chỉ chủ đã xác thực KYC mới được đăng.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onBack}
              className="btn-outline flex-1"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={
                saving ||
                uploadingImages ||
                !form.title ||
                !form.dailyPrice ||
                selectedImgs.length === 0
              }
              className="btn-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {saving && <Spinner />} Gửi duyệt
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// OWNER ORDERS (B10)
// ═══════════════════════════════════════════════════════════════════════════════
function OwnerOrdersScreen({
  rentals,
  user,
  onUpdate,
  addNotif,
}: {
  rentals: Rental[]
  user: User
  onUpdate: (id: string, s: RentalStatus) => void
  addNotif: (m: string) => void
}) {
  const [filter, setFilter] = useState("ALL")
  const mine = rentals.filter((r) => r.ownerId === user.id)
  const filtered =
    filter === "ALL" ? mine : mine.filter((r) => r.status === filter)

  const ACTIONS: Record<string, {
    label: string
    next: RentalStatus
    cls: string
  }[]> = {
    escrow_held: [
      {
        label: "Xác nhận thuê",
        next: "confirmed",
        cls: "bg-[#7B9E87] text-white",
      },
    ],
    confirmed: [
      {
        label: "Xác nhận đã giao đồ",
        next: "item_received",
        cls: "bg-[#1A1A1A] text-white",
      },
    ],
    item_received: [],
    in_use: [],
    returned: [
      {
        label: "✓ Xác nhận nhận lại đồ — Kích hoạt giải ngân",
        next: "deposit_refunded",
        cls: "bg-[#FF5428] text-white",
      },
    ],
    deposit_refunded: [],
    cancelled: [],
    disputed: [],
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-6">
          Quản lý đơn thuê đến
        </h1>
        <div className="flex flex-wrap gap-2 mb-6">
          {[
            ["ALL", "Tất cả"],
            ["escrow_held", "Chờ xác nhận"],
            ["confirmed", "Đã xác nhận"],
            ["in_use", "Đang thuê"],
            ["returned", "Chờ xác nhận trả"],
            ["deposit_refunded", "Hoàn thành"],
          ].map(([v, l]) => (
            <button
              key={v}
              onClick={() => setFilter(v)}
              className={`px-3 py-1.5 rounded-full text-sm border transition-all ${
                filter === v
                  ? "bg-[#1A1A1A] text-white border-[#2A1F1A]"
                  : "border-[#E2E2E2] text-[#4A4A4A]"
              }`}
            >
              {l}{" "}
              <span className="font-mono text-[10px] opacity-70">
                (
                {
                  (v === "ALL" ? mine : mine.filter((r) => r.status === v))
                    .length
                }
                )
              </span>
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#EBEBEB] py-16 text-center">
            <p className="text-4xl mb-3">📭</p>
            <p className="font-display text-xl">Không có đơn</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-2xl border border-[#EBEBEB] overflow-hidden"
              >
                <div className="px-5 py-3 bg-[#F5F5F5] border-b border-[#EBEBEB] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs font-mono text-[#737373]">
                    <span className="font-semibold text-[#1A1A1A]">{r.id}</span>
                    <span>· {r.renterName}</span>
                    <span>· {toDisplay(r.createdAt)}</span>
                  </div>
                  <Badge s={r.status} />
                </div>
                <div className="p-5 flex gap-4">
                  <img
                    src={r.itemImg}
                    alt={r.itemTitle}
                    className="w-16 h-16 rounded-xl object-cover bg-[#F0F0F0] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-[#1A1A1A] truncate">
                      {r.itemTitle}
                    </h3>
                    <p className="text-xs text-[#737373] mt-1">
                      📅 {toDisplay(r.startDate)} → {toDisplay(r.endDate)} ·{" "}
                      {r.days} ngày · 🎉 {r.eventType}
                    </p>
                    <p className="text-xs text-[#737373]">
                      💳{" "}
                      {
                        PAYMENT_METHODS.find((p) => p.id === r.paymentMethod)
                          ?.label
                      }
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-[#FF5428] font-semibold">
                      {fmt(r.rentalFee)}
                    </p>
                    <p className="text-xs text-[#737373]">
                      +cọc {fmt(r.deposit)}
                    </p>
                    {r.status === "escrow_held" && (
                      <p className="text-xs text-blue-600 mt-1 font-mono">
                        🔒 Escrow
                      </p>
                    )}
                  </div>
                </div>
                <OrderExtras rental={r} role="owner" />
                {(ACTIONS[r.status]?.length ?? 0) > 0 && (
                  <div className="px-5 pb-4 flex flex-wrap gap-2 justify-end">
                    {r.status === "escrow_held" && (
                      <button
                        onClick={() => {
                          onUpdate(r.id, "cancelled")
                          addNotif(`Đã từ chối đơn ${r.id}`)
                        }}
                        className="text-sm border border-red-300 text-red-600 px-4 py-2 rounded-xl hover:bg-red-50 transition-colors"
                      >
                        Từ chối
                      </button>
                    )}
                    {ACTIONS[r.status]?.map((a) => (
                      <button
                        key={a.next}
                        onClick={() => {
                          onUpdate(r.id, a.next)
                          addNotif(a.label + " " + r.id)
                        }}
                        className={`text-sm px-4 py-2 rounded-xl transition-colors hover:opacity-90 ${a.cls}`}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
                {r.status === "deposit_refunded" && r.escrowReleasedAt && (
                  <div className="px-5 pb-4 text-xs text-emerald-700 font-mono">
                    ✓ Đã giải ngân tiền thuê vào {r.escrowReleasedAt}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// OWNER PAYOUTS (B11)
// ═══════════════════════════════════════════════════════════════════════════════
function OwnerPayoutsScreen({
  payouts,
  user,
}: {
  payouts: Payout[]
  user: User
}) {
  const mine = payouts.filter((p) => p.ownerId === user.id)
  const released = mine
    .filter((p) => p.status === "released")
    .reduce((s, p) => s + p.amount, 0)
  const pending = mine
    .filter((p) => p.status === "pending")
    .reduce((s, p) => s + p.amount, 0)
  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Lịch sử giải ngân
        </h1>
        <div className="grid grid-cols-2 gap-4 mb-7">
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-5">
            <p className="label mb-2">ĐÃ GIẢI NGÂN</p>
            <p className="font-display text-2xl font-semibold text-[#7B9E87]">
              {fmt(released)}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-5">
            <p className="label mb-2">ĐANG CHỜ GIẢI NGÂN</p>
            <p className="font-display text-2xl font-semibold text-amber-600">
              {fmt(pending)}
            </p>
            <p className="text-xs text-[#737373] mt-1">24–48h sau khi trả đồ</p>
          </div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800 mb-5">
          <p className="font-semibold mb-1">🔒 Cơ chế Escrow</p>
          <p>
            Tiền thuê được giữ tạm thời. Giải ngân tự động trong 24–48h sau khi
            Chủ xác nhận đã nhận lại đồ. Trong thời gian ân hạn, Renter vẫn có
            thể khiếu nại.
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#EBEBEB] overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-[#F5F5F5] border-b border-[#EBEBEB]">
                {["Mã", "Sản phẩm", "Số tiền", "Trạng thái", "Thời gian"].map(
                  (h) => (
                    <th key={h} className="text-left px-5 py-3 label">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE7DF]">
              {mine.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-sm text-[#737373]"
                  >
                    Chưa có giao dịch
                  </td>
                </tr>
              ) : (
                mine.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[#F5F5F5] transition-colors"
                  >
                    <td className="px-5 py-3.5 text-xs font-mono text-[#737373]">
                      {p.id}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-[#1A1A1A] max-w-[160px] truncate">
                      {p.itemTitle}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-sm text-[#1A1A1A]">
                      {fmt(p.amount)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge s={p.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#737373] font-mono">
                      {p.releasedAt
                        ? toDisplay(p.releasedAt)
                        : p.expectedAt
                          ? `Dự kiến ${toDisplay(p.expectedAt)}`
                          : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// BOOKING SUCCESS
// ═══════════════════════════════════════════════════════════════════════════════
function BookingSuccessScreen({
  rental,
  onViewOrders,
  onHome,
}: {
  rental: Rental | null
  onViewOrders: () => void
  onHome: () => void
}) {
  const [confetti, setConfetti] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setConfetti(false), 3000)
    return () => clearTimeout(t)
  }, [])
  if (!rental) return null
  const days = daysBetween(rental.startDate, rental.endDate)
  return (
    <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center px-4 py-12 relative overflow-hidden">
      {confetti && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {Array.from({ length: 24 }).map((_, i) => (
            <div
              key={i}
              className="absolute w-2 h-2 rounded-full opacity-80 animate-bounce"
              style={{
                left: `${(i * 37 + 11) % 100}%`,
                top: `${(i * 29 + 7) % 60}%`,
                backgroundColor: ["#FF5428", "#7B9E87", "#D4BFA8", "#6B5347"][
                  i % 4
                ],
                animationDelay: `${(i * 0.1) % 1}s`,
                animationDuration: `${0.8 + (i % 3) * 0.3}s`,
              }}
            />
          ))}
        </div>
      )}
      <div className="w-full max-w-lg text-center">
        <div className="text-6xl mb-4 animate-bounce">🎉</div>
        <h1 className="font-display text-4xl text-[#1A1A1A] mb-2">
          Đặt thuê thành công!
        </h1>
        <p className="text-[#737373] mb-8">
          Đơn của bạn đã được gửi. Chủ sẽ xác nhận trong vòng 2 giờ.
        </p>
        <div className="bg-white rounded-3xl border border-[#EBEBEB] shadow-lg p-6 mb-6 text-left">
          <div className="flex gap-4 items-start mb-5">
            <div className="w-16 h-16 rounded-xl bg-[#E2E2E2] flex items-center justify-center text-2xl flex-shrink-0 overflow-hidden">
              {rental.itemImg ? (
                <img
                  src={rental.itemImg}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                "📦"
              )}
            </div>
            <div>
              <p className="font-semibold text-[#1A1A1A]">{rental.itemTitle}</p>
              <p className="text-sm text-[#737373]">{rental.ownerName}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Mã đơn", rental.id],
              ["Thời gian thuê", `${days} ngày`],
              ["Ngày bắt đầu", toDisplay(rental.startDate)],
              ["Ngày kết thúc", toDisplay(rental.endDate)],
              ["Tổng tiền", fmt(rental.total)],
              ["Trạng thái", "Đang chờ xác nhận"],
            ].map(([k, v]) => (
              <div key={k} className="bg-[#F5F5F5] rounded-xl p-3">
                <p className="text-xs text-[#737373] mb-0.5">{k}</p>
                <p className="text-sm font-semibold text-[#1A1A1A]">{v}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-800 mb-6 text-left">
          <p className="font-semibold mb-1">
            ⏳ Tiền đang được giữ trong Escrow
          </p>
          <p>
            Tiền sẽ được chuyển cho chủ sau khi đơn hoàn thành và không có khiếu
            nại trong 24h.
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={onViewOrders} className="btn-primary flex-1">
            Xem đơn của tôi
          </button>
          <button onClick={onHome} className="btn-outline flex-1">
            Về trang chủ
          </button>
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// EDIT PRODUCT
// ═══════════════════════════════════════════════════════════════════════════════
function EditProductScreen({
  item,
  onSave,
  onBack,
}: {
  item: Item
  onSave: (data: Partial<Item>) => Promise<void>
  onBack: () => void
}) {
  const [title, setTitle] = useState(item.title)
  const [cat, setCat] = useState(item.category)
  const [city, setCity] = useState(item.city)
  const [price, setPrice] = useState(String(item.dailyPrice))
  const [deposit, setDeposit] = useState(String(item.deposit))
  const [desc, setDesc] = useState(item.description)
  const [images, setImages] = useState<string[]>(item.images ?? [])
  const [loading, setLoading] = useState(false)
  const [uploadingImages, setUploadingImages] = useState(false)
  const [imageError, setImageError] = useState("")

  async function handleImageFiles(files: FileList | null) {
    if (!files?.length) return
    const selectedFiles = Array.from(files)
    const availableSlots = 5 - images.length
    if (selectedFiles.length > availableSlots) {
      setImageError(`Bạn chỉ có thể chọn thêm tối đa ${availableSlots} ảnh.`)
      return
    }
    if (selectedFiles.some((file) => !file.type.startsWith("image/"))) {
      setImageError("Vui lòng chỉ chọn tệp hình ảnh.")
      return
    }
    if (selectedFiles.some((file) => file.size > 5 * 1024 * 1024)) {
      setImageError("Mỗi ảnh không được vượt quá 5MB.")
      return
    }
    setImageError("")
    setUploadingImages(true)
    try {
      const uploaded: string[] = []
      for (const file of selectedFiles) uploaded.push(await api.upload(file))
      setImages((current) => [...current, ...uploaded])
    } catch (error) {
      setImageError(
        error instanceof Error ? error.message : "Không thể tải ảnh lên.",
      )
    } finally {
      setUploadingImages(false)
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (uploadingImages) return
    setLoading(true)
    try {
      await onSave({
        title,
        category: cat,
        city,
        dailyPrice: Number(price),
        deposit: Number(deposit),
        description: desc,
        images,
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-2xl mx-auto px-6 py-10">
        <button
          onClick={onBack}
          className="text-sm text-[#737373] hover:text-[#FF5428] transition-colors mb-6"
        >
          ← Quay lại danh sách
        </button>
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Chỉnh sửa sản phẩm
        </h1>
        <div className="bg-white rounded-3xl border border-[#EBEBEB] p-6">
          {/* Image preview */}
          <div className="grid grid-cols-4 gap-2 mb-6">
            {images.map((img, i) => (
              <div
                key={`${img}-${i}`}
                className="relative aspect-square rounded-xl overflow-hidden border-2 border-[#E2E2E2] cursor-pointer"
                onClick={() =>
                  setImages((current) => [
                    img,
                    ...current.filter((image) => image !== img),
                  ])
                }
              >
                <img
                  src={imgUrl(img)}
                  alt=""
                  className="w-full h-full object-cover"
                />
                {i === 0 && (
                  <span className="absolute top-1 left-1 bg-[#FF5428] text-white text-[8px] px-1.5 py-0.5 rounded font-mono">
                    CHÍNH
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Xóa ảnh"
                  onClick={(event) => {
                    event.stopPropagation()
                    setImages((current) =>
                      current.filter((image) => image !== img),
                    )
                  }}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-100 text-red-600 hover:bg-red-200"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <p className="text-xs text-[#737373] mb-5">
            Bấm ảnh để đặt làm ảnh đại diện. Có thể tải tối đa 5 ảnh, 5MB/ảnh.
          </p>
          <label
            className={`inline-flex items-center gap-2 px-4 py-2 mb-4 rounded-xl border border-dashed border-[#FF5428] text-sm text-[#FF5428] hover:bg-[#FF5428]/5 cursor-pointer ${
              uploadingImages || images.length >= 5
                ? "opacity-50 pointer-events-none"
                : ""
            }`}
          >
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              disabled={uploadingImages || images.length >= 5}
              onChange={(event) => {
                void handleImageFiles(event.target.files)
                event.currentTarget.value = ""
              }}
            />
            {uploadingImages ? <Spinner sm /> : <span>＋</span>}
            {uploadingImages ? "Đang tải ảnh lên..." : "Tải thêm ảnh"}
          </label>
          {imageError && (
            <p role="alert" className="mb-4 text-sm text-red-600">
              {imageError}
            </p>
          )}
          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <Field
              label="TÊN SẢN PHẨM *"
              value={title}
              onChange={setTitle}
              placeholder="Tên sản phẩm..."
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label block mb-1.5">DANH MỤC</label>
                <select
                  value={cat}
                  onChange={(e) => setCat(e.target.value)}
                  className="input w-full"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label block mb-1.5">THÀNH PHỐ</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="input w-full"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <Field
                label="GIÁ THUÊ / NGÀY (VND) *"
                value={price}
                onChange={setPrice}
                type="number"
                placeholder="150000"
              />
              <Field
                label="ĐẶT CỌC (VND)"
                value={deposit}
                onChange={setDeposit}
                type="number"
                placeholder="300000"
              />
            </div>
            <div>
              <label className="label block mb-1.5">MÔ TẢ SẢN PHẨM</label>
              <textarea
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                rows={4}
                className="input w-full resize-none"
                placeholder="Mô tả chi tiết sản phẩm..."
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={
                  loading ||
                  uploadingImages ||
                  !title ||
                  !price ||
                  images.length === 0
                }
                className="btn-primary flex items-center justify-center gap-2 flex-1 disabled:opacity-40"
              >
                {loading && <Spinner />} Lưu thay đổi
              </button>
              <button
                type="button"
                onClick={onBack}
                className="btn-outline flex-1"
              >
                Hủy
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// OWNER ACCOUNT
// ═══════════════════════════════════════════════════════════════════════════════
function OwnerAccountScreen({
  user,
  rentals,
  items,
  onUpdate,
  onLogout,
}: {
  user: User
  rentals: Rental[]
  items: Item[]
  onUpdate: (u: User) => void
  onLogout: () => void
}) {
  const [tab, setTab] = useState<"profile" | "stats" | "settings">("profile")
  const [name, setName] = useState(user.name)
  const [city, setCity] = useState(user.city)
  const [editing, setEditing] = useState(false)
  const [notifyEmail, setNotifyEmail] = useState(true)
  const [notifyPush, setNotifyPush] = useState(true)
  const [autoApprove, setAutoApprove] = useState(false)

  const myItems = items.filter((i) => i.ownerId === user.id)
  const myRentals = rentals.filter((r) =>
    myItems.some((i) => i.id === r.itemId),
  )
  const totalEarned = myRentals
    .filter((r) => r.status === "deposit_refunded")
    .reduce((s, r) => s + r.total, 0)
  const activeRentals = myRentals.filter((r) =>
    ["confirmed", "in_use", "item_returned"].includes(r.status),
  ).length

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-16 h-16 rounded-full bg-[#FF5428] flex items-center justify-center text-white text-2xl font-display font-semibold">
            {user.name[0]}
          </div>
          <div>
            <h1 className="font-display text-2xl text-[#1A1A1A]">
              {user.name}
            </h1>
            <p className="text-sm text-[#737373]">
              Người cho thuê · {user.city}
            </p>
          </div>
          <button
            onClick={onLogout}
            className="ml-auto text-sm text-red-500 hover:text-red-700 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-all"
          >
            Đăng xuất
          </button>
        </div>

        <div className="flex rounded-xl bg-[#F0F0F0] p-1 mb-6">
          {([
            ["profile", "Hồ sơ"],
            ["stats", "Thống kê"],
            ["settings", "Cài đặt"],
          ] as const).map(([t, l]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t ? "bg-white shadow text-[#1A1A1A]" : "text-[#737373]"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {tab === "profile" && (
          <div className="bg-white rounded-3xl border border-[#EBEBEB] p-6">
            <div className="flex justify-between items-center mb-5">
              <h3 className="font-display text-xl text-[#1A1A1A]">
                Thông tin cá nhân
              </h3>
              <button
                onClick={() => setEditing((v) => !v)}
                className="text-sm text-[#FF5428] hover:underline"
              >
                {editing ? "Hủy" : "Chỉnh sửa"}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {editing ? (
                <>
                  <Field
                    label="HỌ TÊN"
                    value={name}
                    onChange={setName}
                    placeholder="Tên của bạn"
                  />
                  <div>
                    <label className="label block mb-1.5">THÀNH PHỐ</label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="input w-full"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <>
                  {[
                    ["HỌ TÊN", user.name],
                    ["EMAIL", user.email],
                    ["SỐ ĐT", user.phone || "Chưa cập nhật"],
                    ["THÀNH PHỐ", user.city],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <p className="label mb-1">{k}</p>
                      <p className="text-sm text-[#1A1A1A] font-medium">{v}</p>
                    </div>
                  ))}
                </>
              )}
            </div>
            {editing && (
              <button
                onClick={() => {
                  onUpdate({ ...user, name, city })
                  setEditing(false)
                }}
                className="btn-primary mt-5 px-6"
              >
                Lưu thay đổi
              </button>
            )}
            <div className="mt-5 pt-5 border-t border-[#EBEBEB]">
              <p className="label mb-2">TRẠNG THÁI KYC</p>
              <div
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium ${
                  user.kycStatus === "verified"
                    ? "bg-emerald-100 text-emerald-700"
                    : user.kycStatus === "pending"
                      ? "bg-amber-100 text-amber-700"
                      : "bg-[#F0F0F0] text-[#4A4A4A]"
                }`}
              >
                {user.kycStatus === "verified"
                  ? "✓ Đã xác minh"
                  : user.kycStatus === "pending"
                    ? "⏳ Đang chờ duyệt"
                    : "✗ Chưa xác minh"}
              </div>
            </div>
          </div>
        )}

        {tab === "stats" && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-4">
              {[
                [
                  "Sản phẩm đang đăng",
                  myItems.filter((i) => i.status === "active").length,
                  "text-[#7B9E87]",
                ],
                ["Đơn đang hoạt động", activeRentals, "text-blue-600"],
                ["Tổng doanh thu", fmt(totalEarned), "text-[#FF5428]"],
              ].map(([l, v, c]) => (
                <div
                  key={String(l)}
                  className="bg-white rounded-2xl border border-[#EBEBEB] p-5 text-center"
                >
                  <p className="label mb-2">{l}</p>
                  <p className={`font-display text-2xl font-semibold ${c}`}>
                    {v}
                  </p>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-3xl border border-[#EBEBEB] p-5">
              <h3 className="font-display text-lg text-[#1A1A1A] mb-4">
                Hiệu suất cho thuê
              </h3>
              <div className="flex flex-col gap-3">
                {myItems.slice(0, 4).map((item) => {
                  const count = myRentals.filter(
                    (r) => r.itemId === item.id,
                  ).length
                  const pct = Math.min(100, count * 25)
                  return (
                    <div key={item.id}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-[#1A1A1A] truncate max-w-[70%]">
                          {item.title}
                        </span>
                        <span className="text-[#737373]">{count} đơn</span>
                      </div>
                      <div className="h-2 bg-[#F0F0F0] rounded-full overflow-hidden">
                        <div
                          className="h-2 bg-[#FF5428] rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
                {myItems.length === 0 && (
                  <p className="text-sm text-[#737373] text-center py-4">
                    Chưa có sản phẩm nào
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === "settings" && (
          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-3xl border border-[#EBEBEB] p-6">
              <h3 className="font-display text-lg text-[#1A1A1A] mb-4">
                Thông báo
              </h3>
              {[
                ["Thông báo qua Email", notifyEmail, setNotifyEmail],
                ["Thông báo Push", notifyPush, setNotifyPush],
              ].map(([l, v, set]) => (
                <div
                  key={String(l)}
                  className="flex items-center justify-between py-3 border-b border-[#EBEBEB] last:border-0"
                >
                  <p className="text-sm text-[#1A1A1A]">{l as string}</p>
                  <button
                    onClick={() => (set as (v: boolean) => void)(!v as boolean)}
                    className={`w-11 h-6 rounded-full transition-all relative ${
                      v ? "bg-[#FF5428]" : "bg-[#E2E2E2]"
                    }`}
                  >
                    <span
                      className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${
                        v ? "left-6" : "left-1"
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-3xl border border-[#EBEBEB] p-6">
              <h3 className="font-display text-lg text-[#1A1A1A] mb-1">
                Tự động duyệt đơn
              </h3>
              <p className="text-sm text-[#737373] mb-4">
                Tự động xác nhận đơn thuê khi người thuê đã đặt cọc.
              </p>
              <div className="flex items-center justify-between">
                <p className="text-sm text-[#1A1A1A]">Bật tự động duyệt</p>
                <button
                  onClick={() => setAutoApprove((v) => !v)}
                  className={`w-11 h-6 rounded-full transition-all relative ${
                    autoApprove ? "bg-[#FF5428]" : "bg-[#E2E2E2]"
                  }`}
                >
                  <span
                    className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${
                      autoApprove ? "left-6" : "left-1"
                    }`}
                  />
                </button>
              </div>
            </div>
            <button
              onClick={onLogout}
              className="w-full py-3 rounded-xl border-2 border-red-200 text-red-600 hover:bg-red-50 transition-all text-sm font-medium"
            >
              Đăng xuất khỏi tài khoản
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// INBOX / MESSAGING
// ═══════════════════════════════════════════════════════════════════════════════
type ChatMsg = { from: "me" | "them"; text: string; time: string }
type Conversation = {
  id: string
  otherName: string
  otherAvatar: string
  lastMsg: string
  time: string
  unread: number
  itemName: string
  messages: ChatMsg[]
}

const SAMPLE_CONVOS: Conversation[] = [
  {
    id: "c1",
    otherName: "Tuấn Anh",
    otherAvatar: "T",
    lastMsg: "Bạn có thể cho thuê sớm hơn không?",
    time: "10 phút",
    unread: 2,
    itemName: "Máy ảnh Sony A7 IV",
    messages: [
      {
        from: "them",
        text: "Xin chào! Mình muốn hỏi về máy ảnh Sony A7 IV.",
        time: "09:00",
      },
      {
        from: "me",
        text: "Chào bạn! Máy ảnh vẫn còn trống ngày đó.",
        time: "09:02",
      },
      {
        from: "them",
        text: "Bạn có thể cho thuê sớm hơn không?",
        time: "09:10",
      },
    ],
  },
  {
    id: "c2",
    otherName: "Thu Hiền",
    otherAvatar: "H",
    lastMsg: "Ok mình sẽ trả đúng hẹn!",
    time: "1 giờ",
    unread: 0,
    itemName: "Bộ phụ kiện ảnh cưới",
    messages: [
      { from: "me", text: "Bộ phụ kiện giao vào sáng mai nhé.", time: "08:00" },
      { from: "them", text: "Ok mình sẽ trả đúng hẹn!", time: "08:05" },
    ],
  },
  {
    id: "c3",
    otherName: "Minh Khoa",
    otherAvatar: "K",
    lastMsg: "Cảm ơn bạn nhiều!",
    time: "Hôm qua",
    unread: 0,
    itemName: "Máy chiếu Epson",
    messages: [
      {
        from: "them",
        text: "Máy chiếu chất lượng lắm, cảm ơn!",
        time: "20:00",
      },
      { from: "me", text: "Cảm ơn bạn đã ủng hộ!", time: "20:02" },
      { from: "them", text: "Cảm ơn bạn nhiều!", time: "20:03" },
    ],
  },
]

function InboxScreen({ user }: { user: User }) {
  type Conv = Awaited<ReturnType<typeof api.conversations.mine>>[number]
  type Msg = Awaited<ReturnType<typeof api.conversations.history>>[number]
  const [convos, setConvos] = useState<Conv[]>([])
  const [active, setActive] = useState<Conv | null>(null)
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState("")
  const [error, setError] = useState("")
  const endRef = useRef<HTMLDivElement>(null)

  const loadConvos = useCallback(() => {
    api.conversations
      .mine()
      .then(setConvos)
      .catch((e) => setError(e.message))
  }, [])
  useEffect(() => {
    loadConvos()
  }, [loadConvos])

  useEffect(() => {
    if (!active) return
    const load = () =>
      api.conversations
        .history(active.id)
        .then(setMessages)
        .catch(() => {})
    load()
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [active?.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages.length])

  async function sendMsg() {
    if (!input.trim() || !active) return
    try {
      const m = await api.conversations.send(active.id, input.trim())
      setMessages((ms) => [...ms, m])
      setInput("")
      loadConvos()
    } catch (e: any) {
      setError(e.message)
    }
  }
  const time = (s: string) =>
    new Date(s).toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    })

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-6">Hộp thư</h1>
        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
        <div
          className="bg-white rounded-3xl border border-[#EBEBEB] overflow-hidden flex"
          style={{ height: "70vh" }}
        >
          <div className="w-80 border-r border-[#EBEBEB] overflow-y-auto flex-shrink-0">
            {convos.length === 0 && (
              <p className="p-6 text-sm text-[#737373]">
                Chưa có cuộc trò chuyện
              </p>
            )}
            {convos.map((c) => (
              <button
                key={c.id}
                onClick={() => setActive(c)}
                className={`w-full flex gap-3 p-4 text-left border-b border-[#EBEBEB]/50 hover:bg-[#F5F5F5] ${
                  active?.id === c.id ? "bg-[#F5F5F5]" : ""
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-[#FF5428] flex items-center justify-center text-white font-semibold flex-shrink-0">
                  {c.otherUserName[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#1A1A1A] truncate">
                    {c.otherUserName}
                  </p>
                  <p className="text-xs text-[#737373] truncate">
                    {c.itemTitle}
                  </p>
                  <p className="text-xs text-[#4A4A4A] truncate mt-0.5">
                    {c.lastMessagePreview}
                  </p>
                </div>
                {c.unreadCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-[#FF5428] text-white text-[10px] flex items-center justify-center font-bold">
                    {c.unreadCount}
                  </span>
                )}
              </button>
            ))}
          </div>
          {active ? (
            <div className="flex-1 flex flex-col">
              <div className="p-4 border-b border-[#EBEBEB]">
                <p className="font-semibold text-sm text-[#1A1A1A]">
                  {active.otherUserName}
                </p>
                <p className="text-xs text-[#737373]">{active.itemTitle}</p>
              </div>
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
                {messages.map((m) => {
                  const mine = m.senderId === user.id
                  return (
                    <div
                      key={m.id}
                      className={`flex ${
                        mine ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[65%] rounded-2xl px-4 py-2.5 text-sm ${
                          mine
                            ? "bg-[#FF5428] text-white rounded-br-sm"
                            : "bg-[#F0F0F0] text-[#1A1A1A] rounded-bl-sm"
                        }`}
                      >
                        <p>{m.content}</p>
                        <p
                          className={`text-[10px] mt-1 ${
                            mine ? "text-white/70" : "text-[#737373]"
                          }`}
                        >
                          {time(m.createdAt)}
                        </p>
                      </div>
                    </div>
                  )
                })}
                <div ref={endRef} />
              </div>
              <div className="p-4 border-t border-[#EBEBEB] flex gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendMsg()}
                  className="input flex-1 text-sm"
                  placeholder="Nhập tin nhắn..."
                />
                <button
                  onClick={sendMsg}
                  disabled={!input.trim()}
                  className="btn-primary px-4 disabled:opacity-40"
                >
                  Gửi
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center flex-col gap-3 text-[#737373]">
              <div className="text-4xl">💬</div>
              <p className="text-sm">Chọn một cuộc trò chuyện</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// FOOTER
// ═══════════════════════════════════════════════════════════════════════════════
function Footer({ setScreen }: { setScreen: (s: Screen) => void }) {
  return (
    <footer className="bg-[#092B32] text-[#DCE8E9] mt-16">
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          <div>
            <span className="text-white text-2xl font-display font-extrabold tracking-tight block mb-3">
              MƯỢN<span className="text-[#FF704B]">.CHỢ</span>
            </span>
            <p className="text-sm text-[#737373] leading-relaxed">
              Marketplace cho thuê đồ tích hợp AI — kết nối người cần và người
              có.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#F7F3EE] mb-3">
              Khám phá
            </p>
            <div className="flex flex-col gap-2">
              {[
                ["Trang chủ", "home"],
                ["Sản phẩm", "products"],
                ["Đơn của tôi", "my_orders"],
              ].map(([l, s]) => (
                <button
                  key={s}
                  onClick={() => setScreen(s as Screen)}
                  className="text-sm text-[#737373] hover:text-[#FF5428] transition-colors text-left"
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#F7F3EE] mb-3">
              Người cho thuê
            </p>
            <div className="flex flex-col gap-2">
              {[
                ["Đăng sản phẩm", "owner_add"],
                ["Quản lý sản phẩm", "owner_products"],
                ["Lịch sử giải ngân", "owner_payouts"],
              ].map(([l, s]) => (
                <button
                  key={s}
                  onClick={() => setScreen(s as Screen)}
                  className="text-sm text-[#737373] hover:text-[#FF5428] transition-colors text-left"
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#F7F3EE] mb-3">Hỗ trợ</p>
            <div className="flex flex-col gap-2 text-sm text-[#737373]">
              <span>📧 support@muon.vn</span>
              <span>📞 1800-1234 (miễn phí)</span>
              <span>🕐 8:00–22:00 mỗi ngày</span>
            </div>
          </div>
        </div>
        <div className="border-t border-[#3D2D25] pt-6 flex flex-col md:flex-row items-center justify-between gap-3">
          <p className="text-xs text-[#737373]">
            © 2026 Mượn. — All rights reserved.
          </p>
          <div className="flex gap-4 text-xs text-[#737373]">
            <span className="hover:text-[#FF5428] cursor-pointer transition-colors">
              Điều khoản dịch vụ
            </span>
            <span className="hover:text-[#FF5428] cursor-pointer transition-colors">
              Chính sách bảo mật
            </span>
            <span className="hover:text-[#FF5428] cursor-pointer transition-colors">
              Cookie
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// 404 NOT FOUND
// ═══════════════════════════════════════════════════════════════════════════════
function NotFoundScreen({ onHome }: { onHome: () => void }) {
  return (
    <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <p className="font-mono text-8xl font-bold text-[#D4BFA8] mb-4">404</p>
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-3">
          Trang không tìm thấy
        </h1>
        <p className="text-[#737373] mb-8">
          Trang bạn đang tìm kiếm có thể đã bị di chuyển hoặc không tồn tại.
        </p>
        <button onClick={onHome} className="btn-primary px-8">
          ← Về trang chủ
        </button>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN SCREENS
// ═══════════════════════════════════════════════════════════════════════════════
function AdminDashboard({
  rentals,
  users,
  kycApps,
  disputes,
  setScreen,
}: {
  rentals: Rental[]
  users: User[]
  kycApps: KYCApplication[]
  disputes: Dispute[]
  setScreen: (s: Screen) => void
}) {
  const stats = [
    {
      label: "Tổng người dùng",
      value: String(users.length),
      sub: `${users.filter((u) => u.isOwner).length} cho thuê · ${users.filter((u) => !u.isOwner && u.role !== "admin").length} người thuê`,
      color: "text-[#1A1A1A]",
    },
    {
      label: "Đơn đang diễn ra",
      value: String(
        rentals.filter((r) =>
          ["escrow_held", "confirmed", "item_received", "in_use"].includes(
            r.status,
          ),
        ).length,
      ),
      sub: "Cần theo dõi",
      color: "text-blue-600",
    },
    {
      label: "Hồ sơ KYC chờ duyệt",
      value: String(kycApps.filter((k) => k.status === "pending").length),
      sub: "Cần xử lý",
      color: "text-amber-600",
    },
    {
      label: "Tranh chấp đang mở",
      value: String(disputes.filter((d) => d.status === "open").length),
      sub: "Cần can thiệp",
      color: "text-red-600",
    },
  ]
  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-7xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Dashboard Admin
        </h1>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-[#EBEBEB] p-5"
            >
              <p className="label mb-2">{s.label}</p>
              <p className={`font-display text-3xl font-semibold ${s.color}`}>
                {s.value}
              </p>
              <p className="text-xs text-[#737373] mt-1">{s.sub}</p>
            </div>
          ))}
        </div>
        {/* Charts */}
        <div className="grid lg:grid-cols-2 gap-6 mb-8">
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6">
            <h3 className="font-display text-lg text-[#1A1A1A] mb-4">
              Doanh thu nền tảng (6 tháng)
            </h3>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={REVENUE_DATA}>
                <defs>
                  <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF5428" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#FF5428" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE7DF" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "#8C7B72" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => (v / 1000000).toFixed(0) + "M"}
                  tick={{ fontSize: 10, fill: "#8C7B72" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => [fmt(Number(v)), "Doanh thu"]}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #EDE7DF",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#FF5428"
                  strokeWidth={2}
                  fill="url(#g1)"
                  dot={{ fill: "#FF5428", r: 3 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6">
            <h3 className="font-display text-lg text-[#1A1A1A] mb-4">
              Số đơn theo tháng
            </h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={REVENUE_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDE7DF" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "#8C7B72" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#8C7B72" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #EDE7DF",
                  }}
                />
                <Bar
                  dataKey="orders"
                  fill="#7B9E87"
                  radius={[4, 4, 0, 0]}
                  name="Số đơn"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        {/* Quick actions */}
        <div className="grid md:grid-cols-3 gap-4">
          {[
            {
              title: "Duyệt KYC",
              count: kycApps.filter((k) => k.status === "pending").length,
              screen: "admin_kyc" as Screen,
              color: "text-amber-600",
              bg: "bg-amber-50 border-amber-200",
            },
            {
              title: "Duyệt sản phẩm mới",
              count: ITEMS.filter((i) => i.status === "pending_review").length,
              screen: "admin_products" as Screen,
              color: "text-blue-600",
              bg: "bg-blue-50 border-blue-200",
            },
            {
              title: "Giải quyết tranh chấp",
              count: disputes.filter((d) => d.status === "open").length,
              screen: "admin_disputes" as Screen,
              color: "text-red-600",
              bg: "bg-red-50 border-red-200",
            },
          ].map((q) => (
            <button
              key={q.title}
              onClick={() => setScreen(q.screen)}
              className={`text-left rounded-2xl border p-5 transition-all hover:shadow-md ${q.bg}`}
            >
              <p
                className={`font-display text-3xl font-semibold ${q.color} mb-1`}
              >
                {q.count}
              </p>
              <p className="font-semibold text-[#1A1A1A] text-sm">{q.title}</p>
              <p className="text-xs text-[#737373] mt-1">Nhấn để xử lý →</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function AdminKYCScreen({
  apps,
  onDecide,
}: {
  apps: KYCApplication[]
  onDecide: (
    userId: number,
    status: "verified" | "rejected",
    reason?: string,
  ) => void
}) {
  const [selected, setSelected] = useState<KYCApplication | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [rejectMode, setRejectMode] = useState(false)
  const pending = apps.filter((a) => a.status === "pending")
  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Duyệt hồ sơ KYC ({pending.length} chờ)
        </h1>
        <div className="grid lg:grid-cols-[280px_1fr] gap-6">
          <div className="space-y-2">
            {apps.map((a) => (
              <button
                key={a.userId}
                onClick={() => {
                  setSelected(a)
                  setRejectMode(false)
                  setRejectReason("")
                }}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${
                  selected?.userId === a.userId
                    ? "bg-white border-[#FF5428] shadow"
                    : "bg-white border-[#EBEBEB] hover:border-[#E2E2E2]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm text-[#1A1A1A]">
                      {a.userName}
                    </p>
                    <p className="text-xs text-[#737373]">{a.userEmail}</p>
                    <p className="text-xs text-[#737373] font-mono mt-1">
                      {toDisplay(a.submittedAt)}
                    </p>
                  </div>
                  <Badge s={a.status} />
                </div>
              </button>
            ))}
          </div>
          {selected ? (
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6">
              <div className="flex justify-between items-start mb-5">
                <div>
                  <h3 className="font-display text-xl text-[#1A1A1A]">
                    {selected.userName}
                  </h3>
                  <p className="text-sm text-[#737373]">{selected.userEmail}</p>
                </div>
                <Badge s={selected.status} />
              </div>
              <div className="grid grid-cols-2 gap-4 mb-5">
                <div>
                  <p className="label mb-2">CCCD MẶT TRƯỚC</p>
                  <img
                    src={selected.idFrontUrl}
                    alt=""
                    className="w-full rounded-xl object-cover aspect-[16/9] bg-[#F0F0F0]"
                  />
                </div>
                <div>
                  <p className="label mb-2">CCCD MẶT SAU</p>
                  <img
                    src={selected.idBackUrl}
                    alt=""
                    className="w-full rounded-xl object-cover aspect-[16/9] bg-[#F0F0F0]"
                  />
                </div>
                <div className="col-span-2">
                  <p className="label mb-2">ẢNH CHÂN DUNG CẦM GIẤY TỜ</p>
                  <img
                    src={selected.selfieUrl}
                    alt=""
                    className="h-40 rounded-xl object-cover bg-[#F0F0F0]"
                  />
                </div>
              </div>
              {selected.status === "pending" && !rejectMode && (
                <div className="flex gap-3">
                  <button
                    onClick={() => onDecide(selected.userId, "verified")}
                    className="btn-primary flex-1"
                  >
                    ✓ Duyệt KYC
                  </button>
                  <button
                    onClick={() => setRejectMode(true)}
                    className="flex-1 py-3 rounded-xl text-sm border border-red-300 text-red-600 hover:bg-red-50 transition-colors"
                  >
                    ✕ Từ chối
                  </button>
                </div>
              )}
              {rejectMode && (
                <div>
                  <label className="label mb-2 block">LÝ DO TỪ CHỐI</label>
                  <textarea
                    rows={3}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="VD: Ảnh CCCD bị mờ, không đọc được số..."
                    className="input w-full resize-none mb-3"
                  />
                  <div className="flex gap-3">
                    <button
                      onClick={() => setRejectMode(false)}
                      className="btn-outline flex-1"
                    >
                      Hủy
                    </button>
                    <button
                      onClick={() => {
                        if (rejectReason)
                          onDecide(selected.userId, "rejected", rejectReason)
                        setRejectMode(false)
                      }}
                      disabled={!rejectReason}
                      className="flex-1 py-3 rounded-xl text-sm bg-red-600 text-white disabled:opacity-40 hover:bg-red-700 transition-colors"
                    >
                      Gửi từ chối
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#EBEBEB] flex items-center justify-center h-64 text-[#737373]">
              ← Chọn hồ sơ để xem
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function AdminUsersScreen({
  users,
  onToggleLock,
}: {
  users: User[]
  onToggleLock: (id: number) => void
}) {
  const [roleF, setRoleF] = useState("ALL")
  const [kycF, setKycF] = useState("ALL")
  const [search, setSearch] = useState("")
  const filtered = users
    .filter((u) => u.role !== "admin")
    .filter(
      (u) => roleF === "ALL" || (roleF === "owner" ? u.isOwner : !u.isOwner),
    )
    .filter((u) => kycF === "ALL" || u.kycStatus === kycF)
    .filter(
      (u) =>
        !search ||
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.includes(search),
    )
  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Quản lý tài khoản ({filtered.length})
        </h1>
        <div className="flex flex-wrap gap-3 mb-5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên / email..."
            className="input flex-1 min-w-[200px]"
          />
          <select
            value={roleF}
            onChange={(e) => setRoleF(e.target.value)}
            className="input"
          >
            <option value="ALL">Tất cả vai trò</option>
            <option value="renter">Người thuê</option>
            <option value="owner">Người cho thuê</option>
          </select>
          <select
            value={kycF}
            onChange={(e) => setKycF(e.target.value)}
            className="input"
          >
            <option value="ALL">Tất cả KYC</option>
            <option value="verified">Đã xác thực</option>
            <option value="pending">Chờ duyệt</option>
            <option value="rejected">Bị từ chối</option>
            <option value="none">Chưa xác thực</option>
          </select>
        </div>
        <div className="bg-white rounded-2xl border border-[#EBEBEB] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px]">
              <thead>
                <tr className="bg-[#F5F5F5] border-b border-[#EBEBEB]">
                  {[
                    "Người dùng",
                    "Vai trò",
                    "Thành phố",
                    "KYC",
                    "Trạng thái",
                    "Hành động",
                  ].map((h) => (
                    <th key={h} className="text-left px-5 py-3 label">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE7DF]">
                {filtered.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-[#F5F5F5] transition-colors"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#FF5428]/15 flex items-center justify-center text-sm font-bold text-[#FF5428]">
                          {u.avatar}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[#1A1A1A]">
                            {u.name}
                          </p>
                          <p className="text-xs text-[#737373]">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`text-xs font-mono px-2 py-0.5 rounded-full ${
                          u.isOwner
                            ? "bg-[#FF5428]/10 text-[#FF5428]"
                            : "bg-[#F0F0F0] text-[#4A4A4A]"
                        }`}
                      >
                        {u.isOwner ? "Cho thuê" : "Người thuê"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-[#4A4A4A]">
                      {u.city}
                    </td>
                    <td className="px-5 py-4">
                      <Badge s={u.kycStatus} />
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`text-xs font-mono px-2 py-0.5 rounded-full ${
                          u.isLocked
                            ? "bg-red-100 text-red-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {u.isLocked ? "Đã khóa" : "Hoạt động"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <button
                        onClick={() => onToggleLock(u.id)}
                        className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                          u.isLocked
                            ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                            : "border-red-300 text-red-600 hover:bg-red-50"
                        }`}
                      >
                        {u.isLocked ? "Mở khóa" : "Khóa TK"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}

function AdminProductsScreen({
  items,
  onApprove,
  onReject,
}: {
  items: Item[]
  onApprove: (id: number) => void
  onReject: (id: number, reason: string) => void
}) {
  const [selected, setSelected] = useState<Item | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [rejectMode, setRejectMode] = useState(false)
  const pending = items.filter((i) => i.status === "pending_review")
  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Duyệt sản phẩm mới ({pending.length} chờ)
        </h1>
        <div className="grid lg:grid-cols-[300px_1fr] gap-6">
          <div className="space-y-2">
            {pending.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setSelected(item)
                  setRejectMode(false)
                  setRejectReason("")
                }}
                className={`w-full text-left p-4 rounded-2xl border transition-all flex gap-3 ${
                  selected?.id === item.id
                    ? "bg-white border-[#FF5428] shadow"
                    : "bg-white border-[#EBEBEB] hover:border-[#E2E2E2]"
                }`}
              >
                <img
                  src={item.images[0]}
                  alt=""
                  className="w-14 h-14 rounded-xl object-cover shrink-0 bg-[#F0F0F0]"
                />
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#1A1A1A] truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#737373]">
                    {item.ownerName} · {item.city}
                  </p>
                  <p className="text-xs font-mono text-[#FF5428] mt-1">
                    {fmt(item.dailyPrice)}/ngày
                  </p>
                </div>
              </button>
            ))}
            {pending.length === 0 && (
              <div className="bg-white rounded-2xl border border-[#EBEBEB] p-8 text-center text-sm text-[#737373]">
                ✓ Không có sản phẩm chờ duyệt
              </div>
            )}
          </div>
          {selected ? (
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6">
              <div className="aspect-[16/9] rounded-2xl overflow-hidden bg-[#F0F0F0] mb-5">
                <img
                  src={selected.images[0]}
                  alt={selected.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="label mb-1">
                {selected.category} · {selected.city}, {selected.district}
              </p>
              <h3 className="font-display text-2xl text-[#1A1A1A] mb-2">
                {selected.title}
              </h3>
              <p className="text-sm text-[#4A4A4A] mb-4">
                {selected.description}
              </p>
              <div className="grid grid-cols-2 gap-3 mb-5">
                <div className="bg-[#F5F5F5] rounded-xl p-3">
                  <p className="label mb-1">GIÁ/NGÀY</p>
                  <p className="font-mono text-[#FF5428] font-bold">
                    {fmt(selected.dailyPrice)}
                  </p>
                </div>
                <div className="bg-[#F5F5F5] rounded-xl p-3">
                  <p className="label mb-1">CỌC</p>
                  <p className="font-mono text-[#1A1A1A] font-bold">
                    {fmt(selected.deposit)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 mb-5">
                <span className="text-sm text-[#4A4A4A]">Chủ:</span>
                <span className="font-semibold text-[#1A1A1A]">
                  {selected.ownerName}
                </span>
                {selected.ownerKyc === "verified" && (
                  <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-mono">
                    ✓ KYC
                  </span>
                )}
              </div>
              {!rejectMode ? (
                <div className="flex gap-3">
                  <button
                    onClick={() => onApprove(selected.id)}
                    className="btn-primary flex-1"
                  >
                    ✓ Duyệt đăng
                  </button>
                  <button
                    onClick={() => setRejectMode(true)}
                    className="flex-1 py-3 rounded-xl text-sm border border-red-300 text-red-600 hover:bg-red-50 transition-colors"
                  >
                    ✕ Từ chối
                  </button>
                </div>
              ) : (
                <div>
                  <label className="label mb-2 block">LÝ DO TỪ CHỐI</label>
                  <textarea
                    rows={3}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="VD: Ảnh sản phẩm không rõ nét..."
                    className="input w-full resize-none mb-3"
                  />
                  <div className="flex gap-3">
                    <button
                      onClick={() => setRejectMode(false)}
                      className="btn-outline flex-1"
                    >
                      Hủy
                    </button>
                    <button
                      onClick={() => {
                        if (rejectReason) {
                          onReject(selected.id, rejectReason)
                          setRejectMode(false)
                        }
                      }}
                      disabled={!rejectReason}
                      className="flex-1 py-3 rounded-xl text-sm bg-red-600 text-white disabled:opacity-40 hover:bg-red-700 transition-colors"
                    >
                      Gửi từ chối
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#EBEBEB] flex items-center justify-center h-64 text-[#737373]">
              ← Chọn sản phẩm để xem
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function AdminTransactionsScreen({ rentals }: { rentals: Rental[] }) {
  const [filter, setFilter] = useState("ALL")
  const filtered =
    filter === "ALL"
      ? rentals
      : filter === "escrow"
        ? rentals.filter((r) =>
            ["escrow_held", "confirmed", "in_use"].includes(r.status),
          )
        : filter === "released"
          ? rentals.filter((r) => r.status === "deposit_refunded")
          : rentals.filter((r) => r.status === "cancelled")
  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-6xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Quản lý giao dịch & Luồng tiền
        </h1>
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            {
              label: "Đang giữ Escrow",
              value: rentals
                .filter((r) =>
                  ["escrow_held", "confirmed", "in_use"].includes(r.status),
                )
                .reduce((s, r) => s + r.total, 0),
              cls: "text-blue-600",
            },
            {
              label: "Đã giải ngân cho Owner",
              value: rentals
                .filter((r) => r.status === "deposit_refunded")
                .reduce((s, r) => s + r.rentalFee, 0),
              cls: "text-emerald-600",
            },
            {
              label: "Đã hoàn Renter",
              value: rentals
                .filter((r) => r.status === "deposit_refunded")
                .reduce((s, r) => s + r.deposit, 0),
              cls: "text-violet-600",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-[#EBEBEB] p-5"
            >
              <p className="label mb-2">{s.label}</p>
              <p className={`font-display text-2xl font-semibold ${s.cls}`}>
                {fmt(s.value)}
              </p>
            </div>
          ))}
        </div>
        <div className="flex gap-2 mb-4">
          {[
            ["ALL", "Tất cả"],
            ["escrow", "Đang Escrow"],
            ["released", "Đã giải ngân"],
            ["cancelled", "Đã hủy"],
          ].map(([v, l]) => (
            <button
              key={v}
              onClick={() => setFilter(v)}
              className={`px-4 py-1.5 rounded-full text-sm border transition-all ${
                filter === v
                  ? "bg-[#1A1A1A] text-white border-[#2A1F1A]"
                  : "border-[#E2E2E2] text-[#4A4A4A]"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="bg-white rounded-2xl border border-[#EBEBEB] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px]">
              <thead>
                <tr className="bg-[#F5F5F5] border-b border-[#EBEBEB]">
                  {[
                    "Mã đơn",
                    "Sản phẩm",
                    "Renter",
                    "Owner",
                    "Tổng",
                    "Thuê",
                    "Cọc",
                    "Trạng thái",
                  ].map((h) => (
                    <th key={h} className="text-left px-4 py-3 label">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE7DF]">
                {filtered.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-[#F5F5F5] transition-colors"
                  >
                    <td className="px-4 py-3.5 text-xs font-mono text-[#737373]">
                      {r.id}
                    </td>
                    <td className="px-4 py-3.5 text-sm max-w-[120px] truncate">
                      {r.itemTitle}
                    </td>
                    <td className="px-4 py-3.5 text-sm">{r.renterName}</td>
                    <td className="px-4 py-3.5 text-sm">{r.ownerName}</td>
                    <td className="px-4 py-3.5 font-mono text-sm text-[#1A1A1A]">
                      {fmt(r.total)}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-sm text-[#FF5428]">
                      {fmt(r.rentalFee)}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-sm">
                      {fmt(r.deposit)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge s={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}

function AdminDisputesScreen({
  disputes,
  onResolve,
}: {
  disputes: Dispute[]
  onResolve: (id: string, pct: number, res: string) => void
}) {
  const [selected, setSelected] = useState<Dispute | null>(null)
  const [renterPct, setRenterPct] = useState(50)
  const [resolution, setResolution] = useState("")
  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Quản lý tranh chấp (
          {disputes.filter((d) => d.status === "open").length} đang mở)
        </h1>
        <div className="grid lg:grid-cols-[280px_1fr] gap-6">
          <div className="space-y-2">
            {disputes.map((d) => (
              <button
                key={d.id}
                onClick={() => {
                  setSelected(d)
                  setRenterPct(50)
                  setResolution("")
                }}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${
                  selected?.id === d.id
                    ? "bg-white border-[#FF5428] shadow"
                    : "bg-white border-[#EBEBEB] hover:border-[#E2E2E2]"
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold text-sm text-[#1A1A1A]">
                      {d.id}
                    </p>
                    <p className="text-xs text-[#737373] mt-0.5">
                      {d.itemTitle}
                    </p>
                    <p className="text-xs text-[#737373]">
                      {d.renterName} vs {d.ownerName}
                    </p>
                  </div>
                  <Badge s={d.status} />
                </div>
              </button>
            ))}
          </div>
          {selected ? (
            <div className="bg-white rounded-2xl border border-[#EBEBEB] p-6">
              <div className="flex justify-between items-start mb-5">
                <div>
                  <h3 className="font-display text-xl text-[#1A1A1A]">
                    Tranh chấp {selected.id}
                  </h3>
                  <p className="text-sm text-[#737373]">{selected.itemTitle}</p>
                </div>
                <Badge s={selected.status} />
              </div>
              <div className="grid grid-cols-2 gap-4 mb-5">
                <div className="bg-[#F5F5F5] rounded-xl p-3">
                  <p className="label mb-1">NGƯỜI THUÊ</p>
                  <p className="font-semibold text-sm">{selected.renterName}</p>
                </div>
                <div className="bg-[#F5F5F5] rounded-xl p-3">
                  <p className="label mb-1">CHỦ SỞ HỮU</p>
                  <p className="font-semibold text-sm">{selected.ownerName}</p>
                </div>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5">
                <p className="label mb-2 text-red-700">NỘI DUNG KHIẾU NẠI</p>
                <p className="text-sm text-red-800">{selected.description}</p>
              </div>
              <div className="bg-[#F5F5F5] rounded-xl p-4 mb-5">
                <p className="label mb-1">SỐ TIỀN CỌC TRANH CHẤP</p>
                <p className="font-mono text-xl font-bold text-[#1A1A1A]">
                  {fmt(selected.depositAmount)}
                </p>
              </div>
              {selected.status === "open" && (
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="label">
                        HOÀN CỌC CHO RENTER:{" "}
                        <strong className="text-[#FF5428]">{renterPct}%</strong>{" "}
                        ={" "}
                        {fmt(
                          Math.round(
                            (selected.depositAmount * renterPct) / 100,
                          ),
                        )}
                      </label>
                      <span className="text-xs text-[#737373]">
                        Owner giữ: {100 - renterPct}% ={" "}
                        {fmt(
                          Math.round(
                            (selected.depositAmount * (100 - renterPct)) / 100,
                          ),
                        )}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={renterPct}
                      onChange={(e) => setRenterPct(Number(e.target.value))}
                      className="w-full accent-[#FF5428]"
                    />
                    <div className="flex justify-between text-xs text-[#737373] mt-1">
                      <span>0% (Renter)</span>
                      <span>50/50</span>
                      <span>100% (Renter)</span>
                    </div>
                  </div>
                  <div>
                    <label className="label mb-2 block">
                      QUYẾT ĐỊNH / GHI CHÚ
                    </label>
                    <textarea
                      rows={3}
                      value={resolution}
                      onChange={(e) => setResolution(e.target.value)}
                      placeholder="Ghi rõ lý do quyết định..."
                      className="input w-full resize-none"
                    />
                  </div>
                  <button
                    onClick={() => {
                      if (resolution)
                        onResolve(selected.id, renterPct, resolution)
                    }}
                    disabled={!resolution}
                    className="btn-primary w-full disabled:opacity-40"
                  >
                    Xác nhận quyết định
                  </button>
                </div>
              )}
              {selected.status === "resolved" && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                  <p className="font-semibold text-emerald-800 mb-1">
                    ✓ Đã giải quyết
                  </p>
                  <p className="text-sm text-emerald-700">
                    Renter nhận: {selected.renterRefundPct}% · Owner giữ:{" "}
                    {selected.ownerKeepPct}%
                  </p>
                  {selected.resolution && (
                    <p className="text-xs text-emerald-700 mt-1">
                      {selected.resolution}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#EBEBEB] flex items-center justify-center h-64 text-[#737373]">
              ← Chọn tranh chấp để xem
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function AdminSettingsScreen({ onSave }: { onSave: (fee: number) => void }) {
  const [fee, setFee] = useState(5)
  const [saving, setSaving] = useState(false)
  function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setTimeout(() => {
      onSave(fee)
      setSaving(false)
    }, 600)
  }
  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <div className="max-w-lg mx-auto px-6 py-10">
        <h1 className="font-display text-3xl text-[#1A1A1A] mb-7">
          Cài đặt hoa hồng & Phí
        </h1>
        <form
          onSubmit={save}
          className="bg-white rounded-2xl border border-[#EBEBEB] p-6 space-y-5"
        >
          <div>
            <label className="label mb-2 block">PHÍ DỊCH VỤ NỀN TẢNG (%)</label>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min={1}
                max={20}
                value={fee}
                onChange={(e) => setFee(Number(e.target.value))}
                className="flex-1 accent-[#FF5428]"
              />
              <span className="font-mono text-xl font-bold text-[#FF5428] w-12">
                {fee}%
              </span>
            </div>
            <p className="text-xs text-[#737373] mt-2">
              Thu từ mỗi giao dịch thanh toán của Renter. Hiện tại: {fee}%
            </p>
          </div>
          <div className="bg-[#F5F5F5] rounded-xl p-4 text-sm text-[#4A4A4A]">
            <p className="font-semibold text-[#1A1A1A] mb-2">
              Ví dụ với đơn 1.000.000₫:
            </p>
            <div className="space-y-1">
              <div className="flex justify-between">
                <span>Tiền thuê</span>
                <span className="font-mono">1.000.000₫</span>
              </div>
              <div className="flex justify-between text-[#FF5428]">
                <span>Phí nền tảng ({fee}%)</span>
                <span className="font-mono">
                  {fmt(Math.round((1000000 * fee) / 100))}
                </span>
              </div>
              <div className="flex justify-between font-semibold border-t border-[#E2E2E2] pt-1 mt-1">
                <span>Owner nhận</span>
                <span className="font-mono">
                  {fmt(Math.round(1000000 * (1 - fee / 100)))}
                </span>
              </div>
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {saving && <Spinner />}Lưu cài đặt
          </button>
        </form>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN LOGIN (separate, not linked from public navbar)
// ═══════════════════════════════════════════════════════════════════════════════
function AdminLoginScreen({ onAuth }: { onAuth: (u: User) => void }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [captcha] = useState(() => {
    const a = Math.ceil(Math.random() * 9) + 1
    const b = Math.ceil(Math.random() * 9) + 1
    return { a, b, ans: a + b }
  })
  const [captchaInput, setCaptchaInput] = useState("")
  const [attempts, setAttempts] = useState(0)
  const [locked, setLocked] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (locked) return
    if (Number(captchaInput) !== captcha.ans) {
      setError("Captcha không đúng.")
      return
    }
    setError("")
    setLoading(true)

    try {
      const { user } = await api.auth.adminLogin(email, password)
      onAuth(user)
    } catch (err: any) {
      const next = attempts + 1
      setAttempts(next)
      if (next >= 5) {
        setLocked(true)
        setError("Đăng nhập sai quá 5 lần. Tài khoản bị khóa tạm thời.")
      } else {
        setError(`${err.message} (${next}/5)`)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-screen min-h-screen flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="auth-story auth-story-pattern rounded-3xl p-6 mb-5 text-white">
          <span className="text-xl font-display font-extrabold tracking-tight">
            MƯỢN<span className="text-[#FFD76A]">.CHỢ</span>
          </span>
          <p className="mt-3 text-[10px] font-mono uppercase tracking-[0.16em] text-white/65">
            CỔNG QUẢN TRỊ RIÊNG
          </p>
          <h1 className="mt-2 text-5xl font-extrabold uppercase leading-[0.88]">
            Điều hành
            <br />
            <span className="text-[#FFD76A]">Mượn.Chợ</span>
          </h1>
          <p className="mt-3 text-sm text-white/75">
            Khu vực nội bộ · Chỉ dành cho quản trị viên
          </p>
        </div>
        <div className="bg-white rounded-3xl border border-[#DCE8E9] p-6 sm:p-8 shadow-xl">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Field
              label="EMAIL QUẢN TRỊ"
              value={email}
              onChange={setEmail}
              type="email"
              placeholder="admin@mail.com"
            />
            <Field
              label="MẬT KHẨU"
              value={password}
              onChange={setPassword}
              type="password"
              placeholder="••••••"
            />
            {/* Captcha */}
            <div className="bg-[#F5F5F5] rounded-xl border border-[#E2E2E2] p-3 flex items-center justify-between">
              <span className="text-[#1A1A1A] font-mono font-bold text-lg select-none">
                {captcha.a} + {captcha.b} = ?
              </span>
              <input
                type="number"
                value={captchaInput}
                onChange={(e) => setCaptchaInput(e.target.value)}
                placeholder="Nhập kết quả"
                className="input w-32 text-center"
                required
              />
            </div>
            {locked && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700 font-medium">
                🔒 Tài khoản tạm khóa — liên hệ Super Admin
              </div>
            )}
            {error && !locked && (
              <p className="text-red-600 text-xs">{error}</p>
            )}
            {attempts === 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800"></div>
            )}
            <button
              type="submit"
              disabled={loading || locked}
              className="btn-primary flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {loading && <Spinner />} Đăng nhập quản trị
            </button>
          </form>
          <p className="text-center text-xs text-[#737373] mt-5">
            Không dành cho người dùng thông thường.
            <br />
            Không có chức năng đăng ký tại đây.
          </p>
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// AI CHAT WIDGET
// ═══════════════════════════════════════════════════════════════════════════════
interface ChatMessage {
  role: "user" | "ai"
  text: string
  time: string
}

const AI_RESPONSES: Array<{ keywords: string[]; reply: string }> = [
  {
    keywords: ["đặt cọc", "cọc", "deposit"],
    reply:
      "💰 Tiền đặt cọc được hoàn trả trong 24–48h sau khi Chủ xác nhận đã nhận lại đồ nguyên vẹn. Nếu có hư hỏng, Admin sẽ phân xử tỷ lệ hoàn cọc hợp lý.",
  },
  {
    keywords: ["escrow", "giữ tiền", "an toàn"],
    reply:
      "🔒 Mượn. dùng hệ thống Escrow — tiền của bạn không chuyển thẳng cho chủ mà được nền tảng giữ tạm. Chỉ giải ngân sau khi bạn xác nhận đã nhận đồ. Rất an toàn!",
  },
  {
    keywords: ["thuê", "đặt", "booking", "rent"],
    reply:
      '📅 Để đặt thuê: 1) Chọn sản phẩm, 2) Chọn ngày trên lịch, 3) Thanh toán qua Escrow. Bạn có thể xem trạng thái đơn theo timeline 6 bước trong mục "Đơn thuê của tôi".',
  },
  {
    keywords: ["đám cưới", "cưới", "wedding"],
    reply:
      '💍 Cho đám cưới, AI gợi ý các danh mục: Váy & Đầm, Trang trí sự kiện, Máy ảnh, Âm thanh. Nhấn chip "Đám cưới" ở trang chủ để xem sản phẩm phù hợp ngay!',
  },
  {
    keywords: ["cắm trại", "camping", "dã ngoại", "outdoor"],
    reply:
      '⛺ Cho cắm trại & dã ngoại: Đồ cắm trại, Máy ảnh, Phụ kiện chụp ảnh là phổ biến nhất. Thử chip "Cắm trại" hoặc "Dã ngoại" ở trang chủ!',
  },
  {
    keywords: ["chụp ảnh", "camera", "máy ảnh", "photoshoot"],
    reply:
      '📷 Cho buổi chụp ảnh: Máy ảnh Sony, Canon, Fujifilm, kèm Phụ kiện chụp ảnh là hot nhất. Lọc danh mục "Máy ảnh" trong trang sản phẩm nhé!',
  },
  {
    keywords: ["hủy", "cancel", "hoàn tiền", "refund"],
    reply:
      "↩ Chính sách hủy tùy thuộc vào từng chủ sản phẩm. Nếu đơn chưa được chủ xác nhận, bạn có thể hủy miễn phí. Sau khi xác nhận, vui lòng nhắn tin thỏa thuận với chủ.",
  },
  {
    keywords: ["phí", "fee", "hoa hồng", "commission"],
    reply:
      "💳 Phí dịch vụ nền tảng là 5% trên giá thuê. VD: thuê 1.000.000₫ → phí 50.000₫. Tiền cọc không bị tính phí dịch vụ.",
  },
  {
    keywords: ["kyc", "xác thực", "xác minh", "verify"],
    reply:
      '🪪 KYC là quy trình xác thực danh tính. Chủ cho thuê cần upload CCCD 2 mặt + ảnh chân dung. Sau xác thực, sản phẩm của bạn sẽ hiển thị badge "Chủ xác thực" tạo niềm tin hơn.',
  },
  {
    keywords: ["tranh chấp", "khiếu nại", "dispute", "vấn đề"],
    reply:
      '⚖ Nếu có vấn đề, bấm "Báo cáo sự cố" trong đơn thuê. Admin sẽ xem xét trong 24h và phân xử tỷ lệ hoàn cọc hợp lý cho cả hai bên.',
  },
  {
    keywords: ["giao hàng", "ship", "nhận đồ", "giao"],
    reply:
      "🚚 Hiện tại Mượn. hỗ trợ giao nhận trong cùng thành phố/khu vực. Chủ và người thuê tự thỏa thuận địa điểm và thời gian giao nhận.",
  },
  {
    keywords: ["đánh giá", "review", "rating", "sao"],
    reply:
      '⭐ Sau khi đơn hoàn thành (đã hoàn cọc), bạn có thể viết đánh giá cho sản phẩm trong mục "Đơn thuê". Đánh giá giúp cộng đồng tin tưởng hơn!',
  },
]

function getFallbackReply(): string {
  const fallbacks = [
    "🤔 Tôi chưa hiểu câu hỏi của bạn. Thử hỏi về: đặt cọc, escrow, cách thuê, phí dịch vụ, hoặc KYC nhé!",
    "💡 Gợi ý: bạn có thể hỏi tôi về cách đặt thuê, chính sách hoàn cọc, phí nền tảng, hoặc xử lý tranh chấp.",
    "🌿 Tôi không chắc về câu hỏi này. Hãy thử hỏi cụ thể hơn, hoặc liên hệ bộ phận hỗ trợ qua email support@muon.vn.",
  ]
  return fallbacks[Math.floor(Math.random() * fallbacks.length)]
}

function getAIReply(input: string): string {
  const lower = input.toLowerCase()
  const match = AI_RESPONSES.find((r) =>
    r.keywords.some((k) => lower.includes(k)),
  )
  return match?.reply ?? getFallbackReply()
}

function AIChatWidget({ user }: { user: User | null }) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "ai",
      text: "👋 Xin chào! Tôi là trợ lý AI của Mượn. Hỏi tôi về cách thuê đồ, chính sách escrow, phí dịch vụ hay bất cứ điều gì bạn cần nhé!",
      time: "vừa xong",
    },
  ])
  const [input, setInput] = useState("")
  const [typing, setTyping] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" })
      inputRef.current?.focus()
    }
  }, [open, messages])

  async function send() {
    const text = input.trim()
    if (!text) return
    const hhmm = () =>
      new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    setMessages((m) => [...m, { role: "user", text, time: hhmm() }])
    setInput("")
    setTyping(true)
    let reply: string
    try {
      const history = messages
        .slice(1)
        .slice(-10)
        .map((m) => ({
          role: m.role === "ai" ? "assistant" as const : "user" as const,
          content: m.text,
        }))
      reply = (await api.ai.chat(text, history)).reply
    } catch {
      reply = getAIReply(text)
    }
    setMessages((m) => [...m, { role: "ai", text: reply, time: hhmm() }])
    setTyping(false)
  }

  const QUICK = [
    "Cách đặt thuê?",
    "Tiền cọc hoàn thế nào?",
    "Phí dịch vụ bao nhiêu?",
    "Escrow là gì?",
  ]

  return (
    <>
      {/* Bubble button */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Đóng trợ lý" : "Mở trợ lý Mượn"}
        className="fixed bottom-6 right-5 z-50 w-14 h-14 rounded-full bg-[#FF5428] text-white shadow-2xl flex items-center justify-center text-2xl hover:bg-[#E8451D] transition-all hover:scale-105 active:scale-95"
      >
        {open ? "✕" : "✦"}
        {!open && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#7B9E87] border-2 border-white text-[8px] font-bold flex items-center justify-center">
            AI
          </span>
        )}
      </button>

      {/* Chat panel */}
      {open && (
        <div
          className="fixed bottom-24 right-4 z-50 w-[360px] max-w-[calc(100vw-32px)] bg-white rounded-2xl shadow-2xl border border-[#DCE8E9] flex flex-col overflow-hidden"
          style={{ height: 440 }}
        >
          {/* Header */}
          <div className="bg-[#092B32] px-5 py-3.5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#FF5428] flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
              ✦
            </div>
            <div>
              <p className="text-white text-sm font-semibold leading-none">
                Trợ lý Mượn AI
              </p>
              <p className="text-[#B5DEDC] text-[10px] mt-0.5 font-mono">
                HỎI ĐÁP THUÊ ĐỒ
              </p>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="ml-auto text-white/70 hover:text-white transition-colors text-sm"
            >
              ✕
            </button>
          </div>
          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#F3F9FA]">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex gap-2 ${
                  m.role === "user" ? "flex-row-reverse" : ""
                }`}
              >
                {m.role === "ai" && (
                  <div className="w-7 h-7 rounded-lg bg-[#FF5428] flex items-center justify-center text-white text-xs flex-shrink-0 mt-0.5">
                    ✦
                  </div>
                )}
                {m.role === "user" && user && (
                  <div className="w-7 h-7 rounded-full bg-[#F0F0F0] flex items-center justify-center text-[#4A4A4A] text-xs font-bold flex-shrink-0 mt-0.5">
                    {user.avatar}
                  </div>
                )}
                <div
                  className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    m.role === "ai"
                      ? "bg-white text-[#071C24] rounded-tl-sm border border-[#DCE8E9]"
                      : "bg-[#FF5428] text-white rounded-tr-sm"
                  }`}
                >
                  {m.text}
                  <p
                    className={`text-[9px] mt-1 font-mono ${
                      m.role === "ai" ? "text-[#737373]" : "text-white/60"
                    }`}
                  >
                    {m.time}
                  </p>
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex gap-2 items-end">
                <div className="w-7 h-7 rounded-lg bg-[#FF5428] flex items-center justify-center text-white text-xs flex-shrink-0">
                  ✦
                </div>
                <div className="bg-white px-4 py-2.5 rounded-2xl rounded-tl-sm flex gap-1 items-center">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="w-1.5 h-1.5 rounded-full bg-[#E2E2E2] animate-bounce"
                      style={{ animationDelay: `${i * 0.15}s` }}
                    />
                  ))}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          {/* Quick replies */}
          {messages.length <= 2 && (
            <div className="px-4 py-2 flex gap-1.5 flex-wrap border-t border-[#EBEBEB] bg-white">
              {QUICK.map((q) => (
                <button
                  key={q}
                  onClick={() => {
                    setInput(q)
                    setTimeout(() => send(), 50)
                  }}
                  className="text-[10px] px-2.5 py-1 rounded-full border border-[#E2E2E2] text-[#4A4A4A] hover:border-[#FF5428] hover:text-[#FF5428] transition-colors whitespace-nowrap"
                >
                  {q}
                </button>
              ))}
            </div>
          )}
          {/* Input */}
          <div className="px-3 py-3 border-t border-[#EBEBEB] bg-white flex gap-2">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Nhập câu hỏi..."
              className="flex-1 text-sm px-3 py-2 rounded-xl border border-[#E2E2E2] outline-none focus:border-[#FF5428] transition-colors"
            />
            <button
              onClick={send}
              disabled={!input.trim()}
              className="w-9 h-9 rounded-xl bg-[#FF5428] text-white flex items-center justify-center disabled:opacity-40 hover:bg-[#E8451D] transition-colors text-sm shrink-0"
            >
              →
            </button>
          </div>
        </div>
      )}
    </>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// CSS HELPERS — inject via style tag
// ═══════════════════════════════════════════════════════════════════════════════
const GLOBAL_CSS = `
  @keyframes slideIn { from { opacity:0; transform:translateX(14px); } to { opacity:1; transform:translateX(0); } }
  .input { background:#fff; border:1px solid #DCE8E9; border-radius:12px; padding:11px 14px; font-size:14px; outline:none; transition:border-color 0.15s,box-shadow 0.15s; color:#102832; }
  .input:focus { border-color:#FF5428; box-shadow:0 0 0 3px rgba(255,84,40,0.12); }
  .btn-primary { background:#FF5428; color:#fff; padding:11px 20px; border-radius:12px; font-weight:600; font-size:14px; border:none; cursor:pointer; transition:background 0.15s,transform 0.1s,box-shadow 0.15s; box-shadow:0 5px 14px rgba(255,84,40,0.16); }
  .btn-primary:hover { background:#E8451D; box-shadow:0 7px 18px rgba(255,84,40,0.22); }
  .btn-primary:active { transform:scale(0.98); }
  .btn-outline { background:#fff; color:#405A67; padding:11px 20px; border-radius:12px; font-weight:500; font-size:14px; border:1px solid #DCE8E9; cursor:pointer; transition:all 0.15s; }
  .btn-outline:hover { border-color:#FF5428; color:#E8451D; background:#FFF8F5; }
  .label { font-size:10px; font-family:'DM Mono',monospace; color:#70838A; text-transform:uppercase; letter-spacing:0.08em; }
`

// ═══════════════════════════════════════════════════════════════════════════════
// ROOT APP
// ═══════════════════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════════════════════
// BECOME OWNER MODAL — shown when user clicks "Cho thuê đồ của bạn"
// ═══════════════════════════════════════════════════════════════════════════════
function BecomeOwnerModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean
  onClose: () => void
  onSubmit: (profile: OwnerProfile) => void
}) {
  const [shopName, setShopName] = useState("")
  const [pickupAddress, setPickupAddress] = useState("")
  const [bankAccount, setBankAccount] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!shopName || !pickupAddress || !bankAccount) {
      setError("Vui lòng điền đầy đủ thông tin.")
      return
    }
    setLoading(true)
    setTimeout(() => {
      onSubmit({
        userId: 0,
        shopName,
        pickupAddress,
        bankAccount,
        verifiedAt: "",
      })
      setLoading(false)
    }, 700)
  }

  if (!open) return null
  return (
    <Modal open={open} onClose={onClose}>
      <div className="p-7">
        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-full bg-[#FF5428]/10 flex items-center justify-center text-2xl mx-auto mb-3">
            🏪
          </div>
          <h2 className="font-display text-2xl text-[#1A1A1A]">
            Trở thành Người cho thuê
          </h2>
          <p className="text-sm text-[#737373] mt-1">
            Điền thông tin gian hàng để bắt đầu kiếm thu nhập từ đồ dùng của
            bạn.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field
            label="TÊN GIAN HÀNG *"
            value={shopName}
            onChange={setShopName}
            placeholder="Ví dụ: Studio Ngọc Ánh"
          />
          <Field
            label="ĐỊA CHỈ NHẬN / GIAO ĐỒ *"
            value={pickupAddress}
            onChange={setPickupAddress}
            placeholder="Số nhà, đường, quận/huyện, tỉnh/TP"
          />
          <div>
            <label className="text-xs font-mono text-[#737373] block mb-1.5">
              TÀI KHOẢN NGÂN HÀNG ĐỂ NHẬN TIỀN *
            </label>
            <input
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
              placeholder="Ví dụ: Vietcombank — 1234567890 — Nguyễn Văn A"
              className="input w-full"
            />
            <p className="text-xs text-[#737373] mt-1">
              Dùng để giải ngân sau mỗi đơn hoàn thành.
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
            <p className="font-semibold mb-1">📋 Sau khi đăng ký</p>
            <p>
              Bạn cần hoàn thành xác thực KYC (CCCD + selfie) để được đăng sản
              phẩm. Admin sẽ duyệt trong 1–2 ngày làm việc.
            </p>
          </div>

          {error && <p className="text-red-600 text-xs">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex-1 flex items-center justify-center gap-2"
            >
              {loading && <Spinner />} Bắt đầu cho thuê
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-outline flex-1"
            >
              Để sau
            </button>
          </div>
        </form>
      </div>
    </Modal>
  )
}

// ─── PUBLIC APP (renter/owner) ────────────────────────────────────────────────
function PublicApp() {
  const [screen, setScreen] = useState<Screen>("home")
  const [area, setArea] = useState<"renter" | "owner">("renter")
  const [authMode, setAuthMode] = useState<"renter" | "owner">("renter")
  const [catalogSearch, setCatalogSearch] = useState("")
  const [catalogCity, setCatalogCity] = useState("")
  const [catalogCategory, setCatalogCategory] = useState("")
  const [user, setUser] = useState<User | null>(null)
  const [selectedItem, setSelectedItem] = useState<Item | null>(null)
  const [checkoutItem, setCheckoutItem] = useState<Item | null>(null)
  const [checkoutDates, setCheckoutDates] = useState<{
    start: string
    end: string
  }>({ start: "", end: "" })

  const [allItems, setAllItems] = useState<Item[]>([])
  const [allRentals, setAllRentals] = useState<Rental[]>([])
  const [allReviews, setAllReviews] = useState<Review[]>([])
  const [allPayouts, setAllPayouts] = useState<Payout[]>([])
  const [booting, setBooting] = useState(true)
  const [favorites, setFavorites] = useState<number[]>([1])
  const [shopOwnerId, setShopOwnerId] = useState<number | null>(null)
  const [cartCount, setCartCount] = useState(0)
  const [reviewedRentals, setReviewedRentals] = useState<Set<string>>(
    new Set(["R-2039"]),
  )

  // 1) Du lieu cong khai: san pham dang hoat dong + danh gia
  useEffect(() => {
    api.items
      .list()
      .then(setAllItems)
      .catch((e) => addToast(e.message, "error"))
    api.reviews
      .list()
      .then((rs) => {
        setAllReviews(rs)
        setReviewedRentals(new Set(rs.map((r) => r.rentalId)))
      })
      .catch(() => {})
  }, [])

  // 2) Khoi phuc phien dang nhap khi F5
  useEffect(() => {
    if (!tokenStore.get()) {
      setBooting(false)
      return
    }
    api.auth
      .me()
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setBooting(false))
  }, [])

  // 3) Du lieu rieng cua user: don thue, san pham cua toi, khoan giai ngan
  useEffect(() => {
    if (!user) {
      setAllRentals([])
      setAllPayouts([])
      return
    }
    Promise.all([
      api.rentals.mine(),
      user.isOwner ? api.rentals.owner() : Promise.resolve([] as Rental[]),
    ])
      .then(([a, b]) => {
        const m = new Map<string, Rental>()
        ;[...a, ...b].forEach((r) => m.set(r.id, r))
        setAllRentals([...m.values()])
      })
      .catch((e) => addToast(e.message, "error"))

    if (user.isOwner) {
      api.items
        .mine()
        .then((mine) =>
          setAllItems((prev) => {
            const m = new Map<number, Item>()
            ;[...prev, ...mine].forEach((i) => m.set(i.id, i)) // san pham cua toi (ca cho duyet) de len tren
            return [...m.values()]
          }),
        )
        .catch(() => {})
      api.payouts
        .mine()
        .then(setAllPayouts)
        .catch(() => {})
    }
  }, [user?.id, user?.isOwner])
  // 4) Số sản phẩm trong giỏ (hiện trên icon giỏ hàng)
  const refreshCart = useCallback(() => {
    if (!tokenStore.get()) {
      setCartCount(0)
      return
    }
    api.commerce
      .cart()
      .then((l) => setCartCount(l.length))
      .catch(() => {})
  }, [])
  useEffect(() => {
    refreshCart()
  }, [user?.id, refreshCart])

  // Owner-profile registry — mirrors a future OWNER_PROFILES DB table
  const [ownerProfiles, setOwnerProfiles] =
    useState<OwnerProfile[]>(OWNER_PROFILES)
  const [showBecomeOwner, setShowBecomeOwner] = useState(false)

  const [toasts, setToasts] = useState<Toast[]>([])
  const [notifs, setNotifs] = useState<{
    message: string
    read: boolean
    time: string
  }[]>([])

  const toastId = useRef(0)
  const addToast = useCallback(
    (message: string, type: Toast["type"] = "success") => {
      const id = ++toastId.current
      setToasts((t) => [...t, { id, type, message }])
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500)
    },
    [],
  )
  useEffect(() => {
    if (!user) {
      setNotifs([])
      return
    }
    const load = () => {
      api.notifications
        .list()
        .then((list) =>
          setNotifs(
            list.map((n) => ({
              message: n.message,
              read: n.read,
              time: new Date(n.createdAt).toLocaleString("vi-VN"),
            })),
          ),
        )
        .catch(() => {})
      api.auth
        .me()
        .then(setUser)
        .catch(() => {})
    }
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [user?.id])

  function addNotif(msg: string) {
    setNotifs((n) => [{ message: msg, read: false, time: "Vừa xong" }, ...n])
    addToast(msg)
  }

  function handleAuth(u: User) {
    setUser(u)
    const openOwner = authMode === "owner" && u.isOwner
    setArea(openOwner ? "owner" : "renter")
    setScreen(openOwner ? "owner_products" : "home")
    if (authMode === "owner" && !u.isOwner) setShowBecomeOwner(true)
    addToast(`Chào mừng ${u.name}!`, "success")
  }
  function handleLogout() {
    api.auth.logout()
    setUser(null)
    setScreen("home")
    setArea("renter")
    addToast("Đã đăng xuất", "info")
  }

  function handleBecomeOwnerClick() {
    if (!user) {
      setAuthMode("owner")
      setScreen("auth")
      return
    }
    if (user.isOwner) {
      setArea("owner")
      setScreen("owner_products")
      return
    }
    setShowBecomeOwner(true)
  }
  async function handleProfileUpdate(patch: Partial<User>) {
    try {
      const u = await api.users.updateMe({
        name: patch.name,
        phone: patch.phone,
        city: patch.city,
      })
      setUser(u)
    } catch (e: any) {
      addToast(e.message, "error")
    }
  }

  async function handleBecomeOwnerSubmit(profile: OwnerProfile) {
    try {
      const saved = await api.ownerProfile.becomeOwner({
        shopName: profile.shopName,
        pickupAddress: profile.pickupAddress,
        bankAccount: profile.bankAccount,
      })
      setOwnerProfiles((ps) => [
        ...ps.filter((p) => p.userId !== saved.userId),
        saved,
      ])
      setUser((u) => (u ? { ...u, isOwner: true } : u))
      setShowBecomeOwner(false)
      setArea("owner")
      setScreen("owner_products")
      addToast("Chúc mừng! Bạn đã trở thành Người cho thuê 🎉", "success")
    } catch (e: any) {
      addToast(e.message, "error")
    }
  }

  function handleCatalogSearch(query: string, city: string, category = "") {
    setCatalogSearch(query)
    setCatalogCity(city)
    setCatalogCategory(category)
    setScreen("products")
  }
  function handleSelect(item: Item) {
    setSelectedItem(item)
    setScreen("detail")
  }
  async function handleAddToCart(item: Item, start: string, end: string) {
    try {
      await api.commerce.addToCart(item.id, start, end)
      refreshCart()
      addToast("Đã thêm vào giỏ hàng 🛒", "success")
    } catch (e: any) {
      addToast(e.message, "error")
    }
  }
  function openShop(ownerId: number) {
    setShopOwnerId(ownerId)
    setScreen("shop")
    window.scrollTo({ top: 0 })
  }
  function handleCheckout(item: Item, start: string, end: string) {
    if (!user) {
      setScreen("auth")
      return
    }
    setCheckoutItem(item)
    setCheckoutDates({ start, end })
    setScreen("checkout")
  }
  const [lastRental, setLastRental] = useState<Rental | null>(null)
  const [editingItem, setEditingItem] = useState<Item | null>(null)

  function handleBookingConfirm(rental: Rental) {
    api.commerce
      .removeFromCart(rental.itemId)
      .then(refreshCart)
      .catch(() => {})
    setAllRentals((rs) => [rental, ...rs])
    setLastRental(rental)
    addNotif(`Đơn ${rental.id} đã được gửi cho ${rental.ownerName}`)
    setScreen("booking_success")
  }
  function toggleFav(id: number) {
    setFavorites((fs) => {
      const has = fs.includes(id)
      addToast(
        has ? "Đã bỏ khỏi yêu thích" : "Đã thêm vào yêu thích ♥",
        has ? "info" : "success",
      )
      return has ? fs.filter((f) => f !== id) : [...fs, id]
    })
  }
  async function handleRentalUpdate(id: string, status: RentalStatus) {
    const r = allRentals.find((x) => x.id === id)
    if (!r || !user) return
    const isOwner = r.ownerId === user.id
    const map: Record<string, string> = {
      confirmed: "CONFIRM",
      item_received: "DELIVERED",
      in_use: "RECEIVED",
      returned: "RETURNED",
      deposit_refunded: "RELEASE",
    }
    const action = map[status] ?? (isOwner ? "REJECT" : "CANCEL") // "cancelled"
    try {
      const updated = await api.rentals.updateStatus(id, action)
      setAllRentals((rs) => rs.map((x) => (x.id === id ? updated : x)))
      if (user.isOwner)
        api.payouts
          .mine()
          .then(setAllPayouts)
          .catch(() => {})
    } catch (e: any) {
      addToast(e.message, "error")
    }
  }
  async function handleReview(rental: Rental, rating: number, comment: string) {
    try {
      const r = await api.reviews.create({
        rentalId: rental.id,
        rating,
        comment,
      })
      setAllReviews((rs) => [r, ...rs])
      setReviewedRentals((s) => new Set([...s, rental.id]))
      api.items.list().then(setAllItems) // cap nhat diem trung binh
      addToast("Cảm ơn bạn đã đánh giá!", "success")
    } catch (e: any) {
      addToast(e.message, "error")
    }
  }
  function handleKYCSubmit() {
    setUser((u) => (u ? { ...u, kycStatus: "pending" } : u))
    addToast("Hồ sơ KYC đã gửi! Admin sẽ duyệt trong 1–2 ngày.", "success")
  }
  async function handleAddProduct(data: Partial<Item>) {
    try {
      const item = await api.items.create({
        category: data.category,
        title: data.title,
        description: data.description,
        dailyPrice: data.dailyPrice,
        deposit: data.deposit,
        city: data.city,
        district: data.district,
        images: data.images,
        tags: data.tags,
      })
      setAllItems((is) => [item, ...is])
      addToast("Sản phẩm đã gửi duyệt!", "success")
      setScreen("owner_products")
    } catch (e: any) {
      addToast(e.message, "error")
    } // vd: "Bạn cần hoàn thành xác minh KYC..."
  }
  async function handleReport(id: string, msg: string) {
    try {
      const updated = await api.rentals.reportDispute(id, msg)
      setAllRentals((rs) => rs.map((r) => (r.id === id ? updated : r)))
      addToast("Báo cáo đã gửi tới Admin", "info")
    } catch (e: any) {
      addToast(e.message, "error")
    }
  }
  const unread = notifs.filter((n) => !n.read).length
  const showNav = screen !== "auth"

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <style>{GLOBAL_CSS}</style>
      {showNav && area === "renter" && (
        <RenterNavbar
          user={user}
          screen={screen}
          setScreen={(s) => {
            if (["my_orders", "account", "kyc", "inbox", "cart"].includes(s) && !user) {
              setScreen("auth")
              return
            }
            if (s === "detail" && !selectedItem) setSelectedItem(allItems[0])
            setScreen(s)
          }}
          onAuthClick={() => setScreen("auth")}
          onLogout={handleLogout}
          onBecomeOwner={handleBecomeOwnerClick}
          unreadCount={unread}
          onNotifClick={() => {
            api.notifications.readAll().catch(() => {})
            setNotifs((n) => n.map((x) => ({ ...x, read: true })))
          }}
          notifs={notifs}
          favorites={favorites}
          cartCount={cartCount}
        />
      )}
      {showNav && area === "owner" && user && (
        <OwnerNavbar
          user={user}
          screen={screen}
          setScreen={(s) => {
            if (s === "detail" && !selectedItem) setSelectedItem(allItems[0])
            setScreen(s)
          }}
          onLogout={handleLogout}
          onBackToRenter={() => {
            setArea("renter")
            setScreen("home")
          }}
          unreadCount={unread}
          onNotifClick={() => {
            api.notifications.readAll().catch(() => {})
            setNotifs((n) => n.map((x) => ({ ...x, read: true })))
          }}
          notifs={notifs}
        />
      )}

      {/* BecomeOwner modal — shown on top of any screen */}
      <BecomeOwnerModal
        open={showBecomeOwner}
        onClose={() => setShowBecomeOwner(false)}
        onSubmit={handleBecomeOwnerSubmit}
      />

      {screen === "auth" && (
        <AuthScreen
          mode={authMode}
          onModeChange={setAuthMode}
          onAuth={(u) => {
            if (u.role === "admin") {
              setScreen("home")
              return
            }
            handleAuth(u)
          }}
        />
      )}
      {screen === "home" && (
        <HomeScreen
          items={allItems}
          user={user}
          onSelect={handleSelect}
          favorites={favorites}
          onToggleFav={toggleFav}
          onAuthClick={() => {
            setAuthMode("renter")
            setScreen("auth")
          }}
          setScreen={setScreen}
          userCity={user?.city ?? "TP.HCM"}
          onSearch={handleCatalogSearch}
        />
      )}
      {screen === "products" && (
        <ProductsScreen
          items={allItems}
          user={user}
          onSelect={handleSelect}
          favorites={favorites}
          onToggleFav={toggleFav}
          onAuthClick={() => {
            setAuthMode("renter")
            setScreen("auth")
          }}
          initialSearch={catalogSearch}
          initialCity={catalogCity}
          initialCategory={catalogCategory}
        />
      )}
      {screen === "detail" && selectedItem && (
        <DetailScreen
          item={selectedItem}
          reviews={allReviews}
          user={user}
          onBack={() => setScreen("products")}
          onCheckout={handleCheckout}
          favorites={favorites}
          onToggleFav={toggleFav}
          onAuthClick={() => setScreen("auth")}
          onAddToCart={handleAddToCart}
          onOpenShop={openShop}
        />
      )}
      {screen === "cart" && user && (
        <CartScreen
          items={allItems}
          onCheckoutItem={(it: Item, st: string, en: string) => {
            setSelectedItem(it)
            handleCheckout(it, st, en)
          }}
          onOpenShop={openShop}
          onChanged={refreshCart}
          onBrowse={() => setScreen("products")}
        />
      )}
      {screen === "exchange" && (
        <ExchangeScreen user={user} onNeedLogin={() => setScreen("auth")} />
      )}
      {screen === "shop" && shopOwnerId !== null && (
        <ShopScreen
          ownerId={shopOwnerId}
          items={allItems}
          canFollow={user?.id !== shopOwnerId}
          loggedIn={!!user}
          onAuthClick={() => setScreen("auth")}
          onBack={() => setScreen("products")}
          renderItem={(it: Item) => (
            <ItemCard
              item={it}
              user={user}
              onSelect={handleSelect}
              favorites={favorites}
              onToggleFav={toggleFav}
              onAuthClick={() => setScreen("auth")}
            />
          )}
        />
      )}
      {screen === "checkout" && checkoutItem && user && (
        <CheckoutScreen
          item={checkoutItem}
          start={checkoutDates.start}
          end={checkoutDates.end}
          user={user}
          onConfirm={handleBookingConfirm}
          onBack={() => setScreen("detail")}
        />
      )}
      {screen === "my_orders" && user && (
        <MyOrdersScreen
          rentals={allRentals}
          user={user}
          onReport={handleReport}
          onReview={handleReview}
          onUpdate={handleRentalUpdate}
          reviewedRentals={reviewedRentals}
        />
      )}
      {screen === "account" && user && (
        <AccountScreen
          user={user}
          onUpdate={(u) => {
            handleProfileUpdate(u).then(() =>
              addToast("Đã cập nhật!", "success"),
            )
          }}
          favorites={favorites}
          onToggleFav={toggleFav}
          items={allItems}
          onSelect={handleSelect}
          rentals={allRentals}
        />
      )}
      {screen === "kyc" && user && (
        <KYCScreen user={user} onSubmit={handleKYCSubmit} />
      )}
      {screen === "owner_products" && user && (
        <OwnerProductsScreen
          items={allItems}
          user={user}
          setScreen={setScreen}
          onDelete={async (id) => {
            try {
              await api.items.remove(id)
              setAllItems((is) => is.filter((i) => i.id !== id))
              addToast("Đã xóa", "info")
            } catch (e: any) {
              addToast(e.message, "error")
            }
          }}
          onToggleStatus={(id) => {
            setAllItems((is) =>
              is.map((i) =>
                i.id === id
                  ? {
                      ...i,
                      status: i.status === "inactive" ? "active" : "inactive",
                    }
                  : i,
              ),
            )
          }}
          onEdit={(item) => {
            setEditingItem(item)
            setScreen("owner_edit")
          }}
        />
      )}
      {screen === "owner_add" && user && (
        <AddProductScreen
          user={user}
          onSave={handleAddProduct}
          onBack={() => setScreen("owner_products")}
        />
      )}
      {screen === "owner_edit" && user && editingItem && (
        <EditProductScreen
          item={editingItem}
          onSave={async (data) => {
            try {
              const updated = await api.items.update(editingItem.id, data)
              setAllItems((items) =>
                items.map((item) => (item.id === updated.id ? updated : item)),
              )
              setEditingItem(updated)
              addToast("Đã lưu thay đổi!", "success")
              setScreen("owner_products")
            } catch (error) {
              addToast(
                error instanceof Error
                  ? error.message
                  : "Không thể lưu sản phẩm.",
                "error",
              )
            }
          }}
          onBack={() => setScreen("owner_products")}
        />
      )}
      {screen === "owner_orders" && user && (
        <OwnerOrdersScreen
          rentals={allRentals}
          user={user}
          onUpdate={(id, s) => {
            handleRentalUpdate(id, s)
            addNotif(`Cập nhật đơn ${id}: ${STATUS_LABELS[s]}`)
          }}
          addNotif={addNotif}
        />
      )}
      {screen === "owner_payouts" && user && (
        <OwnerPayoutsScreen payouts={allPayouts} user={user} />
      )}
      {screen === "owner_account" && user && (
        <OwnerAccountScreen
          user={user}
          rentals={allRentals}
          items={allItems}
          onUpdate={(u) => {
            handleProfileUpdate(u).then(() =>
              addToast("Đã cập nhật!", "success"),
            )
          }}
          onLogout={handleLogout}
        />
      )}
      {screen === "booking_success" && (
        <BookingSuccessScreen
          rental={lastRental}
          onViewOrders={() => setScreen("my_orders")}
          onHome={() => setScreen("home")}
        />
      )}
      {screen === "inbox" && user && <InboxScreen user={user} />}

      {/* Footer on home/products */}
      {(screen === "home" || screen === "products") && (
        <Footer setScreen={setScreen} />
      )}

      {/* AI chat — only for logged in renter/owner */}
      <AIChatWidget user={user} />

      {/* Dev nav */}
      <div className="hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex gap-1 flex-wrap justify-center bg-[#1A1A1A]/90 backdrop-blur px-3 py-2 rounded-2xl shadow-xl max-w-[95vw]">
        {([
          ["home", "🏠"],
          ["products", "📦"],
          ["detail", "🔍"],
          ["checkout", "💳"],
          ["booking_success", "🎉"],
          ["my_orders", "📋"],
          ["auth", "🔐"],
          ["account", "👤"],
          ["kyc", "📄"],
          ["inbox", "💬"],
          ["owner_products", "🏪"],
          ["owner_add", "➕"],
          ["owner_edit", "✏️"],
          ["owner_orders", "📥"],
          ["owner_payouts", "💰"],
          ["owner_account", "⚙"],
        ] as const).map(([s, l]) => (
          <button
            key={s}
            onClick={() => {
              const guarded = [
                "my_orders",
                "account",
                "kyc",
                "owner_products",
                "owner_add",
                "owner_edit",
                "owner_orders",
                "owner_payouts",
                "owner_account",
                "inbox",
                "booking_success",
              ]
              if (guarded.includes(s) && !user) {
                setScreen("auth")
                return
              }
              if (s === "detail" && !selectedItem) setSelectedItem(allItems[0])
              if (s === "checkout" || s === "booking_success") {
                setCheckoutItem(allItems[0])
                setCheckoutDates({ start: "2026-09-20", end: "2026-09-22" })
                if (s === "booking_success")
                  setLastRental({
                    id: "R-DEMO",
                    itemId: allItems[0].id,
                    itemTitle: allItems[0].title,
                    itemImg: allItems[0].images?.[0] ?? "",
                    renterId: user!.id,
                    renterName: user!.name,
                    ownerId: allItems[0].ownerId,
                    ownerName: allItems[0].ownerName,
                    startDate: "2026-09-20",
                    endDate: "2026-09-22",
                    days: 2,
                    rentalFee: allItems[0].dailyPrice * 2,
                    serviceFee: 0,
                    total: allItems[0].dailyPrice * 2,
                    deposit: allItems[0].deposit,
                    status: "escrow_held",
                    paymentMethod: "momo",
                    eventType: "Demo",
                    city: allItems[0].city,
                    createdAt: "2026-09-19",
                  })
              }
              if (s === "owner_edit")
                setEditingItem(
                  allItems.find((i) => i.ownerId === user?.id) ?? allItems[0],
                )
              const ownerScreens = [
                "owner_products",
                "owner_add",
                "owner_edit",
                "owner_orders",
                "owner_payouts",
                "owner_account",
              ]
              setArea(ownerScreens.includes(s) ? "owner" : "renter")
              setScreen(s)
            }}
            title={s}
            className={`text-sm px-2 py-1 rounded-lg transition-all ${
              screen === s
                ? "bg-[#FF5428] text-white"
                : "text-[#737373] hover:text-white"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <ToastContainer
        toasts={toasts}
        dismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))}
      />
    </div>
  )
}

// ─── ADMIN LOGIN PAGE (standalone at /admin/login) ────────────────────────────
function AdminLoginPage() {
  const [adminUser, setAdminUser] = useState<User | null>(null)
  const nav = useNavigate()
  if (adminUser)
    return (
      <AdminApp
        admin={adminUser}
        onLogout={() => {
          setAdminUser(null)
          nav("/admin/login")
        }}
      />
    )
  return (
    <AdminLoginScreen
      onAuth={(u) => {
        setAdminUser(u)
        nav("/admin/dashboard")
      }}
    />
  )
}

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <Routes>
      {/* Admin is completely separate — no public nav, different design system */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin/*" element={<AdminLoginPage />} />
      {/* Public marketplace */}
      <Route path="/*" element={<PublicApp />} />
    </Routes>
  )
}
