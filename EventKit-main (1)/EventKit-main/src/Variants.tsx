// Variants.tsx — Phân loại (size / màu) + số lượng
//  - Chủ đồ: VariantEditor trong form đăng/sửa sản phẩm
//  - Người thuê: VariantPicker (chọn size + số lượng) và các hàm tính giá, lịch trống theo số lượng
import { useEffect, useState } from "react"
import { api, type ItemCalendar } from "./api1"
import type { Item, ItemVariant } from "./data"

const fmt = (n: number) => (n ?? 0).toLocaleString("vi-VN") + "₫"
export const DEFAULT_VARIANT = "default"

// ───────────────────────────────────────────── Dữ liệu dùng chung
/** Sản phẩm có nhiều phân loại (size/màu)? */
export function isMulti(item: Item) {
  return visibleVariants(item).length > 1 || (!!item.variantLabel && (item.variants?.length ?? 0) > 1)
}
export function visibleVariants(item: Item): ItemVariant[] {
  return (item.variants ?? []).filter((v) => !v.hidden)
}
/** Phân loại đang chọn + giá, cọc, số lượng của nó. Sản phẩm cũ chưa có phân loại → dùng giá của sản phẩm, 1 cái. */
export function unitOf(item: Item, variantId?: number | null) {
  const vs = visibleVariants(item)
  const v = (variantId != null ? item.variants?.find((x) => x.id === variantId) : undefined) ?? (vs.length === 1 ? vs[0] : undefined)
  return {
    variant: v,
    price: v?.dailyPrice ?? item.dailyPrice,
    deposit: v?.deposit ?? item.deposit,
    capacity: v?.quantity ?? 1,
    name: v && v.name !== DEFAULT_VARIANT ? v.name : null,
  }
}
/** "Size M × 2" / "× 15" / "" — dùng trong thẻ đơn, giỏ hàng */
export function variantText(name?: string | null, qty?: number | null, label?: string | null) {
  const parts: string[] = []
  if (name && name !== DEFAULT_VARIANT) parts.push(`${label ? label + " " : ""}${name}`)
  if (qty && qty > 1) parts.push(`× ${qty}`)
  return parts.join(" · ")
}

/** Lịch số lượng của một sản phẩm (tự tải lại khi đổi sản phẩm) */
export function useItemCalendar(itemId: number) {
  const [cal, setCal] = useState<ItemCalendar | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let alive = true
    setCal(null)
    setError(false)
    api.items
      .calendar(itemId)
      .then((c) => alive && setCal(c))
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [itemId])
  return { cal, error, reload: () => api.items.calendar(itemId).then(setCal).catch(() => setError(true)) }
}

/** Số cái còn trống mỗi ngày của một phân loại: date → còn lại */
export function remainingMap(cal: ItemCalendar | null, variantId?: number | null) {
  const v = cal?.variants.find((x) => x.variantId === variantId) ?? (cal && cal.variants.length === 1 ? cal.variants[0] : undefined)
  const map = new Map<string, number>()
  if (!v) return { capacity: 0, map, known: false }
  v.booked.forEach((b) => map.set(b.date, Math.max(0, v.quantity - b.qty)))
  return { capacity: v.quantity, map, known: true }
}
/** Ít nhất bao nhiêu cái còn trống trong cả khoảng [start, end] */
export function remainingInRange(cal: ItemCalendar | null, variantId: number | null | undefined, start: string, end: string) {
  const { capacity, map, known } = remainingMap(cal, variantId)
  if (!known || !start || !end) return null
  let min = capacity
  for (let d = new Date(start + "T00:00:00"); ; d.setDate(d.getDate() + 1)) {
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    if (iso > end) break
    min = Math.min(min, map.get(iso) ?? capacity)
  }
  return min
}

