// Dialogs.tsx — Hộp thoại dùng chung, thay cho confirm()/prompt()/alert() mặc định của trình duyệt
//  - ConfirmDialog: xác nhận một thao tác (xóa, giữ/bỏ...)
//  - PromptDialog: hỏi một đoạn chữ (mã giao dịch, lý do từ chối...)
//  - CancelRentalDialog: hủy đơn (người thuê) / từ chối đơn (chủ đồ) / báo khách không đến nhận
import { PickBadge } from "./Variants"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { api } from "./api1"
import type { Rental } from "./data"
import { rentalOpsApi } from "./RentalOps"

const vnd = (n: number) => (n ?? 0).toLocaleString("vi-VN") + "₫"

/** Khung chung: nền mờ, đóng bằng Esc, trên điện thoại trượt từ dưới lên */
function DialogFrame({
  title,
  onClose,
  children,
  footer,
  busy,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  footer: ReactNode
  busy?: boolean
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose()
    document.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = prev
    }
  }, [onClose, busy])
  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-[#1D1B26]/45 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div className="flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl sm:max-w-[480px] sm:rounded-3xl">
        <div className="flex flex-none items-start justify-between gap-3 px-6 pb-2 pt-5">
          <h2 className="text-lg font-bold text-[#1D1B26]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Đóng"
            className="-mr-2 rounded-full p-1.5 text-[#8A8693] hover:bg-[#F6EEE9]"
          >
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 pb-4 text-sm text-[#55525F]">{children}</div>
        <div className="flex flex-none gap-2.5 border-t border-[#F1E4DC] px-6 py-4">{footer}</div>
      </div>
    </div>
  )
}

const btnGhost =
  "flex-1 rounded-xl border border-[#E6DCD6] bg-white px-4 py-2.5 text-sm font-semibold text-[#55525F] hover:bg-[#FAF6F3] disabled:opacity-50"
const btnPrimary =
  "flex flex-[1.4] items-center justify-center gap-2 rounded-xl bg-[#FF5428] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E8461C] disabled:opacity-50"
const btnDanger =
  "flex flex-[1.4] items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"

function Dots() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
}

// ───────────────────────────────────────────────────────── Xác nhận
export function ConfirmDialog({
  open,
  title,
  message,
  confirmText = "Xác nhận",
  cancelText = "Hủy",
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  message?: ReactNode
  confirmText?: string
  cancelText?: string
  danger?: boolean
  /** Có thể trả Promise: hộp thoại hiện trạng thái đang xử lý và báo lỗi nếu có */
  onConfirm: () => void | Promise<void>
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  useEffect(() => {
    if (open) {
      setBusy(false)
      setError("")
    }
  }, [open])
  if (!open) return null
  async function go() {
    setError("")
    setBusy(true)
    try {
      await onConfirm()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Có lỗi xảy ra")
    } finally {
      setBusy(false)
    }
  }
  return (
    <DialogFrame
      title={title}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose} disabled={busy}>
            {cancelText}
          </button>
          <button type="button" className={danger ? btnDanger : btnPrimary} onClick={() => void go()} disabled={busy}>
            {busy && <Dots />} {confirmText}
          </button>
        </>
      }
    >
      {message}
      {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-red-700">{error}</p>}
    </DialogFrame>
  )
}

// ───────────────────────────────────────────────────────── Nhập chữ
export function PromptDialog({
  open,
  title,
  description,
  label,
  placeholder,
  minLength = 1,
  multiline,
  confirmText = "Xác nhận",
  danger,
  onSubmit,
  onClose,
}: {
  open: boolean
  title: string
  description?: ReactNode
  label: string
  placeholder?: string
  minLength?: number
  multiline?: boolean
  confirmText?: string
  danger?: boolean
  onSubmit: (value: string) => void | Promise<void>
  onClose: () => void
}) {
  const [value, setValue] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  useEffect(() => {
    if (open) {
      setValue("")
      setError("")
      setBusy(false)
      setTimeout(() => ref.current?.focus(), 50)
    }
  }, [open])
  if (!open) return null
  async function go() {
    if (value.trim().length < minLength) {
      setError(minLength > 1 ? `Vui lòng nhập ít nhất ${minLength} ký tự` : "Vui lòng nhập nội dung")
      return
    }
    setError("")
    setBusy(true)
    try {
      await onSubmit(value.trim())
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Có lỗi xảy ra")
    } finally {
      setBusy(false)
    }
  }
  const cls =
    "w-full rounded-xl border border-[#E6DCD6] px-3.5 py-2.5 text-sm text-[#1D1B26] outline-none focus:border-[#FF5428]"
  return (
    <DialogFrame
      title={title}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose} disabled={busy}>
            Hủy
          </button>
          <button type="button" className={danger ? btnDanger : btnPrimary} onClick={() => void go()} disabled={busy}>
            {busy && <Dots />} {confirmText}
          </button>
        </>
      }
    >
      {description && <div className="mb-3">{description}</div>}
      <label className="mb-1.5 block text-xs font-semibold text-[#55525F]">{label}</label>
      {multiline ? (
        <textarea ref={ref} rows={3} className={cls} value={value} placeholder={placeholder} onChange={(e) => setValue(e.target.value)} />
      ) : (
        <input
          ref={ref}
          className={cls}
          value={value}
          placeholder={placeholder}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void go()}
        />
      )}
      {error && <p className="mt-2 text-red-600">{error}</p>}
    </DialogFrame>
  )
}

