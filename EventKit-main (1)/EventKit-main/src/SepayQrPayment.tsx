import { useEffect, useRef, useState } from "react"
import { tokenStore, API_URL } from "./api1"

// Dung chung dia chi backend voi api1.ts
const API_BASE = API_URL

function authHeaders(): Record<string, string> {
  const token = tokenStore.get()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

interface CreateResponse {
  code: string
  amount: number
  bankCode: string
  accountNumber: string
  accountName: string
  expiresAt: string
  qrUrl: string
}

type Status = "loading" | "pending" | "paid" | "expired" | "error"

const fmtVnd = (n: number) => n.toLocaleString("vi-VN") + "₫"

/** Truyen rentalId (thanh toan don thue) HOAC exchangeId (nop coc giao dich trao doi). */
export function SepayQrPayment({
  rentalId,
  exchangeId,
  onPaid,
  onCancel,
}: {
  rentalId?: number | string
  exchangeId?: string
  onPaid: () => void
  onCancel?: () => void
}) {
  const createUrl =
    exchangeId != null
      ? `${API_BASE}/api/payments/sepay/exchange/create?exchangeId=${encodeURIComponent(exchangeId)}`
      : `${API_BASE}/api/payments/sepay/create?rentalId=${encodeURIComponent(String(rentalId ?? ""))}`
  const [data, setData] = useState<CreateResponse | null>(null)
  const [status, setStatus] = useState<Status>("loading")
  const [error, setError] = useState("")
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [copied, setCopied] = useState("")
  const onPaidRef = useRef(onPaid)
  onPaidRef.current = onPaid

  // 1. Tạo mã thanh toán + QR
  useEffect(() => {
    let cancelled = false
    setStatus("loading")
    fetch(createUrl, {
      method: "POST",
      headers: authHeaders(),
    })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.text()) || `HTTP ${r.status}`)
        return r.json() as Promise<CreateResponse>
      })
      .then((d) => {
        if (cancelled) return
        setData(d)
        setStatus("pending")
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : "Không tạo được mã thanh toán")
        setStatus("error")
      })
    return () => {
      cancelled = true
    }
  }, [createUrl])

  // 2. Hỏi trạng thái mỗi 3 giây
  useEffect(() => {
    if (!data || status !== "pending") return
    const timer = setInterval(async () => {
      try {
        const r = await fetch(
          `${API_BASE}/api/payments/sepay/${encodeURIComponent(data.code)}/status`,
          { headers: authHeaders() },
        )
        if (!r.ok) return
        const s = (await r.json()) as { status: string }
        if (s.status === "PAID") {
          setStatus("paid")
          // Cho nguoi dung thay man hinh "thanh cong" 1.5s roi moi chuyen trang
          setTimeout(() => onPaidRef.current(), 1500)
        } else if (s.status === "EXPIRED") {
          setStatus("expired")
        }
      } catch {
        /* mất mạng tạm thời: lần sau hỏi lại */
      }
    }, 3000)
    return () => clearInterval(timer)
  }, [data, status])

  // 3. Đếm ngược
  useEffect(() => {
    if (!data) return
    const tick = () =>
      setSecondsLeft(
        Math.max(0, Math.floor((new Date(data.expiresAt).getTime() - Date.now()) / 1000)),
      )
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [data])

  function copy(label: string, value: string) {
    void navigator.clipboard?.writeText(value)
    setCopied(label)
    setTimeout(() => setCopied(""), 1500)
  }

  if (status === "loading") {
    return <div className="p-6 text-center text-sm text-[#737373]">Đang tạo mã QR…</div>
  }

  if (status === "error" || !data) {
    return (
      <div className="p-6 text-center space-y-3">
        <p className="text-sm text-[#A33B24]">Không tạo được mã thanh toán. {error}</p>
        {onCancel && (
          <button onClick={onCancel} className="text-sm underline text-[#4A4A4A]">
            Quay lại
          </button>
        )}
      </div>
    )
  }

  if (status === "paid") {
    return (
      <div className="p-6 text-center space-y-2">
        <div className="text-4xl">✅</div>
        <p className="font-semibold text-[#071C24]">Thanh toán thành công</p>
        <p className="text-sm text-[#737373]">
          Đã nhận {fmtVnd(data.amount)}. Tiền đang được nền tảng giữ cho đến khi{" "}
          {exchangeId != null ? "giao dịch trao đổi kết thúc" : "đơn thuê hoàn tất"}.
        </p>
      </div>
    )
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0")
  const ss = String(secondsLeft % 60).padStart(2, "0")

  const rows: Array<[string, string, string?]> = [
    ["Ngân hàng", data.bankCode],
    ["Số tài khoản", data.accountNumber, data.accountNumber],
    ["Chủ tài khoản", data.accountName || "—"],
    ["Số tiền", fmtVnd(data.amount), String(data.amount)],
    ["Nội dung", data.code, data.code],
  ]

  return (
    <div className="max-w-sm mx-auto bg-white rounded-2xl border border-[#DCE8E9] p-5 space-y-4">
      <div className="text-center">
        <p className="font-semibold text-[#071C24]">Quét mã để chuyển khoản</p>
        <p className="text-xs text-[#737373] mt-1">
          Mở app ngân hàng bất kỳ → Quét QR. Thông tin đã được điền sẵn.
        </p>
      </div>

      <img
        src={data.qrUrl}
        alt={`QR chuyển khoản ${data.code}`}
        className={`w-60 h-60 mx-auto rounded-xl border border-[#EBEBEB] ${
          status === "expired" ? "opacity-30" : ""
        }`}
      />

      <div className="space-y-1.5 text-sm">
        {rows.map(([label, value, copyValue]) => (
          <div key={label} className="flex items-center justify-between gap-3">
            <span className="text-[#737373]">{label}</span>
            <span className="flex items-center gap-2 font-medium text-[#071C24]">
              {value}
              {copyValue && (
                <button
                  onClick={() => copy(label, copyValue)}
                  className="text-[10px] px-2 py-0.5 rounded-full border border-[#E2E2E2] hover:border-[#FF5428] hover:text-[#FF5428]"
                >
                  {copied === label ? "Đã chép" : "Chép"}
                </button>
              )}
            </span>
          </div>
        ))}
      </div>

      <p className="text-xs bg-[#FFF4EF] text-[#A33B24] rounded-lg px-3 py-2">
        Giữ nguyên nội dung <b>{data.code}</b> khi chuyển khoản, nếu sửa hệ thống sẽ không tự xác nhận được.
      </p>

      {status === "expired" ? (
        <p className="text-center text-sm text-[#A33B24]">
          Mã đã hết hạn. Nếu bạn đã chuyển tiền, đơn vẫn sẽ được ghi nhận khi tiền về.
        </p>
      ) : (
        <div className="flex items-center justify-center gap-2 text-sm text-[#4A4A4A]">
          <span className="w-3.5 h-3.5 border-2 border-[#FF5428] border-t-transparent rounded-full animate-spin inline-block" />
          Đang chờ tiền về… còn {mm}:{ss}
        </div>
      )}

      {onCancel && (
        <button onClick={onCancel} className="w-full text-sm text-[#737373] hover:text-[#071C24]">
          Chọn phương thức khác
        </button>
      )}
    </div>
  )
}