// ───────────────────────────────────────────── Người thuê: chọn size + số lượng
export function VariantPicker({
  item,
  variantId,
  qty,
  remaining,
  onChange,
}: {
  item: Item
  variantId: number | null
  qty: number
  /** Số cái còn trong khoảng ngày đã chọn (null = chưa chọn ngày) */
  remaining: number | null
  onChange: (variantId: number | null, qty: number) => void
}) {
  const vs = visibleVariants(item)
  const multi = isMulti(item)
  const unit = unitOf(item, variantId)
  const minQ = Math.max(1, item.minQuantity ?? 1)
  const maxQ = Math.max(minQ, unit.capacity)
  const showQty = maxQ > 1 || minQ > 1
  if (!multi && !showQty) return null
  const clamp = (n: number) => Math.max(minQ, Math.min(maxQ, n))
  return (
    <div className="mb-4 grid gap-3">
      {multi && (
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#55525F]">
            {item.variantLabel || "Phân loại"}
            {unit.name && <span className="ml-1 normal-case text-[#FF5428]">· {unit.name}</span>}
          </p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={item.variantLabel || "Phân loại"}>
            {vs.map((v) => {
              const active = v.id === variantId
              return (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChange(v.id, Math.max(minQ, Math.min(qty, v.quantity)))}
                  className={`min-w-[48px] rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                    active ? "border-[#FF5428] bg-[#FFF1EB] text-[#C2410C]" : "border-[#E6DCD6] bg-white text-[#1D1B26] hover:border-[#FFB59C]"
                  }`}
                >
                  {v.name}
                  {v.dailyPrice !== item.dailyPrice && <span className="ml-1 text-[11px] font-normal text-[#8A8693]">{fmt(v.dailyPrice)}</span>}
                </button>
              )
            })}
          </div>
          {!variantId && <p className="mt-1.5 text-xs text-amber-700">Chọn {(item.variantLabel || "phân loại").toLowerCase()} để xem lịch trống</p>}
        </div>
      )}
      {showQty && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#55525F]">Số lượng</p>
          <div className="flex items-center overflow-hidden rounded-xl border border-[#E6DCD6] bg-white">
            <button type="button" aria-label="Giảm" onClick={() => onChange(variantId, clamp(qty - 1))} disabled={qty <= minQ} className="h-9 w-9 text-lg disabled:opacity-30">
              −
            </button>
            <input
              aria-label="Số lượng"
              inputMode="numeric"
              value={qty}
              onChange={(e) => onChange(variantId, clamp(Number(e.target.value.replace(/\D/g, "")) || minQ))}
              className="h-9 w-14 border-x border-[#E6DCD6] text-center text-sm font-semibold outline-none"
            />
            <button type="button" aria-label="Tăng" onClick={() => onChange(variantId, clamp(qty + 1))} disabled={qty >= maxQ} className="h-9 w-9 text-lg disabled:opacity-30">
              +
            </button>
          </div>
          <span className="text-xs text-[#8A8693]">
            {remaining != null
              ? remaining >= qty
                ? `Còn ${remaining} cái trong ngày bạn chọn`
                : `Chỉ còn ${remaining} cái trong ngày bạn chọn`
              : `Có ${unit.capacity} cái`}
            {minQ > 1 && ` · thuê tối thiểu ${minQ}`}
          </span>
        </div>
      )}
    </div>
  )
}

// ───────────────────────────────────────────── Chủ đồ: form phân loại
export interface VariantRow {
  id?: number
  name: string
  quantity: string
  dailyPrice: string
  deposit: string
  hidden: boolean
}
export interface VariantForm {
  multi: boolean
  label: string
  minQty: string
  rows: VariantRow[]
}

export function variantFormFrom(item?: Item): VariantForm {
  const vs = item?.variants ?? []
  const multi = !!item?.variantLabel && vs.length > 0 && !(vs.length === 1 && vs[0].name === DEFAULT_VARIANT)
  const rows: VariantRow[] = vs.length
    ? vs.map((v) => ({
        id: v.id,
        name: v.name === DEFAULT_VARIANT ? "" : v.name,
        quantity: String(v.quantity ?? 1),
        dailyPrice: String(v.dailyPrice ?? ""),
        deposit: String(v.deposit ?? 0),
        hidden: !!v.hidden,
      }))
    : [{ name: "", quantity: "1", dailyPrice: item ? String(item.dailyPrice) : "", deposit: item ? String(item.deposit) : "", hidden: false }]
  return { multi, label: item?.variantLabel || "Size", minQty: String(item?.minQuantity ?? 1), rows }
}

