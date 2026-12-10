// RentalOps.tsx — Vận hành đơn thuê:
//  - EvidenceModal: chụp ảnh tình trạng đồ khi GIAO (chủ đồ) và khi TRẢ (người thuê)
//  - RentalEvidence: xem lại ảnh giao / trả của một đơn
//  - (hộp thoại hủy đơn có xem trước phí hủy: xem Dialogs.tsx)
//  - AdminTransfersPanel: màn hình admin chuyển tiền cho chủ đồ và hoàn tiền cho người thuê
import { useEffect, useState } from "react"
import { api, tokenStore, imgUrl, API_URL } from "./api1"
import { PromptDialog } from "./Dialogs"
import { useLiveRefresh } from "./live"

const ORANGE = "#FF5428"
const vnd = (n: number) => (n ?? 0).toLocaleString("vi-VN") + "₫"

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get()
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  })
  const text = await res.text()
  let body: any = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text
  }
  if (!res.ok) {
    const msg = body && typeof body === "object" && body.message ? body.message : `Lỗi ${res.status}`
    throw new Error(msg)
  }
  return body as T
}

export const rentalOpsApi = {
  /** Đổi trạng thái đơn kèm ảnh bằng chứng (DELIVERED / RETURNED bắt buộc có ảnh). */
  updateStatusWithEvidence: (id: string, action: string, evidenceUrls: string[], note: string) =>
    call<any>(`/api/rentals/${encodeURIComponent(id)}/status`, {
      method: "PUT",
      body: JSON.stringify({ action, evidenceUrls, note }),
    }),
  cancelPreview: (id: string) =>
    call<{ reason: string; fee: number; refund: number; message: string }>(
      `/api/rentals/${encodeURIComponent(id)}/cancel-preview`,
    ),
  evidence: (id: string) =>
    call<{ step: string; by: string; urls: string[]; note: string | null; at: string }[]>(
      `/api/rentals/${encodeURIComponent(id)}/evidence`,
    ),
  adminTransfers: () => call<AdminTransfers>(`/api/admin/transfers`),
  markPayout: (id: string, note: string) =>
    call(`/api/admin/transfers/payouts/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify({ note }),
    }),
  markRefund: (id: string, note: string) =>
    call(`/api/admin/transfers/refunds/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify({ note }),
    }),
  /** Yêu cầu rút ví: duyệt mô phỏng (không chuyển tiền thật) / từ chối (tiền trả lại ví) */
  simulateWithdraw: (id: string) =>
    call(`/api/admin/transfers/withdrawals/${encodeURIComponent(id)}/simulate`, { method: "PUT" }),
  rejectWithdraw: (id: string, note: string) =>
    call(`/api/admin/transfers/withdrawals/${encodeURIComponent(id)}/reject`, {
      method: "PUT",
      body: JSON.stringify({ note }),
    }),
  /** Số liệu thật cho trang Tổng quan / Giao dịch của admin. */
  adminStats: () => call<AdminStats>(`/api/admin/stats`),
  adminSettings: () => call<AdminSetting[]>(`/api/admin/settings`),
  updateSetting: (key: string, value: string) =>
    call<AdminSetting>(`/api/admin/settings/${encodeURIComponent(key)}`, {
      method: "PUT",
      body: JSON.stringify({ value }),
    }),
  /** Kiểm tra backend còn sống (Spring Actuator). */
  health: () => call<{ status: string }>(`/actuator/health`),
}

export interface AdminStats {
  revenue: number
  gmv: number
  paidOrders: number
  revenueThisMonth: number
  revenueLastMonth: number
  revenueTrendPct: number | null
  totalUsers: number
  newUsersThisMonth: number
  newUsersLastMonth: number
  userTrendPct: number | null
  escrowHeld: number
  escrowOrders: number
  payoutReleased: number
  payoutTransferred: number
  refundTotal: number
  refundTransferred: number
  monthly: { month: string; revenue: number; gmv: number; orders: number }[]
}

export interface AdminSetting {
  key: string
  value: string
  description: string | null
}