// ───────────────────────────────────────────────────────── Hủy / từ chối đơn
export type CancelMode = "renter" | "owner_reject" | "no_show"

const REASONS: Record<CancelMode, string[]> = {
  renter: [
    "Đổi kế hoạch, không cần thuê nữa",
    "Chọn nhầm ngày hoặc nhầm món",
    "Tìm được chỗ thuê khác phù hợp hơn",
    "Chủ đồ phản hồi chậm",
    "Chi phí cao hơn dự kiến",
  ],
  owner_reject: [
    "Đồ đang hư hỏng hoặc bảo trì",
    "Trùng lịch với khách khác",
    "Không sắp xếp được thời gian giao/nhận",
    "Đồ không còn cho thuê",
  ],
  no_show: ["Khách không đến và không liên lạc được", "Khách hẹn nhưng không đến"],
}

/** Hộp thoại hủy đơn: chọn lý do, xem trước số tiền hoàn/phí (máy chủ tính), xác nhận. */
export function CancelRentalDialog({
  rental,
  mode,
  noShowFeePct = 50,
  onClose,
  onDone,
}: {
  rental: Rental | null
  mode: CancelMode
  noShowFeePct?: number
  onClose: () => void
  onDone: (updated: Rental) => void
}) {
  const [reason, setReason] = useState("")
  const [detail, setDetail] = useState("")
  const [agree, setAgree] = useState(false)
  const [quote, setQuote] = useState<{ fee: number; refund: number; message: string } | null>(null)
  const [quoteErr, setQuoteErr] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!rental) return
    setReason("")
    setDetail("")
    setAgree(false)
    setError("")
    setQuote(null)
    setQuoteErr("")
    if (mode === "renter") {
      rentalOpsApi
        .cancelPreview(rental.id)
        .then((q) => setQuote(q))
        .catch((e) => setQuoteErr(e?.message || "Không tính được số tiền hoàn"))
    }
  }, [rental, mode])

  if (!rental) return null
  const other = "Lý do khác"
  const reasons = [...REASONS[mode], other]
  const note = reason === other ? detail.trim() : [reason, detail.trim()].filter(Boolean).join(": ")

  // Số tiền theo từng trường hợp
  const paidTotal = rental.total
  const noShowFee = Math.round((rental.rentalFee * Math.max(0, Math.min(100, noShowFeePct))) / 100)
  const fee = mode === "renter" ? quote?.fee ?? 0 : mode === "no_show" ? noShowFee : 0
  const refund = mode === "renter" ? quote?.refund ?? 0 : mode === "no_show" ? Math.max(0, paidTotal - noShowFee) : paidTotal
  const needAgree = mode === "renter" ? fee > 0 : true

  const title =
    mode === "renter" ? "Hủy đơn thuê" : mode === "owner_reject" ? "Từ chối đơn thuê" : "Khách không đến nhận đồ"
  const confirmText = mode === "renter" ? "Xác nhận hủy" : mode === "owner_reject" ? "Từ chối đơn" : "Xác nhận & hủy đơn"

  async function submit() {
    if (!rental) return
    if (!reason) return setError("Vui lòng chọn lý do")
    if (reason === other && detail.trim().length < 5) return setError("Vui lòng ghi rõ lý do (ít nhất 5 ký tự)")
    if (needAgree && !agree) return setError("Vui lòng tích xác nhận bên dưới")
    setError("")
    setBusy(true)
    try {
      const action = mode === "renter" ? "CANCEL" : mode === "owner_reject" ? "REJECT" : "NO_SHOW"
      const updated = await api.rentals.updateStatus(rental.id, action, note)
      onDone(updated)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không hủy được đơn")
    } finally {
      setBusy(false)
    }
  }

  return (
    <DialogFrame
      title={title}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose} disabled={busy}>
            {mode === "renter" ? "Giữ đơn" : "Quay lại"}
          </button>
          <button type="button" className={btnDanger} onClick={() => void submit()} disabled={busy}>
            {busy && <Dots />} {confirmText}
          </button>
        </>
      }
    >
      {/* Đơn đang hủy */}
      <div className="mb-4 flex items-center gap-3 rounded-2xl bg-[#FFF8F4] p-3">
        {rental.itemImg && <img src={rental.itemImg} alt="" className="h-12 w-12 flex-none rounded-xl object-cover" />}
        <div className="min-w-0">
          <p className="truncate font-semibold text-[#1D1B26]">{rental.itemTitle}<PickBadge name={rental.variantName} qty={rental.quantity} /></p>
          <p className="text-xs text-[#8A8693]">
            Đơn {rental.id} · {rental.startDate} → {rental.endDate}
            {mode !== "renter" && ` · Khách: ${rental.renterName}`}
          </p>
        </div>
      </div>

      {/* Lý do */}
      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-[#55525F]">
          {mode === "owner_reject" ? "Lý do từ chối (người thuê sẽ thấy)" : mode === "renter" ? "Lý do hủy (chủ đồ sẽ thấy)" : "Tình huống"}
        </legend>
        <div className="grid gap-1.5">
          {reasons.map((r) => (
            <label
              key={r}
              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 ${
                reason === r ? "border-[#FF5428] bg-[#FFF4EE] text-[#1D1B26]" : "border-[#EFE6E0] hover:bg-[#FCF9F7]"
              }`}
            >
              <input type="radio" name="cancel-reason" className="accent-[#FF5428]" checked={reason === r} onChange={() => setReason(r)} />
              {r}
            </label>
          ))}
        </div>
        {reason && (
          <textarea
            rows={2}
            value={detail}
            maxLength={250}
            onChange={(e) => setDetail(e.target.value)}
            placeholder={reason === other ? "Ghi rõ lý do..." : "Ghi thêm (không bắt buộc)"}
            className="mt-2 w-full rounded-xl border border-[#E6DCD6] px-3.5 py-2.5 outline-none focus:border-[#FF5428]"
          />
        )}
      </fieldset>

      {/* Tiền */}
      <div className="mt-4 rounded-2xl border border-[#F1E4DC] p-3.5">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#8A8693]">Tiền sau khi hủy</p>
        {mode === "renter" && !quote && !quoteErr ? (
          <p className="text-[#8A8693]">Đang tính số tiền hoàn…</p>
        ) : mode === "renter" && quoteErr ? (
          <p className="text-amber-700">{quoteErr}. Số tiền hoàn sẽ được tính theo chính sách khi bạn xác nhận.</p>
        ) : (
          <div className="grid gap-1.5">
            {fee > 0 && (
              <div className="flex justify-between">
                <span>{mode === "no_show" ? "Phí giữ lại cho bạn (chủ đồ)" : "Phí hủy (trả cho chủ đồ)"}</span>
                <b className="text-red-600">{vnd(fee)}</b>
              </div>
            )}
            <div className="flex justify-between">
              <span>{mode === "renter" ? "Bạn được hoàn" : "Người thuê được hoàn"}</span>
              <b className="text-emerald-700">{vnd(refund)}</b>
            </div>
            {mode === "renter" && quote?.message && <p className="mt-1 text-xs text-[#8A8693]">{quote.message}</p>}
            {refund > 0 && (
              <p className="mt-1 text-xs text-[#8A8693]">
                Tiền hoàn được chuyển trong 1–3 ngày làm việc. Theo dõi trong mục Đơn thuê.
              </p>
            )}
          </div>
        )}
      </div>

      {mode === "owner_reject" && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
          Người thuê được hoàn 100%. Từ chối nhiều đơn đã thanh toán sẽ ảnh hưởng đến uy tín gian hàng.
        </p>
      )}

      {needAgree && (
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px]">
          <input type="checkbox" className="mt-0.5 accent-[#FF5428]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            {mode === "renter"
              ? `Tôi đồng ý mất phí hủy ${vnd(fee)} theo chính sách hủy đơn.`
              : mode === "owner_reject"
                ? "Tôi xác nhận từ chối đơn này. Thao tác không thể hoàn tác."
                : "Tôi xác nhận khách không đến nhận đồ trong ngày thuê. Thao tác không thể hoàn tác."}
          </span>
        </label>
      )}

      {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-red-700">{error}</p>}
    </DialogFrame>
  )
}

/** Dòng tóm tắt lý do hủy hiện trong thẻ đơn đã hủy */
export function CancelInfo({ rental, viewer }: { rental: Rental; viewer: "renter" | "owner" }) {
  if (rental.status !== "cancelled") return null
  const by =
    rental.cancelledBy === "system" || rental.cancelReason === "payment_timeout"
      ? "Hệ thống tự hủy"
      : rental.cancelledBy === viewer
        ? "Bạn đã hủy"
        : rental.cancelledBy === "owner"
          ? "Chủ đồ đã từ chối"
          : rental.cancelledBy === "renter"
            ? "Người thuê đã hủy"
            : "Đã hủy"
  const auto =
    rental.cancelReason === "payment_timeout"
      ? "Quá hạn thanh toán"
      : rental.cancelReason === "no_show"
        ? "Khách không đến nhận đồ"
        : rental.cancelReason === "late_cancel"
          ? "Hủy sát ngày nhận"
          : ""
  const why = rental.cancelNote || auto
  return (
    <div className="mx-5 mb-3 rounded-xl bg-[#F7F5F4] px-3.5 py-2.5 text-xs text-[#55525F]">
      <b className="text-[#1D1B26]">{by}</b>
      {why && <> · Lý do: {why}</>}
      {!!rental.cancelFee && rental.cancelFee > 0 && <> · Phí hủy {vnd(rental.cancelFee)}</>}
    </div>
  )
}