/** Kiểm tra form, trả về câu lỗi (rỗng = hợp lệ) */
export function validateVariantForm(f: VariantForm): string {
  const rows = f.multi ? f.rows : f.rows.slice(0, 1)
  if (!rows.length) return "Thêm ít nhất một phân loại"
  const names = new Set<string>()
  for (const r of rows) {
    const label = f.multi ? `phân loại "${r.name || "?"}"` : "sản phẩm"
    if (f.multi) {
      if (!r.name.trim()) return "Tên phân loại không được để trống"
      if (names.has(r.name.trim().toLowerCase())) return `Phân loại bị trùng: ${r.name}`
      names.add(r.name.trim().toLowerCase())
    }
    if (!(Number(r.quantity) >= 1)) return `Nhập số lượng cho ${label}`
    if (!(Number(r.dailyPrice) > 0)) return `Nhập giá thuê cho ${label}`
    if (Number(r.deposit) < 0) return "Tiền cọc không được âm"
  }
  if (rows.every((r) => r.hidden)) return "Cần ít nhất một phân loại đang cho thuê"
  const maxQ = Math.max(...rows.filter((r) => !r.hidden).map((r) => Number(r.quantity) || 1))
  if (Number(f.minQty) > maxQ) return `Thuê tối thiểu (${f.minQty}) lớn hơn số lượng bạn có (${maxQ})`
  return ""
}

/** Dữ liệu gửi lên máy chủ (luôn gửi đủ danh sách phân loại) */
export function variantPayload(f: VariantForm) {
  const rows = f.multi ? f.rows : f.rows.slice(0, 1)
  const variants = rows.map((r) => ({
    id: r.id,
    name: f.multi ? r.name.trim() : DEFAULT_VARIANT,
    quantity: Number(r.quantity) || 1,
    dailyPrice: Number(r.dailyPrice) || 0,
    deposit: Number(r.deposit) || 0,
    hidden: f.multi ? r.hidden : false,
  }))
  const visible = variants.filter((v) => !v.hidden)
  const cheapest = [...visible].sort((a, b) => a.dailyPrice - b.dailyPrice)[0] ?? variants[0]
  return {
    variantLabel: f.multi ? f.label.trim() || "Phân loại" : null,
    minQuantity: Math.max(1, Number(f.minQty) || 1),
    // id rỗng = phân loại mới; máy chủ tự cấp id
    variants: variants as unknown as ItemVariant[],
    dailyPrice: cheapest?.dailyPrice,
    deposit: cheapest?.deposit,
  }
}

const PRESETS: Record<string, string[]> = {
  Size: ["S", "M", "L", "XL", "XXL"],
  "Số đo": ["36", "37", "38", "39", "40", "41", "42"],
  Màu: ["Trắng", "Đen", "Đỏ", "Hồng", "Xanh"],
}

