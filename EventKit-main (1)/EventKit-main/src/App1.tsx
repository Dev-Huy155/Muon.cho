import { useState, useEffect, useRef, useCallback, useMemo } from "react"
import { api, tokenStore, ApiError, imgUrl, type ChatAttachment } from "./api1"
import { getGoogleAccessToken, getFacebookAccessToken } from "./Social"
import { Routes, Route, useNavigate, Navigate, useLocation } from "react-router-dom"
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
import { useLiveRefresh } from "./live"
import { CartScreen, ShopScreen, OrderExtras } from "./CommerceScreens"
import { ExchangeScreen } from "./ExchangeScreens"
import { SepayQrPayment } from "./SepayQrPayment"
import { EvidenceModal, RentalEvidence } from "./RentalOps"
import { CancelInfo, CancelRentalDialog, ConfirmDialog, type CancelMode } from "./Dialogs"
import {
  VariantEditor,
  VariantPicker,
  isMulti,
  remainingInRange,
  remainingMap,
  unitOf,
  useItemCalendar,
  validateVariantForm,
  variantFormFrom,
  variantPayload,
  variantText,
  PickBadge,
  type RentPick,
  type VariantForm,
} from "./Variants"
import type { ItemCalendar, RefundBankInfo, WalletSummary } from "./api1"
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
import {
  Button,
  Card,
  EmptyState,
  Input,
  Lightbox,
  Select,
  Skeleton,
  Textarea,
  type LightboxImage,
} from "./ui"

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
  // Số liệu lấy từ Cài đặt admin để điều khoản luôn khớp với cách hệ thống xử lý
  const st = usePublicSettings()
  const lateHours = settingNum(st, "late_cancel_hours")
  const lateFee = settingNum(st, "late_cancel_fee_pct", 0, 100)
  const noShowFee = settingNum(st, "no_show_fee_pct", 0, 100)
  const payoutDays = settingNum(st, "payout_delay_days")
  const payMinutes = settingNum(st, "payment_timeout_minutes")
  const fee = feePct(settingNum(st, "service_fee_rate", 0, 1))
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
              body: "Người thuê chịu trách nhiệm đối với mọi hư hỏng, mất mát xảy ra trong thời gian thuê. Mức bồi thường do hai bên thỏa thuận hoặc Admin quyết định khi có tranh chấp.",
            },
            {
              title: "2. Thanh toán & phí dịch vụ",
              body: `Người thuê trả tiền thuê, tiền cọc và phí dịch vụ ${fee} tính trên tiền thuê (không tính trên tiền cọc và phí giao hàng). Đơn không được thanh toán trong ${payMinutes} phút sẽ tự động hủy.`,
            },
            {
              title: "3. Hủy đơn",
              body: `Đơn chưa thanh toán được hủy miễn phí. Đơn đã thanh toán: hủy sớm hơn ${lateHours} giờ trước ngày nhận được hoàn toàn bộ; hủy trong vòng ${lateHours} giờ trước ngày nhận sẽ mất ${lateFee}% tiền thuê cho chủ đồ. Nếu không đến nhận đồ, người thuê mất ${noShowFee}% tiền thuê, phần còn lại được hoàn.`,
            },
            {
              title: "4. Trả đồ, trả trễ & hoàn cọc",
              body: `Sau khi nhận lại đồ, chủ đồ có ${OWNER_CLAIM_DAYS} ngày để yêu cầu khấu trừ cọc (trả trễ, hư hỏng, thiếu phụ kiện) kèm ảnh bằng chứng. Người thuê có ${RENTER_RESPOND_HOURS} giờ để đồng ý hoặc phản đối; nếu phản đối, Admin sẽ phân xử tỷ lệ hoàn cọc. Quá ${OWNER_CLAIM_DAYS} ngày không có yêu cầu, cọc được hoàn 100%.`,
            },
            {
              title: "5. Cơ chế giữ tiền (Escrow)",
              body: `Tiền thanh toán không chuyển trực tiếp cho chủ đồ. Nền tảng giữ tiền cho đến khi giao dịch hoàn tất; tiền thuê được giải ngân cho chủ đồ dự kiến ${payoutDays} ngày sau ngày kết thúc thuê.`,
            },
            {
              title: "6. Phạm vi thuê",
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
        aria-label="Thông báo"
        className={`relative w-10 h-10 rounded-full flex items-center justify-center border transition-colors ${
          dark
            ? "bg-white/10 border-white/10 text-white hover:bg-white/20"
            : open
              ? "bg-[#FFF3EC] border-[#FFD2C0] text-[#E8451D]"
              : "bg-white border-[#F1E4DC] text-[#55525F] hover:text-[#E8451D] hover:border-[#FFD2C0]"
        }`}
      >
        <Icon name="bell" size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#FF5428] text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-80 bg-white rounded-2xl shadow-[0_20px_50px_rgba(120,60,30,0.16)] border border-[#F1E4DC] z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#F1E4DC] flex justify-between items-center">
            <span className="font-bold text-[15px] text-[#1D1B26]">
              Thông báo {unreadCount > 0 && <span className="ml-1 text-xs font-semibold text-[#E8451D]">({unreadCount} mới)</span>}
            </span>
            <button
              onClick={onNotifClick}
              className="text-xs font-semibold text-[#E8451D] hover:underline"
            >
              Đánh dấu đã đọc
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {notifs.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#8A8693]">
                <span className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3EC] text-[#FF5428]">
                  <Icon name="bell" size={22} />
                </span>
                Chưa có thông báo nào
              </div>
            ) : (
              notifs.slice(0, 12).map((n, i) => {
                const m = n.message.toLowerCase()
                const icon: IconName = m.includes("giải ngân") || m.includes("hoàn") || m.includes("tiền") || m.includes("chuyển khoản")
                  ? "wallet"
                  : m.includes("hợp đồng") || m.includes("giao dịch")
                    ? "shield"
                    : m.includes("trả đồ") || m.includes("nhận đồ") || m.includes("giao đồ")
                      ? "box"
                      : m.includes("đơn")
                        ? "clipboard"
                        : m.includes("tin nhắn")
                          ? "message"
                          : "bell"
                const tone = icon === "wallet" ? "ic-green" : icon === "shield" ? "ic-purple" : icon === "box" ? "ic-blue" : "ic-orange"
                return (
                  <div
                    key={i}
                    className={`flex gap-3 px-4 py-3 text-sm border-b border-[#F7EFEA] last:border-0 ${
                      n.read ? "text-[#8A8693]" : "text-[#1D1B26] bg-[#FFFAF7]"
                    }`}
                  >
                    <span className={`mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-xl ${tone}`}>
                      <Icon name={icon} size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={n.read ? "" : "font-medium"}>{n.message}</p>
                      <p className="text-xs text-[#8A8693] mt-0.5">{n.time}</p>
                    </div>
                    {!n.read && <span className="mt-2 h-2 w-2 flex-none rounded-full bg-[#FF5428]" />}
                  </div>
                )
              })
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
// ─── Bộ biểu tượng nét mảnh dùng chung (thay emoji) ───────────────────────────
type IconName =
  | "user" | "bell" | "clipboard" | "box" | "star" | "settings" | "logout" | "heart"
  | "message" | "wallet" | "cart" | "search" | "phone" | "pin" | "mail" | "building"
  | "shield" | "bolt" | "calendar" | "chart" | "plus" | "check" | "clock" | "arrow"
  | "bag" | "store" | "swap" | "play" | "grid" | "eye" | "inbox" | "home" | "id"
const ICON_PATHS: Record<IconName, string> = {
  user: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
  bell: "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0",
  clipboard: "M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1zM8 6H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-2M8 12h8M8 16h5",
  box: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
  star: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  heart: "M19.5 13.6 12 21l-7.5-7.4A5 5 0 1 1 12 6.5a5 5 0 1 1 7.5 7.1z",
  message: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
  wallet: "M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14h.01",
  cart: "M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6M9 20h.01M17 20h.01",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z",
  pin: "M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  mail: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 7l9 6 9-6",
  building: "M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4",
  shield: "M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10zM9 12l2 2 4-4",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  calendar: "M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  chart: "M3 3v18h18M7 15l4-4 3 3 5-6",
  plus: "M12 5v14M5 12h14",
  check: "M20 6 9 17l-5-5",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  arrow: "M5 12h14M13 6l6 6-6 6",
  bag: "M6 7h12l1 13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM9 7V6a3 3 0 0 1 6 0v1",
  store: "M3 9 4.5 4h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6",
  swap: "M7 7h13l-4-4M17 17H4l4 4",
  play: "M8 5v14l11-7z",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  inbox: "M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13l3.5 7v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-6z",
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  id: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16a3.5 3.5 0 0 1 7 0M15 9h3M15 13h3",
}
function Icon({ name, size = 18, className = "", stroke = 1.9 }: { name: IconName; size?: number; className?: string; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  )
}

function Logo() {
  return (
    <span className="mc-logo">
      <span className="mc-logo-mark">
        <Icon name="bag" size={19} stroke={2.2} />
      </span>
      <span className="mc-logo-text">
        MƯỢN<b>.CHỢ</b>
      </span>
    </span>
  )
}

function Avatar({ user, size = 36 }: { user: Pick<User, "name" | "avatar">; size?: number }) {
  const letter = (user.avatar || user.name || "?").trim().charAt(0).toUpperCase()
  return (
    <span className="mc-avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}>
      {letter}
    </span>
  )
}

function HeaderSearch({ onSearch }: { onSearch: (q: string) => void }) {
  const [q, setQ] = useState("")
  return (
    <form
      className="mc-header-search hidden xl:flex w-full max-w-[300px]"
      onSubmit={(e) => {
        e.preventDefault()
        onSearch(q.trim())
      }}
    >
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm sản phẩm, dịp sự kiện..." aria-label="Tìm sản phẩm" />
      <button type="submit" aria-label="Tìm">
        <Icon name="search" size={16} stroke={2.3} />
      </button>
    </form>
  )
}

function IconBtn({ icon, title, onClick, count, active }: { icon: IconName; title: string; onClick: () => void; count?: number; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`relative flex shrink-0 items-center justify-center w-10 h-10 rounded-full border transition-colors ${
        active ? "bg-[#FFF3EC] border-[#FFD2C0] text-[#E8451D]" : "bg-white border-[#F1E4DC] text-[#55525F] hover:text-[#E8451D] hover:border-[#FFD2C0]"
      }`}
    >
      <Icon name={icon} size={18} />
      {count != null && count > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#FF5428] text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  )
}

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
  onSearch?: (q: string) => void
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
  onSearch,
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
      <div className="max-w-7xl mx-auto px-5 flex items-center justify-between gap-3">
        {/* Logo */}
        <button
          onClick={() => setScreen("home")}
          className="flex items-center gap-2.5 shrink-0"
          aria-label="Trang chủ Mượn.Chợ"
        >
          <Logo />
        </button>

        {/* Desktop links */}
        {
          <div className="hidden md:flex items-center gap-1 ml-4">
            {[...links, ["inbox", "Tin nhắn"] as [Screen, string]].map(([s, l]) => (
              <button
                key={s}
                onClick={() => setScreen(s)}
                className={`mc-nav-pill whitespace-nowrap px-3 xl:px-3.5 py-2 text-sm font-medium transition-all ${
                  screen === s
                    ? "is-active"
                    : "text-[#55525F] hover:text-[#E8451D] hover:bg-[#FFF3EC]"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        }

        {onSearch && (
          <div className="flex-1 flex justify-center">
            <HeaderSearch onSearch={onSearch} />
          </div>
        )}

        {/* Right side */}
        <div className="flex items-center gap-2 ml-auto">
          {user ? (
            <>
              {/* "Cho thuê đồ" CTA */}
              <button
                onClick={onBecomeOwner}
                title="Cho thuê đồ của bạn"
                className="hidden sm:flex items-center gap-1.5 bg-[#FF5428] hover:bg-[#E8451D] text-white text-sm font-semibold px-4 h-10 rounded-full transition-all shadow-[0_8px_18px_rgba(255,84,40,0.25)] shrink-0"
              >
                <Icon name="plus" size={16} stroke={2.4} />
                <span className="hidden xl:inline">Cho thuê đồ</span>
              </button>

              <span className="hidden sm:inline-flex">
                <IconBtn icon="swap" title="Trao đổi đồ" onClick={() => setScreen("exchange")} active={screen === "exchange"} />
              </span>
              <IconBtn icon="cart" title="Giỏ hàng" onClick={() => setScreen("cart")} count={cartCount} active={screen === "cart"} />
              {favorites.length > 0 && (
                <span className="hidden sm:inline-flex">
                  <IconBtn icon="heart" title="Sản phẩm yêu thích" onClick={() => setScreen("account")} count={favorites.length} />
                </span>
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
                  <Avatar user={user} size={36} />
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
                className="whitespace-nowrap bg-[#FF5428] text-white text-sm px-5 h-10 rounded-full hover:bg-[#E8451D] transition-colors font-semibold shadow-[0_8px_18px_rgba(255,84,40,0.25)]"
              >
                Đăng ký
              </button>
              <button
                onClick={onAuthClick}
                className="hidden sm:flex whitespace-nowrap items-center gap-1.5 text-sm text-[#1D1B26] h-10 px-4 rounded-full border border-[#F1E4DC] bg-white hover:border-[#FFC3AD] hover:text-[#E8451D] transition-colors font-semibold"
              >
                <Icon name="user" size={15} /> Đăng nhập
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
                  setScreen("exchange")
                  setMobileOpen(false)
                }}
                className={`text-left py-2.5 px-3 rounded-xl text-sm font-medium ${
                  screen === "exchange"
                    ? "bg-[#FFF3EE] text-[#FF5428]"
                    : "text-[#1A1A1A] hover:bg-[#F5F5F5]"
                }`}
              >
                🔄 Trao đổi đồ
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
    ["owner_payouts", "Ví & giải ngân"],
    ["owner_account", "Tài khoản"],
  ]

  return (
    <nav className="mc-navbar sticky top-0 z-40 bg-white border-b border-[#F1E4DC]">
      <div className="max-w-7xl mx-auto px-5 flex items-center justify-between gap-3 min-h-[72px]">
        {/* Logo + mode badge */}
        <button
          onClick={() => setScreen("owner_products")}
          className="flex items-center gap-2.5 shrink-0"
          aria-label="Trang chủ đồ"
        >
          <Logo />
          <span className="mc-role-pill">Chủ đồ</span>
        </button>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-1 flex-1 ml-4">
          {ownerLinks.map(([s, l]) => (
            <button
              key={s}
              onClick={() => setScreen(s)}
              className={`mc-nav-pill whitespace-nowrap px-3.5 py-2 text-sm font-medium transition-all ${
                screen === s
                  ? "is-active"
                  : "text-[#55525F] hover:text-[#E8451D] hover:bg-[#FFF3EC]"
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
            className="hidden sm:flex whitespace-nowrap items-center gap-2 h-10 text-[#1D1B26] bg-white border border-[#F1E4DC] hover:border-[#FFC3AD] hover:text-[#E8451D] text-sm font-semibold px-4 rounded-full transition-all"
          >
            <Icon name="swap" size={16} /> Chế độ thuê đồ
          </button>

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
              aria-label="Menu tài khoản"
            >
              <Avatar user={user} size={36} />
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
              className={`block w-5 h-0.5 bg-[#1D1B26] transition-all origin-center ${
                mobileOpen ? "rotate-45 translate-y-[7px]" : ""
              }`}
            />
            <span
              className={`block w-5 h-0.5 bg-[#1D1B26] transition-all ${
                mobileOpen ? "opacity-0" : ""
              }`}
            />
            <span
              className={`block w-5 h-0.5 bg-[#1D1B26] transition-all origin-center ${
                mobileOpen ? "-rotate-45 -translate-y-[7px]" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-[#F1E4DC] px-4 py-3 flex flex-col gap-1 shadow-lg">
          {ownerLinks.map(([s, l]) => (
            <button
              key={s}
              onClick={() => {
                setScreen(s)
                setMobileOpen(false)
              }}
              className={`text-left py-2.5 px-3 rounded-xl text-sm font-medium ${
                screen === s
                  ? "bg-[#FFF3EC] text-[#E8451D]"
                  : "text-[#1D1B26] hover:bg-[#FFF8F4]"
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
            className="text-left py-2.5 px-3 rounded-xl text-sm text-[#1D1B26] hover:bg-[#FFF8F4]"
          >
            📄 Xác thực KYC
          </button>
          <div className="border-t border-[#F1E4DC] mt-1 pt-1" />
          <button
            onClick={() => {
              onBackToRenter()
              setMobileOpen(false)
            }}
            className="text-left py-2.5 px-3 rounded-xl text-sm text-[#1D1B26] hover:bg-[#FFF8F4]"
          >
            ← Chế độ thuê đồ
          </button>
          <button
            onClick={() => {
              onLogout()
              setMobileOpen(false)
            }}
            className="text-left py-2.5 px-3 rounded-xl text-sm text-red-500 hover:bg-red-50"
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
  const [notice, setNotice] = useState("")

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
    setNotice("")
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

  // Hỏi máy chủ mã có đúng không trước, để không phải nhập mật khẩu mới rồi mới biết sai mã
  async function handleForgotOtp() {
    if (forgotOtp.join("").length < 6 || loading) return
    setError("")
    setLoading(true)
    try {
      await api.auth.verifyOtp(forgotEmail, forgotOtp.join(""), "RESET_PASSWORD")
      setStep("forgot_reset")
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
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
      setPassword("")
      setNewPw("")
      setNewPw2("")
      setError("")
      setNotice("Đặt lại mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.")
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
                onClick={() => void handleForgotOtp()}
                disabled={forgotOtp.join("").length < 6 || loading}
                className="btn-primary w-full disabled:opacity-40 flex items-center justify-center gap-2"
              >
                {loading && <Spinner />} Xác nhận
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
                  {notice && (
                    <p className="text-xs text-emerald-700 bg-emerald-50 rounded-xl px-3 py-2.5">✓ {notice}</p>
                  )}
                  {error && <p className="text-red-600 text-xs">{error}</p>}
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
  const [city, setCity] = useState("")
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
    .filter((i) => !city || i.city === city)
    .filter((i) => (aiResult ? aiResult.includes(i.category) : true))
  // Ảnh trưng bày ở đầu trang: chỉ dùng sản phẩm thật đang cho thuê (ưu tiên mỗi danh mục một món)
  const visualCatalog = items.filter(
    (item) => item.status === "active" && item.ownerKyc === "verified" && Boolean(item.images?.[0]),
  )
  const visualItems = [
    ...["Máy ảnh", "Đồ cắm trại", "Váy & Đầm"]
      .map((c) => visualCatalog.find((item) => item.category === c))
      .filter((item): item is Item => Boolean(item)),
    ...visualCatalog,
  ]
    .filter((item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx)
    .slice(0, 3)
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
    <div className="min-h-screen bg-[#FFF8F4]">
      <section className="market-hero relative overflow-hidden px-5 pb-8 pt-10 sm:px-8 sm:pt-12 lg:pb-10 lg:pt-14">
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-4">
          <div className="relative z-10">
            <p className="mc-hero-eyebrow mb-4">
              <Icon name="bolt" size={18} stroke={2.2} /> Chợ thuê thông minh
            </p>
            <h1 className="mc-hero-title max-w-3xl">
              Đồ cần dùng
              <br />
              <span>Săn lịch</span> ngay hôm nay
            </h1>
            <p className="mb-7 mt-5 max-w-xl text-base leading-relaxed text-[#55525F] sm:text-lg">
              Váy dự tiệc, máy ảnh, đồ cắm trại… xem lịch trống và giá thuê mỗi
              ngày. Tiền được giữ an toàn cho đến khi bạn trả đồ.
            </p>
            <div className="mb-8 flex flex-wrap items-center gap-3">
              <button type="button" className="mc-cta" onClick={() => onSearch("", "")}>
                Khám phá ngay <Icon name="arrow" size={18} stroke={2.3} />
              </button>
              <button
                type="button"
                className="mc-cta-ghost"
                onClick={() => document.getElementById("event-suggestions")?.scrollIntoView({ behavior: "smooth" })}
              >
                <span className="dot"><Icon name="play" size={14} stroke={2.4} /></span>
                Gợi ý theo dịp
              </button>
            </div>
            <div className="mb-7 flex flex-wrap gap-3">
              {([
                ["shield", "Ký quỹ an toàn"],
                ["bolt", "Linh hoạt nhận/trả"],
                ["heart", "Đa dạng lựa chọn"],
              ] as [IconName, string][]).map(([icon, label]) => (
                <div
                  key={label}
                  className="market-benefit-chip flex items-center gap-2.5 font-semibold"
                >
                  <span className="market-benefit-chip-icon flex items-center justify-center rounded-full">
                    <Icon name={icon} size={17} stroke={2.1} />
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
                  <img src={imgUrl(item.images[0])} alt={item.title} />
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
            <div className="absolute right-2 top-2 z-10 hidden sm:flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-[0_12px_30px_rgba(150,80,40,0.14)]">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF3EC] text-[#FF5428]">
                <Icon name="bolt" size={18} stroke={2.2} />
              </span>
              <span className="text-left leading-tight">
                <strong className="block text-sm text-[#1D1B26]">Thuê dễ dàng</strong>
                <span className="text-xs text-[#8A8693]">Chỉ vài thao tác</span>
              </span>
            </div>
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
              <option value="">Tất cả thành phố</option>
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
                Boolean(candidate.images?.[0]) &&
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
                  {item ? (
                    <img src={imgUrl(item.images[0])} alt="" />
                  ) : (
                    category.icon
                  )}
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
        className="market-event-section border-y border-[#DCE8E9] bg-white/70 px-5 py-6 sm:px-8"
      >
        <div className="max-w-7xl mx-auto">
          <div className="market-section-heading flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-sm font-semibold text-[#E8451D]">
                Gợi ý theo dịp
              </p>
              <h2 className="text-2xl font-bold text-[#1D1B26]">
                Bạn sắp có kế hoạch gì?
              </h2>
            </div>
            {aiResult && (
              <button
                onClick={() => {
                  setAiResult(null)
                  setSelectedEvent(null)
                }}
                className="market-clear-suggestions text-sm font-semibold text-[#E8451D]"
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
                aria-pressed={selectedEvent === ev}
                className={`market-event-chip flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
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
            <div className="market-ai-loading flex items-center gap-2 mt-3 text-sm text-[#70838A]">
              <Spinner sm /> Đang tìm món phù hợp với dịp {selectedEvent}...
            </div>
          )}
          {aiResult && !aiLoading && (
            <p className="market-ai-result mt-3 text-xs text-[#56827F]">
              Đã lọc theo danh mục phù hợp: {aiResult.join(" · ")}
            </p>
          )}
        </div>
      </section>

      <section className="market-featured max-w-7xl mx-auto px-5 py-10 sm:px-8">
        <div className="market-featured-heading flex items-center justify-between mb-6">
          <div>
            <h2 className="market-featured-title flex items-center gap-2 text-3xl font-bold text-[#1D1B26]">
              <span className="text-[#FF5428]" aria-hidden="true">🔥</span>
              {selectedEvent
                ? `Gợi ý cho ${selectedEvent}`
                : city ? "Đang được quan tâm tại " + city : "Đang được quan tâm"}
            </h2>
            <p className="market-featured-count text-sm text-[#70838A] mt-1">
              {displayed.length} sản phẩm · Ưu tiên món còn lịch và chủ đã xác
              minh
            </p>
          </div>
          <button
            onClick={() => onSearch("", city)}
            className="market-see-all hidden sm:block text-sm font-semibold text-[#E8451D] hover:underline"
          >
            Xem tất cả →
          </button>
        </div>
        {displayed.length === 0 ? (
          <Card className="market-empty-state text-center py-16 text-[#737373]">
            <p className="text-4xl mb-3">🔍</p>
            <p className="font-display text-xl text-[#1A1A1A] mb-2">
              {city ? `Chưa có sản phẩm tại ${city}` : "Chưa có sản phẩm nào"}
            </p>
            <p className="text-sm">Thử đổi thành phố hoặc bỏ lọc sự kiện</p>
          </Card>
        ) : (
          <div className="market-featured-grid grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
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
  const fav = favorites.includes(item.id)
  const avTone: Record<string, string> = {
    available: "mc-badge-green",
    almost_full: "mc-badge-amber",
    unavailable: "mc-badge-red",
  }
  const place = [item.category, item.city].filter(Boolean).join(" · ")
  return (
    <article className={`mc-card group ${layout === "list" ? "sm:flex-row" : ""}`}>
      <div
        className={`mc-card-img ${layout === "list" ? "sm:w-64 sm:flex-none sm:mb-2" : ""}`}
        onClick={() => onSelect(item)}
      >
        <img src={item.images[0]} alt={item.title} loading="lazy" />
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          <span className={`mc-badge ${avTone[item.availability] ?? "mc-badge-green"}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {avLabels[item.availability]}
          </span>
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
          aria-label={fav ? "Bỏ yêu thích" : "Yêu thích"}
          className={`mc-fav ${fav ? "on" : ""}`}
        >
          {fav ? "♥" : "♡"}
        </button>
      </div>
      <div className="mc-card-body" onClick={() => onSelect(item)}>
        <p className="mc-card-meta flex items-center gap-1.5">
          {place || "Chưa cập nhật khu vực"}
          {item.ownerKyc === "verified" && (
            <span className="ml-auto inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#12804F]" title="Chủ đồ đã xác minh danh tính">
              <Icon name="shield" size={13} stroke={2.2} /> Đã xác minh
            </span>
          )}
        </p>
        <h3 className="mc-card-title">{item.title}</h3>
        <div className="mc-card-rating">
          {item.reviewCount > 0 ? (
            <>
              <span className="star">★</span>
              <strong className="text-[#1D1B26]">{item.rating.toFixed(1)}</strong>
              <span>({item.reviewCount} đánh giá)</span>
            </>
          ) : (
            <span>Chưa có đánh giá</span>
          )}
        </div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <p className="mc-card-price">
            {fmt(item.dailyPrice)}
            <small>/ngày</small>
          </p>
        </div>
        <button
          type="button"
          className="mc-card-btn"
          onClick={(e) => {
            e.stopPropagation()
            onSelect(item)
          }}
        >
          Thuê ngay
        </button>
      </div>
    </article>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// PRODUCT LIST (A2)
// ═══════════════════════════════════════════════════════════════════════════════
/** Bỏ dấu tiếng Việt + chữ thường, an toàn với null/undefined. */
function foldVi(s: string | null | undefined): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
}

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

  // ── Phân trang ở server: mỗi lần chỉ tải PAGE_SIZE món, bấm "Xem thêm" để tải trang kế ──
  const PAGE_SIZE = 24
  const [results, setResults] = useState<Item[]>([])
  const [total, setTotal] = useState(0)
  const [pageIdx, setPageIdx] = useState(0)
  const [hasNext, setHasNext] = useState(false)
  const [loadingPage, setLoadingPage] = useState(true)
  const [pageError, setPageError] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch)
  const reqSeq = useRef(0)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350)
    return () => clearTimeout(t)
  }, [search])
  const fetchPage = (pageNo: number, append: boolean) => {
    const seq = ++reqSeq.current
    setLoadingPage(true)
    setPageError("")
    api.items
      .page({
        page: pageNo,
        size: PAGE_SIZE,
        category: cat || undefined,
        city: city || undefined,
        availability: avail || undefined,
        minPrice: priceMin ? Number(priceMin) : undefined,
        maxPrice: priceMax ? Number(priceMax) : undefined,
        tag: tag || undefined,
        keyword: debouncedSearch.trim() || undefined,
        sort: sortBy,
      })
      .then((r) => {
        if (seq !== reqSeq.current) return // bỏ kết quả cũ khi người dùng đã đổi bộ lọc
        setResults((prev) => (append ? [...prev, ...r.content.filter((x) => !prev.some((p) => p.id === x.id))] : r.content))
        setTotal(r.totalElements)
        setPageIdx(r.page)
        setHasNext(r.hasNext)
      })
      .catch((e) => {
        if (seq === reqSeq.current) setPageError(e instanceof Error ? e.message : "Không tải được danh sách")
      })
      .finally(() => {
        if (seq === reqSeq.current) setLoadingPage(false)
      })
  }
  useEffect(() => {
    fetchPage(0, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, city, avail, priceMin, priceMax, tag, sortBy, debouncedSearch])

  // Lọc tại trình duyệt chỉ còn dùng làm dự phòng khi API phân trang lỗi
  const filtered = items
    .filter((i) => i.status === "active" && i.ownerKyc === "verified")
    .filter((i) => !cat || i.category === cat)
    .filter((i) => !city || i.city === city)
    .filter((i) => !avail || i.availability === avail)
    .filter((i) => !priceMin || i.dailyPrice >= Number(priceMin))
    .filter((i) => !priceMax || i.dailyPrice <= Number(priceMax))
    .filter((i) => !tag || i.tags.includes(tag))
    .filter((i) => {
      if (!search.trim()) return true
      // Tìm không phân biệt hoa/thường và dấu: "may anh" vẫn ra "Máy ảnh"
      const q = foldVi(search)
      return [i.title, i.category, i.city, i.district, i.description, ...(i.tags ?? [])].some(
        (value) => typeof value === "string" && foldVi(value).includes(q),
      )
    })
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
      categoryItems.find((item) => item.category === category && Boolean(item.images?.[0])),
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
    <div className="products-screen min-h-screen bg-[#FFF8F4]">
      <div className="products-shell mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-8">
        <nav
          aria-label="Đường dẫn"
          className="products-breadcrumb mb-4 flex items-center gap-2 text-xs text-[#70838A]"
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

        <div className="products-header mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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
          <label className="products-search flex w-full items-center gap-3 rounded-2xl border border-[#DCE8E9] bg-white px-4 py-3 shadow-sm sm:max-w-sm">
            <span className="text-lg text-[#FF5428]" aria-hidden="true">
              ⌕
            </span>
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={
                cat ? `Tìm trong danh mục ${cat}...` : "Tìm kiếm sản phẩm..."
              }
              aria-label="Tìm kiếm sản phẩm"
              className="products-search-input w-full bg-transparent text-sm outline-none placeholder:text-[#9AA9AE]"
            />
          </label>
        </div>

        {categoryImage && (
          <section className="products-banner relative mb-6 flex min-h-36 items-center overflow-hidden rounded-3xl bg-[#FFF0E8] sm:min-h-40">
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
              <Button
                type="button"
                onClick={() =>
                  document
                    .getElementById("rental-results")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
                className="products-banner-action mt-4 rounded-full bg-[#FF5428] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#E8451D]"
              >
                Khám phá ngay <span aria-hidden="true">→</span>
              </Button>
            </div>
            <img
              src={categoryImage}
              alt=""
              className="absolute inset-y-0 right-0 h-full w-2/3 object-cover object-center opacity-25 sm:w-1/2 sm:opacity-90"
            />
            <div className="absolute inset-y-0 right-0 w-3/4 bg-gradient-to-r from-[#FFF0E8] via-[#FFF0E8]/75 to-transparent sm:w-2/3" />
          </section>
        )}

        <section
          aria-labelledby="browse-categories"
          className="products-category-section mb-7"
        >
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
                  className={`products-category-card group overflow-hidden rounded-2xl border bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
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
          className="products-layout grid items-start gap-5 lg:grid-cols-[250px_minmax(0,1fr)]"
        >
          <aside className="ui-card products-filter rounded-2xl border border-[#DCE8E9] bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold text-[#102832]">
                ⚑ Bộ lọc tìm kiếm
              </h2>
              <Button
                variant="ghost"
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#FF5428] hover:underline"
              >
                Xóa tất cả
              </Button>
            </div>
            <div className="space-y-4">
              <label className="block">
                <span className="label">DANH MỤC</span>
                <Select
                  value={cat}
                  onChange={(event) => setCat(event.target.value)}
                  className="products-control input mt-1 w-full"
                >
                  <option value="">Tất cả danh mục</option>
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="block">
                <span className="label">THÀNH PHỐ / KHU VỰC</span>
                <Select
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                  className="products-control input mt-1 w-full"
                >
                  <option value="">Tất cả thành phố</option>
                  {CITIES.map((place) => (
                    <option key={place} value={place}>
                      {place}
                    </option>
                  ))}
                </Select>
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
                <div className="products-price-range mt-1 flex gap-2">
                  <Input
                    type="number"
                    min="0"
                    value={priceMin}
                    onChange={(event) => setPriceMin(event.target.value)}
                    placeholder="Từ"
                    className="products-control input w-full"
                    aria-label="Giá tối thiểu"
                  />
                  <Input
                    type="number"
                    min="0"
                    value={priceMax}
                    onChange={(event) => setPriceMax(event.target.value)}
                    placeholder="Đến"
                    className="products-control input w-full"
                    aria-label="Giá tối đa"
                  />
                </div>
              </div>
              {availableTags.length > 0 && (
                <label className="block">
                  <span className="label">DỊP SỬ DỤNG</span>
                  <Select
                    value={tag}
                    onChange={(event) => setTag(event.target.value)}
                    className="products-control input mt-1 w-full"
                  >
                    <option value="">Tất cả nhu cầu</option>
                    {availableTags.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
              <Button
                variant="primary"
                type="button"
                onClick={() =>
                  document
                    .getElementById("rental-results")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
                className="products-filter-action w-full rounded-xl bg-[#FF5428] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#E8451D]"
              >
                ⌕ Xem kết quả
              </Button>
              <Button
                variant="secondary"
                type="button"
                onClick={resetFilters}
                className="products-filter-reset w-full rounded-xl border border-[#DCE8E9] px-4 py-2.5 text-sm text-[#45616B] transition hover:border-[#FF5428] hover:text-[#E8451D]"
              >
                ↺ Xóa bộ lọc
              </Button>
              <div className="rounded-xl bg-[#FFF7E9] p-3 text-xs leading-relaxed text-[#775A2D]">
                💡 Mẹo nhỏ
                <br />
                Chọn khu vực và mức giá để tìm món đồ gần bạn hơn.
              </div>
            </div>
          </aside>

          <section aria-label="Kết quả thuê" className="products-results">
            <Card className="products-results-summary mb-4 rounded-2xl border border-[#DCE8E9] bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#102832]">
                    {cat ? `${cat} cho thuê` : "Tất cả sản phẩm cho thuê"}
                  </h2>
                  <p className="text-sm text-[#70838A]">
                    Tìm thấy{" "}
                    <strong className="text-[#FF5428]">
                      {pageError ? filtered.length : total}
                    </strong>{" "}
                    sản phẩm phù hợp
                  </p>
                </div>
                <div className="products-results-toolbar flex items-center gap-2">
                  <label className="flex items-center gap-2 text-xs text-[#70838A]">
                    Sắp xếp
                    <Select
                      value={sortBy}
                      onChange={(event) => setSortBy(event.target.value)}
                      className="products-control input py-2"
                    >
                      <option value="rating">Phổ biến nhất</option>
                      <option value="price_asc">Giá tăng dần</option>
                      <option value="price_desc">Giá giảm dần</option>
                      <option value="newest">Mới nhất</option>
                    </Select>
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
                <div className="products-active-filters mt-4 flex flex-wrap items-center gap-2 border-t border-[#E6EEF1] pt-3">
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
            </Card>
            {!pageError && loadingPage && results.length === 0 ? (
              <Card className="rounded-2xl border border-[#DCE8E9] bg-white py-16 text-center text-sm text-[#70838A]">
                Đang tải sản phẩm…
              </Card>
            ) : (pageError ? filtered : results).length === 0 ? (
              <Card className="products-empty rounded-2xl border border-[#DCE8E9] bg-white py-16 text-center">
                <p className="mb-3 text-4xl">🔍</p>
                <p className="font-display text-xl text-[#102832]">
                  Không tìm thấy sản phẩm phù hợp
                </p>
                <p className="mt-1 text-sm text-[#70838A]">
                  Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm.
                </p>
                <Button
                  variant="primary"
                  type="button"
                  onClick={resetFilters}
                  className="products-empty-action mt-4 rounded-xl bg-[#FF5428] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Xóa bộ lọc
                </Button>
              </Card>
            ) : (
              <div
                className={
                  viewMode === "grid"
                    ? "products-grid grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
                    : "products-list grid gap-3"
                }
              >
                {(pageError ? filtered : results).map((item) => (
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
            {!pageError && results.length > 0 && (
              <div className="mt-6 flex flex-col items-center gap-2">
                <p className="text-xs text-[#70838A]">
                  Đang hiển thị {results.length} / {total} sản phẩm
                </p>
                {hasNext && (
                  <Button
                    type="button"

                    disabled={loadingPage}
                    onClick={() => fetchPage(pageIdx + 1, true)}
                    className="rounded-full border border-[#FF5428] bg-white px-6 py-2.5 text-sm font-semibold text-[#FF5428] hover:bg-[#FFF0E8] disabled:opacity-60"
                  >
                    {loadingPage ? "Đang tải…" : `Xem thêm ${Math.min(PAGE_SIZE, total - results.length)} sản phẩm`}
                  </Button>
                )}
              </div>
            )}
            {pageError && (
              <p className="mt-3 text-center text-xs text-[#70838A]">
                Không tải được theo trang ({pageError}), đang hiển thị danh sách dự phòng.
              </p>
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

// ═══════════════════════════════════════════════════════════════════════════════
// CÀI ĐẶT HỆ THỐNG (admin chỉnh ở trang Cài đặt) — đọc từ /api/settings/public
// Giá trị mặc định trùng với backend để trang vẫn hiển thị được khi chưa tải xong.
// ═══════════════════════════════════════════════════════════════════════════════
const DEFAULT_SETTINGS: Record<string, string> = {
  service_fee_rate: "0.05",
  min_rental_days: "1",
  payout_delay_days: "3",
  payment_timeout_minutes: "30",
  late_cancel_hours: "24",
  late_cancel_fee_pct: "50",
  no_show_fee_pct: "50",
}
/** Hằng số chính sách cọc ở backend (DepositService.OWNER_CLAIM_DAYS / RENTER_RESPOND_HOURS) */
const OWNER_CLAIM_DAYS = 3
const RENTER_RESPOND_HOURS = 48
let publicSettingsCache: Record<string, string> = { ...DEFAULT_SETTINGS }
let publicSettingsPromise: Promise<Record<string, string>> | null = null
function loadPublicSettings(force = false): Promise<Record<string, string>> {
  if (!publicSettingsPromise || force) {
    publicSettingsPromise = api.settings
      .public()
      .then((list) => {
        const next = { ...publicSettingsCache }
        list.forEach((s) => {
          if (s?.key && s.value != null) next[s.key] = String(s.value)
        })
        publicSettingsCache = next
        return next
      })
      .catch(() => {
        publicSettingsPromise = null // lần sau thử lại
        return publicSettingsCache
      })
  }
  return publicSettingsPromise
}
/** Luôn hỏi lại khi mở màn hình để admin đổi cài đặt là người dùng thấy ngay. */
function usePublicSettings(): Record<string, string> {
  const [settings, setSettings] = useState(publicSettingsCache)
  useEffect(() => {
    let alive = true
    void loadPublicSettings(true).then((s) => alive && setSettings(s))
    return () => {
      alive = false
    }
  }, [])
  return settings
}
function settingNum(s: Record<string, string>, key: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  const n = Number(s[key])
  if (Number.isFinite(n) && n >= min && n <= max) return n
  return Number(DEFAULT_SETTINGS[key] ?? 0)
}
const currentFeeRate = () => settingNum(publicSettingsCache, "service_fee_rate", 0, 1)
function useServiceFeeRate(): number {
  return settingNum(usePublicSettings(), "service_fee_rate", 0, 1)
}
const feePct = (rate: number) => `${Number((rate * 100).toFixed(2)).toLocaleString("vi-VN")}%`

function RentalCalendar({
  itemId,
  start,
  end,
  onSelect,
  cal,
  variantId,
  qty = 1,
}: {
  itemId: number
  start: string
  end: string
  onSelect: (s: string, e: string) => void
  /** Lịch số lượng (từ trang chi tiết). Không truyền → dùng danh sách ngày kín cũ. */
  cal?: ItemCalendar | null
  variantId?: number | null
  qty?: number
}) {
  // Ngày bị khóa: không đủ số cái cho số lượng đã chọn (hoặc ngày kín theo API cũ), dạng "YYYY-MM-DD"
  const [legacyBooked, setLegacyBooked] = useState<string[]>([])
  const [bookedError, setBookedError] = useState(false)
  useEffect(() => {
    if (cal !== undefined) return
    let alive = true
    setBookedError(false)
    api.items
      .bookedDates(itemId)
      .then((d) => alive && setLegacyBooked(d))
      .catch(() => alive && setBookedError(true))
    return () => {
      alive = false
    }
  }, [itemId, cal])
  const booked = useMemo(() => {
    if (cal === undefined) return legacyBooked
    const { capacity, map } = remainingMap(cal, variantId)
    if (capacity < qty) return ["*"] // không đủ số lượng ngày nào cả
    return [...map.entries()].filter(([, left]) => left < qty).map(([d]) => d)
  }, [cal, variantId, qty, legacyBooked])
  const minDays = Math.max(1, Math.round(settingNum(usePublicSettings(), "min_rental_days", 1, 365)))
  const [minDaysHint, setMinDaysHint] = useState(false)
  const [selecting, setSelecting] = useState<"start" | "end">("start")
  const [hov, setHov] = useState<string | null>(null)
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const year = visibleMonth.getFullYear()
  const month = visibleMonth.getMonth() + 1

  function isoDate(y: number, m: number, d: number) {
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
  }
  function isBooked(iso: string) {
    return booked[0] === "*" || booked.includes(iso)
  }
  function rangeHasBookedDay(from: string, to: string) {
    return booked[0] === "*" || booked.some((d) => d >= from && d <= to)
  }
  function isInRange(iso: string) {
    if (!start) return false
    const hi = end || hov || start
    const [lo, hiS] = [start, hi].sort()
    return iso > lo && iso < hiS
  }
  const now = new Date()
  const today = isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
  const calendarYears = Array.from(
    { length: 31 },
    (_, index) => now.getFullYear() - 15 + index,
  )

  function click(d: number) {
    const iso = isoDate(year, month, d)
    if (iso < today || isBooked(iso)) return
    setMinDaysHint(false)
    if (selecting === "start") {
      onSelect(iso, "")
      setSelecting("end")
    } else {
      if (iso < start) {
        onSelect(iso, "")
      } else if (rangeHasBookedDay(start, iso)) {
        return
      } else if (daysBetween(start, iso) < minDays) {
        // Bấm lại đúng ngày bắt đầu = thuê 1 ngày; chặn nếu admin đặt số ngày tối thiểu lớn hơn
        setMinDaysHint(true)
      } else {
        onSelect(start, iso)
        setSelecting("start")
      }
    }
  }
  /** Chọn nhanh N ngày tính từ ngày bắt đầu (hoặc hôm nay). */
  function quickPick(n: number) {
    const base = start || today
    const [y, m, d] = base.split("-").map(Number)
    const endDate = new Date(y, m - 1, d + n - 1)
    const endIso = isoDate(endDate.getFullYear(), endDate.getMonth() + 1, endDate.getDate())
    if (rangeHasBookedDay(base, endIso) || isBooked(base)) {
      setMinDaysHint(false)
      setQuickBlocked(n)
      return
    }
    setQuickBlocked(null)
    setMinDaysHint(false)
    onSelect(base, endIso)
    setSelecting("start")
  }
  const [quickBlocked, setQuickBlocked] = useState<number | null>(null)
  function prevMonth() {
    setVisibleMonth((current) =>
      new Date(current.getFullYear(), current.getMonth() - 1, 1),
    )
  }
  function nextMonth() {
    setVisibleMonth((current) =>
      new Date(current.getFullYear(), current.getMonth() + 1, 1),
    )
  }

  const daysInMonth = new Date(year, month, 0).getDate()
  const firstDow = new Date(year, month - 1, 1).getDay() // 0=Sun

  return (
    <div>
      <div className="flex justify-between items-center mb-3">
        <button
          type="button"
          onClick={prevMonth}
          aria-label="Tháng trước"
          className="w-8 h-8 rounded-lg hover:bg-[#F0F0F0] flex items-center justify-center text-[#4A4A4A] transition-colors"
        >
          ‹
        </button>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor={`calendar-month-${itemId}`}>
            Chọn tháng
          </label>
          <select
            id={`calendar-month-${itemId}`}
            aria-label="Chọn tháng"
            value={month}
            onChange={(event) =>
              setVisibleMonth(
                (current) =>
                  new Date(
                    current.getFullYear(),
                    Number(event.target.value) - 1,
                    1,
                  ),
              )
            }
            className="rounded-lg border border-[#E2E2E2] bg-white px-2 py-1 text-sm font-semibold text-[#1A1A1A]"
          >
            {MONTH_NAMES.map((monthName, index) => (
              <option key={monthName} value={index + 1}>
                {monthName}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor={`calendar-year-${itemId}`}>
            Chọn năm
          </label>
          <select
            id={`calendar-year-${itemId}`}
            aria-label="Chọn năm"
            value={year}
            onChange={(event) =>
              setVisibleMonth(
                (current) =>
                  new Date(
                    Number(event.target.value),
                    current.getMonth(),
                    1,
                  ),
              )
            }
            className="rounded-lg border border-[#E2E2E2] bg-white px-2 py-1 text-sm font-semibold text-[#1A1A1A]"
          >
            {calendarYears.map((calendarYear) => (
              <option key={calendarYear} value={calendarYear}>
                {calendarYear}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={nextMonth}
          aria-label="Tháng sau"
          className="w-8 h-8 rounded-lg hover:bg-[#F0F0F0] flex items-center justify-center text-[#4A4A4A] transition-colors"
        >
          ›
        </button>
      </div>
      <p className="text-xs font-mono text-[#FF5428] text-center mb-2">
        {selecting === "start"
          ? "→ Chọn ngày bắt đầu"
          : "→ Chọn ngày kết thúc (bấm lại ngày bắt đầu nếu thuê 1 ngày)"}
      </p>
      <div className="mb-3 flex flex-wrap justify-center gap-1.5">
        {[
          { n: 1, label: "1 ngày" },
          { n: 3, label: "3 ngày" },
          { n: 7, label: "1 tuần" },
          { n: 14, label: "2 tuần" },
          { n: 30, label: "1 tháng" },
        ]
          .filter((o) => o.n >= minDays)
          .map((o) => (
            <button
              key={o.n}
              type="button"
              onClick={() => quickPick(o.n)}
              className="rounded-full border border-[#F1E4DC] bg-white px-3 py-1 text-xs font-medium text-[#55525F] hover:border-[#FF5428] hover:text-[#FF5428]"
            >
              {o.label}
            </button>
          ))}
      </div>
      {(minDaysHint || quickBlocked || bookedError) && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs text-amber-700">
          {minDaysHint
            ? `Món này cần thuê tối thiểu ${minDays} ngày, vui lòng chọn ngày kết thúc xa hơn.`
            : quickBlocked
              ? `Trong ${quickBlocked} ngày tính từ ${toDisplay(start || today)} đã có ngày bị đặt, hãy chọn ngày bắt đầu khác.`
              : "Chưa tải được lịch đã đặt, ngày trống sẽ được kiểm tra lại khi bạn đặt thuê."}
        </p>
      )}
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
          const bk = isBooked(iso)
          const past = iso < today
          const rangeBlocked =
            selecting === "end" &&
            Boolean(start) &&
            iso > start &&
            rangeHasBookedDay(start, iso)
          const unavailable = bk || past || rangeBlocked
          const isStart = iso === start
          const isEnd = iso === end
          const inR = isInRange(iso)
          const isToday = iso === today
          return (
            <button
              key={d}
              type="button"
              onClick={() => click(d)}
              onMouseEnter={() => setHov(unavailable ? null : iso)}
              onMouseLeave={() => setHov(null)}
              disabled={unavailable}
              className={`h-9 flex items-center justify-center rounded-lg text-sm transition-all
                ${
                  bk || rangeBlocked
                    ? "bg-[#FF5428]/15 text-[#FF5428] line-through cursor-not-allowed opacity-60"
                    : past
                      ? "cursor-not-allowed text-[#B8B8B8]"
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
  ownerItems = [],
}: {
  item: Item
  reviews: Review[]
  user: User | null
  onBack: () => void
  onCheckout: (item: Item, start: string, end: string, pick?: RentPick) => void
  favorites: number[]
  onToggleFav: (id: number) => void
  onAuthClick: () => void
  onAddToCart: (item: Item, start: string, end: string, pick?: RentPick) => void
  onOpenShop: (ownerId: number) => void
  ownerItems?: Item[]
}) {
  // ---- Phân loại + số lượng ----
  const { cal } = useItemCalendar(item.id)
  const multi = isMulti(item)
  const [variantId, setVariantId] = useState<number | null>(() => (multi ? null : unitOf(item).variant?.id ?? null))
  const [qty, setQty] = useState(() => Math.max(1, item.minQuantity ?? 1))
  useEffect(() => {
    setVariantId(isMulti(item) ? null : unitOf(item).variant?.id ?? null)
    setQty(Math.max(1, item.minQuantity ?? 1))
  }, [item.id])
  const unit = unitOf(item, variantId)
  const needVariant = multi && variantId == null
  const exchangeLocked = !!cal?.exchangeLocked
  const pick: RentPick = { variantId: unit.variant?.id ?? null, qty }
  const [mainImg, setMainImg] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const [start, setStart] = useState("")
  const [end, setEnd] = useState("")
  const [aiChecked, setAiChecked] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiWarn, setAiWarn] = useState(false)
  const [msgOpen, setMsgOpen] = useState(false)
  const [msgSent, setMsgSent] = useState(false)
  const [msgError, setMsgError] = useState("")
  const [msg, setMsg] = useState("")
  const days = daysBetween(start, end)
  const feeRate = useServiceFeeRate()
  const rental = days * unit.price * qty
  const depositTotal = unit.deposit * qty
  const service = Math.round(rental * feeRate)
  const left = remainingInRange(cal ?? null, pick.variantId, start, end)
  const notEnough = left != null && left < qty
  const itemReviews = reviews.filter((r) => r.itemId === item.id)
  const availabilityLabel = {
    available: "Còn hàng",
    almost_full: "Sắp hết chỗ",
    unavailable: "Hết hàng",
  }[item.availability]

  // Kiểm tra lịch thật với máy chủ (có thể vừa có người đặt trong lúc bạn đang xem)
  function checkAI() {
    if (!start || !end) return
    setAiLoading(true)
    setAiChecked(false)
    api.items
      .bookedDates(item.id)
      .then((dates) => setAiWarn(dates.some((d) => d >= start && d <= end) || notEnough))
      .catch(() => setAiWarn(false))
      .finally(() => {
        setAiChecked(true)
        setAiLoading(false)
      })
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
                    aria-pressed={mainImg === i}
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
              <button
                aria-label="Đóng ảnh"
                className="absolute top-4 right-4 text-white text-2xl w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
              >
                ✕
              </button>
              <button
                aria-label="Ảnh trước"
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
                aria-label="Ảnh tiếp theo"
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
                    aria-label={`Xem ảnh ${i + 1}`}
                    aria-pressed={i === mainImg}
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
                  {(() => {
                    const mine = ownerItems.filter((i) => i.ownerId === item.ownerId)
                    const listed = mine.filter((i) => i.status === "active").length || 1
                    const reviewTotal = mine.reduce((sum, i) => sum + (i.reviewCount || 0), 0)
                    const avg =
                      reviewTotal > 0
                        ? mine.reduce((sum, i) => sum + (i.rating || 0) * (i.reviewCount || 0), 0) / reviewTotal
                        : 0
                    return `${listed} sản phẩm đang cho thuê · ${
                      reviewTotal > 0
                        ? `★ ${avg.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} (${reviewTotal} đánh giá)`
                        : "Chưa có đánh giá"
                    }`
                  })()}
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
                <p className="label mb-1">GIÁ / NGÀY{needVariant ? " (TỪ)" : ""}</p>
                <p className="font-mono text-[#FF5428] font-bold text-xl">
                  {fmt(unit.price)}
                </p>
              </div>
              <div>
                <p className="label mb-1">ĐẶT CỌC</p>
                <p className="font-mono text-[#1A1A1A] font-bold text-xl">
                  {fmt(unit.deposit)}
                </p>
              </div>
              {(multi || (item.totalQuantity ?? 1) > 1) && (
                <div className="col-span-2">
                  <p className="label mb-1">SỐ LƯỢNG</p>
                  <p className="text-sm text-[#4A4A4A]">
                    {multi
                      ? (item.variants ?? []).filter((v) => !v.hidden).map((v) => `${v.name}: ${v.quantity} cái`).join(" · ")
                      : `${item.totalQuantity} cái`}
                    {(item.minQuantity ?? 1) > 1 && ` · thuê tối thiểu ${item.minQuantity}`}
                  </p>
                </div>
              )}
              <div className="col-span-2">
                <p className="label mb-1">GIAO NHẬN</p>
                <p className="text-sm text-[#4A4A4A]">🚚 {deliverySummary(item)}</p>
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
                Lịch trống thực tế
              </span>
            </div>
            <RentalCalendar
              itemId={item.id}
              start={start}
              end={end}
              cal={cal}
              variantId={pick.variantId}
              qty={qty}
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
                  {aiLoading ? <Spinner sm /> : "✓"} Kiểm tra lại lịch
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
                      ⚠️ Vừa có người đặt trùng ngày
                    </p>
                    <p className="text-amber-700 text-xs">
                      Một số ngày trong khoảng bạn chọn đã được đặt. Vui lòng tải lại
                      trang và chọn khoảng ngày khác.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-emerald-800 mb-1">
                      ✓ Các ngày này đang trống
                    </p>
                    <p className="text-emerald-700 text-xs">
                      Đã kiểm tra với hệ thống: chưa ai đặt khoảng ngày này.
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
                <strong>{fmt(unit.price)}</strong>
                <span>/ ngày{(item.totalQuantity ?? 1) > 1 || multi ? " / cái" : ""}</span>
              </div>
              <p className="detail-deposit-note">
                Đặt cọc hoàn trả: {fmt(unit.deposit)}
                {(item.totalQuantity ?? 1) > 1 || multi ? " / cái" : ""}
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
            {exchangeLocked && (
              <div role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800">
                <b>Món này đang trong một giao dịch trao đổi</b>, tạm thời chưa cho thuê. Bạn quay lại sau khi giao dịch kết thúc nhé.
              </div>
            )}
            <VariantPicker
              item={item}
              variantId={variantId}
              qty={qty}
              remaining={left}
              onChange={(v, q) => {
                setVariantId(v)
                setQty(q)
                setAiChecked(false)
              }}
            />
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
              <span>{fmt(rental + depositTotal + service)}</span>
            </div>
            <p className="detail-total-note">
              {start && end
                ? `${days} ngày × ${fmt(unit.price)}${qty > 1 ? ` × ${qty} cái` : ""} + đặt cọc + phí dịch vụ`
                : "Chọn ngày thuê để xem chi phí"}
            </p>
            <div className="border-t border-[#EBEBEB] pt-4 space-y-2 text-sm mb-4">
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">
                  {fmt(unit.price)} × {days} ngày{qty > 1 ? ` × ${qty}` : ""}
                </span>
                <span className="font-mono">{fmt(rental)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Đặt cọc (hoàn trả){qty > 1 ? ` × ${qty}` : ""}</span>
                <span className="font-mono">{fmt(depositTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4A4A4A]">Phí dịch vụ ({feePct(feeRate)})</span>
                <span className="font-mono">{fmt(service)}</span>
              </div>
              <div className="flex justify-between font-semibold border-t border-[#EBEBEB] pt-2">
                <span>Tổng</span>
                <span className="font-mono text-[#FF5428]">
                  {fmt(rental + depositTotal + service)}
                </span>
              </div>
            </div>
            <button
              onClick={() => {
                if (!user) {
                  onAuthClick()
                  return
                }
                if (start && end && !needVariant && !notEnough && !exchangeLocked) onCheckout(item, start, end, pick)
              }}
              disabled={!start || !end || needVariant || notEnough || exchangeLocked}
              className="btn-primary w-full disabled:opacity-40"
            >
              {!user
                ? "Đăng nhập để đặt thuê"
                : exchangeLocked
                  ? "Đang trong giao dịch trao đổi"
                  : needVariant
                  ? `Chọn ${(item.variantLabel || "phân loại").toLowerCase()}`
                  : !start || !end
                    ? "Chọn ngày trên lịch"
                    : notEnough
                      ? `Chỉ còn ${left} cái trong ngày này`
                      : "Thuê ngay →"}
            </button>
            <button
              onClick={() => {
                if (!user) {
                  onAuthClick()
                  return
                }
                if (start && end && !needVariant && !notEnough && !exchangeLocked) onAddToCart(item, start, end, pick)
              }}
              disabled={!start || !end || needVariant || notEnough || exchangeLocked}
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
          {msgError && <p role="alert" className="-mt-2 mb-3 text-sm text-red-600">{msgError}</p>}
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
                  setMsgError(e?.message || "Không gửi được tin nhắn")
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
// Phuong thuc "Chuyen khoan ngan hang" -> thanh toan that qua QR SePay (cho tien ve).
// Cac phuong thuc con lai van la gia lap (coi nhu thanh toan thanh cong).
const QR_PAYMENT_METHOD = "bank"

// ─── Giao nhận: chủ đồ tự đặt phí giao, người thuê chọn tự lấy hoặc giao tận nơi ───
// Server (RentalService) tính lại phí y hệt, số ở đây chỉ để hiển thị.
type DeliveryOptions = {
  deliveryEnabled?: boolean
  deliveryFee?: number
  freeSameDistrict?: boolean
  freeDeliveryMin?: number | null
}
type DeliveryForm = {
  deliveryEnabled: boolean
  deliveryFee: string
  freeSameDistrict: boolean
  freeDeliveryMin: string
}
/** Giao & nhận lại tận nơi = 2 chiều */
const DELIVERY_LEGS = 2
const deliveryOf = (item: Item) => item as Item & DeliveryOptions

function normDistrict(s?: string | null): string {
  if (!s) return ""
  let n = s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
  // Bỏ tiền tố quận/huyện… (phải có dấu chấm, khoảng trắng hoặc số phía sau), rồi "q1"/"q.1" -> "1"
  n = n.replace(/^(quan|huyen|thi xa|thanh pho|tp)(\.|\s+|(?=\d))\s*/, "")
  n = n.replace(/^q\.?\s*(?=\d)/, "")
  return n.replace(/[^a-z0-9]/g, "")
}

function calcDeliveryFee(
  item: Item,
  rentalFee: number,
  district: string,
): { fee: number; freeReason: string | null } {
  const d = deliveryOf(item)
  const perLeg = d.deliveryFee ?? 0
  if (perLeg <= 0) return { fee: 0, freeReason: null }
  const home = normDistrict(item.district)
  if (d.freeSameDistrict && home && home === normDistrict(district))
    return { fee: 0, freeReason: "cùng quận" }
  if (d.freeDeliveryMin && d.freeDeliveryMin > 0 && rentalFee >= d.freeDeliveryMin)
    return { fee: 0, freeReason: `tiền thuê từ ${fmt(d.freeDeliveryMin)}` }
  return { fee: perLeg * DELIVERY_LEGS, freeReason: null }
}

function deliveryFormFrom(item?: Item): DeliveryForm {
  const d = item ? deliveryOf(item) : ({} as DeliveryOptions)
  return {
    deliveryEnabled: !!d.deliveryEnabled,
    deliveryFee: d.deliveryFee ? String(d.deliveryFee) : "",
    freeSameDistrict: !!d.freeSameDistrict,
    freeDeliveryMin: d.freeDeliveryMin ? String(d.freeDeliveryMin) : "",
  }
}

function deliveryPayload(f: DeliveryForm): DeliveryOptions {
  return {
    deliveryEnabled: f.deliveryEnabled,
    deliveryFee: f.deliveryEnabled ? Math.max(0, Number(f.deliveryFee) || 0) : 0,
    freeSameDistrict: f.deliveryEnabled && f.freeSameDistrict,
    freeDeliveryMin: f.deliveryEnabled ? Math.max(0, Number(f.freeDeliveryMin) || 0) : 0,
  }
}

/** Mô tả ngắn cấu hình giao nhận của một món (dùng ở trang chi tiết). */
function deliverySummary(item: Item): string {
  const d = deliveryOf(item)
  if (!d.deliveryEnabled) return "Chỉ tự đến lấy"
  const parts = [
    (d.deliveryFee ?? 0) > 0
      ? `Giao tận nơi ${fmt(d.deliveryFee ?? 0)}/chiều`
      : "Giao tận nơi miễn phí",
  ]
  if ((d.deliveryFee ?? 0) > 0 && d.freeSameDistrict) parts.push("miễn phí cùng quận")
  if ((d.deliveryFee ?? 0) > 0 && d.freeDeliveryMin)
    parts.push(`miễn phí khi tiền thuê từ ${fmt(d.freeDeliveryMin)}`)
  return parts.join(" · ")
}

function DeliverySettings({
  value,
  onChange,
}: {
  value: DeliveryForm
  onChange: (v: DeliveryForm) => void
}) {
  const set = (patch: Partial<DeliveryForm>) => onChange({ ...value, ...patch })
  return (
    <div className="sm:col-span-2 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] p-4 space-y-3">
      <p className="text-xs font-mono text-[#737373]">GIAO NHẬN</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {[
          { on: false, title: "Chỉ cho tự đến lấy", sub: "Người thuê tự đến lấy và tự mang trả" },
          { on: true, title: "Cho giao tận nơi", sub: "Bạn giao đồ và đến nhận lại, thu phí giao" },
        ].map((o) => (
          <button
            key={String(o.on)}
            type="button"
            onClick={() => set({ deliveryEnabled: o.on })}
            className={`rounded-xl border px-3 py-2.5 text-left text-sm ${
              value.deliveryEnabled === o.on
                ? "border-[#FF5428] bg-[#FFF7F4]"
                : "border-[#E2E2E2] bg-white"
            }`}
          >
            <span className="block font-semibold text-[#1A1A1A]">{o.title}</span>
            <span className="block text-xs text-[#737373]">{o.sub}</span>
          </button>
        ))}
      </div>
      {value.deliveryEnabled && (
        <>
          <Field
            label="PHÍ GIAO MỖI CHIỀU (₫), để 0 nếu giao miễn phí"
            value={value.deliveryFee}
            onChange={(v) => set({ deliveryFee: v })}
            type="number"
            placeholder="30000"
          />
          <p className="text-xs text-[#737373]">
            Người thuê chọn giao tận nơi sẽ trả {DELIVERY_LEGS} chiều (giao đến và nhận lại):{" "}
            <b>{fmt((Number(value.deliveryFee) || 0) * DELIVERY_LEGS)}</b>. Phí giao được
            giải ngân cho bạn cùng tiền thuê, nền tảng không thu phí dịch vụ trên khoản này.
          </p>
          <label className="flex items-center gap-2 text-sm text-[#4A4A4A]">
            <input
              type="checkbox"
              checked={value.freeSameDistrict}
              onChange={(e) => set({ freeSameDistrict: e.target.checked })}
              className="h-4 w-4 accent-[#FF5428]"
            />
            Miễn phí giao khi người thuê ở cùng quận/huyện với món đồ
          </label>
          <Field
            label="MIỄN PHÍ GIAO KHI TIỀN THUÊ TỪ (₫), để trống nếu không áp dụng"
            value={value.freeDeliveryMin}
            onChange={(v) => set({ freeDeliveryMin: v })}
            type="number"
            placeholder="1000000"
          />
        </>
      )}
    </div>
  )
}

/** Một món trong đơn thanh toán (từ trang chi tiết: 1 món; từ giỏ hàng: nhiều món) */
export interface CheckoutLine {
  item: Item
  start: string
  end: string
  pick?: RentPick
  cartItemId?: number
}

function CheckoutScreen({
  lines,
  user,
  onConfirm,
  onBack,
}: {
  lines: CheckoutLine[]
  user: User
  /** Nhận tất cả đơn vừa tạo (nhiều món = nhiều đơn, chung một lần thanh toán) */
  onConfirm: (r: Rental[]) => void
  onBack: () => void
}) {
  const { item, start, end } = lines[0]
  const multi = lines.length > 1
  const [payMethod, setPayMethod] = useState("momo")
  const [submitError, setSubmitError] = useState("")
  // Chờ quét QR: id = mã đơn (1 món) hoặc mã nhóm G-... (nhiều món)
  const [qrPay, setQrPay] = useState<{ id: string; rentals: Rental[] } | null>(null)
  const [agree, setAgree] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [eventType, setEventType] = useState("")
  const [recipientName, setRecipientName] = useState(user.name ?? "")
  const [recipientPhone, setRecipientPhone] = useState(user.phone ?? "")
  const phoneValid = /^(0|\+84)\d{9}$/.test(
    (recipientPhone ?? "").replace(/[\s.-]/g, ""),
  )
  const [address, setAddress] = useState("")
  const [note, setNote] = useState("")
  const deliverable = lines.filter((l) => !!deliveryOf(l.item).deliveryEnabled).length
  const canDeliver = deliverable > 0
  const [deliveryMethod, setDeliveryMethod] = useState<"pickup" | "delivery">(
    canDeliver ? "delivery" : "pickup",
  )
  const [recipientDistrict, setRecipientDistrict] = useState("")
  const isDelivery = canDeliver && deliveryMethod === "delivery"
  const feeRate = useServiceFeeRate()
  // Tính từng món như máy chủ (phí dịch vụ làm tròn theo từng đơn), rồi cộng lại
  const calc = lines.map((l) => {
    const unit = unitOf(l.item, l.pick?.variantId)
    const qty = Math.max(1, l.pick?.qty ?? l.item.minQuantity ?? 1)
    const days = daysBetween(l.start, l.end)
    const rentalFee = days * unit.price * qty
    const del = isDelivery && !!deliveryOf(l.item).deliveryEnabled
    const { fee, freeReason } = del ? calcDeliveryFee(l.item, rentalFee, recipientDistrict) : { fee: 0, freeReason: null }
    return {
      ...l,
      unit,
      qty,
      days,
      rentalFee,
      deposit: unit.deposit * qty,
      serviceFee: Math.round(rentalFee * feeRate),
      del,
      deliveryFee: fee,
      freeReason,
      label: variantText(unit.name, qty, l.item.variantLabel),
    }
  })
  const { unit, qty, days, label: pickLabel } = calc[0]
  const sum = (f: (c: (typeof calc)[number]) => number) => calc.reduce((s, c) => s + f(c), 0)
  const rentalFee = sum((c) => c.rentalFee)
  const depositTotal = sum((c) => c.deposit)
  const serviceFee = sum((c) => c.serviceFee)
  const deliveryFee = sum((c) => c.deliveryFee)
  const freeReason = multi ? null : calc[0].freeReason
  const total = rentalFee + depositTotal + serviceFee + deliveryFee
  const addressOk = !isDelivery || (!!address.trim() && !!recipientDistrict.trim())
  const pickupPlace = multi
    ? "địa chỉ của từng chủ đồ"
    : [item.district, item.city].filter(Boolean).join(", ") || "địa chỉ của chủ đồ"

  async function handleConfirm() {
    if (
      !agree ||
      !recipientName.trim() ||
      !phoneValid ||
      !addressOk
    )
      return
    setLoading(true)
    try {
      if (multi) {
        const res = await api.rentals.batch({
          lines: calc.map((c) => ({
            itemId: c.item.id,
            variantId: c.unit.variant?.id ?? null,
            quantity: c.qty,
            startDate: c.start,
            endDate: c.end,
          })),
          paymentMethod: payMethod,
          eventType: eventType || "Không xác định",
          recipientName: recipientName.trim(),
          recipientPhone: recipientPhone.replace(/[\s.-]/g, ""),
          recipientAddress: isDelivery ? address.trim() : "",
          deliveryMethod: isDelivery ? "delivery" : "pickup",
          recipientDistrict: isDelivery ? recipientDistrict.trim() : undefined,
        })
        if (payMethod === QR_PAYMENT_METHOD) setQrPay({ id: res.groupId, rentals: res.rentals })
        else onConfirm(res.rentals)
        return
      }
      const rental = await api.rentals.create({
        itemId: item.id,
        variantId: unit.variant?.id ?? null,
        quantity: qty,
        startDate: start,
        endDate: end,
        paymentMethod: payMethod,
        eventType: eventType || "Không xác định",
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.replace(/[\s.-]/g, ""),
        recipientAddress: isDelivery ? address.trim() : "",
        note: note.trim(),
        deliveryMethod: isDelivery ? "delivery" : "pickup",
        recipientDistrict: isDelivery ? recipientDistrict.trim() : undefined,
      } as Parameters<typeof api.rentals.create>[0])
      if (payMethod === QR_PAYMENT_METHOD) {
        // Don da tao (cho thanh toan) -> hien QR, chi chuyen trang khi tien ve
        setQrPay({ id: rental.id, rentals: [rental] })
      } else {
        onConfirm([rental])
      }
    } catch (err: any) {
      setSubmitError(err?.message || "Không tạo được đơn, vui lòng thử lại")
    } finally {
      setLoading(false)
    }
  }

  if (qrPay) {
    return (
      <div className="checkout-screen min-h-screen bg-[linear-gradient(125deg,#f1f8fd_0%,#f8fbff_58%,#f0f7fc_100%)] px-4 py-10">
        <h1 className="mb-2 text-center font-display text-2xl font-bold text-[#0b1830]">
          {qrPay.rentals.length > 1 ? `Thanh toán ${qrPay.rentals.length} đơn (nhóm ${qrPay.id})` : `Thanh toán đơn ${qrPay.id}`}
        </h1>
        {qrPay.rentals.length > 1 && (
          <p className="mb-6 text-center text-sm text-[#60718b]">
            Một lần chuyển khoản cho cả {qrPay.rentals.length} đơn: {qrPay.rentals.map((r) => r.id).join(", ")}
          </p>
        )}
        <SepayQrPayment
          rentalId={qrPay.id}
          onPaid={() => onConfirm(qrPay.rentals)}
          onCancel={() => setQrPay(null)}
        />
      </div>
    )
  }

  return (
    <div className="checkout-screen min-h-screen bg-[radial-gradient(ellipse_at_68%_5%,rgba(255,255,255,0.96),transparent_43%),linear-gradient(125deg,#f1f8fd_0%,#f8fbff_58%,#f0f7fc_100%)]">
      <div className="checkout-shell mx-auto max-w-7xl px-4 py-7 sm:px-7 lg:px-8 lg:py-9">
        <Button
          variant="ghost"
          onClick={onBack}
          className="checkout-back mb-5 inline-flex items-center gap-2 text-sm font-medium text-[#60718b] transition-colors hover:text-[#ff5428]"
        >
          ← Quay lại
        </Button>
        <div className="checkout-header mb-7">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#0b1830] sm:text-4xl">
            Thanh toán và xác nhận
          </h1>
          <p className="mt-1 text-sm text-[#718098] sm:text-base">
            Hoàn tất thông tin để nhận đồ và bắt đầu trải nghiệm ngay!
          </p>
        </div>

        <div className="checkout-layout grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.9fr)] xl:gap-8">
          <div className="checkout-sections space-y-4">
            <div className="checkout-stepper relative grid grid-cols-3 items-start px-2 pb-1 text-center">
              {([
                ["1", "Thông tin nhận đồ", true],
                ["2", "Thanh toán", false],
                ["3", "Xác nhận", false],
              ] as const).map(([step, label, active]) => (
                <div key={step} className="relative flex flex-col items-center">
                  <span
                    className={`relative z-10 grid h-8 w-8 place-items-center rounded-full text-sm font-semibold ${
                      active
                        ? "bg-[#ff5428] text-white shadow-[0_4px_10px_rgba(255,84,40,0.25)]"
                        : "bg-[#e2eaf3] text-[#64758e]"
                    }`}
                  >
                    {step}
                  </span>
                  <span
                    className={`mt-2 text-xs font-medium sm:text-sm ${
                      active ? "text-[#f04c27]" : "text-[#718098]"
                    }`}
                  >
                    {label}
                  </span>
                </div>
              ))}
              <div className="pointer-events-none absolute left-[17%] right-[17%] top-4 z-0 hidden h-px bg-[#dce5ef] sm:block" />
            </div>

            <section className="checkout-card rounded-2xl border border-white bg-white/95 p-4 shadow-[0_6px_20px_rgba(29,57,79,0.055)] sm:p-6">
              <h2 className="mb-4 font-display text-xl font-semibold text-[#101b34]">
                1. Thông tin nhận đồ
              </h2>
              <div className="mb-4 grid gap-2 sm:grid-cols-2">
                {(
                  [
                    {
                      key: "pickup",
                      title: "Tự đến lấy & tự mang trả",
                      sub: `Miễn phí · tại ${pickupPlace}`,
                      disabled: false,
                    },
                    {
                      key: "delivery",
                      title: "Giao & nhận lại tận nơi",
                      sub: !canDeliver
                        ? multi ? "Chưa món nào nhận giao tận nơi" : "Chủ đồ chưa nhận giao tận nơi"
                        : multi
                          ? deliverable === lines.length
                            ? "Tất cả các món đều giao tận nơi"
                            : `${deliverable}/${lines.length} món giao tận nơi, còn lại tự đến lấy`
                          : deliverySummary(item),
                      disabled: !canDeliver,
                    },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    disabled={o.disabled}
                    aria-pressed={deliveryMethod === o.key}
                    onClick={() => setDeliveryMethod(o.key)}
                    className={`rounded-xl border px-3.5 py-3 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      (o.key === "delivery" ? isDelivery : !isDelivery)
                        ? "border-[#ff8c70] bg-[#fff7f4]"
                        : "border-[#dce5ef] bg-white"
                    }`}
                  >
                    <span className="block font-semibold text-[#14233e]">{o.title}</span>
                    <span className="mt-0.5 block text-xs text-[#718098]">{o.sub}</span>
                  </button>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-medium text-[#60718b]">
                    Họ và tên người nhận <span className="text-[#ff5428]">*</span>
                  </span>
                  <Input
                    type="text"
                    autoComplete="name"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Nhập họ và tên người nhận"
                    className="checkout-control h-12 w-full rounded-xl border border-[#dce5ef] bg-white px-4 text-sm text-[#14233e] outline-none transition placeholder:text-[#91a0b5] focus:border-[#ff8c70] focus:ring-4 focus:ring-[#ff5428]/10"
                  />
                </label>
                {isDelivery && (
                  <>
                    <label className="sm:col-span-2">
                      <span className="mb-1.5 block text-xs font-medium text-[#60718b]">
                        Địa chỉ nhận đồ <span className="text-[#ff5428]">*</span>
                      </span>
                      <Textarea
                        autoComplete="street-address"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        rows={2}
                        placeholder="Số nhà, đường, phường/xã"
                        className="checkout-control w-full resize-y rounded-xl border border-[#dce5ef] bg-white px-4 py-3 text-sm text-[#14233e] outline-none transition placeholder:text-[#91a0b5] focus:border-[#ff8c70] focus:ring-4 focus:ring-[#ff5428]/10"
                      />
                    </label>
                    <label className="sm:col-span-2">
                      <span className="mb-1.5 block text-xs font-medium text-[#60718b]">
                        Quận/huyện nhận đồ <span className="text-[#ff5428]">*</span>
                        {item.city ? ` (${item.city})` : ""}
                      </span>
                      <Input
                        type="text"
                        required
                        value={recipientDistrict}
                        onChange={(e) => setRecipientDistrict(e.target.value)}
                        placeholder={item.district ? `Ví dụ: ${item.district}` : "Ví dụ: Hà Đông"}
                        className="checkout-control h-12 w-full rounded-xl border border-[#dce5ef] bg-white px-4 text-sm text-[#14233e] outline-none transition placeholder:text-[#91a0b5] focus:border-[#ff8c70] focus:ring-4 focus:ring-[#ff5428]/10"
                      />
                    </label>
                  </>
                )}
                <label className="sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-medium text-[#60718b]">
                    Số điện thoại <span className="text-[#ff5428]">*</span>
                  </span>
                  <Input
                    type="tel"
                    autoComplete="tel"
                    required
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    placeholder="Số điện thoại liên hệ khi giao nhận"
                    className="checkout-control h-12 w-full rounded-xl border border-[#dce5ef] bg-white px-4 text-sm text-[#14233e] outline-none transition placeholder:text-[#91a0b5] focus:border-[#ff8c70] focus:ring-4 focus:ring-[#ff5428]/10"
                  />
                  {recipientPhone.trim() && !phoneValid && (
                    <span className="mt-1 block text-xs text-red-500">
                      Số điện thoại chưa hợp lệ (ví dụ 0901234567)
                    </span>
                  )}
                </label>
              </div>
              <div className="mt-4 flex gap-2 rounded-xl bg-[#edf6ff] px-3.5 py-3 text-xs leading-relaxed text-[#3472c5]">
                <span aria-hidden="true">ⓘ</span>
                <span>
                  Vui lòng cung cấp thông tin chính xác để chủ đồ dễ dàng giao đồ
                  đúng hẹn.
                </span>
              </div>
            </section>

            <section className="checkout-card rounded-2xl border border-white bg-white/95 p-4 shadow-[0_6px_20px_rgba(29,57,79,0.055)] sm:p-6">
              <h2 className="mb-4 font-display text-xl font-semibold text-[#101b34]">
                2. Thời gian thuê
              </h2>
              {multi ? (
                <ul className="divide-y divide-[#eef2f6] rounded-xl border border-[#e4ebf3] bg-white">
                  {calc.map((c, i) => (
                    <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm">
                      <span className="min-w-0 truncate font-medium text-[#14233e]">{c.item.title}</span>
                      <span className="text-[#60718b]">
                        {toDisplay(c.start)} – {toDisplay(c.end)} · {c.days} ngày
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#e4ebf3] bg-white p-3">
                  <p className="mb-1 text-xs text-[#718098]">Ngày bắt đầu</p>
                  <p className="font-semibold text-[#14233e]">
                    {toDisplay(start)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#e4ebf3] bg-white p-3">
                  <p className="mb-1 text-xs text-[#718098]">Ngày kết thúc</p>
                  <p className="font-semibold text-[#14233e]">
                    {toDisplay(end)}
                  </p>
                </div>
                <div className="col-span-2 rounded-xl bg-[#f2f6fa] p-3 sm:col-span-1">
                  <p className="mb-1 text-xs text-[#718098]">Số ngày thuê</p>
                  <p className="font-semibold text-[#14233e]">{days} ngày</p>
                </div>
              </div>
              )}
            </section>

            <section className="checkout-card rounded-2xl border border-white bg-white/95 p-4 shadow-[0_6px_20px_rgba(29,57,79,0.055)] sm:p-6">
              <label className="mb-2 block text-xs font-medium text-[#60718b]">
                Loại sự kiện <span className="font-normal">(tùy chọn)</span>
              </label>
              <Select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="checkout-control input w-full"
              >
                <option value="">-- Chọn sự kiện --</option>
                {EVENT_TYPES.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </Select>
              <label className="mb-2 mt-4 block text-xs font-medium text-[#60718b]">
                Ghi chú giao nhận <span className="font-normal">(tùy chọn)</span>
              </label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="Thời gian nhận đồ hoặc lưu ý cho chủ đồ"
                className="checkout-control w-full resize-y rounded-xl border border-[#dce5ef] bg-white px-4 py-3 text-sm text-[#14233e] outline-none transition placeholder:text-[#91a0b5] focus:border-[#ff8c70] focus:ring-4 focus:ring-[#ff5428]/10"
              />
            </section>

            <section className="checkout-card rounded-2xl border border-white bg-white/95 p-4 shadow-[0_6px_20px_rgba(29,57,79,0.055)] sm:p-6">
              <h2 className="font-display text-xl font-semibold text-[#101b34]">
                3. Phương thức thanh toán
              </h2>
              <p className="mb-4 mt-1 text-sm text-[#718098]">
                Chọn hình thức thanh toán phù hợp với bạn
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {PAYMENT_METHODS.filter((pm) => pm.id !== "vnpay").map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    aria-pressed={payMethod === pm.id}
                    onClick={() => setPayMethod(pm.id)}
                    className={`flex min-h-[68px] items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all ${
                      payMethod === pm.id
                        ? "border-[#ff5428] bg-[#fff7f4] text-[#f04c27] shadow-[0_3px_10px_rgba(255,84,40,0.08)]"
                        : "border-[#e0e8f1] bg-white text-[#14233e] hover:border-[#ffb19e]"
                    }`}
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f0f5fb] text-xl">
                      {pm.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight">
                        {pm.label}
                      </span>
                      <span className="mt-1 block text-[11px] text-[#718098]">
                        {pm.id === "momo"
                          ? "Thanh toán nhanh, an toàn"
                          : pm.id === "atm"
                            ? "Hỗ trợ tất cả ngân hàng"
                            : pm.id === "intl"
                              ? "Visa / Mastercard"
                              : pm.id === "zalopay"
                                ? "Thanh toán bằng ZaloPay"
                                : pm.id === QR_PAYMENT_METHOD
                                  ? "Quét QR · xác nhận tự động"
                                  : "Chuyển khoản trực tiếp"}
                      </span>
                    </span>
                    {payMethod === pm.id && (
                      <span className="ml-auto grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#ff5428] text-xs text-white">
                        ✓
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex gap-3 rounded-xl border border-[#b8d7ff] bg-[#edf6ff] p-3.5 text-[#3472c5]">
                <span aria-hidden="true" className="text-lg">🔒</span>
                <div>
                  <p className="text-sm font-semibold">
                    Thanh toán qua Escrow — an toàn cho cả hai bên
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">
                    Tiền được giữ tạm thời bởi nền tảng và chỉ giải ngân cho chủ
                    sau khi bạn xác nhận đã nhận đồ. Tiền cọc được hoàn lại sau
                    khi trả đồ nguyên vẹn.
                  </p>
                </div>
              </div>
            </section>
          </div>

          <aside className="ui-card checkout-summary rounded-2xl border border-white bg-white/95 p-4 shadow-[0_8px_26px_rgba(29,57,79,0.07)] sm:p-6 lg:sticky lg:top-24">
            <h2 className="mb-4 font-display text-xl font-semibold text-[#101b34]">
              {multi ? `Thông tin ${lines.length} món thuê` : "Thông tin đơn thuê"}
            </h2>
            {multi ? (
              <div className="mb-4 max-h-[360px] space-y-2.5 overflow-y-auto pr-1">
                {calc.map((c, i) => (
                  <div key={i} className="flex gap-3 rounded-xl border border-[#eef2f6] p-2.5">
                    <img
                      src={imgUrl(c.item.images[0] ?? "")}
                      alt={c.item.title}
                      className="h-14 w-14 shrink-0 rounded-lg bg-[#edf2f6] object-cover"
                    />
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="truncate text-sm font-semibold text-[#101b34]">{c.item.title}</p>
                      <p className="text-[#718098]">
                        {c.item.ownerName} · {toDisplay(c.start)} – {toDisplay(c.end)}
                        {c.label ? ` · ${c.label}` : ""}
                      </p>
                      <p className="text-[#718098]">
                        {c.del ? "Giao tận nơi" : "Tự đến lấy"} · thuê {fmt(c.rentalFee)} · cọc {fmt(c.deposit)}
                      </p>
                    </div>
                  </div>
                ))}
                <p className="text-[11px] leading-relaxed text-[#718098]">
                  Mỗi món là một đơn riêng với chủ đồ của nó (hủy, hoàn cọc tính theo từng đơn). Bạn chỉ thanh toán một lần.
                </p>
              </div>
            ) : (
            <>
            <div className="flex gap-3">
              <img
                src={imgUrl(item.images[0] ?? "")}
                alt={item.title}
                className="h-20 w-20 shrink-0 rounded-xl bg-[#edf2f6] object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[#718098]">{item.category}</p>
                <h3 className="mt-1 truncate font-display text-lg font-semibold text-[#101b34]">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-[#718098]">
                  📍 {item.city} · Chủ: {item.ownerName}
                </p>
              </div>
            </div>

            <div className="my-4 space-y-3 rounded-xl bg-[#f2f6fa] p-3.5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-[#718098]">Thời gian thuê</span>
                <span className="text-right font-medium text-[#14233e]">
                  {toDisplay(start)} – {toDisplay(end)} · {days} ngày
                </span>
              </div>
              {pickLabel && (
                <div className="flex justify-between gap-3">
                  <span className="text-[#718098]">Phân loại</span>
                  <span className="text-right font-semibold text-[#14233e]">{pickLabel}</span>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-[#718098]">Nhận tại</span>
                <span className="text-right font-medium text-[#14233e]">
                  {item.city}
                </span>
              </div>
            </div>
            </>
            )}

            <div className="border-t border-[#e8edf3] pt-4">
              <h3 className="mb-3 font-semibold text-[#101b34]">
                Chi tiết chi phí
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-[#718098]">
                    {multi ? `Tiền thuê ${lines.length} món` : `${fmt(unit.price)} × ${days} ngày${qty > 1 ? ` × ${qty} cái` : ""}`}
                  </span>
                  <span className="font-mono text-[#14233e]">
                    {fmt(rentalFee)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#718098]">Đặt cọc (sẽ hoàn trả){!multi && qty > 1 ? ` × ${qty}` : ""}</span>
                  <span className="font-mono text-[#14233e]">
                    {fmt(depositTotal)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#718098]">Phí dịch vụ ({feePct(feeRate)})</span>
                  <span className="font-mono text-[#14233e]">
                    {fmt(serviceFee)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#718098]">
                    {isDelivery
                      ? `Phí giao nhận (${DELIVERY_LEGS} chiều${multi ? `, ${deliverable} món` : ""})`
                      : "Giao nhận: tự đến lấy"}
                  </span>
                  <span className="font-mono text-[#14233e]">
                    {isDelivery && freeReason
                      ? `Miễn phí (${freeReason})`
                      : fmt(deliveryFee)}
                  </span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-[#fff1ec] px-4 py-3">
                <span className="font-semibold text-[#101b34]">
                  Tổng thanh toán
                </span>
                <span className="font-mono text-xl font-bold text-[#f04425]">
                  {fmt(total)}
                </span>
              </div>
              <p className="mt-2 rounded-lg bg-[#edf6ff] p-3 text-xs leading-relaxed text-[#3472c5]">
                Trong đó {fmt(depositTotal)} là tiền cọc được hoàn lại sau khi
                trả đồ nguyên vẹn.
              </p>
            </div>

            <div className="mt-4 rounded-xl border border-[#c6f0df] bg-[#edfbf5] p-3.5">
              <p className="text-sm font-semibold text-[#087c53]">
                ✓ Cam kết an toàn từ Mượn.Chợ
              </p>
              <ul className="mt-2 space-y-1.5 pl-6 text-xs text-[#587b70]">
                <li>Giữ tiền an toàn qua hệ thống Escrow</li>
                <li>Hỗ trợ khi có vấn đề phát sinh</li>
                <li>Bảo vệ quyền lợi người thuê và chủ đồ</li>
              </ul>
            </div>

            <label className="mt-4 flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#ff5428]"
              />
              <span className="text-xs leading-relaxed text-[#60718b]">
                Tôi đã đọc và đồng ý với{" "}
                <button
                  type="button"
                  onClick={() => setTermsOpen(true)}
                  className="font-medium text-[#f04c27] underline"
                >
                  Điều khoản thuê đồ
                </button>{" "}
                của Mượn.Chợ, bao gồm trách nhiệm bồi thường, phí phạt trễ hạn và
                chính sách hoàn cọc.
              </span>
            </label>

            <Button
              onClick={handleConfirm}
              disabled={
                !agree ||
                !recipientName.trim() ||
                !phoneValid ||
                !addressOk ||
                loading
              }
              className="checkout-confirm mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff4c29] to-[#ff5428] px-4 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(255,84,40,0.2)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {loading && <Spinner />}
              {!recipientName.trim()
                ? "Vui lòng nhập họ và tên"
                : !recipientPhone.trim()
                  ? "Vui lòng nhập số điện thoại"
                  : !phoneValid
                    ? "Số điện thoại chưa hợp lệ"
                    : !addressOk
                    ? !address.trim()
                      ? "Vui lòng nhập địa chỉ nhận đồ"
                      : "Vui lòng nhập quận/huyện nhận đồ"
                    : agree
                      ? "Thanh toán và xác nhận →"
                      : "Vui lòng đồng ý điều khoản"}
            </Button>
            {submitError && (
              <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
                {submitError}
              </p>
            )}
            <p className="mt-3 text-center text-[11px] text-[#718098]">
              🔒 Thông tin của bạn được bảo mật an toàn.
            </p>
          </aside>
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
  onBrowse,
}: {
  rentals: Rental[]
  user: User
  onReport: (id: string, msg: string) => void
  onReview: (r: Rental, rating: number, comment: string) => void
  reviewedRentals: Set<string>
  onUpdate: (id: string, s: RentalStatus) => void
  onBrowse?: () => void
}) {
  const [filter, setFilter] = useState("ALL")
  const [reportId, setReportId] = useState<string | null>(null)
  const [reportMsg, setReportMsg] = useState("")
  const [reviewTarget, setReviewTarget] = useState<Rental | null>(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState("")

  // Nhắc rút tiền khi ví Mượn.Chợ đang có tiền hoàn (cọc, hủy đơn)
  const [walletInfo, setWalletInfo] = useState<WalletSummary | null>(null)
  useEffect(() => {
    api.wallet.get().then(setWalletInfo).catch(() => {})
  }, [rentals.length])

  const myRentals = rentals.filter((r) => r.renterId === user.id)
  const groups: [string, string, string[]][] = [
    ["ALL", "Tất cả", []],
    ["waiting", "Chờ nhận đồ", ["pending_payment", "escrow_held", "confirmed"]],
    ["active", "Đang thuê", ["item_received", "in_use", "returned", "disputed"]],
    ["done", "Hoàn thành", ["deposit_refunded"]],
    ["cancelled", "Đã hủy", ["cancelled"]],
  ]
  const inGroup = (r: Rental, g: string) =>
    g === "ALL" || (groups.find(([k]) => k === g)?.[2] ?? []).includes(r.status as string)
  const filtered = myRentals.filter((r) => inGroup(r, filter))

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
    <div className="min-h-screen bg-[#FFF8F4]">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <PageHead icon="clipboard" title="Đơn thuê của tôi" sub="Theo dõi các đơn bạn đã đặt, từ lúc giữ cọc đến khi hoàn cọc" />
        {walletInfo && walletInfo.balance > 0 && (
          <div role="status" className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <b>Ví Mượn.Chợ của bạn có {fmt(walletInfo.balance)}</b> (tiền cọc / hủy đơn đã hoàn). Vào <b>Tài khoản → Ví</b> để rút về ngân hàng
            {!walletInfo.bank?.hasBank && " (thêm tài khoản nhận tiền trước, cần mã OTP gửi về email)"}.
          </div>
        )}
        <div className="mc-tabs mb-5">
          {groups.map(([v, l]) => (
            <button
              key={v}
              onClick={() => setFilter(v)}
              className={`mc-tab ${filter === v ? "is-active" : ""}`}
            >
              {l}
              <span className="n">{myRentals.filter((r) => inGroup(r, v)).length}</span>
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <EmptyBox
            icon="clipboard"
            title={myRentals.length === 0 ? "Bạn chưa có đơn thuê nào" : "Không có đơn nào ở mục này"}
            text={myRentals.length === 0 ? "Tìm món đồ cho sự kiện sắp tới. Tiền của bạn được giữ an toàn đến khi trả đồ." : "Thử chọn mục khác để xem các đơn còn lại."}
            action={myRentals.length === 0 && onBrowse ? { label: "Khám phá đồ để thuê", onClick: onBrowse } : undefined}
          />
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
                  className="mc-panel overflow-hidden"
                >
                  {/* Header */}
                  <div className="px-5 py-3 bg-[#FFFAF7] border-b border-[#F1E4DC] flex items-center justify-between">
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
                      className="w-24 h-24 object-cover rounded-2xl bg-[#F6EEE9] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[#1D1B26] text-base font-bold leading-snug truncate">
                        {rental.itemTitle}
                        <PickBadge name={rental.variantName} qty={rental.quantity} />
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
                      <p className="text-lg font-extrabold text-[#FF5428]">
                        {fmt(rental.rentalFee)}
                      </p>
                      {rental.deposit > 0 && (
                        <p className="text-xs text-[#8A8693]">
                          + cọc {fmt(rental.deposit)}
                        </p>
                      )}
                    </div>
                  </div>

                  <CancelInfo rental={rental} viewer="renter" />
                  <OrderExtras rental={rental} role="renter" />
                  <RentalEvidence rentalId={rental.id} status={rental.status} />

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
                  <div className="mc-order-actions px-5 py-3 border-t border-[#F1E4DC] flex gap-2 flex-wrap justify-end">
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
                        onClick={() => onUpdate(rental.id, "cancelled")}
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
// ─── Thành phần dùng chung cho các trang cá nhân ─────────────────────────────
function memberSince(iso?: string) {
  if (!iso) return ""
  const [y, m] = iso.split("-")
  return y && m ? `${m}/${y}` : ""
}

function StatCard({ icon, tone, value, label }: { icon: IconName; tone: string; value: React.ReactNode; label: string }) {
  return (
    <div className="mc-stat">
      <span className={`mc-stat-icon ${tone}`}>
        <Icon name={icon} size={21} />
      </span>
      <div className="min-w-0">
        <strong className="truncate">{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  )
}

function InfoRow({
  icon,
  label,
  value,
  onAdd,
  addText = "Chưa cập nhật",
  tone,
}: {
  icon: IconName
  label: string
  value?: string | null
  onAdd?: () => void
  addText?: string
  tone?: "ok"
}) {
  return (
    <div className="mc-info-row">
      <Icon name={icon} size={18} />
      <span className="k">{label}</span>
      {value ? (
        tone === "ok" ? (
          <span><span className="mc-badge mc-badge-green">✓ {value}</span></span>
        ) : (
          <span className="v break-words">{value}</span>
        )
      ) : onAdd ? (
        <button type="button" onClick={onAdd} className="empty text-left hover:underline">
          + {addText}
        </button>
      ) : (
        <span className="text-[#8A8693]">{addText}</span>
      )}
    </div>
  )
}

function EmptyBox({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName
  title: string
  text?: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div className="mc-panel mc-empty">
      <div className="art">
        <Icon name={icon} size={36} stroke={1.7} />
      </div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action && (
        <button type="button" className="mc-cta" onClick={action.onClick}>
          {action.label} <Icon name="arrow" size={17} stroke={2.3} />
        </button>
      )}
    </div>
  )
}

function ProfileHero({ user, subtitle, role }: { user: User; subtitle?: string; role?: string }) {
  return (
    <div className="mc-page-head flex items-center gap-5 !p-6">
      <Avatar user={user} size={76} />
      <div className="min-w-0">
        <h1 className="!text-2xl truncate">
          {user.name}
          {user.kycStatus === "verified" && (
            <span className="text-[#2F80ED]" title="Đã xác minh danh tính">
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="currentColor" />
                <path d="m8 12.5 2.7 2.7L16.5 9.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          )}
        </h1>
        <p className="truncate">{user.email}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {role && <span className="mc-role-pill">{role}</span>}
          {subtitle && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-[#55525F] border border-[#F1E4DC]">
              <Icon name="calendar" size={13} /> {subtitle}
            </span>
          )}
        </div>
      </div>
      <svg className="mc-page-head-art hidden md:block" width="190" height="110" viewBox="0 0 190 110" aria-hidden="true">
        <path d="M0 110 L55 40 L85 75 L120 20 L190 110Z" fill="#FFD8C4" opacity=".7" />
        <path d="M30 110 L80 55 L110 85 L140 50 L190 110Z" fill="#FFB896" opacity=".55" />
        <path d="M120 110 L150 62 L180 110Z" fill="#FF8A5C" opacity=".9" />
        <path d="M150 62 L150 110" stroke="#fff" strokeWidth="2" opacity=".7" />
        <circle cx="40" cy="28" r="12" fill="#FFC9A8" opacity=".8" />
      </svg>
    </div>
  )
}

function PageHead({ icon, title, sub, action }: { icon: IconName; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mc-page-head flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1>
          <span className="mc-head-icon"><Icon name={icon} size={22} stroke={2} /></span>
          {title}
        </h1>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </div>
  )
}

function AreaShell({
  user,
  area,
  screen,
  setScreen,
  onLogout,
  onSwitchArea,
  onBecomeOwner,
  badges = {},
  children,
}: {
  user: User
  area: "renter" | "owner"
  screen: Screen
  setScreen: (s: Screen) => void
  onLogout: () => void
  onSwitchArea: () => void
  onBecomeOwner: () => void
  badges?: Partial<Record<Screen, number>>
  children: React.ReactNode
}) {
  const items: [Screen, IconName, string][] =
    area === "owner"
      ? [
          ["owner_products", "box", "Sản phẩm của tôi"],
          ["owner_orders", "clipboard", "Đơn thuê đến"],
          ["owner_payouts", "wallet", "Ví & giải ngân"],
          ["inbox", "message", "Tin nhắn"],
          ["owner_account", "store", "Tài khoản gian hàng"],
          ["kyc", "id", "Xác thực KYC"],
        ]
      : [
          ["account", "user", "Hồ sơ cá nhân"],
          ["my_orders", "clipboard", "Đơn thuê của tôi"],
          ["cart", "cart", "Giỏ hàng"],
          ["inbox", "message", "Tin nhắn"],
          ["exchange", "swap", "Trao đổi đồ"],
        ]
  return (
    <div className="mc-shell">
      <aside className="mc-side">
        <div className="mc-side-user">
          <Avatar user={user} size={64} />
          <strong>{user.name}</strong>
          <span>{user.email}</span>
          {area === "owner" && <span className="mc-role-pill mt-2">Chủ đồ</span>}
        </div>
        <nav className="mc-side-nav" aria-label="Menu tài khoản">
          {items.map(([s, icon, label]) => (
            <button key={s} onClick={() => setScreen(s)} className={screen === s ? "is-active" : ""}>
              <Icon name={icon} size={18} />
              {label}
              {!!badges[s] && <span className="count">{badges[s]}</span>}
            </button>
          ))}
          <hr />
          {area === "owner" || user.isOwner ? (
            <button onClick={onSwitchArea}>
              <Icon name="swap" size={18} />
              {area === "owner" ? "Chế độ thuê đồ" : "Khu chủ đồ"}
            </button>
          ) : (
            <button onClick={onBecomeOwner}>
              <Icon name="store" size={18} />
              Trở thành chủ đồ
            </button>
          )}
          <button onClick={onLogout} className="danger">
            <Icon name="logout" size={18} />
            Đăng xuất
          </button>
        </nav>
      </aside>
      <main className="mc-shell-main">{children}</main>
    </div>
  )
}

// ── Đổi mật khẩu (dùng cho cả người thuê và chủ đồ) ──
// ─── Người thuê: ví Mượn.Chợ (tiền hoàn cọc / hủy đơn) + rút về ngân hàng ───
function WalletPanel({ user }: { user: User }) {
  const [wallet, setWallet] = useState<WalletSummary | null>(null)
  const info: RefundBankInfo | null = wallet?.bank ?? null
  const setInfo = (b: RefundBankInfo) => setWallet((w) => (w ? { ...w, bank: b } : w))
  const [amount, setAmount] = useState("")
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
  const [error, setError] = useState("")
  const [editing, setEditing] = useState(false)
  const [bankBin, setBankBin] = useState("")
  const [accountNo, setAccountNo] = useState("")
  const [accountName, setAccountName] = useState(toBankName(user.name || ""))
  const [otp, setOtp] = useState("")
  const [otpSent, setOtpSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState("")

  const load = () => {
    setError("")
    api.wallet.get().then(setWallet).catch((e) => setError(e.message))
  }
  useEffect(load, [])

  const balance = wallet?.balance ?? 0
  const want = amount ? Number(amount) : balance
  const minW = wallet?.minWithdraw ?? 10000
  const withdrawErr = !wallet
    ? ""
    : balance <= 0
      ? "Ví chưa có tiền"
      : !info?.hasBank
        ? "Thêm tài khoản nhận tiền bên dưới trước khi rút"
        : !(want > 0) || want > balance
          ? `Nhập số từ 1 đến ${fmt(balance)}`
          : want < minW && want !== balance
            ? `Rút tối thiểu ${fmt(minW)} (hoặc rút hết)`
            : ""
  async function doWithdraw() {
    setError("")
    setBusy(true)
    try {
      const w = await api.wallet.withdraw(amount ? Number(amount) : undefined)
      setWallet(w)
      setAmount("")
      setMsg(w.autoSimulate ? `Đã rút ${fmt(want)} (mô phỏng)` : `Đã gửi yêu cầu rút ${fmt(want)}, admin sẽ chuyển vào tài khoản của bạn`)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const bank = BANKS.find((b) => b.bin === bankBin)
  const noOk = /^\d{6,19}$/.test(accountNo.replace(/[\s.-]/g, ""))
  const nameOk = accountName.trim().length >= 4 && accountName.trim().includes(" ")
  const nameDiffers = nameOk && toBankName(user.name || "").trim() !== accountName.trim()

  async function sendOtp() {
    setError("")
    setBusy(true)
    try {
      await api.refundAccount.sendOtp()
      setOtpSent(true)
      setMsg(`Đã gửi mã OTP tới ${user.email}`)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!bank || !noOk || !nameOk || otp.length !== 6) return
    setError("")
    setBusy(true)
    try {
      const saved = await api.refundAccount.save({
        bankBin: bank.bin,
        bankName: bank.short,
        accountNo: accountNo.replace(/[\s.-]/g, ""),
        accountName: accountName.trim(),
        otp,
      })
      setInfo(saved)
      setEditing(false)
      setOtp("")
      setOtpSent(false)
      setMsg("Đã lưu tài khoản nhận tiền")
    } catch (e: any) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const txns = wallet?.txns ?? null
  return (
    <div className="mc-panel p-6">
      <ConfirmDialog
        open={confirmWithdraw}
        title={`Rút ${fmt(want)} về ngân hàng?`}
        message={
          info?.hasBank ? (
            <p>
              Chuyển về <b>{info.bankName}</b> · {info.accountNoMasked} · {info.accountName}.{" "}
              {wallet?.autoSimulate ? "Đang ở chế độ demo: yêu cầu được duyệt mô phỏng ngay." : "Admin sẽ chuyển khoản và gửi mã giao dịch cho bạn."}
            </p>
          ) : null
        }
        confirmText="Rút tiền"
        onConfirm={() => {
          setConfirmWithdraw(false)
          doWithdraw()
        }}
        onClose={() => setConfirmWithdraw(false)}
      />
      <h3 className="text-lg font-bold text-[#1D1B26]">Ví Mượn.Chợ</h3>
      <p className="mb-4 mt-1 text-sm text-[#8A8693]">
        Tiền cọc và tiền hủy đơn được hoàn vào ví. Bạn tự rút về tài khoản ngân hàng bất cứ lúc nào.
      </p>
      {wallet && (
        <div className="mb-5 grid gap-4 rounded-2xl bg-[linear-gradient(120deg,#FF5428,#FF8A4C)] p-5 text-white sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <p className="text-sm text-white/80">Số dư có thể rút</p>
            <p className="font-display text-3xl font-bold" data-testid="wallet-balance">
              {fmt(balance)}
            </p>
            {wallet.pendingWithdraw > 0 && <p className="mt-1 text-xs text-white/85">Đang chờ chuyển về ngân hàng: {fmt(wallet.pendingWithdraw)}</p>}
          </div>
          <div className="grid gap-2">
            <div className="flex gap-2">
              <input
                className="h-10 w-44 rounded-xl border-0 bg-white px-3 text-sm text-[#1D1B26] placeholder:text-[#8A8693] outline-none"
                inputMode="numeric"
                placeholder={`Rút hết ${fmt(balance)}`}
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                aria-label="Số tiền rút"
              />
              <button
                type="button"
                className="h-10 rounded-xl bg-white px-4 text-sm font-bold text-[#C2410C] disabled:opacity-60"
                disabled={busy || !!withdrawErr}
                onClick={() => setConfirmWithdraw(true)}
              >
                Rút về ngân hàng
              </button>
            </div>
            {withdrawErr && balance > 0 && <p className="text-xs text-white/90">{withdrawErr}</p>}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {msg && !error && <p className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</p>}

      <h4 className="mb-2 font-semibold text-[#1D1B26]">Tài khoản nhận tiền khi rút</h4>
      {info && !editing && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F1E4DC] bg-[#FFFCFA] p-4">
          {info.hasBank ? (
            <div className="text-sm">
              <p className="font-semibold text-[#1D1B26]">
                {info.bankName} · {info.accountNoMasked}
              </p>
              <p className="text-[#55525F]">{info.accountName}</p>
              {info.source === "owner" && (
                <p className="mt-1 text-xs text-[#8A8693]">Đang dùng tài khoản nhận tiền của gian hàng. Bạn có thể đặt tài khoản riêng.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-amber-700">
              Chưa có tài khoản nhận tiền: thêm để rút tiền từ ví
            </p>
          )}
          <button type="button" className="mc-btn-soft" onClick={() => { setEditing(true); setMsg("") }}>
            {info.hasBank && info.source === "refund" ? "Đổi tài khoản" : "Thêm tài khoản"}
          </button>
        </div>
      )}

      {editing && (
        <form onSubmit={save} className="grid gap-3 rounded-2xl border border-[#F1E4DC] bg-[#FFFCFA] p-4 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="label mb-1.5 block">NGÂN HÀNG</span>
            <select className="input w-full" value={bankBin} onChange={(e) => setBankBin(e.target.value)} aria-label="Ngân hàng">
              <option value="">-- Chọn ngân hàng --</option>
              {BANKS.map((b) => (
                <option key={b.bin} value={b.bin}>
                  {b.short} · {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label mb-1.5 block">SỐ TÀI KHOẢN</span>
            <input className="input w-full" inputMode="numeric" value={accountNo} onChange={(e) => setAccountNo(e.target.value.replace(/[^\d\s.-]/g, ""))} placeholder="0123456789" aria-label="Số tài khoản" />
          </label>
          <label>
            <span className="label mb-1.5 block">TÊN CHỦ TÀI KHOẢN</span>
            <input className="input w-full" value={accountName} onChange={(e) => setAccountName(toBankName(e.target.value))} placeholder="NGUYEN THU HIEN" aria-label="Tên chủ tài khoản" />
          </label>
          {nameDiffers && (
            <p className="sm:col-span-2 text-xs text-amber-700">
              Tên khác tên tài khoản của bạn ({toBankName(user.name || "")}). Admin sẽ đối chiếu trước khi chuyển.
            </p>
          )}
          <div className="sm:col-span-2 flex flex-wrap items-end gap-2">
            <label className="w-40">
              <span className="label mb-1.5 block">MÃ OTP</span>
              <input className="input w-full tracking-[0.3em]" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="______" aria-label="Mã OTP" />
            </label>
            <button type="button" className="mc-btn-soft" disabled={busy} onClick={sendOtp}>
              {otpSent ? "Gửi lại mã" : "Gửi mã OTP"}
            </button>
          </div>
          <div className="sm:col-span-2 flex gap-2">
            <button type="submit" className="btn-primary" disabled={busy || !bank || !noOk || !nameOk || otp.length !== 6}>
              {busy ? "Đang lưu…" : "Lưu tài khoản"}
            </button>
            <button type="button" className="mc-btn-soft" onClick={() => setEditing(false)}>
              Hủy
            </button>
          </div>
        </form>
      )}

      <h4 className="mb-2 mt-6 font-semibold text-[#1D1B26]">Lịch sử ví</h4>
      {txns === null ? (
        <p className="text-sm text-[#8A8693]">Đang tải…</p>
      ) : txns.length === 0 ? (
        <p className="text-sm text-[#8A8693]">Chưa có giao dịch nào. Khi đơn hoàn cọc hoặc hủy có hoàn tiền, tiền sẽ vào đây.</p>
      ) : (
        <ul className="divide-y divide-[#F1E4DC] rounded-2xl border border-[#F1E4DC]">
          {txns.map((t) => {
            const credit = t.type === "credit"
            const chip =
              credit ? ["Đã vào ví", "bg-emerald-50 text-emerald-700"]
              : t.status === "pending" ? ["Chờ chuyển", "bg-amber-50 text-amber-700"]
              : t.status === "rejected" ? ["Bị từ chối, đã trả lại ví", "bg-red-50 text-red-700"]
              : [t.simulated ? "Đã rút (mô phỏng)" : "Đã chuyển", "bg-sky-50 text-sky-700"]
            return (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className={`font-semibold ${credit ? "text-emerald-700" : t.status === "rejected" ? "text-[#8A8693] line-through" : "text-[#1D1B26]"}`}>
                    {credit ? "+" : "−"}
                    {fmt(t.amount)} · {credit ? "Hoàn tiền" : "Rút về ngân hàng"}
                  </p>
                  <p className="text-xs text-[#8A8693]">
                    {t.note}
                    {t.createdAt ? ` · ${new Date(t.createdAt).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}` : ""}
                    {!credit && t.transferNote && !t.simulated ? ` · ${t.status === "rejected" ? "Lý do" : "Mã giao dịch"}: ${t.transferNote}` : ""}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${chip[1]}`}>{chip[0]}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function ChangePasswordPanel({ user }: { user: User }) {
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [next2, setNext2] = useState("")
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [done, setDone] = useState(false)

  const strength =
    next.length === 0
      ? null
      : next.length < 6
        ? { label: "Quá ngắn", color: "bg-red-500", w: "25%" }
        : /[A-Za-z]/.test(next) && /\d/.test(next) && next.length >= 8
          ? { label: "Mạnh", color: "bg-emerald-500", w: "100%" }
          : { label: "Trung bình", color: "bg-amber-400", w: "60%" }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setDone(false)
    if (!current) return setError("Vui lòng nhập mật khẩu hiện tại.")
    if (next.length < 6) return setError("Mật khẩu mới tối thiểu 6 ký tự.")
    if (next === current) return setError("Mật khẩu mới phải khác mật khẩu hiện tại.")
    if (next !== next2) return setError("Mật khẩu xác nhận không khớp.")
    setLoading(true)
    try {
      await api.users.changePassword(user.email, current, next)
      setCurrent("")
      setNext("")
      setNext2("")
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đổi được mật khẩu")
    } finally {
      setLoading(false)
    }
  }

  const type = show ? "text" : "password"
  return (
    <div className="mc-panel p-6">
      <h3 className="text-lg font-bold text-[#1D1B26]">Đổi mật khẩu</h3>
      <p className="mb-5 mt-1 text-sm text-[#8A8693]">
        Sau khi đổi, các thiết bị khác sẽ bị đăng xuất và bạn nhận được email thông báo.
      </p>
      <form onSubmit={submit} className="grid max-w-md gap-4">
        <Field label="Mật khẩu hiện tại" value={current} onChange={setCurrent} type={type} placeholder="••••••••" />
        <div>
          <Field label="Mật khẩu mới" value={next} onChange={setNext} type={type} placeholder="Tối thiểu 6 ký tự" />
          {strength && (
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F1E4DC]">
                <div className={`h-full ${strength.color}`} style={{ width: strength.w }} />
              </div>
              <span className="text-xs text-[#8A8693]">{strength.label}</span>
            </div>
          )}
        </div>
        <Field label="Nhập lại mật khẩu mới" value={next2} onChange={setNext2} type={type} placeholder="••••••••" />
        <label className="flex items-center gap-2 text-sm text-[#55525F]">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Hiện mật khẩu
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {done && (
          <p className="rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">
            ✓ Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={loading} className="btn-primary flex items-center gap-2 px-6 disabled:opacity-50">
            {loading && <Spinner />} Đổi mật khẩu
          </button>
          <span className="text-xs text-[#8A8693]">
            Đăng nhập bằng Google/Facebook và chưa có mật khẩu? Đăng xuất rồi dùng “Quên mật khẩu” để tạo.
          </span>
        </div>
      </form>
    </div>
  )
}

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
  const [tab, setTab] = useState<"profile" | "favorites" | "refund" | "security">("profile")
  const [edit, setEdit] = useState(false)
  const [form, setForm] = useState({
    name: user.name,
    phone: user.phone ?? "",
    city: user.city ?? "",
  })
  const [saving, setSaving] = useState(false)
  const favItems = items.filter((i) => favorites.includes(i.id))
  const myRentals = rentals.filter((r) => r.renterId === user.id)
  const doneCount = myRentals.filter((r) => r.status === "deposit_refunded").length
  const activeCount = myRentals.filter((r) =>
    ["escrow_held", "confirmed", "item_received", "in_use", "returned"].includes(r.status),
  ).length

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

  const joined = memberSince(user.joinedAt)
  return (
    <div className="min-h-screen">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <ProfileHero user={user} subtitle={joined ? `Thành viên từ ${joined}` : undefined} />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <StatCard icon="clipboard" tone="ic-blue" value={myRentals.length} label="Đơn thuê" />
          <StatCard icon="clock" tone="ic-amber" value={activeCount} label="Đang diễn ra" />
          <StatCard icon="check" tone="ic-green" value={doneCount} label="Hoàn thành" />
          <StatCard icon="heart" tone="ic-red" value={favorites.length} label="Sản phẩm đã lưu" />
        </div>

        <div className="mc-tabs mb-5">
          {[
            ["profile", "Thông tin cá nhân"] as const,
            ["favorites", `Yêu thích`] as const,
            ["refund", "Ví"] as const,
            ["security", "Bảo mật"] as const,
          ].map(([t, l]) => (
            <button key={t} onClick={() => setTab(t)} className={`mc-tab ${tab === t ? "is-active" : ""}`}>
              {l}
              {t === "favorites" && <span className="n">{favorites.length}</span>}
            </button>
          ))}
        </div>

        {tab === "refund" && <WalletPanel user={user} />}
        {tab === "security" && <ChangePasswordPanel user={user} />}

        {tab === "profile" && (
          <div className="mc-panel p-6">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-lg font-bold text-[#1D1B26]">Thông tin chi tiết</h3>
              {!edit && (
                <button onClick={() => setEdit(true)} className="mc-btn-soft inline-flex items-center gap-1.5">
                  ✎ Chỉnh sửa
                </button>
              )}
            </div>
            {edit ? (
              <form onSubmit={save} className="grid sm:grid-cols-2 gap-4 pt-2">
                <Field
                  label="Họ tên"
                  value={form.name}
                  onChange={(v) => setForm((f) => ({ ...f, name: v }))}
                />
                <Field
                  label="Số điện thoại"
                  value={form.phone}
                  onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
                  type="tel"
                />
                <div>
                  <label className="label mb-1.5 block">Thành phố</label>
                  <select
                    value={form.city}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, city: e.target.value }))
                    }
                    className="input w-full"
                  >
                    <option value="">Chọn thành phố</option>
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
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
              <div>
                <InfoRow icon="user" label="Họ tên" value={form.name} onAdd={() => setEdit(true)} />
                <InfoRow icon="mail" label="Email" value={user.email} />
                <InfoRow icon="phone" label="Số điện thoại" value={form.phone} onAdd={() => setEdit(true)} addText="Thêm số điện thoại để chủ đồ liên hệ" />
                <InfoRow icon="building" label="Thành phố" value={form.city} onAdd={() => setEdit(true)} addText="Chọn thành phố để xem đồ gần bạn" />
                <InfoRow
                  icon="shield"
                  label="Xác minh danh tính"
                  value={user.kycStatus === "verified" ? "Đã xác minh" : user.kycStatus === "pending" ? "Đang chờ duyệt" : ""}
                  addText="Chưa xác minh"
                  tone={user.kycStatus === "verified" ? "ok" : undefined}
                />
              </div>
            )}
          </div>
        )}

        {tab === "favorites" && (
          <div>
            {favItems.length === 0 ? (
              <EmptyBox
                icon="heart"
                title="Chưa có sản phẩm yêu thích"
                text="Bấm biểu tượng ♡ trên sản phẩm để lưu lại, lần sau tìm nhanh hơn."
              />
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {favItems.map((item) => (
                  <div
                    key={item.id}
                    className="mc-panel flex overflow-hidden"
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
    <div className="min-h-screen bg-[#FFF8F4]">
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
  rentals = [],
}: {
  items: Item[]
  user: User
  setScreen: (s: Screen) => void
  onDelete: (id: number) => void
  onToggleStatus: (id: number) => void
  onEdit: (item: Item) => void
  rentals?: Rental[]
}) {
  const mine = items.filter((i) => i.ownerId === user.id)
  const [deleteItem, setDeleteItem] = useState<Item | null>(null)
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [page, setPage] = useState(1)
  const pageSize = 8
  const rentCount = (id: number) =>
    rentals.filter((r) => r.itemId === id && r.status !== "cancelled").length
  const totalRents = mine.reduce((s, i) => s + rentCount(i.id), 0)
  const countBy = (st: string) => mine.filter((i) => st === "all" || i.status === st).length
  const activeCount = mine.filter((item) => item.status === "active").length
  const normalizedQuery = query.trim().toLocaleLowerCase("vi")
  const filtered = mine.filter((item) => {
    const matchesQuery =
      !normalizedQuery ||
      `${item.title} ${item.category} ${item.city}`
        .toLocaleLowerCase("vi")
        .includes(normalizedQuery)
    return matchesQuery && (statusFilter === "all" || item.status === statusFilter)
  })
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const visibleItems = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )

  const statusMeta: Record<string, [string, string]> = {
    active: ["Đang hiển thị", "mc-badge-green"],
    pending_review: ["Chờ duyệt", "mc-badge-amber"],
    rejected: ["Bị từ chối", "mc-badge-red"],
    inactive: ["Đã ẩn", "bg-[#F1EEF0] text-[#6B6672]"],
    draft: ["Bản nháp · chờ KYC", "bg-[#EEF2FF] text-[#3730A3]"],
  }
  const addButton =
    user.kycStatus === "verified" || user.kycStatus === "pending" ? (
      <button type="button" onClick={() => setScreen("owner_add")} className="mc-cta">
        <Icon name="plus" size={18} stroke={2.4} /> Đăng sản phẩm mới
      </button>
    ) : (
      <button type="button" onClick={() => setScreen("kyc")} className="mc-btn-soft !border-amber-300 !text-amber-700 inline-flex items-center gap-2">
        <Icon name="id" size={16} /> Xác thực KYC để đăng đồ
      </button>
    )

  return (
    <div className="min-h-screen">
      <ConfirmDialog
        open={!!deleteItem}
        title="Xóa sản phẩm?"
        danger
        confirmText="Xóa sản phẩm"
        message={
          <p>
            <b className="text-[#1D1B26]">{deleteItem?.title}</b> sẽ bị xóa khỏi gian hàng. Đơn thuê cũ vẫn được giữ lại. Nếu chỉ muốn tạm
            ngừng cho thuê, hãy dùng nút ẩn sản phẩm.
          </p>
        }
        onConfirm={() => {
          if (deleteItem) onDelete(deleteItem.id)
        }}
        onClose={() => setDeleteItem(null)}
      />
      <div className="mx-auto max-w-7xl px-5 py-9">
        <PageHead icon="box" title="Sản phẩm của tôi" sub="Quản lý giá, trạng thái hiển thị và lượt thuê của từng món" action={addButton} />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <StatCard icon="box" tone="ic-blue" value={mine.length} label="Tổng sản phẩm" />
          <StatCard icon="eye" tone="ic-green" value={activeCount} label="Đang hiển thị" />
          <StatCard icon="clock" tone="ic-amber" value={countBy("pending_review")} label="Chờ duyệt" />
          <StatCard icon="clipboard" tone="ic-orange" value={totalRents} label="Lượt thuê" />
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-4">
          <div className="mc-tabs">
            {([
              ["all", "Tất cả"],
              ["active", "Đang hiển thị"],
              ["pending_review", "Chờ duyệt"],
              ["inactive", "Đã ẩn"],
              ["rejected", "Bị từ chối"],
              ...(mine.some((i) => i.status === "draft") ? [["draft", "Bản nháp"]] : []),
            ] as [string, string][]).map(([v, l]) => (
              <button
                key={v}
                onClick={() => {
                  setStatusFilter(v)
                  setPage(1)
                }}
                className={`mc-tab ${statusFilter === v ? "is-active" : ""}`}
              >
                {l}
                <span className="n">{countBy(v)}</span>
              </button>
            ))}
          </div>
          <label className="mc-header-search flex w-full lg:w-[280px]">
            <Icon name="search" size={16} className="text-[#8A8693]" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Tìm theo tên sản phẩm..."
              aria-label="Tìm sản phẩm"
            />
          </label>
        </div>

        {mine.length === 0 ? (
          <EmptyBox
            icon="box"
            title="Chưa có sản phẩm nào"
            text="Đăng món đồ đầu tiên. Sản phẩm sẽ hiển thị công khai sau khi quản trị viên duyệt."
            action={{
              label: user.kycStatus === "verified" ? "Đăng sản phẩm đầu tiên" : "Xác thực KYC",
              onClick: () => setScreen(user.kycStatus === "verified" ? "owner_add" : "kyc"),
            }}
          />
        ) : filtered.length === 0 ? (
          <EmptyBox icon="search" title="Không tìm thấy sản phẩm" text="Thử từ khóa khác hoặc chọn mục trạng thái khác." />
        ) : (
          <>
            <div className="space-y-3">
              {visibleItems.map((item) => {
                const [stLabel, stCls] = statusMeta[item.status] ?? statusMeta.inactive
                const n = rentCount(item.id)
                const canToggle = item.status === "active" || item.status === "inactive"
                return (
                  <div key={item.id} className="mc-row">
                    {item.images[0] ? (
                      <img src={imgUrl(item.images[0])} alt={item.title} />
                    ) : (
                      <span className="grid h-[76px] w-[96px] place-items-center rounded-xl bg-[#F6EEE9] text-[#C9B8AE]">
                        <Icon name="box" size={26} />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-[15px] font-bold text-[#1D1B26]">{item.title}</h3>
                        <span className={`mc-badge ${stCls}`}>
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {stLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] text-[#8A8693]">
                        {item.category} · {item.city || "Chưa cập nhật khu vực"}
                      </p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#55525F]">
                        <span className="inline-flex items-center gap-1">
                          <Icon name="clipboard" size={14} /> {n} lượt thuê
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="text-[#FFB020]">★</span>
                          {item.reviewCount > 0 ? `${item.rating.toFixed(1)} (${item.reviewCount} đánh giá)` : "Chưa có đánh giá"}
                        </span>
                      </p>
                      {item.status === "rejected" && item.adminRejectReason && (
                        <p className="mt-1.5 text-[13px] text-[#B42318]">Lý do từ chối: {item.adminRejectReason}</p>
                      )}
                    </div>
                    <div className="mc-row-actions flex flex-wrap items-center justify-end gap-2">
                      <p className="mr-2 text-right">
                        <span className="block text-[17px] font-extrabold text-[#FF5428]">{fmt(item.dailyPrice)}</span>
                        <span className="text-xs text-[#8A8693]">/ngày</span>
                      </p>
                      {canToggle && (
                        <button
                          type="button"
                          onClick={() => onToggleStatus(item.id)}
                          className={`mc-switch ${item.status === "active" ? "on" : ""}`}
                          title={item.status === "active" ? "Đang hiển thị, bấm để ẩn" : "Đang ẩn, bấm để hiển thị"}
                          aria-label={item.status === "active" ? "Ẩn sản phẩm" : "Hiển thị sản phẩm"}
                        />
                      )}
                      <button type="button" onClick={() => onEdit(item)} className="mc-btn-soft">
                        Chỉnh sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteItem(item)}
                        className="mc-btn-danger"
                        aria-label="Xóa sản phẩm"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
            {pageCount > 1 && (
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-sm text-[#8A8693]">
                <span className="mr-3">
                  {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filtered.length)} / {filtered.length} sản phẩm
                </span>
                <button
                  type="button"
                  aria-label="Trang trước"
                  disabled={currentPage === 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="grid h-10 w-10 place-items-center rounded-full border border-[#F1E4DC] bg-white text-lg disabled:opacity-40"
                >
                  ‹
                </button>
                <span className="grid h-10 min-w-10 place-items-center rounded-full bg-[#1D1B26] px-3 font-semibold text-white">
                  {currentPage}
                </span>
                <button
                  type="button"
                  aria-label="Trang sau"
                  disabled={currentPage >= pageCount}
                  onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                  className="grid h-10 w-10 place-items-center rounded-full border border-[#F1E4DC] bg-white text-lg disabled:opacity-40"
                >
                  ›
                </button>
              </div>
            )}
          </>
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
    city: user.city,
    district: "",
    tags: "",
  })
  const [variantForm, setVariantForm] = useState<VariantForm>(() => variantFormFrom())
  const [variantError, setVariantError] = useState("")
  const [delivery, setDelivery] = useState<DeliveryForm>(deliveryFormFrom())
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
      setImageError("Vui lòng chọn ít nhất 1 ảnh")
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    if (uploadingImages) return
    const vErr = validateVariantForm(variantForm)
    setVariantError(vErr)
    if (vErr) return
    setSaving(true)
    const orderedImgs = mainImg
      ? [mainImg, ...selectedImgs.filter((i) => i !== mainImg)]
      : selectedImgs
    try {
      await onSave({
        ...form,
        ...deliveryPayload(delivery),
        ...variantPayload(variantForm),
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
      } as Partial<Item>)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF8F4]">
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
            <VariantEditor
              value={variantForm}
              onChange={(f) => {
                setVariantForm(f)
                setVariantError("")
              }}
            />
            {variantError && (
              <p role="alert" className="sm:col-span-2 -mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                {variantError}
              </p>
            )}
            <DeliverySettings value={delivery} onChange={setDelivery} />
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
  const groups: [string, string, string[]][] = [
    ["ALL", "Tất cả", []],
    ["new", "Chờ xác nhận", ["pending_payment", "escrow_held"]],
    ["confirmed", "Chờ giao đồ", ["confirmed"]],
    ["active", "Đang thuê", ["item_received", "in_use"]],
    ["returned", "Chờ kiểm tra đồ trả", ["returned", "disputed"]],
    ["done", "Hoàn thành", ["deposit_refunded"]],
    ["cancelled", "Đã hủy", ["cancelled"]],
  ]
  const inGroup = (r: Rental, g: string) =>
    g === "ALL" || (groups.find(([k]) => k === g)?.[2] ?? []).includes(r.status as string)
  const filtered = mine.filter((r) => inGroup(r, filter))
  const pendingCount = mine.filter((r) => inGroup(r, "new")).length

  const ACTIONS: Record<string, {
    label: string
    next: RentalStatus
    cls: string
  }[]> = {
    escrow_held: [
      {
        label: "Xác nhận thuê",
        next: "confirmed",
        cls: "bg-[#12804F] text-white",
      },
    ],
    confirmed: [
      {
        label: "Xác nhận đã giao đồ",
        next: "item_received",
        cls: "bg-[#1D1B26] text-white",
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
    <div className="min-h-screen bg-[#FFF8F4]">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <PageHead
          icon="clipboard"
          title="Quản lý đơn thuê đến"
          sub={pendingCount > 0 ? `Bạn có ${pendingCount} đơn mới đang chờ xác nhận` : "Xác nhận, giao đồ và kiểm tra đồ trả về tại đây"}
        />
        <div className="mc-tabs mb-5">
          {groups.map(([v, l]) => (
            <button
              key={v}
              onClick={() => setFilter(v)}
              className={`mc-tab ${filter === v ? "is-active" : ""}`}
            >
              {l}
              <span className="n">{mine.filter((r) => inGroup(r, v)).length}</span>
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <EmptyBox
            icon="inbox"
            title={mine.length === 0 ? "Chưa có đơn thuê nào" : "Không có đơn nào ở mục này"}
            text={mine.length === 0 ? "Khi có người đặt thuê đồ của bạn, đơn sẽ hiện ở đây kèm thông báo." : "Thử chọn mục khác để xem các đơn còn lại."}
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((r) => {
              const rentalMeta = r as Rental & {
                recipientName?: string
                recipientPhone?: string
                recipientAddress?: string
                note?: string
              }

              return (
                <div
                  key={r.id}
                  className="mc-panel overflow-hidden"
                >
                  <div className="px-5 py-3 bg-[#FFFAF7] border-b border-[#F1E4DC] flex flex-wrap items-center justify-between gap-2">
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
                      className="w-24 h-24 rounded-2xl object-cover bg-[#F6EEE9] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-[#1D1B26] truncate">
                        {r.itemTitle}
                        <PickBadge name={r.variantName} qty={r.quantity} />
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
                      {(rentalMeta.recipientName ||
                        rentalMeta.recipientPhone ||
                        rentalMeta.recipientAddress) && (
                        <p className="text-xs text-[#737373]">
                          📦 Người nhận: {rentalMeta.recipientName || r.renterName}
                          {rentalMeta.recipientPhone &&
                            ` · ${rentalMeta.recipientPhone}`}
                          {rentalMeta.recipientAddress &&
                            ` · Giao đến: ${rentalMeta.recipientAddress}`}
                          {rentalMeta.note ? ` · Ghi chú: ${rentalMeta.note}` : ""}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-lg font-extrabold text-[#FF5428]">
                        {fmt(r.rentalFee)}
                      </p>
                      {r.deposit > 0 && (
                        <p className="text-xs text-[#8A8693]">
                          + cọc {fmt(r.deposit)}
                        </p>
                      )}
                      {r.status === "escrow_held" && (
                        <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]">
                          <Icon name="shield" size={13} /> Tiền đang được giữ
                        </p>
                      )}
                    </div>
                  </div>
                  <CancelInfo rental={r} viewer="owner" />
                  <OrderExtras rental={r} role="owner" />
                  <RentalEvidence rentalId={r.id} status={r.status} />
                  {(ACTIONS[r.status]?.length ?? 0) > 0 && (
                    <div className="mc-order-actions px-5 pb-4 flex flex-wrap gap-2 justify-end">
                      {r.status === "escrow_held" && (
                        <button
                          onClick={() => onUpdate(r.id, "cancelled")}
                          className="text-sm border border-red-300 text-red-600 px-4 py-2 rounded-xl hover:bg-red-50 transition-colors"
                        >
                          Từ chối
                        </button>
                      )}
                      {r.status === "confirmed" &&
                        new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
                          .toISOString()
                          .slice(0, 10) >= r.startDate && (
                          <button
                            onClick={() => onUpdate(r.id, "no_show" as unknown as RentalStatus)}
                            className="text-sm border border-amber-400 text-amber-700 px-4 py-2 rounded-xl hover:bg-amber-50 transition-colors"
                          >
                            Khách không đến nhận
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
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Thẻ ví gọn (khu chủ đồ): số dư + rút về ngân hàng ───
function WalletQuickCard({ title = "Số dư ví Mượn.Chợ" }: { title?: string }) {
  const [w, setW] = useState<WalletSummary | null>(null)
  const [err, setErr] = useState("")
  const [msg, setMsg] = useState("")
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api.wallet.get().then(setW).catch((e) => setErr(e.message))
  }, [])
  if (err) return <p className="mb-5 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>
  if (!w) return null
  const bank = w.bank
  async function withdrawAll() {
    setBusy(true)
    setErr("")
    try {
      const amount = w!.balance
      const next = await api.wallet.withdraw()
      setW(next)
      setMsg(next.autoSimulate ? `Đã rút ${fmt(amount)} (mô phỏng)` : `Đã gửi yêu cầu rút ${fmt(amount)}, admin sẽ chuyển vào tài khoản của bạn`)
    } catch (e: any) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mb-5">
      <ConfirmDialog
        open={ask}
        title={`Rút ${fmt(w.balance)} về ngân hàng?`}
        message={
          bank.hasBank ? (
            <p>
              Chuyển về <b>{bank.bankName}</b> · {bank.accountNoMasked} · {bank.accountName}.{" "}
              {w.autoSimulate ? "Đang ở chế độ demo: yêu cầu được duyệt mô phỏng ngay." : "Admin sẽ chuyển khoản và gửi mã giao dịch cho bạn."}
            </p>
          ) : null
        }
        confirmText="Rút tiền"
        onConfirm={() => {
          setAsk(false)
          withdrawAll()
        }}
        onClose={() => setAsk(false)}
      />
      <div className="grid gap-4 rounded-2xl bg-[linear-gradient(120deg,#FF5428,#FF8A4C)] p-5 text-white sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <p className="text-sm text-white/80">{title}</p>
          <p className="font-display text-3xl font-bold" data-testid="wallet-quick-balance">
            {fmt(w.balance)}
          </p>
          <p className="mt-1 text-xs text-white/85">
            {w.pendingWithdraw > 0 && `Đang chờ chuyển về ngân hàng: ${fmt(w.pendingWithdraw)} · `}
            {bank.hasBank ? `Rút về ${bank.bankName} ${bank.accountNoMasked}` : "Chưa có tài khoản nhận tiền: khai ở Tài khoản → Ví"}
          </p>
        </div>
        <button
          type="button"
          className="h-11 rounded-xl bg-white px-5 text-sm font-bold text-[#C2410C] disabled:opacity-60"
          disabled={busy || w.balance <= 0 || !bank.hasBank}
          onClick={() => setAsk(true)}
        >
          {busy ? "Đang gửi…" : "Rút hết về ngân hàng"}
        </button>
      </div>
      {msg && <p className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</p>}
      <p className="mt-2 text-xs text-[#8A8693]">Muốn rút một phần hoặc xem lịch sử chi tiết: Tài khoản → Ví.</p>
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
    .filter((p) => p.status === "pending" || p.status === "held")
    .reduce((s, p) => s + p.amount, 0)
  const transferred = mine
    .filter((p) => p.transferredAt)
    .reduce((s, p) => s + p.amount, 0)
  return (
    <div className="min-h-screen bg-[#FFF8F4]">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <PageHead icon="wallet" title="Ví & giải ngân" sub="Tiền thuê được giữ đến khi đơn hoàn tất, rồi vào ví Mượn.Chợ để bạn tự rút" />
        <WalletQuickCard />
        <div className="grid sm:grid-cols-3 gap-3 mb-5">
          <StatCard icon="check" tone="ic-green" value={fmt(released)} label="Đã giải ngân" />
          <StatCard icon="clock" tone="ic-amber" value={fmt(pending)} label="Đang giữ, chờ trả đồ" />
          <StatCard icon="wallet" tone="ic-blue" value={fmt(transferred)} label="Đã vào ví / đã chuyển" />
        </div>
        <div className="flex gap-3 rounded-2xl border border-[#D6E4FB] bg-[#F3F8FF] p-4 text-sm text-[#1E3A8A] mb-5">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-white text-[#2563EB]">
            <Icon name="shield" size={18} />
          </span>
          <div>
            <p className="font-semibold mb-0.5">Tiền được giữ an toàn (escrow)</p>
            <p className="text-[#3B4F7A]">
              Tiền thuê được hệ thống giữ cho đến khi bạn xác nhận đã nhận lại đồ.
              Khi giải ngân, tiền vào ví Mượn.Chợ của bạn. Bấm "Rút hết về ngân hàng"
              để chuyển về tài khoản đã khai báo; quản trị viên chuyển khoản và gửi
              thông báo kèm mã giao dịch.
            </p>
          </div>
        </div>
        <div className="mc-panel overflow-hidden overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="bg-[#FFFAF7] border-b border-[#F1E4DC]">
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
                    className="px-5 py-10 text-center text-sm text-[#8A8693]"
                  >
                    Chưa có khoản giải ngân nào. Tiền sẽ hiện ở đây sau khi có đơn được thanh toán.
                  </td>
                </tr>
              ) : (
                mine.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[#FFFAF7] transition-colors"
                  >
                    <td className="px-5 py-3.5 text-xs font-mono text-[#737373]">
                      {p.id}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-[#1A1A1A] max-w-[160px] truncate">
                      {p.itemTitle}
                    </td>
                    <td className="px-5 py-3.5 text-sm font-bold text-[#1D1B26]">
                      {fmt(p.amount)}
                    </td>
                    <td className="px-5 py-3.5">
                      {p.inWallet ? (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Đã vào ví</span>
                      ) : (
                        <Badge s={p.status} />
                      )}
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
  others = [],
  onViewOrders,
  onHome,
}: {
  rental: Rental | null
  /** Các đơn khác cùng lần thanh toán (đặt nhiều món từ giỏ) */
  others?: Rental[]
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
    <div className="min-h-screen bg-[#FFF8F4] flex items-center justify-center px-4 py-12 relative overflow-hidden">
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
              <p className="font-semibold text-[#1A1A1A]">{rental.itemTitle}<PickBadge name={rental.variantName} qty={rental.quantity} /></p>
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
          {others.length > 0 && (
            <div className="mt-5 border-t border-[#EBEBEB] pt-4">
              <p className="mb-2 text-sm font-semibold text-[#1A1A1A]">
                Cùng lần thanh toán ({others.length + 1} đơn · tổng {fmt([rental, ...others].reduce((s, r) => s + (r.total ?? 0), 0))})
              </p>
              <ul className="space-y-1.5">
                {others.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#F5F5F5] px-3 py-2 text-sm">
                    <span className="min-w-0 truncate">
                      <b>{o.id}</b> · {o.itemTitle}
                      <PickBadge name={o.variantName} qty={o.quantity} />
                    </span>
                    <span className="shrink-0 font-mono">{fmt(o.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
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
  const [variantForm, setVariantForm] = useState<VariantForm>(() => variantFormFrom(item))
  const [variantError, setVariantError] = useState("")
  const [delivery, setDelivery] = useState<DeliveryForm>(deliveryFormFrom(item))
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
    const vErr = validateVariantForm(variantForm)
    setVariantError(vErr)
    if (vErr) return
    setLoading(true)
    try {
      await onSave({
        title,
        category: cat,
        city,
        ...variantPayload(variantForm),
        description: desc,
        images,
        ...deliveryPayload(delivery),
      } as Partial<Item>)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF8F4]">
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
            </div>
            <div className="grid gap-2">
              <VariantEditor
                value={variantForm}
                onChange={(f) => {
                  setVariantForm(f)
                  setVariantError("")
                }}
              />
              {variantError && (
                <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                  {variantError}
                </p>
              )}
            </div>
            <div className="grid">
              <DeliverySettings value={delivery} onChange={setDelivery} />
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
  ownerProfile,
  onEditBank,
}: {
  user: User
  rentals: Rental[]
  items: Item[]
  onUpdate: (u: User) => void
  onLogout?: () => void
  ownerProfile?: OwnerProfile | null
  onEditBank?: () => void
}) {
  const [tab, setTab] = useState<"profile" | "stats" | "security">("profile")
  const [name, setName] = useState(user.name)
  const [city, setCity] = useState(user.city ?? "")
  const [phone, setPhone] = useState(user.phone ?? "")
  const [editing, setEditing] = useState(false)

  const myItems = items.filter((i) => i.ownerId === user.id)
  const myRentals = rentals.filter((r) =>
    myItems.some((i) => i.id === r.itemId),
  )
  // Thu nhập của chủ đồ = tiền thuê + phí giao (không gồm tiền cọc và phí dịch vụ)
  const ownerIncome = (r: Rental) =>
    r.rentalFee + ((r as Rental & { deliveryFee?: number }).deliveryFee ?? 0)
  const totalEarned = myRentals
    .filter((r) => r.status === "deposit_refunded")
    .reduce((s, r) => s + ownerIncome(r), 0)
  const activeRentals = myRentals.filter((r) =>
    ["escrow_held", "confirmed", "item_received", "in_use", "returned"].includes(r.status),
  ).length
  const rated = myItems.filter((i) => i.reviewCount > 0)
  const avgRating = rated.length
    ? (rated.reduce((s, i) => s + i.rating, 0) / rated.length).toFixed(1)
    : "—"
  const perItem = myItems
    .map((item) => ({
      item,
      count: myRentals.filter((r) => r.itemId === item.id && r.status !== "cancelled").length,
    }))
    .sort((a, b) => b.count - a.count)
  const maxCount = Math.max(1, ...perItem.map((p) => p.count))
  const joined = memberSince(user.joinedAt)

  return (
    <div className="min-h-screen">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <ProfileHero user={user} role="Chủ đồ" subtitle={joined ? `Thành viên từ ${joined}` : undefined} />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <StatCard icon="box" tone="ic-blue" value={myItems.filter((i) => i.status === "active").length} label="Sản phẩm đang đăng" />
          <StatCard icon="clock" tone="ic-amber" value={activeRentals} label="Đơn đang diễn ra" />
          <StatCard icon="wallet" tone="ic-green" value={fmt(totalEarned)} label="Thu nhập đơn hoàn tất" />
          <StatCard icon="star" tone="ic-orange" value={avgRating} label={rated.length ? `Đánh giá TB (${rated.length} món)` : "Chưa có đánh giá"} />
        </div>

        <div className="mc-tabs mb-5">
          {([
            ["profile", "Hồ sơ"],
            ["stats", "Hiệu suất cho thuê"],
            ["security", "Bảo mật"],
          ] as const).map(([t, l]) => (
            <button key={t} onClick={() => setTab(t)} className={`mc-tab ${tab === t ? "is-active" : ""}`}>
              {l}
            </button>
          ))}
        </div>

        {tab === "profile" && (
          <div className="mc-panel p-6">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-lg font-bold text-[#1D1B26]">Thông tin chi tiết</h3>
              <button onClick={() => setEditing((v) => !v)} className="mc-btn-soft">
                {editing ? "Hủy" : "✎ Chỉnh sửa"}
              </button>
            </div>
            {editing ? (
              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                <Field label="Họ tên" value={name} onChange={setName} placeholder="Tên của bạn" />
                <Field label="Số điện thoại" value={phone} onChange={setPhone} type="tel" />
                <div>
                  <label className="label block mb-1.5">Thành phố</label>
                  <select value={city} onChange={(e) => setCity(e.target.value)} className="input w-full">
                    <option value="">Chọn thành phố</option>
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <button
                    onClick={() => {
                      onUpdate({ ...user, name, city, phone })
                      setEditing(false)
                    }}
                    className="btn-primary px-6"
                  >
                    Lưu thay đổi
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <InfoRow icon="user" label="Họ tên" value={user.name} onAdd={() => setEditing(true)} />
                <InfoRow icon="mail" label="Email nhận thông báo" value={user.email} />
                <InfoRow
                  icon="wallet"
                  label="Tài khoản nhận tiền"
                  value={ownerProfile?.hasBank ? `${ownerProfile.bankName} · ${ownerProfile.bankAccountNoMasked} · ${ownerProfile.bankAccountName}` : ""}
                  onAdd={onEditBank}
                  addText="Thêm tài khoản để nhận tiền thuê"
                  tone={ownerProfile?.hasBank ? "ok" : undefined}
                />
                {ownerProfile?.hasBank && (
                  <div className="-mt-1 mb-2 flex justify-end">
                    <button type="button" onClick={onEditBank} className="text-xs font-semibold text-[#FF5428] hover:underline">
                      Đổi tài khoản nhận tiền (cần OTP)
                    </button>
                  </div>
                )}
                <InfoRow icon="phone" label="Số điện thoại" value={user.phone} onAdd={() => setEditing(true)} addText="Thêm số để người thuê liên hệ khi giao nhận" />
                <InfoRow icon="building" label="Thành phố" value={user.city} onAdd={() => setEditing(true)} addText="Chọn thành phố bạn cho thuê" />
                <InfoRow
                  icon="shield"
                  label="Xác minh KYC"
                  value={user.kycStatus === "verified" ? "Đã xác minh" : user.kycStatus === "pending" ? "Đang chờ duyệt" : ""}
                  addText={user.kycStatus === "rejected" ? "Bị từ chối, vui lòng gửi lại" : "Chưa xác minh"}
                  tone={user.kycStatus === "verified" ? "ok" : undefined}
                />
              </div>
            )}
            <p className="mt-4 rounded-xl bg-[#FFF8F4] px-4 py-3 text-[13px] text-[#55525F]">
              Hệ thống gửi email tới <strong>{user.email}</strong> khi có đơn mới, khi đơn được giao, trả và khi tiền được giải ngân.
            </p>
          </div>
        )}

        {tab === "security" && <ChangePasswordPanel user={user} />}

        {tab === "stats" && (
          <div className="mc-panel p-6">
            <h3 className="text-lg font-bold text-[#1D1B26] mb-1">Lượt thuê theo sản phẩm</h3>
            <p className="text-sm text-[#8A8693] mb-5">Tính các đơn đã đặt, không gồm đơn bị hủy</p>
            <div className="flex flex-col gap-4">
              {perItem.map(({ item, count }) => (
                <div key={item.id} className="flex items-center gap-3">
                  <img src={imgUrl(item.images[0])} alt="" className="h-11 w-11 flex-none rounded-xl object-cover bg-[#F6EEE9]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="text-[#1D1B26] font-medium truncate max-w-[70%]">{item.title}</span>
                      <span className="text-[#8A8693]">{count} đơn</span>
                    </div>
                    <div className="h-2 bg-[#F6EEE9] rounded-full overflow-hidden">
                      <div className="h-2 rounded-full bg-gradient-to-r from-[#FF8A5C] to-[#FF5428]" style={{ width: `${(count / maxCount) * 100}%` }} />
                    </div>
                  </div>
                </div>
              ))}
              {myItems.length === 0 && (
                <p className="text-sm text-[#8A8693] text-center py-4">Chưa có sản phẩm nào</p>
              )}
            </div>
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

interface ChatImageDraft {
  localId: number
  conversationId: number
  file: File
  previewUrl: string
  status: "compressing" | "uploading" | "uploaded" | "error"
  progress: number
  serverId?: string
  error?: string
}

const MAX_CHAT_IMAGE_SIZE = 5 * 1024 * 1024
const CHAT_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])

async function compressChatImage(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file)
  try {
    const maxSide = Math.max(bitmap.width, bitmap.height)
    const baseScale = Math.min(1, 1600 / maxSide)
    for (const scaleFactor of [1, 0.8, 0.6]) {
      const scale = baseScale * scaleFactor
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const context = canvas.getContext("2d")
      if (!context) throw new Error("Không thể xử lý ảnh này.")
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

      for (const quality of [0.82, 0.68]) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/webp", quality),
        )
        if (!blob) throw new Error("Không thể nén ảnh này.")
        if (blob.size <= MAX_CHAT_IMAGE_SIZE) {
          const type = blob.type || "image/png"
          const extension = type === "image/webp" ? "webp" : "png"
          return new File([blob], `chat-${Date.now()}.${extension}`, { type })
        }
      }
    }
    throw new Error("Ảnh sau khi nén vẫn vượt quá 5MB.")
  } finally {
    bitmap.close()
  }
}

function ChatAttachmentTile({
 attachment,
 alt,
 onOpen,
}: {
 attachment: ChatAttachment
 alt: string
 onOpen: () => void
}) {
  const tileRef = useRef<HTMLButtonElement>(null)
  const [shouldLoad, setShouldLoad] = useState(false)
  const [imageUrl, setImageUrl] = useState("")
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      setShouldLoad(true)
      return
    }
    const tile = tileRef.current
    if (!tile) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true)
          observer.disconnect()
        }
      },
      { rootMargin: "160px" },
    )
    observer.observe(tile)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!shouldLoad) return
    let active = true
    let objectUrl = ""
    api.conversations
      .attachmentBlob(attachment.url)
      .then((blob) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setImageUrl(objectUrl)
      })
      .catch(() => {
        if (active) setLoadError(true)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [attachment.url, shouldLoad])

  return (
    <button
      aria-busy={!imageUrl && !loadError}
      aria-label={alt}
      className="inbox-attachment-tile"
      onClick={onOpen}
      ref={tileRef}
      type="button"
    >
      {imageUrl ? (
        <img alt={alt} decoding="async" loading="lazy" src={imageUrl} />
      ) : (
        <span role={loadError ? "alert" : "status"}>
          {loadError ? "Không tải được ảnh" : "Đang tải ảnh..."}
        </span>
      )}
    </button>
  )
}

function InboxScreen({
  user,
  onOpenProduct,
}: {
  user: User
  onOpenProduct: (itemId: number) => void
}) {
  type Conv = Awaited<ReturnType<typeof api.conversations.mine>>[number]
  type Msg = Awaited<ReturnType<typeof api.conversations.history>>[number]
  const [convos, setConvos] = useState<Conv[]>([])
  const [active, setActive] = useState<Conv | null>(null)
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState("")
  const [query, setQuery] = useState("")
  const [draftsByConversation, setDraftsByConversation] = useState<
    Record<number, ChatImageDraft[]>
  >({})
  const [error, setError] = useState("")
  const [convoError, setConvoError] = useState("")
  const [historyError, setHistoryError] = useState("")
  const [loadingConvos, setLoadingConvos] = useState(true)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [mobileChatOpen, setMobileChatOpen] = useState(false)
  const [isAtBottom, setIsAtBottom] = useState(true)
  const [isDraggingImages, setIsDraggingImages] = useState(false)
  const [isOpeningLightbox, setIsOpeningLightbox] = useState(false)
  const [sendingWithAttachments, setSendingWithAttachments] = useState(false)
  const [lightbox, setLightbox] = useState<{
    images: LightboxImage[]
    initialIndex: number
  } | null>(null)
  const messagesRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const previousConversationId = useRef<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const nextDraftId = useRef(0)
  const activeConversationRef = useRef<number | null>(null)
  const draftsRef = useRef(draftsByConversation)
  activeConversationRef.current = active?.id ?? null
  draftsRef.current = draftsByConversation
  const activeAttachments = active
    ? draftsByConversation[active.id] ?? []
    : []

  useEffect(
    () => () =>
      Object.values(draftsRef.current)
        .flat()
        .forEach((draft) => URL.revokeObjectURL(draft.previewUrl)),
    [],
  )

  useEffect(() => {
    const objectUrls = lightbox?.images.map((image) => image.src) ?? []
    return () => objectUrls.forEach((url) => URL.revokeObjectURL(url))
  }, [lightbox])

  const loadConvos = useCallback(() => {
    setLoadingConvos(true)
    setConvoError("")
    api.conversations
      .mine()
      .then(setConvos)
      .catch((e) => {
        setError(e.message)
        setConvoError(e.message)
      })
      .finally(() => setLoadingConvos(false))
  }, [])
  useEffect(() => {
    loadConvos()
  }, [loadConvos])

  useEffect(() => {
    if (!active) return
    setLoadingHistory(true)
    setError("")
    setHistoryError("")
    const load = () =>
      api.conversations
        .history(active.id)
        .then(setMessages)
        .catch((e) => {
          setError(e.message)
          setHistoryError(e.message)
        })
        .finally(() => setLoadingHistory(false))
    load()
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [active?.id])

  useEffect(() => {
    const conversationChanged =
      previousConversationId.current !== (active?.id ?? null)
    previousConversationId.current = active?.id ?? null
    if (!active || (!isAtBottom && !conversationChanged)) return
    const container = messagesRef.current
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" })
    }
  }, [active?.id, isAtBottom, messages.length])

  function updateDraft(
    conversationId: number,
    localId: number,
    updates: Partial<ChatImageDraft>,
  ) {
    setDraftsByConversation((current) => ({
      ...current,
      [conversationId]: (current[conversationId] ?? []).map((draft) =>
        draft.localId === localId ? { ...draft, ...updates } : draft,
      ),
    }))
  }

  async function uploadDraft(
    conversationId: number,
    localId: number,
    file: File,
  ) {
    updateDraft(conversationId, localId, {
      status: "compressing",
      progress: 0,
      error: undefined,
    })
    try {
      const compressed = await compressChatImage(file)
      updateDraft(conversationId, localId, {
        file: compressed,
        status: "uploading",
      })
      const uploaded = await api.conversations.uploadAttachment(
        conversationId,
        compressed,
        (progress) => updateDraft(conversationId, localId, { progress }),
      )
      updateDraft(conversationId, localId, {
        status: "uploaded",
        progress: 100,
        serverId: uploaded.id,
      })
    } catch (e: any) {
      updateDraft(conversationId, localId, {
        status: "error",
        error: e.message || "Không thể tải ảnh lên.",
      })
    }
  }

  function addImageFiles(files: FileList | File[]) {
    if (!active || sendingWithAttachments) return
    setError("")
    const currentDrafts = draftsByConversation[active.id] ?? []
    const availableSlots = Math.max(0, 5 - currentDrafts.length)
    if (availableSlots === 0) {
      setError("Mỗi tin nhắn chỉ được gửi tối đa 5 ảnh.")
      return
    }

    const accepted: ChatImageDraft[] = []
    for (const file of Array.from(files)) {
      if (accepted.length >= availableSlots) {
        setError("Mỗi tin nhắn chỉ được gửi tối đa 5 ảnh.")
        break
      }
      if (!CHAT_IMAGE_TYPES.has(file.type)) {
        setError("Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.")
        continue
      }
      if (file.size > MAX_CHAT_IMAGE_SIZE) {
        setError("Mỗi ảnh không được vượt quá 5MB.")
        continue
      }
      accepted.push({
        localId: ++nextDraftId.current,
        conversationId: active.id,
        file,
        previewUrl: URL.createObjectURL(file),
        status: "compressing",
        progress: 0,
      })
    }

    if (accepted.length === 0) return
    setDraftsByConversation((current) => ({
      ...current,
      [active.id]: [...(current[active.id] ?? []), ...accepted],
    }))
    accepted.forEach((draft) => {
      void uploadDraft(draft.conversationId, draft.localId, draft.file)
    })
  }

  function removeImageDraft(draft: ChatImageDraft) {
    setDraftsByConversation((current) => ({
      ...current,
      [draft.conversationId]: (current[draft.conversationId] ?? []).filter(
        (item) => item.localId !== draft.localId,
      ),
    }))
    URL.revokeObjectURL(draft.previewUrl)
    if (draft.serverId) {
      void api.conversations
        .deletePendingAttachment(draft.conversationId, draft.serverId)
        .catch((e) => setError(e.message))
    }
  }

  async function openMessageImages(
    attachments: ChatAttachment[],
    initialIndex: number,
  ) {
    setIsOpeningLightbox(true)
    try {
      const blobs = await Promise.all(
        attachments.map((attachment) =>
          api.conversations.attachmentBlob(attachment.url),
        ),
      )
      const images = blobs.map((blob, index) => {
        const type = attachments[index].contentType
        const extension = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg"
        return {
          src: URL.createObjectURL(blob),
          alt: `Ảnh ${index + 1} trong tin nhắn`,
          downloadName: `muon-cho-chat-${index + 1}.${extension}`,
        }
      })
      setLightbox({ images, initialIndex })
    } catch (e: any) {
      setError(e.message || "Không thể mở ảnh.")
    } finally {
      setIsOpeningLightbox(false)
    }
  }

  async function sendMsg() {
    if (!active) return
    const conversationId = active.id
    const attachments = draftsByConversation[conversationId] ?? []
    if (attachments.length > 0 && sendingWithAttachments) return
    if (!input.trim() && attachments.length === 0) return
    if (
      attachments.some(
        (attachment) =>
          attachment.status !== "uploaded" || !attachment.serverId,
      )
    ) {
      setError("Hãy đợi ảnh tải xong hoặc thử tải lại ảnh bị lỗi.")
      return
    }
    const attachmentIds = attachments
      .map((attachment) => attachment.serverId)
      .filter((id): id is string => Boolean(id))
    if (attachments.length > 0) setSendingWithAttachments(true)
    try {
      const m = attachments.length
        ? await api.conversations.sendWithAttachments(
            conversationId,
            input.trim(),
            attachmentIds,
          )
        : await api.conversations.send(conversationId, input.trim())
      if (
        attachments.length === 0 ||
        activeConversationRef.current === conversationId
      ) {
        setMessages((ms) => [...ms, m])
      }
      if (
        attachments.length === 0 ||
        activeConversationRef.current === conversationId
      ) {
        setInput("")
      }
      if (attachments.length > 0) {
        attachments.forEach((attachment) =>
          URL.revokeObjectURL(attachment.previewUrl),
        )
        setDraftsByConversation((current) => {
          const next = { ...current }
          delete next[conversationId]
          return next
        })
      }
      loadConvos()
    } catch (e: any) {
      setError(e.message)
    } finally {
      if (attachments.length > 0) setSendingWithAttachments(false)
    }
  }

  function retryHistory() {
    if (!active) return
    setLoadingHistory(true)
    setError("")
    setHistoryError("")
    api.conversations
      .history(active.id)
      .then(setMessages)
      .catch((e) => {
        setError(e.message)
        setHistoryError(e.message)
      })
      .finally(() => setLoadingHistory(false))
  }
  const time = (s: string) =>
    new Date(s).toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    })

  const dayLabel = (s: string) =>
    new Date(s).toLocaleDateString("vi-VN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  const dateKey = (s: string) => new Date(s).toLocaleDateString("vi-VN")
  const conversationTime = (s: string) => {
    if (!s) return ""
    const date = new Date(s)
    if (Number.isNaN(date.getTime())) return ""
    return date.toDateString() === new Date().toDateString()
      ? time(s)
      : date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })
  }
  const filteredConversations = convos.filter((conversation) =>
    `${conversation.otherUserName} ${conversation.itemTitle} ${conversation.lastMessagePreview}`
      .toLocaleLowerCase("vi")
      .includes(query.trim().toLocaleLowerCase("vi")),
  )

  function handleMessagesScroll() {
    const container = messagesRef.current
    if (!container) return
    const atBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight < 72
    setIsAtBottom((current) => (current === atBottom ? current : atBottom))
  }

  function scrollToLatest() {
    const container = messagesRef.current
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" })
    } else {
      endRef.current?.scrollIntoView({ behavior: "smooth" })
    }
    setIsAtBottom(true)
  }

  return (
    <main className="inbox-screen min-h-screen bg-[#FFF8F4]">
      <div className="inbox-shell mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="inbox-page-heading">
          <div>
            <p className="inbox-eyebrow">TIN NHẮN</p>
            <h1 className="font-display text-3xl font-semibold text-[#101b34]">
              Hộp thư
            </h1>
          </div>
          <p className="inbox-heading-caption">
            Trao đổi trực tiếp về sản phẩm bạn quan tâm
          </p>
        </div>
        {error && (
          <p className="inbox-error mb-3" role="alert">
            {error}
          </p>
        )}
        <Card className="inbox-layout">
          <aside
            className={`inbox-sidebar ${mobileChatOpen ? "inbox-mobile-list-hidden" : ""}`}
            aria-label="Danh sách cuộc trò chuyện"
          >
            <div className="inbox-sidebar-heading">
              <div>
                <h2>Cuộc trò chuyện</h2>
                <p>{convos.length} hội thoại</p>
              </div>
              <span className="inbox-count">{convos.length}</span>
            </div>
            <label className="inbox-search-wrap">
              <span aria-hidden="true" className="inbox-search-icon">⌕</span>
              <span className="sr-only">Tìm cuộc trò chuyện</span>
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="inbox-search"
                placeholder="Tìm người hoặc sản phẩm..."
              />
            </label>
            <div className="inbox-conversation-list">
              {loadingConvos ? (
                <div aria-label="Đang tải cuộc trò chuyện" role="status">
                  {[0, 1, 2, 3].map((row) => (
                    <div className="inbox-conversation-skeleton" key={row}>
                      <Skeleton className="h-11 w-11 rounded-full" />
                      <div className="min-w-0 flex-1 space-y-2">
                        <Skeleton className="h-3 w-2/3" />
                        <Skeleton className="h-3 w-1/2" />
                        <Skeleton className="h-3 w-4/5" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : convoError ? (
                <EmptyState
                  action={
                    <Button
                      onClick={loadConvos}
                      type="button"
                      variant="secondary"
                    >
                      Thử tải lại
                    </Button>
                  }
                  className="inbox-list-empty"
                  description={convoError}
                  title="Không tải được cuộc trò chuyện"
                />
              ) : convos.length === 0 ? (
                <EmptyState
                  className="inbox-list-empty"
                  description="Các cuộc trò chuyện về sản phẩm sẽ hiển thị tại đây."
                  icon="💬"
                  title="Chưa có cuộc trò chuyện"
                />
              ) : filteredConversations.length === 0 ? (
                <EmptyState
                  className="inbox-list-empty"
                  description="Thử tìm bằng tên người hoặc tên sản phẩm khác."
                  title="Không tìm thấy cuộc trò chuyện"
                />
              ) : (
                filteredConversations.map((conversation) => (
                  <button
                    aria-current={
                      active?.id === conversation.id ? "true" : undefined
                    }
                    className={`inbox-conversation ${
                      active?.id === conversation.id
                        ? "inbox-conversation--active"
                        : ""
                    }`}
                    key={conversation.id}
                    onClick={() => {
                      if (active?.id !== conversation.id) {
                        setLoadingHistory(true)
                        setHistoryError("")
                        setError("")
                      }
                      setActive(conversation)
                      setMobileChatOpen(true)
                      setIsAtBottom(true)
                    }}
                    type="button"
                  >
                    <span className="inbox-avatar">
                      {(conversation.otherUserName || "?").charAt(0)}
                    </span>
                    <span className="inbox-conversation-content">
                      <span className="inbox-conversation-topline">
                        <span className="inbox-conversation-name">
                          {conversation.otherUserName}
                        </span>
                        <span className="inbox-conversation-time">
                          {conversationTime(conversation.lastMessageAt)}
                        </span>
                      </span>
                      <span className="inbox-product-tag">
                        {conversation.itemImage ? (
                          <img
                            alt=""
                            loading="lazy"
                            src={imgUrl(conversation.itemImage)}
                          />
                        ) : (
                          <span aria-hidden="true">📦</span>
                        )}
                        <span>{conversation.itemTitle}</span>
                      </span>
                      <span className="inbox-conversation-preview">
                        {conversation.lastMessagePreview || "Chưa có tin nhắn"}
                      </span>
                    </span>
                    {conversation.unreadCount > 0 && (
                      <span
                        aria-label={`${conversation.unreadCount} tin nhắn chưa đọc`}
                        className="inbox-unread-count"
                      >
                        {conversation.unreadCount}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </aside>

          {active ? (
            <section
              aria-label={`Trò chuyện với ${active.otherUserName}`}
              className={`inbox-chat-panel ${mobileChatOpen ? "" : "inbox-mobile-chat-hidden"} ${isDraggingImages ? "inbox-chat-panel--dragging" : ""}`}
              onDragOver={(event) => {
                if (Array.from(event.dataTransfer.types).includes("Files")) {
                  event.preventDefault()
                  setIsDraggingImages(true)
                }
              }}
              onDragLeave={() => setIsDraggingImages(false)}
              onDrop={(event) => {
                event.preventDefault()
                setIsDraggingImages(false)
                addImageFiles(event.dataTransfer.files)
              }}
            >
              {isDraggingImages && (
                <div className="inbox-drop-overlay" role="status">
                  Thả ảnh vào đây
                </div>
              )}
              <header className="inbox-chat-header">
                <Button
                  className="inbox-mobile-back"
                  onClick={() => setMobileChatOpen(false)}
                  type="button"
                  variant="ghost"
                >
                  ← Hộp thư
                </Button>
                <span className="inbox-avatar inbox-chat-avatar">
                  {(active.otherUserName || "?").charAt(0)}
                </span>
                <div className="inbox-chat-person">
                  <h2>{active.otherUserName}</h2>
                  <p>Đang trao đổi về sản phẩm</p>
                </div>
                <Button
                  className="inbox-active-product"
                  onClick={() => onOpenProduct(active.itemId)}
                  type="button"
                  variant="secondary"
                >
                  {active.itemImage ? (
                    <img alt="" loading="lazy" src={imgUrl(active.itemImage)} />
                  ) : (
                    <span aria-hidden="true">📦</span>
                  )}
                  <span>{active.itemTitle}</span>
                  <span aria-hidden="true">↗</span>
                </Button>
              </header>

              <div
                className="inbox-message-list"
                onScroll={handleMessagesScroll}
                ref={messagesRef}
                role="log"
                aria-label="Tin nhắn"
                aria-relevant="additions"
              >
                {loadingHistory ? (
                  <div className="inbox-message-loading" role="status">
                    {[0, 1, 2].map((row) => (
                      <Skeleton
                        className={`inbox-message-skeleton ${
                          row % 2 ? "inbox-message-skeleton--right" : ""
                        }`}
                        key={row}
                      />
                    ))}
                  </div>
                ) : historyError ? (
                  <EmptyState
                    action={
                      <Button
                        onClick={retryHistory}
                        type="button"
                        variant="secondary"
                      >
                        Thử tải lại
                      </Button>
                    }
                    className="inbox-message-empty"
                    description={historyError}
                    title="Không tải được tin nhắn"
                  />
                ) : messages.length === 0 ? (
                  <EmptyState
                    className="inbox-message-empty"
                    description="Gửi tin nhắn để bắt đầu trao đổi về sản phẩm."
                    icon="✉"
                    title="Chưa có tin nhắn"
                  />
                ) : (
                  messages.map((message, index) => {
                    const mine = message.senderId === user.id
                    const previous = messages[index - 1]
                    const next = messages[index + 1]
                    const groupedBefore =
                      previous?.senderId === message.senderId &&
                      dateKey(previous.createdAt) === dateKey(message.createdAt)
                    const groupedAfter =
                      next?.senderId === message.senderId &&
                      dateKey(next.createdAt) === dateKey(message.createdAt)
                    const newDay =
                      !previous ||
                      dateKey(previous.createdAt) !== dateKey(message.createdAt)

                    return (
                      <div key={message.id}>
                        {newDay && (
                          <div className="inbox-day-separator">
                            <span>{dayLabel(message.createdAt)}</span>
                          </div>
                        )}
                        <div
                          className={`inbox-message-row ${
                            mine
                              ? "inbox-message-row--mine"
                              : "inbox-message-row--other"
                          } ${groupedBefore ? "inbox-message-row--grouped" : ""}`}
                        >
                          {!mine && (
                            <span
                              aria-hidden="true"
                              className={`inbox-message-avatar ${
                                groupedBefore ? "inbox-message-avatar--spacer" : ""
                              }`}
                            >
                              {!groupedBefore &&
                                (active.otherUserName || "?").charAt(0)}
                            </span>
                          )}
                          <div
                            className={`inbox-message-bubble ${
                              mine
                                ? "inbox-message-bubble--mine"
                                : "inbox-message-bubble--other"
                            } ${
                              groupedBefore
                                ? mine
                                  ? "inbox-message-bubble--grouped-mine-before"
                                  : "inbox-message-bubble--grouped-other-before"
                                : ""
                            } ${
                              groupedAfter
                                ? mine
                                  ? "inbox-message-bubble--grouped-mine-after"
                                  : "inbox-message-bubble--grouped-other-after"
                                : ""
                            }`}
                          >
                            {message.content.trim() && <p>{message.content}</p>}
                            {!!message.attachments?.length && (
                              <div
                                className={`inbox-message-attachments ${
                                  message.attachments.length === 1
                                    ? "inbox-message-attachments--single"
                                    : ""
                                }`}
                              >
                                {message.attachments.map((attachment, attachmentIndex) => {
                                  const alt = `Ảnh ${attachmentIndex + 1} trong tin nhắn`
                                  return (
                                    <ChatAttachmentTile
                                      alt={alt}
                                      attachment={attachment}
                                      key={attachment.id}
                                      onOpen={() =>
                                        void openMessageImages(
                                          message.attachments ?? [],
                                          attachmentIndex,
                                        )
                                      }
                                    />
                                  )
                                })}
                              </div>
                            )}
                            <time
                              className="inbox-message-time"
                              dateTime={message.createdAt}
                            >
                              {time(message.createdAt)}
                            </time>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={endRef} />
              </div>
              {!isAtBottom && messages.length > 0 && (
                <Button
                  className="inbox-scroll-latest"
                  onClick={scrollToLatest}
                  type="button"
                  variant="secondary"
                >
                  ↓ Cuộn xuống tin mới nhất
                </Button>
              )}
              <form
                className="inbox-composer"
                onSubmit={(event) => {
                  event.preventDefault()
                  void sendMsg()
                }}
              >
                {activeAttachments.length > 0 && (
                  <div
                    aria-label="Ảnh đính kèm"
                    className="inbox-composer-attachments"
                  >
                    {activeAttachments.map((attachment, index) => (
                      <div className="inbox-image-draft" key={attachment.localId}>
                        <img alt={`Ảnh đính kèm ${index + 1}`} src={attachment.previewUrl} />
                        <div className="inbox-image-draft-status">
                          {attachment.status === "compressing" ? (
                            <span role="status">Đang nén ảnh...</span>
                          ) : attachment.status === "uploading" ? (
                            <>
                              <span role="status">Đang tải ảnh lên...</span>
                              <progress
                                aria-label={`Tiến trình tải ảnh ${index + 1}`}
                                max={100}
                                value={attachment.progress}
                              />
                            </>
                          ) : attachment.status === "uploaded" ? (
                            <span role="status">Ảnh đã sẵn sàng</span>
                          ) : (
                            <>
                              <span role="alert">{attachment.error}</span>
                              <Button
                                onClick={() =>
                                  void uploadDraft(
                                    attachment.conversationId,
                                    attachment.localId,
                                    attachment.file,
                                  )
                                }
                                type="button"
                                variant="ghost"
                              >
                                Thử lại
                              </Button>
                            </>
                          )}
                        </div>
                        <Button
                          aria-label={`Xóa ảnh đính kèm ${index + 1}`}
                          className="inbox-image-draft-remove"
                          disabled={sendingWithAttachments}
                          onClick={() => removeImageDraft(attachment)}
                          type="button"
                          variant="ghost"
                        >
                          ×
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                <input
                  aria-hidden="true"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  multiple
                  onChange={(event) => {
                    if (event.target.files) addImageFiles(event.target.files)
                    event.target.value = ""
                  }}
                  ref={fileInputRef}
                  tabIndex={-1}
                  type="file"
                />
                <Button
                  aria-label="Đính kèm ảnh"
                  className="inbox-attach-button"
                  disabled={activeAttachments.length >= 5 || sendingWithAttachments}
                  onClick={() => fileInputRef.current?.click()}
                  title="Ảnh JPG, PNG hoặc WEBP; tối đa 5 ảnh, 5MB mỗi ảnh"
                  type="button"
                  variant="secondary"
                >
                  ＋ Ảnh
                </Button>
                <Textarea
                  aria-label="Nhập tin nhắn"
                  className="inbox-composer-input"
                  onChange={(event) => setInput(event.target.value)}
                  onPaste={(event) => {
                    const pastedImages = Array.from(event.clipboardData.items)
                      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
                      .map((item) => item.getAsFile())
                      .filter((file): file is File => file !== null)
                    if (pastedImages.length > 0) {
                      event.preventDefault()
                      addImageFiles(pastedImages)
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault()
                      void sendMsg()
                    }
                  }}
                  placeholder="Nhập tin nhắn..."
                  rows={Math.min(5, Math.max(1, input.split("\n").length))}
                  value={input}
                />
                <Button
                  className="inbox-send-button"
                  disabled={
                    (!input.trim() && activeAttachments.length === 0) ||
                    sendingWithAttachments ||
                    activeAttachments.some(
                      (attachment) =>
                        attachment.status !== "uploaded" || !attachment.serverId,
                    )
                  }
                  type="submit"
                >
                  Gửi
                </Button>
              </form>
              <p className="inbox-composer-hint">
                Enter để gửi · Shift + Enter để xuống dòng
              </p>
              {isOpeningLightbox && (
                <p className="inbox-lightbox-loading" role="status">
                  Đang mở ảnh...
                </p>
              )}
            </section>
          ) : (
            <EmptyState
              className={`inbox-chat-empty inbox-mobile-chat-hidden`}
              description="Chọn một cuộc trò chuyện ở danh sách để xem tin nhắn."
              icon="💬"
              title="Chọn một cuộc trò chuyện"
            />
          )}
        </Card>
        {lightbox && (
          <Lightbox
            images={lightbox.images}
            initialIndex={lightbox.initialIndex}
            onClose={() => setLightbox(null)}
            open
          />
        )}
      </div>
    </main>
  )
}

// ═══════════════════════════════════════════════════════════════════════════════
// FOOTER
// ═══════════════════════════════════════════════════════════════════════════════
function Footer({ setScreen }: { setScreen: (s: Screen) => void }) {
  return (
    <footer className="bg-[#1D1B26] text-[#E9E3E0] mt-16">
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
    <div className="min-h-screen bg-[#FFF8F4] flex items-center justify-center px-4">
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
    <div className="min-h-screen bg-[#FFF8F4]">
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
    <div className="min-h-screen bg-[#FFF8F4]">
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
        foldVi(u.name).includes(foldVi(search)) ||
        (u.email ?? "").includes(search),
    )
  return (
    <div className="min-h-screen bg-[#FFF8F4]">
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
    <div className="min-h-screen bg-[#FFF8F4]">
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
    <div className="min-h-screen bg-[#FFF8F4]">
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
                      <PickBadge name={r.variantName} qty={r.quantity} />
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
    <div className="min-h-screen bg-[#FFF8F4]">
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
    <div className="min-h-screen bg-[#FFF8F4]">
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
  fallbackReason?: string
  /** Ảnh người dùng gửi kèm (data URL, chỉ để hiển thị) */
  imageUrl?: string
  /** Sản phẩm AI gợi ý */
  itemIds?: number[]
}

/** Thu nhỏ ảnh (cạnh dài tối đa 1280px, JPEG) trước khi gửi cho AI để tiết kiệm dung lượng. */
function shrinkImage(file: File, maxSide = 1280): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error("Không đọc được ảnh"))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error("Tệp không phải ảnh hợp lệ"))
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
        const canvas = document.createElement("canvas")
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext("2d")
        if (!ctx) return reject(new Error("Trình duyệt không hỗ trợ xử lý ảnh"))
        ctx.fillStyle = "#fff"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85)
        resolve({ dataUrl, base64: dataUrl.split(",")[1] ?? "", mimeType: "image/jpeg" })
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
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
      "↩ Đơn chưa thanh toán được hủy miễn phí. Đơn đã thanh toán: hủy sớm hơn {LATE_H} giờ trước ngày nhận được hoàn toàn bộ, hủy sát hơn mất {LATE_PCT}% tiền thuê cho chủ đồ. Khi bấm Hủy, hệ thống sẽ báo trước số tiền được hoàn.",
  },
  {
    keywords: ["phí", "fee", "hoa hồng", "commission"],
    reply:
      "💳 Phí dịch vụ nền tảng là {FEE_PCT} trên giá thuê. VD: thuê 1.000.000₫ → phí {FEE_1M}. Tiền cọc không bị tính phí dịch vụ.",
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

// Backend tra ve thong bao co chu "quá tải" khi Gemini bi 503/429
function isAiBusy(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : ""
  return /503|429|high demand|overloaded|UNAVAILABLE|RESOURCE_EXHAUSTED|quá tải/i.test(msg)
}

// Chi hien chi tiet loi ky thuat khi chay o may dev
const SHOW_AI_ERROR_DETAIL =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname)

function getAIReply(input: string, busy = false): string {
  const lower = input.toLowerCase()
  const match = AI_RESPONSES.find((r) =>
    r.keywords.some((k) => lower.includes(k)),
  )
  if (match)
    return match.reply
      .replace("{FEE_PCT}", feePct(currentFeeRate()))
      .replace("{FEE_1M}", fmt(Math.round(1_000_000 * currentFeeRate())))
      .replace("{LATE_H}", String(settingNum(publicSettingsCache, "late_cancel_hours")))
      .replace("{LATE_PCT}", String(settingNum(publicSettingsCache, "late_cancel_fee_pct", 0, 100)))
  if (busy) {
    return "⏳ Trợ lý AI đang bận vì có nhiều người dùng cùng lúc. Bạn thử lại sau ít phút nhé, hoặc hỏi nhanh về: đặt cọc, escrow, cách thuê, phí dịch vụ, KYC."
  }
  return getFallbackReply()
}

function AIChatWidget({
  user,
  items = [],
  onSelectItem,
}: {
  user: User | null
  items?: Item[]
  onSelectItem?: (item: Item) => void
}) {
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
  const [pendingImage, setPendingImage] = useState<{ dataUrl: string; base64: string; mimeType: string } | null>(null)
  const [imageError, setImageError] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)

  async function pickImage(file?: File) {
    setImageError("")
    if (!file) return
    if (!file.type.startsWith("image/")) {
      setImageError("Vui lòng chọn tệp ảnh")
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      setImageError("Ảnh quá lớn (tối đa 15 MB)")
      return
    }
    try {
      setPendingImage(await shrinkImage(file))
      inputRef.current?.focus()
    } catch (e) {
      setImageError(e instanceof Error ? e.message : "Không xử lý được ảnh")
    }
  }
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" })
      inputRef.current?.focus()
    }
  }, [open, messages])

  async function send(message = input) {
    const image = pendingImage
    const text = message.trim() || (image ? "Bạn xem giúp ảnh này và gợi ý món tương tự đang cho thuê nhé." : "")
    if (!text || typing) return
    const hhmm = () =>
      new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    setMessages((m) => [...m, { role: "user", text, time: hhmm(), imageUrl: image?.dataUrl }])
    setInput("")
    setPendingImage(null)
    setTyping(true)
    let response: ChatMessage
    try {
      const history = messages
        .slice(1)
        .slice(-10)
        .map((m) => ({
          role: m.role === "ai" ? "assistant" as const : "user" as const,
          content: m.text,
        }))
      const result = await api.ai.chat(
        text,
        history,
        image ? { base64: image.base64, mimeType: image.mimeType } : undefined,
      )
      if (!result.reply?.trim()) {
        throw new Error("Backend trả về câu trả lời trống.")
      }
      response = { role: "ai", text: result.reply.trim(), time: hhmm(), itemIds: result.itemIds ?? [] }
    } catch (error) {
      // Không giấu lỗi nữa: luôn cho người dùng biết vì sao AI chưa trả lời được.
      // Thông báo từ backend đã được viết sẵn cho người dùng (không lộ thông tin nội bộ).
      const status = error instanceof ApiError ? error.status : -1
      const busy = isAiBusy(error)
      const reason = busy
        ? "Trợ lý AI đang quá tải"
        : status === 0
          ? "Không kết nối được máy chủ"
          : status === 401
            ? "Bạn cần đăng nhập lại để dùng trợ lý AI"
            : error instanceof Error && error.message
              ? error.message.replace(/[.\s]+$/, "")
              : "Lỗi không xác định"
      const offline = getAIReply(text, busy)
      response = {
        role: "ai",
        text: `⚠️ ${reason}.\n\nTrong lúc chờ, đây là gợi ý nhanh: ${offline}`,
        time: hhmm(),
        fallbackReason: SHOW_AI_ERROR_DETAIL && error instanceof Error ? error.message : undefined,
      }
    }
    setMessages((m) => [...m, response])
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
          className="fixed bottom-24 right-4 z-50 w-[360px] max-w-[calc(100vw-32px)] bg-white rounded-2xl shadow-2xl border border-[#F1E4DC] flex flex-col overflow-hidden"
          style={{ height: 440 }}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#FF7A45] to-[#FF5428] px-5 py-3.5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
              ✦
            </div>
            <div>
              <p className="text-white text-sm font-semibold leading-none">
                Trợ lý Mượn AI
              </p>
              <p className="text-white/80 text-[10px] mt-0.5 font-mono">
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
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#FFF8F4]">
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
                  className={`max-w-[80%] whitespace-pre-line px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    m.role === "ai"
                      ? "bg-white text-[#071C24] rounded-tl-sm border border-[#DCE8E9]"
                      : "bg-[#FF5428] text-white rounded-tr-sm"
                  }`}
                >
                  {m.imageUrl && (
                    <img
                      src={m.imageUrl}
                      alt="Ảnh bạn gửi"
                      className="mb-2 max-h-48 w-full rounded-xl object-cover bg-white/20"
                    />
                  )}
                  {m.text}
                  {m.role === "ai" && !!m.itemIds?.length && (
                    <div className="mt-2.5 grid grid-cols-2 gap-2 whitespace-normal">
                      {m.itemIds
                        .map((id) => items.find((it) => it.id === id))
                        .filter((it): it is Item => !!it)
                        .map((it) => (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => {
                              onSelectItem?.(it)
                              setOpen(false)
                            }}
                            className="overflow-hidden rounded-xl border border-[#F1E4DC] bg-[#FFFAF7] text-left transition hover:border-[#FFB59C] hover:shadow-md"
                          >
                            <img src={it.images[0]} alt={it.title} className="h-20 w-full object-cover bg-[#F6EEE9]" />
                            <span className="block px-2 pt-1.5 text-[12px] font-semibold leading-tight text-[#1D1B26] line-clamp-2">
                              {it.title}
                            </span>
                            <span className="block px-2 pb-2 pt-0.5 text-[12px] font-bold text-[#FF5428]">
                              {fmt(it.dailyPrice)}
                              <span className="font-normal text-[#8A8693]">/ngày</span>
                            </span>
                          </button>
                        ))}
                    </div>
                  )}
                  {m.fallbackReason && (
                    <p className="mt-2 border-t border-[#F2C6BC] pt-2 text-xs text-[#A33B24]">
                      Phản hồi dự phòng — chưa nhận được câu trả lời từ AI.
                      Chi tiết: {m.fallbackReason}
                    </p>
                  )}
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
                  onClick={() => void send(q)}
                  disabled={typing}
                  className="text-[10px] px-2.5 py-1 rounded-full border border-[#E2E2E2] text-[#4A4A4A] hover:border-[#FF5428] hover:text-[#FF5428] transition-colors whitespace-nowrap"
                >
                  {q}
                </button>
              ))}
            </div>
          )}
          {/* Ảnh đang chờ gửi */}
          {(pendingImage || imageError) && (
            <div className="px-3 pt-2.5 bg-white border-t border-[#EBEBEB]">
              {pendingImage && (
                <div className="relative inline-block">
                  <img src={pendingImage.dataUrl} alt="Ảnh sẽ gửi" className="h-16 w-16 rounded-xl object-cover border border-[#F1E4DC]" />
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    aria-label="Bỏ ảnh"
                    className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#1D1B26] text-[11px] text-white"
                  >
                    ✕
                  </button>
                </div>
              )}
              {imageError && <p className="text-xs text-red-600">{imageError}</p>}
            </div>
          )}
          {/* Input */}
          <div className="px-3 py-3 border-t border-[#EBEBEB] bg-white flex gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void pickImage(e.target.files?.[0])
                e.target.value = ""
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={typing}
              title="Gửi ảnh cho AI"
              aria-label="Gửi ảnh cho AI"
              className="w-9 h-9 rounded-xl border border-[#F1E4DC] text-[#55525F] flex items-center justify-center hover:text-[#FF5428] hover:border-[#FFC3AD] disabled:opacity-40 transition-colors shrink-0"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="15" rx="2" />
                <circle cx="9" cy="11" r="2" />
                <path d="m21 17-5-5-8 8" />
              </svg>
            </button>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void send()}
              placeholder={pendingImage ? "Hỏi về ảnh này (tùy chọn)..." : "Hỏi hoặc gửi ảnh món cần thuê..."}
              className="flex-1 min-w-0 text-sm px-3 py-2 rounded-xl border border-[#E2E2E2] outline-none focus:border-[#FF5428] transition-colors"
            />
            <button
              onClick={() => void send()}
              disabled={typing || (!input.trim() && !pendingImage)}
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
// ═══════════════════════════════════════════════════════════════════════════════
// ĐĂNG KÝ NGƯỜI CHO THUÊ — 3 BƯỚC (học theo Kênh Người Bán Shopee)
//  1. Gian hàng  2. Nhận tiền  3. Xác minh danh tính (KYC)  → Hoàn tất
// Mỗi bước lưu ngay lên máy chủ: bấm "Để sau" không mất dữ liệu.
// ═══════════════════════════════════════════════════════════════════════════════
/** Mã BIN theo NAPAS (dùng để tạo mã VietQR). Ngân hàng phổ biến xếp trước. */
const BANKS: { bin: string; short: string; name: string }[] = [
  { bin: "970436", short: "Vietcombank", name: "Ngoại thương Việt Nam" },
  { bin: "970422", short: "MB Bank", name: "Quân đội" },
  { bin: "970407", short: "Techcombank", name: "Kỹ thương Việt Nam" },
  { bin: "970418", short: "BIDV", name: "Đầu tư và Phát triển" },
  { bin: "970415", short: "VietinBank", name: "Công thương Việt Nam" },
  { bin: "970405", short: "Agribank", name: "Nông nghiệp và PTNT" },
  { bin: "970416", short: "ACB", name: "Á Châu" },
  { bin: "970423", short: "TPBank", name: "Tiên Phong" },
  { bin: "970432", short: "VPBank", name: "Việt Nam Thịnh Vượng" },
  { bin: "970403", short: "Sacombank", name: "Sài Gòn Thương Tín" },
  { bin: "970437", short: "HDBank", name: "Phát triển TP.HCM" },
  { bin: "970441", short: "VIB", name: "Quốc tế" },
  { bin: "970443", short: "SHB", name: "Sài Gòn – Hà Nội" },
  { bin: "970448", short: "OCB", name: "Phương Đông" },
  { bin: "970426", short: "MSB", name: "Hàng Hải" },
  { bin: "970440", short: "SeABank", name: "Đông Nam Á" },
  { bin: "970431", short: "Eximbank", name: "Xuất nhập khẩu" },
  { bin: "970449", short: "LPBank", name: "Lộc Phát Việt Nam" },
  { bin: "970428", short: "Nam A Bank", name: "Nam Á" },
  { bin: "970409", short: "Bac A Bank", name: "Bắc Á" },
  { bin: "970425", short: "ABBANK", name: "An Bình" },
  { bin: "970419", short: "NCB", name: "Quốc Dân" },
  { bin: "970412", short: "PVcomBank", name: "Đại chúng Việt Nam" },
  { bin: "970438", short: "BaoViet Bank", name: "Bảo Việt" },
  { bin: "970452", short: "KienlongBank", name: "Kiên Long" },
  { bin: "970427", short: "VietABank", name: "Việt Á" },
  { bin: "970454", short: "BVBank", name: "Bản Việt" },
  { bin: "970433", short: "VietBank", name: "Việt Nam Thương Tín" },
  { bin: "970400", short: "Saigonbank", name: "Sài Gòn Công Thương" },
  { bin: "970424", short: "Shinhan Bank", name: "Shinhan Việt Nam" },
  { bin: "546034", short: "CAKE", name: "CAKE by VPBank" },
  { bin: "546035", short: "Ubank", name: "Ubank by VPBank" },
  { bin: "963388", short: "Timo", name: "Timo by Bản Việt" },
]

/** "Nguyễn Thu Hiền" → "NGUYEN THU HIEN" (dạng tên in trên tài khoản ngân hàng) */
function toBankName(s: string) {
  return s
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toUpperCase()
    .replace(/[^A-Z ]/g, " ")
    .replace(/\s+/g, " ")
    .trimStart()
}

type OnboardStep = 1 | 2 | 3 | 4

function onboardingStepFor(profile: OwnerProfile | null, kyc: string): OnboardStep {
  const s = profile?.onboardingStep ?? 0
  if (s < 1) return 1
  if (s < 2) return 2
  if (kyc === "none" || kyc === "rejected" || !kyc) return 3
  return 4
}

/** Số bước đã xong (0–3) để hiện thanh tiến độ */
function onboardingDone(profile: OwnerProfile | null, kyc: string) {
  const s = profile?.onboardingStep ?? 0
  return (s >= 1 ? 1 : 0) + (s >= 2 ? 1 : 0) + (kyc === "pending" || kyc === "verified" ? 1 : 0)
}

function OnboardStepper({ step }: { step: OnboardStep }) {
  const labels = ["Gian hàng", "Nhận tiền", "Xác minh"]
  return (
    <ol className="flex items-center gap-2" aria-label="Tiến độ đăng ký">
      {labels.map((label, i) => {
        const n = (i + 1) as OnboardStep
        const done = step > n
        const current = step === n
        return (
          <li key={label} className="flex flex-1 items-center gap-2 last:flex-none">
            <span
              className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-xs font-bold ${
                done ? "bg-emerald-500 text-white" : current ? "bg-[#FF5428] text-white" : "border border-[#E6DCD6] text-[#8A8693]"
              }`}
              aria-current={current ? "step" : undefined}
            >
              {done ? "✓" : n}
            </span>
            <span className={`text-xs whitespace-nowrap ${current ? "font-semibold text-[#1D1B26]" : "text-[#8A8693]"} ${current ? "" : "hidden sm:inline"}`}>
              {label}
            </span>
            {i < labels.length - 1 && <span className={`h-px flex-1 ${done ? "bg-emerald-400" : "bg-[#EDE3DD]"}`} />}
          </li>
        )
      })}
    </ol>
  )
}

function OwnerOnboardingWizard({
  open,
  user,
  profile,
  startStep,
  bankOnly,
  onClose,
  onSaved,
  onKycSent,
  onDone,
}: {
  open: boolean
  user: User
  profile: OwnerProfile | null
  startStep?: OnboardStep
  /** Chỉ mở để đổi tài khoản nhận tiền (từ trang Tài khoản) */
  bankOnly?: boolean
  onClose: () => void
  onSaved: (p: OwnerProfile) => void
  onKycSent: () => void
  onDone: (go: "add" | "products") => void
}) {
  const [step, setStep] = useState<OnboardStep>(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  // Bước 1
  const [shopName, setShopName] = useState("")
  const [city, setCity] = useState("")
  const [district, setDistrict] = useState("")
  const [address, setAddress] = useState("")
  const [pickup, setPickup] = useState(true)
  const [ship, setShip] = useState(false)
  // Bước 2
  const [bankBin, setBankBin] = useState("")
  const [accountNo, setAccountNo] = useState("")
  const [accountName, setAccountName] = useState("")
  const [otp, setOtp] = useState("")
  const [otpSentAt, setOtpSentAt] = useState(0)
  const [now, setNow] = useState(Date.now())
  // Bước 3
  const [kycImages, setKycImages] = useState({ front: "", back: "", selfie: "" })
  const [kycUploading, setKycUploading] = useState<string | null>(null)

  const hasBank = Boolean(profile?.hasBank)
  const editingBank = hasBank && (bankBin !== "" || accountNo !== "" || accountName !== "")

  // Mỗi lần mở: điền sẵn từ hồ sơ đã lưu và nhảy tới bước còn dở
  useEffect(() => {
    if (!open) return
    setError("")
    setStep(startStep ?? onboardingStepFor(profile, user.kycStatus))
    setShopName(profile?.shopName || user.name || "")
    setCity(profile?.city || user.city || "")
    setDistrict(profile?.district || "")
    setAddress(profile?.addressDetail || "")
    setPickup(profile?.deliveryPickup ?? true)
    setShip(profile?.deliveryShip ?? false)
    setBankBin(hasBank ? "" : profile?.bankBin || "")
    setAccountNo("")
    setAccountName(hasBank ? "" : toBankName(user.name || ""))
    setOtp("")
    setKycImages({ front: "", back: "", selfie: "" })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Đếm ngược "Gửi lại mã"
  useEffect(() => {
    if (!otpSentAt) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [otpSentAt])
  const otpWait = otpSentAt ? Math.max(0, 60 - Math.floor((now - otpSentAt) / 1000)) : 0

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : ""
    return () => {
      document.body.style.overflow = ""
    }
  }, [open])

  if (!open) return null

  const bank = BANKS.find((b) => b.bin === bankBin)
  const nameMismatch =
    accountName.trim().length > 3 && toBankName(user.name || "").trim() !== accountName.trim()

  async function run(fn: () => Promise<void>) {
    setError("")
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Có lỗi xảy ra, vui lòng thử lại")
    } finally {
      setBusy(false)
    }
  }

  function saveShop() {
    if (shopName.trim().length < 2) return setError("Tên gian hàng cần ít nhất 2 ký tự")
    if (!city) return setError("Vui lòng chọn thành phố")
    if (!district.trim()) return setError("Vui lòng nhập quận/huyện")
    if (address.trim().length < 5) return setError("Vui lòng nhập số nhà, tên đường")
    if (!pickup && !ship) return setError("Chọn ít nhất một hình thức giao nhận")
    void run(async () => {
      const p = await api.ownerProfile.saveShop({
        shopName: shopName.trim(),
        city,
        district: district.trim(),
        addressDetail: address.trim(),
        deliveryPickup: pickup,
        deliveryShip: ship,
      })
      onSaved(p)
      setStep(2)
    })
  }

  function sendOtp() {
    void run(async () => {
      await api.ownerProfile.sendBankOtp()
      setOtpSentAt(Date.now())
      setNow(Date.now())
    })
  }

  function saveBank() {
    // Đã có tài khoản và không sửa gì → giữ nguyên, sang bước sau
    if (hasBank && !editingBank) {
      if (bankOnly) return onClose()
      return setStep(3)
    }
    if (!bank) return setError("Vui lòng chọn ngân hàng")
    if (!/^\d{6,19}$/.test(accountNo)) return setError("Số tài khoản chỉ gồm chữ số, dài 6–19 số")
    if (accountName.trim().split(" ").length < 2) return setError("Ghi đầy đủ họ tên chủ tài khoản, ví dụ NGUYEN THU HIEN")
    if (hasBank && !/^\d{6}$/.test(otp)) return setError("Nhập mã OTP 6 số đã gửi về email để đổi tài khoản")
    void run(async () => {
      const p = await api.ownerProfile.saveBank({
        bankBin: bank.bin,
        bankName: bank.short,
        accountNo,
        accountName: accountName.trim(),
        otp: hasBank ? otp : undefined,
      })
      onSaved(p)
      if (bankOnly) onClose()
      else setStep(3)
    })
  }

  async function uploadKyc(key: keyof typeof kycImages, file?: File) {
    if (!file) return
    if (!file.type.startsWith("image/")) return setError("Vui lòng chọn tệp hình ảnh")
    if (file.size > 5 * 1024 * 1024) return setError("Ảnh không được vượt quá 5 MB")
    setError("")
    setKycUploading(key)
    try {
      const url = await api.upload(file)
      setKycImages((c) => ({ ...c, [key]: url }))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được ảnh")
    } finally {
      setKycUploading(null)
    }
  }

  function submitKyc() {
    if (!kycImages.front || !kycImages.back || !kycImages.selfie) return setError("Cần đủ 3 ảnh: mặt trước, mặt sau CCCD và ảnh chân dung")
    void run(async () => {
      await api.kyc.submit({ idFrontUrl: kycImages.front, idBackUrl: kycImages.back, selfieUrl: kycImages.selfie })
      onKycSent()
      setStep(4)
    })
  }

  const kyc = user.kycStatus
  const title = bankOnly
    ? "Tài khoản nhận tiền"
    : step === 1
      ? "Thông tin gian hàng"
      : step === 2
        ? "Tài khoản nhận tiền"
        : step === 3
          ? "Xác minh danh tính"
          : "Gian hàng đã sẵn sàng"

  // Nút chính ở chân khung (ghim cuối màn hình trên điện thoại)
  const primary =
    step === 1
      ? { label: "Tiếp tục", onClick: saveShop }
      : step === 2
        ? { label: bankOnly ? "Lưu tài khoản" : hasBank && !editingBank ? "Giữ nguyên, tiếp tục" : "Tiếp tục: Xác minh", onClick: saveBank }
        : step === 3
          ? kyc === "pending" || kyc === "verified"
            ? { label: "Tiếp tục", onClick: () => setStep(4) }
            : { label: "Gửi xác minh", onClick: submitKyc }
          : { label: "Đăng sản phẩm đầu tiên", onClick: () => onDone("add") }

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-2 text-sm transition ${
      active ? "border-[#FF5428] bg-[#FFF1EB] font-semibold text-[#C2410C]" : "border-[#E6DCD6] bg-white text-[#55525F]"
    }`
  const inputCls = "input w-full"
  const labelCls = "mb-1.5 block text-xs font-semibold text-[#55525F]"

  return (
    <div
      className="fixed inset-0 z-[80] flex items-stretch justify-center bg-[#1D1B26]/45 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex h-full w-full flex-col bg-white sm:h-auto sm:max-h-[92vh] sm:max-w-[560px] sm:rounded-3xl sm:shadow-2xl">
        {/* Đầu khung */}
        <div className="flex-none border-b border-[#F1E4DC] px-5 pb-4 pt-5 sm:px-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#FF5428]">
              {bankOnly ? "Cài đặt nhận tiền" : "Trở thành người cho thuê"}
            </p>
            <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-full p-1.5 text-[#8A8693] hover:bg-[#F6EEE9]">
              ✕
            </button>
          </div>
          {!bankOnly && <OnboardStepper step={step} />}
          <h2 className="mt-4 text-xl font-bold text-[#1D1B26]">{title}</h2>
        </div>

        {/* Nội dung */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {step === 1 && (
            <div className="grid gap-4">
              <div>
                <label className={labelCls} htmlFor="ob-shop">Tên gian hàng</label>
                <input id="ob-shop" className={inputCls} value={shopName} maxLength={60} onChange={(e) => setShopName(e.target.value)} placeholder="Studio Thu Hiền" />
                <p className="mt-1 text-xs text-[#8A8693]">Người thuê sẽ thấy tên này trên sản phẩm của bạn.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls} htmlFor="ob-city">Thành phố</label>
                  <select id="ob-city" className={inputCls} value={city} onChange={(e) => setCity(e.target.value)}>
                    <option value="">Chọn thành phố</option>
                    {CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls} htmlFor="ob-district">Quận/huyện</label>
                  <input id="ob-district" className={inputCls} value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Hà Đông" />
                </div>
              </div>
              <div>
                <label className={labelCls} htmlFor="ob-addr">Địa chỉ nhận/giao đồ</label>
                <input id="ob-addr" className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Số 12, ngõ 5, đường Quang Trung" />
                <p className="mt-1 text-xs text-[#8A8693]">Chỉ gửi cho người thuê sau khi đơn được thanh toán.</p>
              </div>
              <div>
                <span className={labelCls}>Hình thức giao nhận</span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" aria-pressed={pickup} className={chip(pickup)} onClick={() => setPickup((v) => !v)}>
                    {pickup ? "✓ " : ""}Khách đến lấy
                  </button>
                  <button type="button" aria-pressed={ship} className={chip(ship)} onClick={() => setShip((v) => !v)}>
                    {ship ? "✓ " : ""}Giao tận nơi
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-4">
              {hasBank && (
                <div className="rounded-2xl border border-[#F1E4DC] bg-[#FFFAF7] p-4 text-sm">
                  <p className="text-xs text-[#8A8693]">Đang nhận tiền vào</p>
                  <p className="mt-0.5 font-semibold text-[#1D1B26]">
                    {profile?.bankName} · {profile?.bankAccountNoMasked}
                  </p>
                  <p className="text-[#55525F]">{profile?.bankAccountName}</p>
                  {!editingBank && <p className="mt-2 text-xs text-[#8A8693]">Muốn đổi tài khoản? Điền thông tin mới bên dưới, cần mã OTP gửi về {user.email}.</p>}
                </div>
              )}
              <div>
                <label className={labelCls} htmlFor="ob-bank">{hasBank ? "Ngân hàng mới" : "Ngân hàng"}</label>
                <select id="ob-bank" className={inputCls} value={bankBin} onChange={(e) => setBankBin(e.target.value)}>
                  <option value="">Chọn ngân hàng</option>
                  {BANKS.map((b) => (
                    <option key={b.bin} value={b.bin}>{b.short} — {b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="ob-acc">Số tài khoản</label>
                <input
                  id="ob-acc"
                  className={inputCls}
                  inputMode="numeric"
                  autoComplete="off"
                  value={accountNo}
                  maxLength={19}
                  onChange={(e) => setAccountNo(e.target.value.replace(/\D/g, ""))}
                  placeholder="0987654321"
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="ob-name">Tên chủ tài khoản</label>
                <input
                  id="ob-name"
                  className={`${inputCls} uppercase tracking-wide`}
                  autoComplete="off"
                  value={accountName}
                  maxLength={50}
                  onChange={(e) => setAccountName(toBankName(e.target.value))}
                  placeholder="NGUYEN THU HIEN"
                />
                <p className={`mt-1 text-xs ${nameMismatch ? "text-amber-700" : "text-[#8A8693]"}`}>
                  {nameMismatch
                    ? `Khác tên tài khoản của bạn (${toBankName(user.name || "")}). Tên chủ tài khoản phải trùng tên trên CCCD, nếu không Admin sẽ không chuyển tiền.`
                    : "Tự viết hoa không dấu. Phải trùng tên trên CCCD."}
                </p>
              </div>
              {hasBank && editingBank && (
                <div>
                  <label className={labelCls} htmlFor="ob-otp">Mã OTP</label>
                  <div className="flex gap-2">
                    <input
                      id="ob-otp"
                      className={`${inputCls} tracking-[0.4em]`}
                      inputMode="numeric"
                      value={otp}
                      maxLength={6}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="••••••"
                    />
                    <button type="button" onClick={sendOtp} disabled={busy || otpWait > 0} className="mc-btn-soft flex-none whitespace-nowrap disabled:opacity-50">
                      {otpWait > 0 ? `Gửi lại (${otpWait}s)` : otpSentAt ? "Gửi lại mã" : "Gửi mã"}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-[#8A8693]">Mã gửi về {user.email}, hiệu lực 5 phút.</p>
                </div>
              )}
              <div className="flex gap-2.5 rounded-2xl bg-emerald-50 p-3.5 text-xs leading-relaxed text-emerald-800">
                <span aria-hidden="true">🔒</span>
                <span>Chỉ dùng để chuyển tiền thuê cho bạn sau mỗi đơn hoàn thành. Mỗi lần đổi tài khoản cần mã OTP và bạn sẽ nhận thông báo.</span>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-4">
              {kyc === "pending" || kyc === "verified" ? (
                <div className={`rounded-2xl p-4 text-sm ${kyc === "verified" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                  {kyc === "verified" ? "✓ Danh tính của bạn đã được xác minh." : "⏳ Hồ sơ đã gửi, Admin sẽ duyệt trong 1–2 ngày làm việc."}
                </div>
              ) : (
                <>
                  {kyc === "rejected" && (
                    <p className="rounded-2xl bg-red-50 p-3.5 text-sm text-red-700">
                      Hồ sơ trước bị từ chối{user.kycRejectedReason ? `: ${user.kycRejectedReason}` : ""}. Vui lòng chụp lại.
                    </p>
                  )}
                  <p className="text-sm text-[#55525F]">
                    Chụp rõ nét, đủ 4 góc, không bị lóa. Thông tin chỉ dùng để xác minh và được bảo mật.
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {([
                      ["front", "Mặt trước CCCD"],
                      ["back", "Mặt sau CCCD"],
                      ["selfie", "Ảnh chân dung"],
                    ] as const).map(([key, label]) => (
                      <label
                        key={key}
                        className="relative flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl border border-dashed border-[#E6DCD6] bg-[#FFFAF7] p-2 text-center text-xs text-[#55525F] hover:border-[#FF5428]"
                      >
                        {kycImages[key] ? (
                          <img src={imgUrl(kycImages[key])} alt={label} className="absolute inset-0 h-full w-full object-cover" />
                        ) : kycUploading === key ? (
                          <Spinner />
                        ) : (
                          <>
                            <span className="text-2xl" aria-hidden="true">{key === "selfie" ? "🤳" : "🪪"}</span>
                            <span className="font-medium">{label}</span>
                            <span className="text-[11px] text-[#8A8693]">Bấm để chọn ảnh</span>
                          </>
                        )}
                        <input type="file" accept="image/*" className="sr-only" onChange={(e) => void uploadKyc(key, e.target.files?.[0])} />
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="grid gap-3">
              <p className="text-sm text-[#55525F]">Bạn đã hoàn tất đăng ký. Việc tiếp theo:</p>
              {[
                ["✓", "Thông tin gian hàng", "Đã lưu", "text-emerald-600"],
                ["✓", "Tài khoản nhận tiền", profile?.bankName ? `${profile.bankName} · ${profile.bankAccountNoMasked ?? ""}` : "Đã lưu", "text-emerald-600"],
                kyc === "verified"
                  ? ["✓", "Xác minh danh tính", "Đã duyệt", "text-emerald-600"]
                  : ["⏳", "Xác minh danh tính", "Đang chờ Admin duyệt (1–2 ngày)", "text-amber-600"],
              ].map(([icon, label, sub, cls]) => (
                <div key={label} className="flex items-center gap-3 rounded-2xl border border-[#F1E4DC] p-3.5">
                  <span className={`text-lg ${cls}`} aria-hidden="true">{icon}</span>
                  <div>
                    <p className="text-sm font-semibold text-[#1D1B26]">{label}</p>
                    <p className="text-xs text-[#8A8693]">{sub}</p>
                  </div>
                </div>
              ))}
              {kyc !== "verified" && (
                <p className="rounded-2xl bg-[#FFF8F4] p-3.5 text-xs leading-relaxed text-[#55525F]">
                  Bạn có thể soạn sản phẩm ngay bây giờ. Sản phẩm được lưu ở dạng <b>bản nháp</b> và tự chuyển sang chờ duyệt khi KYC được duyệt.
                </p>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}
        </div>

        {/* Chân khung: ghim cuối màn hình */}
        <div className="flex flex-none gap-2.5 border-t border-[#F1E4DC] bg-white px-5 py-4 sm:rounded-b-3xl sm:px-7">
          {step === 4 ? (
            <button type="button" onClick={() => onDone("products")} className="mc-btn-soft flex-1 whitespace-nowrap">
              Để sau
            </button>
          ) : step > 1 && !bankOnly ? (
            <button type="button" onClick={() => { setError(""); setStep((s) => (s - 1) as OnboardStep) }} className="mc-btn-soft flex-1">
              Quay lại
            </button>
          ) : (
            <button type="button" onClick={onClose} className="mc-btn-soft flex-1">
              {bankOnly ? "Hủy" : "Để sau"}
            </button>
          )}
          <button type="button" onClick={primary.onClick} disabled={busy} className="btn-primary flex flex-[2] items-center justify-center gap-2 disabled:opacity-60">
            {busy && <Spinner sm />} {primary.label}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Thanh nhắc hoàn thiện gian hàng (hiện ở khu vực chủ đồ khi chưa xong 3 bước) */
function OwnerSetupBanner({
  profile,
  user,
  onContinue,
}: {
  profile: OwnerProfile | null
  user: User
  onContinue: () => void
}) {
  const done = onboardingDone(profile, user.kycStatus)
  if (done >= 3 && user.kycStatus === "verified") return null
  const waitingKyc = done >= 3 && user.kycStatus === "pending"
  return (
    <div className="mx-auto max-w-7xl px-5 pt-6">
      <div className={`flex flex-wrap items-center gap-4 rounded-2xl border p-4 ${waitingKyc ? "border-amber-200 bg-amber-50" : "border-[#FFD3C2] bg-[#FFF4EE]"}`}>
        <div className="min-w-[200px] flex-1">
          <p className="text-sm font-semibold text-[#1D1B26]">
            {waitingKyc ? "Đang chờ duyệt xác minh danh tính" : `Hoàn thiện gian hàng · ${done}/3 bước`}
          </p>
          <p className="mt-0.5 text-xs text-[#55525F]">
            {waitingKyc
              ? "Bạn vẫn soạn được sản phẩm. Sản phẩm sẽ tự gửi duyệt khi KYC được duyệt."
              : user.kycStatus === "rejected"
                ? "Hồ sơ KYC bị từ chối, vui lòng gửi lại để bắt đầu cho thuê."
                : "Xong cả 3 bước để sản phẩm của bạn được hiển thị cho người thuê."}
          </p>
          <div className="mt-2.5 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-[#FF5428] transition-all" style={{ width: `${(done / 3) * 100}%` }} />
          </div>
        </div>
        {!waitingKyc && (
          <button type="button" onClick={onContinue} className="btn-primary px-5">
            Tiếp tục
          </button>
        )}
      </div>
    </div>
  )
}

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
  // Phân loại + số lượng của đơn đang thanh toán; cartItemId khi đi từ giỏ hàng
  const [checkoutPick, setCheckoutPick] = useState<(RentPick & { cartItemId?: number }) | undefined>()
  // Nhiều món từ giỏ hàng (null = đặt một món như cũ)
  const [checkoutLines, setCheckoutLines] = useState<CheckoutLine[] | null>(null)
  const [resumeCheckoutAfterAuth, setResumeCheckoutAfterAuth] = useState(false)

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

  // 5) Tự cập nhật mỗi 15 giây (và ngay khi quay lại tab): đơn mới, trạng thái đơn, giải ngân, giỏ hàng
  const knownOwnerRentals = useRef<Set<string> | null>(null)
  useEffect(() => {
    knownOwnerRentals.current = null
  }, [user?.id])
  useLiveRefresh(
    () => {
      if (!user) return
      Promise.all([api.rentals.mine(), user.isOwner ? api.rentals.owner() : Promise.resolve([] as Rental[])])
        .then(([a, b]) => {
          const m = new Map<string, Rental>()
          ;[...a, ...b].forEach((r) => m.set(r.id, r))
          setAllRentals([...m.values()])
          // Chủ đồ: báo ngay khi có đơn mới đặt (không cần F5)
          const ids = new Set(b.map((r) => r.id))
          const before = knownOwnerRentals.current
          if (before) {
            const fresh = b.filter((r) => !before.has(r.id) && (r.status as string) !== "pending_payment")
            if (fresh.length === 1) addToast(`Có đơn thuê mới ${fresh[0].id}: ${fresh[0].itemTitle}`, "success")
            else if (fresh.length > 1) addToast(`Có ${fresh.length} đơn thuê mới`, "success")
          }
          knownOwnerRentals.current = ids
        })
        .catch(() => {})
      if (user.isOwner) {
        api.payouts.mine().then(setAllPayouts).catch(() => {})
        api.items
          .mine()
          .then((mine) =>
            setAllItems((prev) => {
              const m = new Map<number, Item>()
              ;[...prev, ...mine].forEach((i) => m.set(i.id, i))
              return [...m.values()]
            }),
          )
          .catch(() => {})
      }
      refreshCart()
    },
    15000,
    [user?.id, user?.isOwner],
  )

  // Owner-profile registry — mirrors a future OWNER_PROFILES DB table
  const [ownerProfiles, setOwnerProfiles] =
    useState<OwnerProfile[]>(OWNER_PROFILES)
  const [showBecomeOwner, setShowBecomeOwner] = useState(false)
  // Đăng ký người cho thuê 3 bước
  const [myOwnerProfile, setMyOwnerProfile] = useState<OwnerProfile | null>(null)
  const [onboardBankOnly, setOnboardBankOnly] = useState(false)
  const [onboardStart, setOnboardStart] = useState<OnboardStep | undefined>(undefined)
  useEffect(() => {
    if (!user?.isOwner) {
      setMyOwnerProfile(null)
      return
    }
    let alive = true
    api.ownerProfile
      .me()
      .then((p) => alive && setMyOwnerProfile(p))
      .catch(() => alive && setMyOwnerProfile(null))
    return () => {
      alive = false
    }
  }, [user?.id, user?.isOwner])
  function openOnboarding(opts?: { bankOnly?: boolean; start?: OnboardStep }) {
    setOnboardBankOnly(Boolean(opts?.bankOnly))
    setOnboardStart(opts?.start)
    setShowBecomeOwner(true)
  }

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
    // Thông báo: 15 giây một lần khi tab đang mở, và ngay khi quay lại tab
    const t = setInterval(() => document.visibilityState === "visible" && load(), 15000)
    const onBack = () => document.visibilityState === "visible" && load()
    window.addEventListener("focus", onBack)
    document.addEventListener("visibilitychange", onBack)
    return () => {
      clearInterval(t)
      window.removeEventListener("focus", onBack)
      document.removeEventListener("visibilitychange", onBack)
    }
  }, [user?.id])

  function addNotif(msg: string) {
    setNotifs((n) => [{ message: msg, read: false, time: "Vừa xong" }, ...n])
    addToast(msg)
  }

  function handleAuth(u: User) {
    setUser(u)
    const resumeCheckout = resumeCheckoutAfterAuth && checkoutItem !== null
    setResumeCheckoutAfterAuth(false)
    const openOwner = !resumeCheckout && authMode === "owner" && u.isOwner
    setArea(openOwner ? "owner" : "renter")
    setScreen(
      resumeCheckout ? "checkout" : openOwner ? "owner_products" : "home",
    )
    if (authMode === "owner" && !u.isOwner) openOnboarding()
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
    openOnboarding()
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
  async function openConversationProduct(itemId: number) {
    const existingItem = allItems.find((item) => item.id === itemId)
    if (existingItem) {
      setArea("renter")
      handleSelect(existingItem)
      return
    }
    try {
      const item = await api.items.get(itemId)
      setArea("renter")
      handleSelect(item)
    } catch (e: any) {
      addToast(e.message, "error")
    }
  }
  async function handleAddToCart(item: Item, start: string, end: string, pick?: RentPick) {
    try {
      await api.commerce.addToCart(item.id, start, end, pick?.variantId, pick?.qty)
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
  function handleCheckout(item: Item, start: string, end: string, pick?: RentPick & { cartItemId?: number }) {
    setCheckoutItem(item)
    setCheckoutDates({ start, end })
    setCheckoutPick(pick)
    setCheckoutLines(null)
    if (!user) {
      setAuthMode("renter")
      setResumeCheckoutAfterAuth(true)
      setScreen("auth")
      return
    }
    setScreen("checkout")
  }
  /** Thanh toán nhiều dòng trong giỏ cùng lúc */
  function handleCheckoutLines(lines: CheckoutLine[]) {
    if (!lines.length) return
    if (lines.length === 1) {
      const l = lines[0]
      handleCheckout(l.item, l.start, l.end, { ...(l.pick ?? { variantId: null, qty: 1 }), cartItemId: l.cartItemId })
      return
    }
    setCheckoutItem(lines[0].item)
    setCheckoutDates({ start: lines[0].start, end: lines[0].end })
    setCheckoutPick(undefined)
    setCheckoutLines(lines)
    setScreen("checkout")
  }
  const [lastRental, setLastRental] = useState<Rental | null>(null)
  const [lastRentalsExtra, setLastRentalsExtra] = useState<Rental[]>([])
  const [editingItem, setEditingItem] = useState<Item | null>(null)

  function handleBookingConfirm(rentals: Rental[]) {
    if (!rentals.length) return
    if (checkoutLines) {
      // Nhiều món từ giỏ → bỏ đúng các dòng đã đặt
      Promise.all(checkoutLines.filter((l) => l.cartItemId).map((l) => api.commerce.removeCartLine(l.cartItemId!)))
        .then(refreshCart)
        .catch(() => refreshCart())
    } else {
      // Đặt từ giỏ → bỏ đúng dòng đó; đặt thẳng sản phẩm một loại → bỏ sản phẩm khỏi giỏ như trước
      const removal = checkoutPick?.cartItemId
        ? api.commerce.removeCartLine(checkoutPick.cartItemId)
        : checkoutItem && !isMulti(checkoutItem)
          ? api.commerce.removeFromCart(rentals[0].itemId)
          : null
      removal?.then(refreshCart).catch(() => {})
    }
    setAllRentals((rs) => [...rentals, ...rs])
    setLastRental(rentals[0])
    setLastRentalsExtra(rentals.slice(1))
    addNotif(
      rentals.length > 1
        ? `${rentals.length} đơn (${rentals.map((r) => r.id).join(", ")}) đã được gửi cho chủ đồ`
        : `Đơn ${rentals[0].id} đã được gửi cho ${rentals[0].ownerName}`,
    )
    setCheckoutLines(null)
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
  const [cancelReq, setCancelReq] = useState<{ rental: Rental; mode: CancelMode } | null>(null)
  const [evidenceReq, setEvidenceReq] = useState<{
    id: string
    action: "DELIVERED" | "RETURNED"
  } | null>(null)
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
      no_show: "NO_SHOW",
    }
    const action = map[status] ?? (isOwner ? "REJECT" : "CANCEL") // "cancelled"
    // Giao đồ / trả đồ: bắt buộc chụp ảnh tình trạng -> mở hộp chụp ảnh thay vì gọi API ngay
    if (action === "DELIVERED" || action === "RETURNED") {
      setEvidenceReq({ id, action })
      return
    }
    // Hủy / từ chối / khách không đến: mở hộp thoại chọn lý do + xem trước tiền hoàn
    if (action === "CANCEL" || action === "REJECT" || action === "NO_SHOW") {
      setCancelReq({ rental: r, mode: action === "CANCEL" ? "renter" : action === "REJECT" ? "owner_reject" : "no_show" })
      return
    }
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
        variantLabel: data.variantLabel,
        minQuantity: data.minQuantity,
        variants: data.variants,
        deliveryEnabled: (data as DeliveryOptions).deliveryEnabled,
        deliveryFee: (data as DeliveryOptions).deliveryFee,
        freeSameDistrict: (data as DeliveryOptions).freeSameDistrict,
        freeDeliveryMin: (data as DeliveryOptions).freeDeliveryMin,
      } as Parameters<typeof api.items.create>[0])
      setAllItems((is) => [item, ...is])
      addToast(
        item.status === "draft"
          ? "Đã lưu bản nháp. Sản phẩm tự gửi duyệt khi KYC của bạn được duyệt."
          : "Sản phẩm đã gửi duyệt!",
        "success",
      )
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
  const shellScreens: Screen[] =
    area === "owner"
      ? ["owner_products", "owner_orders", "owner_payouts", "owner_account", "kyc"]
      : ["account", "my_orders", "cart"]
  const inShell = !!user && shellScreens.includes(screen)
  const shell = (node: React.ReactNode) =>
    inShell && user ? (
      <AreaShell
        user={user}
        area={area}
        screen={screen}
        setScreen={setScreen}
        onLogout={handleLogout}
        onBecomeOwner={handleBecomeOwnerClick}
        onSwitchArea={() => {
          if (area === "owner") {
            setArea("renter")
            setScreen("account")
          } else {
            setArea("owner")
            setScreen("owner_products")
          }
        }}
        badges={
          area === "owner"
            ? { owner_orders: allRentals.filter((r) => r.ownerId === user.id && r.status === "escrow_held").length }
            : { cart: cartCount }
        }
      >
        {area === "owner" && (
          <OwnerSetupBanner profile={myOwnerProfile} user={user} onContinue={() => openOnboarding()} />
        )}
        {node}
      </AreaShell>
    ) : (
      node
    )

  return (
    <div className="min-h-screen bg-[#FFF8F4]">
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
          onSearch={(q) => handleCatalogSearch(q, "")}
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

      {/* Đăng ký người cho thuê 3 bước — hiện trên mọi màn hình */}
      {user && (
        <OwnerOnboardingWizard
          open={showBecomeOwner}
          user={user}
          profile={myOwnerProfile}
          startStep={onboardStart}
          bankOnly={onboardBankOnly}
          onClose={() => {
            setShowBecomeOwner(false)
            // Đã lưu ít nhất bước 1 thì đưa vào khu vực chủ đồ, thanh tiến độ sẽ nhắc làm tiếp
            if (!onboardBankOnly && myOwnerProfile && area !== "owner") {
              setArea("owner")
              setScreen("owner_products")
            }
          }}
          onSaved={(p) => {
            setMyOwnerProfile(p)
            setOwnerProfiles((ps) => [...ps.filter((x) => x.userId !== p.userId), p])
            setUser((u) => (u ? { ...u, isOwner: true } : u))
            if (onboardBankOnly) addToast("Đã cập nhật tài khoản nhận tiền", "success")
          }}
          onKycSent={() => setUser((u) => (u ? { ...u, kycStatus: "pending" } : u))}
          onDone={(go) => {
            setShowBecomeOwner(false)
            setArea("owner")
            setScreen(go === "add" ? "owner_add" : "owner_products")
            addToast("Chúc mừng! Bạn đã trở thành Người cho thuê 🎉", "success")
          }}
        />
      )}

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
          key={`${catalogSearch}|${catalogCity}|${catalogCategory}`}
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
          ownerItems={allItems}
        />
      )}
      {screen === "cart" && user && shell(
        <CartScreen
          items={allItems}
          onCheckoutItem={(it: Item, st: string, en: string, pick?: RentPick & { cartItemId?: number }) => {
            setSelectedItem(it)
            handleCheckout(it, st, en, pick)
          }}
          onCheckoutLines={(lines: CheckoutLine[]) => {
            setSelectedItem(lines[0].item)
            handleCheckoutLines(lines)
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
          lines={checkoutLines ?? [{ item: checkoutItem, start: checkoutDates.start, end: checkoutDates.end, pick: checkoutPick, cartItemId: checkoutPick?.cartItemId }]}
          user={user}
          onConfirm={handleBookingConfirm}
          onBack={() => setScreen(checkoutLines ? "cart" : "detail")}
        />
      )}
      {screen === "my_orders" && user && shell(
        <MyOrdersScreen
          rentals={allRentals}
          user={user}
          onReport={handleReport}
          onReview={handleReview}
          onUpdate={handleRentalUpdate}
          reviewedRentals={reviewedRentals}
          onBrowse={() => setScreen("products")}
        />
      )}
      {screen === "account" && user && shell(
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
      {screen === "kyc" && user && shell(
        <KYCScreen user={user} onSubmit={handleKYCSubmit} />
      )}
      {screen === "owner_products" && user && shell(
        <OwnerProductsScreen
          items={allItems}
          user={user}
          rentals={allRentals}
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
            const current = allItems.find((i) => i.id === id)
            if (!current) return
            if (current.status !== "active" && current.status !== "inactive") {
              addToast("Sản phẩm đang chờ duyệt hoặc bị từ chối nên chưa thể ẩn/hiện", "error")
              return
            }
            const visible = current.status === "inactive"
            const apply = (status: Item["status"]) =>
              setAllItems((is) => is.map((i) => (i.id === id ? { ...i, status } : i)))
            apply(visible ? "active" : "inactive") // đổi ngay trên màn hình
            api.items
              .setVisibility(id, visible)
              .then((saved) => {
                apply(saved.status)
                addToast(visible ? "Đã hiện sản phẩm cho người thuê" : "Đã ẩn sản phẩm khỏi trang thuê")
              })
              .catch((e) => {
                apply(current.status) // lưu không được thì trả lại như cũ
                addToast(e instanceof Error ? e.message : "Không lưu được trạng thái", "error")
              })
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
      {screen === "owner_orders" && user && shell(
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
      {screen === "owner_payouts" && user && shell(
        <OwnerPayoutsScreen payouts={allPayouts} user={user} />
      )}
      {screen === "owner_account" && user && shell(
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
          ownerProfile={myOwnerProfile}
          onEditBank={() => openOnboarding({ bankOnly: true, start: 2 })}
        />
      )}
      {screen === "booking_success" && (
        <BookingSuccessScreen
          rental={lastRental}
          others={lastRentalsExtra}
          onViewOrders={() => setScreen("my_orders")}
          onHome={() => setScreen("home")}
        />
      )}
      {screen === "inbox" && user && (
        <InboxScreen user={user} onOpenProduct={openConversationProduct} />
      )}

      {/* Footer on home/products */}
      {(screen === "home" || screen === "products") && (
        <Footer setScreen={setScreen} />
      )}

      {/* AI chat — only for logged in renter/owner */}
      <AIChatWidget user={user} items={allItems} onSelectItem={handleSelect} />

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

      <CancelRentalDialog
        rental={cancelReq?.rental ?? null}
        mode={cancelReq?.mode ?? "renter"}
        noShowFeePct={Number(publicSettingsCache.no_show_fee_pct ?? 50)}
        onClose={() => setCancelReq(null)}
        onDone={(updated) => {
          const mode = cancelReq?.mode
          setCancelReq(null)
          setAllRentals((rs) => rs.map((x) => (x.id === updated.id ? updated : x)))
          if (user?.isOwner)
            api.payouts
              .mine()
              .then(setAllPayouts)
              .catch(() => {})
          addToast(
            mode === "owner_reject"
              ? `Đã từ chối đơn ${updated.id}, người thuê được hoàn 100%`
              : mode === "no_show"
                ? `Đã hủy đơn ${updated.id} do khách không đến nhận`
                : `Đã hủy đơn ${updated.id}`,
            "success",
          )
        }}
      />
      {evidenceReq && (
        <EvidenceModal
          rentalId={evidenceReq.id}
          action={evidenceReq.action}
          onClose={() => setEvidenceReq(null)}
          onDone={(updated) => {
            setAllRentals((rs) => rs.map((x) => (x.id === updated.id ? updated : x)))
            setEvidenceReq(null)
            addToast(
              evidenceReq.action === "DELIVERED"
                ? "Đã xác nhận giao đồ kèm ảnh tình trạng"
                : "Đã xác nhận trả đồ kèm ảnh tình trạng",
              "success",
            )
          }}
        />
      )}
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
  // F5 / mở lại tab: còn token admin thì đăng nhập lại tự động (không bắt nhập lại)
  const [restoring, setRestoring] = useState(() => !!tokenStore.get())
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => {
    if (!tokenStore.get()) return
    api.auth
      .me()
      .then((u) => {
        if (u.role === "admin") {
          setAdminUser(u)
          if (loc.pathname === "/admin" || loc.pathname === "/admin/login") nav("/admin/dashboard", { replace: true })
        } else tokenStore.clear()
      })
      .catch(() => tokenStore.clear())
      .finally(() => setRestoring(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (restoring)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F172A] text-sm text-white/70">
        Đang khôi phục phiên quản trị…
      </div>
    )
  if (adminUser)
    return (
      <AdminApp
        admin={adminUser}
        onLogout={() => {
          api.auth.logout()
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