// ═══════════════════════════════════════════════════════════════════════════
// Chụp ảnh khi giao / trả đồ
// ═══════════════════════════════════════════════════════════════════════════
export function EvidenceModal({
  rentalId,
  action,
  onClose,
  onDone,
}: {
  rentalId: string
  action: "DELIVERED" | "RETURNED"
  onClose: () => void
  onDone: (updatedRental: any) => void
}) {
  const [urls, setUrls] = useState<string[]>([])
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [err, setErr] = useState("")
  const isDeliver = action === "DELIVERED"
  const max = 6

  async function pick(files: FileList | null) {
    if (!files?.length) return
    const list = Array.from(files).slice(0, max - urls.length)
    if (list.some((f) => !f.type.startsWith("image/"))) return setErr("Chỉ nhận tệp ảnh")
    if (list.some((f) => f.size > 5 * 1024 * 1024)) return setErr("Mỗi ảnh tối đa 5MB")
    setErr("")
    setUploading(true)
    try {
      const up: string[] = []
      for (const f of list) up.push(await api.upload(f))
      setUrls((u) => [...u, ...up].slice(0, max))
    } catch (e: any) {
      setErr(e.message ?? "Không tải được ảnh")
    } finally {
      setUploading(false)
    }
  }

  async function submit() {
    if (urls.length === 0) return setErr("Cần ít nhất 1 ảnh")
    setBusy(true)
    setErr("")
    try {
      const updated = await rentalOpsApi.updateStatusWithEvidence(rentalId, action, urls, note.trim())
      onDone(updated)
    } catch (e: any) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 md:items-center md:p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 md:max-w-lg md:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-[#1A1A1A]">
          {isDeliver ? "Xác nhận đã giao đồ" : "Xác nhận đã trả đồ"} · {rentalId}
        </h2>
        <p className="mt-1 text-sm text-[#737373]">
          {isDeliver
            ? "Chụp tình trạng đồ ngay lúc bàn giao (các mặt, phụ kiện, vết xước nếu có). Ảnh này là căn cứ khi có tranh chấp."
            : "Chụp tình trạng đồ lúc bạn trả lại cho chủ. Ảnh này bảo vệ bạn nếu chủ đồ báo hư hỏng."}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {urls.map((u, i) => (
            <div key={u} className="relative h-20 w-20">
              <img src={imgUrl(u)} className="h-20 w-20 rounded-lg border object-cover" alt={`Ảnh ${i + 1}`} />
              <button
                type="button"
                className="absolute -right-1 -top-1 h-5 w-5 rounded-full bg-black/70 text-xs text-white"
                onClick={() => setUrls(urls.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          ))}
          {urls.length < max && (
            <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed text-xs text-gray-400">
              <span className="text-2xl leading-none">{uploading ? "…" : "📷"}</span>
              {uploading ? "Đang tải" : "Thêm ảnh"}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="hidden"
                onChange={(e) => {
                  pick(e.target.files)
                  e.target.value = ""
                }}
              />
            </label>
          )}
        </div>

        <textarea
          className="mt-3 w-full rounded-xl border px-3 py-2 text-sm"
          rows={2}
          maxLength={500}
          placeholder="Ghi chú tình trạng (tuỳ chọn), ví dụ: xước nhẹ ở góc trái, đủ sạc và dây đeo"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
        <div className="mt-4 flex gap-2">
          <button className="flex-1 rounded-xl border py-2.5" onClick={onClose}>
            Đóng
          </button>
          <button
            disabled={busy || uploading || urls.length === 0}
            className="flex-1 rounded-xl py-2.5 font-semibold text-white disabled:opacity-40"
            style={{ background: ORANGE }}
            onClick={submit}
          >
            {busy ? "Đang gửi…" : "Xác nhận"}
          </button>
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// Xem ảnh giao / trả của một đơn
// ═══════════════════════════════════════════════════════════════════════════
const STEP_LABEL: Record<string, string> = {
  delivered: "Lúc chủ đồ giao",
  returned: "Lúc người thuê trả",
}

export function RentalEvidence({ rentalId, status }: { rentalId: string; status: string }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Awaited<ReturnType<typeof rentalOpsApi.evidence>> | null>(null)
  const [err, setErr] = useState("")
  // Chỉ có ảnh từ bước giao đồ trở đi
  const hasAny = ["item_received", "in_use", "returned", "deposit_refunded", "disputed"].includes(status)

  useEffect(() => {
    if (!open || items) return
    rentalOpsApi.evidence(rentalId).then(setItems).catch((e) => setErr(e.message))
  }, [open, items, rentalId])

  if (!hasAny) return null
  return (
    <div className="px-5 pb-3">
      <button className="text-xs font-semibold underline text-[#4A4A4A]" onClick={() => setOpen(!open)}>
        {open ? "Ẩn" : "Xem"} ảnh giao nhận
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          {err && <p className="text-xs text-red-600">{err}</p>}
          {items && items.length === 0 && <p className="text-xs text-[#737373]">Chưa có ảnh.</p>}
          {items?.map((e, i) => (
            <div key={i} className="rounded-xl bg-[#FAFAFA] p-2">
              <p className="text-xs text-[#737373]">
                {STEP_LABEL[e.step] ?? e.step} · {String(e.at ?? "").slice(0, 16).replace("T", " ")}
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {e.urls.map((u) => (
                  <a key={u} href={imgUrl(u)} target="_blank" rel="noreferrer">
                    <img src={imgUrl(u)} className="h-16 w-16 rounded-lg border object-cover" alt="" />
                  </a>
                ))}
              </div>
              {e.note && <p className="mt-1 text-xs italic text-[#4A4A4A]">“{e.note}”</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// Admin: chuyển tiền cho chủ đồ và hoàn tiền cho người thuê
// ═══════════════════════════════════════════════════════════════════════════
type TransferRow = {
  id: string
  /** null với yêu cầu rút ví (id dạng W-XXXXXXXX) */
  rentalId: string | null
  itemTitle: string
  amount: number
  toName: string
  /** "withdraw" = yêu cầu rút tiền từ ví Mượn.Chợ */
  kind?: string
  toPhone?: string
  toEmail?: string
  bankAccount?: string | null
  /** Tách riêng để tạo mã VietQR (chủ đồ khai báo ở bước "Nhận tiền") */
  bankBin?: string
  bankName?: string
  bankAccountNo?: string
  bankAccountName?: string
  bankNameMatches?: boolean
  paymentMethod?: string
  note: string
  since: string | null
}
type AdminTransfers = {
  payouts: TransferRow[]
  refunds: TransferRow[]
  payoutTotal: number
  refundTotal: number
}

/** Ảnh mã VietQR chuẩn NAPAS: mở app ngân hàng quét là điền sẵn số tài khoản, số tiền, nội dung. */
function vietQrUrl(r: TransferRow) {
  const params = new URLSearchParams({
    amount: String(Math.round(r.amount)),
    addInfo: `MuonCho ${r.rentalId ?? r.id}`.slice(0, 50),
    accountName: r.bankAccountName ?? "",
  })
  return `https://img.vietqr.io/image/${r.bankBin}-${r.bankAccountNo}-compact2.png?${params.toString()}`
}

export function AdminTransfersPanel() {
  const [qrFor, setQrFor] = useState<TransferRow["id"] | null>(null)
  const [data, setData] = useState<AdminTransfers | null>(null)
  const [err, setErr] = useState("")
  // Mặc định: yêu cầu rút ví (cả người thuê và chủ đồ). "Trả chủ đồ" chỉ còn các khoản cũ chưa vào ví.
  const [tab, setTab] = useState<"payouts" | "refunds">("refunds")
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = () => {
    setErr("")
    rentalOpsApi.adminTransfers().then(setData).catch((e) => setErr(e.message))
  }
  useEffect(load, [])
  // Yêu cầu rút ví mới hiện ra không cần bấm "Tải lại"
  useLiveRefresh(() => rentalOpsApi.adminTransfers().then(setData).catch(() => {}), 20000, [])

  const [markRow, setMarkRow] = useState<TransferRow | null>(null)
  const [rejectRow, setRejectRow] = useState<TransferRow | null>(null)
  async function run(row: TransferRow, f: () => Promise<unknown>) {
    setBusyId(row.id)
    setErr("")
    try {
      await f()
      load()
    } catch (e: any) {
      setErr(e.message)
    } finally {
      setBusyId(null)
    }
  }
  function mark(row: TransferRow) {
    setMarkRow(row)
  }
  async function doMark(row: TransferRow, note: string) {
    setBusyId(row.id)
    try {
      if (tab === "payouts") await rentalOpsApi.markPayout(row.id, note.trim())
      else await rentalOpsApi.markRefund(row.id, note.trim())
      load()
    } finally {
      setBusyId(null)
    }
  }

  const rows = data ? (tab === "payouts" ? data.payouts : data.refunds) : []
  return (
    <div className="mb-6 rounded-2xl border bg-white p-4">
      <PromptDialog
        open={!!markRow}
        title={tab === "payouts" ? "Xác nhận đã trả chủ đồ" : "Xác nhận đã hoàn tiền"}
        description={
          markRow && (
            <p>
              Đã chuyển <b className="text-[#1D1B26]">{vnd(markRow.amount)}</b> cho <b className="text-[#1D1B26]">{markRow.toName}</b> (
              {markRow.rentalId ? `đơn ${markRow.rentalId}` : `yêu cầu rút ${markRow.id}`})? Người nhận sẽ được thông báo kèm mã giao dịch này.
            </p>
          )
        }
        label="Mã giao dịch ngân hàng"
        placeholder="FT24343123456789"
        minLength={4}
        confirmText="Đã chuyển"
        onSubmit={(note) => (markRow ? doMark(markRow, note) : undefined)}
        onClose={() => setMarkRow(null)}
      />
      <PromptDialog
        open={!!rejectRow}
        title="Từ chối yêu cầu rút"
        description={
          rejectRow && (
            <p>
              Trả <b className="text-[#1D1B26]">{vnd(rejectRow.amount)}</b> lại ví của <b className="text-[#1D1B26]">{rejectRow.toName}</b>. Ghi lý do để
              người dùng sửa rồi rút lại.
            </p>
          )
        }
        label="Lý do"
        placeholder="Tên chủ tài khoản không khớp"
        minLength={4}
        confirmText="Từ chối"
        onSubmit={(note) => (rejectRow ? run(rejectRow, () => rentalOpsApi.rejectWithdraw(rejectRow.id, note.trim())) : undefined)}
        onClose={() => setRejectRow(null)}
      />
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold">Rút tiền ví & giải ngân</h2>
        <button className="text-sm underline" onClick={load}>
          Tải lại
        </button>
      </div>
      <p className="mb-3 text-xs text-[#737373]">
        Danh sách tiền hệ thống đã ghi nhận nhưng chưa chuyển khoản thật. Chuyển bằng app ngân hàng rồi bấm “Đã chuyển” và nhập mã giao dịch.
        Tiền hoàn cho người thuê (cọc, hủy đơn) và tiền thuê giải ngân cho chủ đồ đều vào ví Mượn.Chợ; người dùng tự bấm rút và yêu cầu hiện ở đây.
      </p>
      <div className="mb-4 flex gap-2">
        {(
          [
            ["refunds", `Yêu cầu rút tiền ví (${data?.refunds.length ?? 0}) · ${vnd(data?.refundTotal ?? 0)}`],
            ["payouts", `Trả chủ đồ trực tiếp (${data?.payouts.length ?? 0}) · ${vnd(data?.payoutTotal ?? 0)}`],
          ] as const
        )
          .filter(([k]) => k === "refunds" || (data?.payouts.length ?? 0) > 0 || tab === "payouts")
          .map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${tab === k ? "border-transparent text-white" : ""}`}
            style={tab === k ? { background: ORANGE } : {}}
          >
            {l}
          </button>
        ))}
      </div>
      {err && <p className="mb-2 text-sm text-red-600">{err}</p>}
      {!data && !err && <p>Đang tải…</p>}
      {data && rows.length === 0 && <p className="text-[#737373]">Không có khoản nào cần chuyển.</p>}
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm">
            <div className="min-w-[220px] flex-1">
              <p className="font-semibold">
                {vnd(r.amount)} → {r.toName}
              </p>
              <p className="text-xs text-[#737373]">
                {r.bankAccountNo
                  ? `${r.bankName} · ${r.bankAccountNo} · ${r.bankAccountName}`
                  : tab === "payouts"
                    ? `STK: ${r.bankAccount || "chưa khai báo (liên hệ chủ đồ)"}`
                    : "Người thuê chưa khai tài khoản nhận tiền · liên hệ để lấy STK"}
                {r.toPhone ? ` · ${r.toPhone}` : ""}
                {r.toEmail ? ` · ${r.toEmail}` : ""}
              </p>
              <p className="text-xs text-[#737373]">
                {r.rentalId ? `Đơn ${r.rentalId} · ${r.itemTitle}` : `Yêu cầu ${r.id}`} · {r.note}
                {r.since ? ` · ${new Date(r.since).toLocaleString("vi-VN")}` : ""}
              </p>
              {r.bankAccountNo && r.bankNameMatches === false && (
                <p className="mt-1 text-xs font-medium text-amber-700">
                  ⚠ Tên chủ tài khoản khác tên người dùng ({r.toName}). Đối chiếu với CCCD trong KYC trước khi chuyển.
                </p>
              )}
              {qrFor === r.id && r.bankBin && r.bankAccountNo && (
                <div className="mt-3 inline-block rounded-xl border bg-white p-2">
                  <img src={vietQrUrl(r)} alt={`Mã VietQR chuyển ${vnd(r.amount)} cho ${r.toName}`} className="h-64 w-auto" />
                  <p className="mt-1 text-center text-[11px] text-[#737373]">Mở app ngân hàng → Quét QR → kiểm tra tên người nhận → chuyển</p>
                </div>
              )}
            </div>
            {r.bankBin && r.bankAccountNo && (
              <button
                type="button"
                className="rounded-lg border px-3 py-1.5"
                onClick={() => setQrFor((v) => (v === r.id ? null : r.id))}
              >
                {qrFor === r.id ? "Ẩn mã QR" : "Mã VietQR"}
              </button>
            )}
            <button
              disabled={busyId === r.id}
              className="rounded-lg px-3 py-1.5 text-white disabled:opacity-40"
              style={{ background: "#16a34a" }}
              onClick={() => mark(r)}
            >
              {busyId === r.id ? "Đang lưu…" : "Đã chuyển"}
            </button>
            {r.kind === "withdraw" && (
              <>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
                  title="Đánh dấu đã chuyển mà không chuyển tiền thật (dùng khi demo)"
                  onClick={() => run(r, () => rentalOpsApi.simulateWithdraw(r.id))}
                >
                  Duyệt mô phỏng
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-red-600 disabled:opacity-40"
                  onClick={() => setRejectRow(r)}
                >
                  Từ chối
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