export function VariantEditor({ value, onChange }: { value: VariantForm; onChange: (f: VariantForm) => void }) {
  const [newName, setNewName] = useState("")
  const f = value
  const set = (patch: Partial<VariantForm>) => onChange({ ...f, ...patch })
  const setRow = (i: number, patch: Partial<VariantRow>) => set({ rows: f.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const first = f.rows[0] ?? { name: "", quantity: "1", dailyPrice: "", deposit: "", hidden: false }
  const addName = (name: string) => {
    const n = name.trim()
    if (!n || f.rows.some((r) => r.name.trim().toLowerCase() === n.toLowerCase())) return
    const base = f.rows.find((r) => r.name) ?? first
    const rows = f.rows.length === 1 && !f.rows[0].name ? [] : f.rows
    set({ rows: [...rows, { ...(rows.length ? {} : { id: first.id }), name: n, quantity: "1", dailyPrice: base.dailyPrice, deposit: base.deposit, hidden: false }] })
  }
  const total = f.rows.filter((r) => !r.hidden).reduce((s, r) => s + (Number(r.quantity) || 0), 0)
  const input = "input w-full"
  const lab = "label mb-1.5 block"
  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm transition ${active ? "border-[#FF5428] bg-[#FFF1EB] font-semibold text-[#C2410C]" : "border-[#E6DCD6] bg-white text-[#55525F]"}`

  return (
    <div className="sm:col-span-2 rounded-2xl border border-[#F1E4DC] bg-[#FFFCFA] p-4">
      <p className="label mb-2">PHÂN LOẠI, SỐ LƯỢNG VÀ GIÁ</p>
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" className={chip(!f.multi)} aria-pressed={!f.multi} onClick={() => set({ multi: false })}>
          Một loại
        </button>
        <button type="button" className={chip(f.multi)} aria-pressed={f.multi} onClick={() => set({ multi: true })}>
          Nhiều size / màu
        </button>
      </div>

      {!f.multi ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={lab}>SỐ LƯỢNG BẠN CÓ *</label>
            <input className={input} inputMode="numeric" value={first.quantity} onChange={(e) => setRow(0, { quantity: e.target.value.replace(/\D/g, "") })} placeholder="1" />
            <p className="mt-1 text-xs text-[#8A8693]">Ví dụ 30 ghế: khách chọn được số lượng, lịch tính theo số cái còn lại.</p>
          </div>
          <div>
            <label className={lab}>GIÁ THUÊ / CÁI / NGÀY (₫) *</label>
            <input className={input} inputMode="numeric" value={first.dailyPrice} onChange={(e) => setRow(0, { dailyPrice: e.target.value.replace(/\D/g, "") })} placeholder="450000" />
          </div>
          <div>
            <label className={lab}>ĐẶT CỌC / CÁI (₫)</label>
            <input className={input} inputMode="numeric" value={first.deposit} onChange={(e) => setRow(0, { deposit: e.target.value.replace(/\D/g, "") })} placeholder="1500000" />
          </div>
          <div>
            <label className={lab}>THUÊ TỐI THIỂU (CÁI)</label>
            <input className={input} inputMode="numeric" value={f.minQty} onChange={(e) => set({ minQty: e.target.value.replace(/\D/g, "") })} placeholder="1" />
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-40">
              <label className={lab}>KIỂU PHÂN LOẠI</label>
              <input className={input} list="variant-labels" value={f.label} maxLength={30} onChange={(e) => set({ label: e.target.value })} placeholder="Size" />
              <datalist id="variant-labels">
                {Object.keys(PRESETS).map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>
            </div>
            <div className="min-w-[200px] flex-1">
              <label className={lab}>THÊM {(f.label || "phân loại").toUpperCase()}</label>
              <div className="flex gap-2">
                <input
                  className={input}
                  value={newName}
                  maxLength={30}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      addName(newName)
                      setNewName("")
                    }
                  }}
                  placeholder="Gõ rồi Enter, ví dụ M"
                />
                <button type="button" className="mc-btn-soft flex-none" onClick={() => { addName(newName); setNewName("") }}>
                  Thêm
                </button>
              </div>
            </div>
          </div>
          {PRESETS[f.label] && (
            <div className="flex flex-wrap gap-1.5">
              <span className="text-xs text-[#8A8693]">Thêm nhanh:</span>
              {PRESETS[f.label].map((p) => (
                <button key={p} type="button" onClick={() => addName(p)} className="rounded-lg bg-[#F6EEE9] px-2.5 py-1 text-xs text-[#55525F] hover:bg-[#FFE4D9]">
                  + {p}
                </button>
              ))}
            </div>
          )}

          {f.rows.some((r) => r.name) ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-[#8A8693]">
                    <th className="py-1.5 pr-2 font-medium">{f.label || "Phân loại"}</th>
                    <th className="py-1.5 pr-2 font-medium">Số lượng</th>
                    <th className="py-1.5 pr-2 font-medium">Giá / ngày (₫)</th>
                    <th className="py-1.5 pr-2 font-medium">Cọc (₫)</th>
                    <th className="py-1.5 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {f.rows.map((r, i) => (
                    <tr key={r.id ?? `n-${i}`} className={r.hidden ? "opacity-50" : ""}>
                      <td className="py-1 pr-2">
                        <input className={input} value={r.name} maxLength={30} onChange={(e) => setRow(i, { name: e.target.value })} aria-label="Tên phân loại" />
                      </td>
                      <td className="w-24 py-1 pr-2">
                        <input className={input} inputMode="numeric" value={r.quantity} onChange={(e) => setRow(i, { quantity: e.target.value.replace(/\D/g, "") })} aria-label={`Số lượng ${r.name}`} />
                      </td>
                      <td className="py-1 pr-2">
                        <input className={input} inputMode="numeric" value={r.dailyPrice} onChange={(e) => setRow(i, { dailyPrice: e.target.value.replace(/\D/g, "") })} aria-label={`Giá ${r.name}`} />
                      </td>
                      <td className="py-1 pr-2">
                        <input className={input} inputMode="numeric" value={r.deposit} onChange={(e) => setRow(i, { deposit: e.target.value.replace(/\D/g, "") })} aria-label={`Cọc ${r.name}`} />
                      </td>
                      <td className="whitespace-nowrap py-1 text-right">
                        <button type="button" className="px-1.5 text-xs text-[#55525F] hover:text-[#FF5428]" onClick={() => setRow(i, { hidden: !r.hidden })}>
                          {r.hidden ? "Hiện" : "Ẩn"}
                        </button>
                        <button
                          type="button"
                          aria-label={`Xóa ${r.name}`}
                          className="px-1.5 text-xs text-red-600"
                          onClick={() => set({ rows: f.rows.length > 1 ? f.rows.filter((_, j) => j !== i) : [{ ...r, name: "" }] })}
                        >
                          Xóa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-xl bg-[#F6EEE9] px-3 py-2.5 text-xs text-[#55525F]">Chưa có {(f.label || "phân loại").toLowerCase()} nào. Gõ tên rồi bấm Thêm, hoặc chọn Thêm nhanh.</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A8693]">
            <span>Tổng: {total} cái · Đã có đơn thì không xóa được, hãy bấm Ẩn.</span>
            {f.rows.length > 1 && (
              <button
                type="button"
                className="font-semibold text-[#FF5428] hover:underline"
                onClick={() => set({ rows: f.rows.map((r) => ({ ...r, dailyPrice: f.rows[0].dailyPrice, deposit: f.rows[0].deposit })) })}
              >
                Áp dụng giá, cọc dòng đầu cho tất cả
              </button>
            )}
          </div>
          <div className="w-48">
            <label className={lab}>THUÊ TỐI THIỂU (CÁI)</label>
            <input className={input} inputMode="numeric" value={f.minQty} onChange={(e) => set({ minQty: e.target.value.replace(/\D/g, "") })} />
          </div>
        </div>
      )}
    </div>
  )
}

/** Lựa chọn của người thuê: phân loại + số lượng */
export interface RentPick {
  variantId: number | null
  qty: number
}

/** Nhãn nhỏ "M · × 2" cạnh tên sản phẩm trong thẻ đơn */
export function PickBadge({ name, qty }: { name?: string | null; qty?: number | null }) {
  const t = variantText(name, qty)
  if (!t) return null
  return <span className="ml-1.5 inline-block rounded-md bg-[#FFF1EB] px-1.5 py-0.5 align-middle text-[11px] font-semibold text-[#C2410C]">{t}</span>
}
