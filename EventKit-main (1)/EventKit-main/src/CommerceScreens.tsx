// CommerceScreens.tsx — CartScreen, ShopScreen, ContractModal, DepositPanel
// Chỉ dùng React + Tailwind. Không phụ thuộc component trong App.tsx.
import React, { useEffect, useState } from "react";
import { api as rootApi, imgUrl } from "./api1";
import { unitOf, variantText, type RentPick } from "./Variants";
const api = rootApi.commerce;

const ORANGE = "#FF5428";
const vnd = (n: number) => (n ?? 0).toLocaleString("vi-VN") + " đ";
// Oracle trả key IN HOA hoặc camel tùy cấu hình Jackson; đọc cả hai.
const g = (o: any, k: string) => o?.[k] ?? o?.[k.toUpperCase()] ?? o?.[k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())];

function useAsync<T>(fn: () => Promise<T>, deps: any[]) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const reload = () => {
    setLoading(true); setErr("");
    fn().then(setData).catch((e) => setErr(e.message)).finally(() => setLoading(false));
  };
  useEffect(reload, deps); // eslint-disable-line
  return { data, err, loading, reload };
}

/* ---------------- Giỏ hàng ---------------- */
/** Tối đa bao nhiêu dòng trong một lần thanh toán (khớp RentalService.MAX_BATCH_LINES) */
const MAX_CHECKOUT_LINES = 10;

export function CartScreen({ items, onCheckoutItem, onCheckoutLines, onOpenShop, onChanged, onBrowse }: {
  items: any[]; // danh sách Item đã load ở App (để hiện tên, ảnh, giá)
  onCheckoutItem: (item: any, startDate: string, endDate: string, pick?: RentPick & { cartItemId?: number }) => void;
  /** Thanh toán nhiều dòng cùng lúc */
  onCheckoutLines?: (lines: { item: any; start: string; end: string; pick?: RentPick; cartItemId?: number }[]) => void;
  onOpenShop: (ownerId: number) => void;
  onChanged: () => void;
  onBrowse: () => void;
}) {
  const { data, err, loading, reload } = useAsync(() => api.cart(), []);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  // Mỗi dòng giỏ = một sản phẩm + một phân loại (size/màu) + số lượng
  const lines = (data ?? []).map((l) => {
    const itemId = Number(g(l, "item_id"));
    const item = items.find((i) => i.id === itemId);
    const variantId = g(l, "variant_id") != null ? Number(g(l, "variant_id")) : null;
    const qty = Math.max(1, Number(g(l, "quantity")) || 1);
    const unit = item ? unitOf(item, variantId) : { price: 0, deposit: 0, name: null as string | null };
    return {
      id: Number(g(l, "cart_item_id")) || itemId,
      itemId,
      variantId,
      qty,
      price: unit.price,
      deposit: unit.deposit,
      variantLabel: item ? variantText(unit.name, qty, item.variantLabel) : "",
      start: String(g(l, "start_date")).slice(0, 10),
      end: String(g(l, "end_date")).slice(0, 10),
      item,
    };
  });
  useEffect(() => {
    // Mặc định chọn tất cả (tối đa 10 dòng) để thanh toán một lần
    if (data) setSelectedIds(new Set(data.slice(0, MAX_CHECKOUT_LINES).map((l) => Number(g(l, "cart_item_id")) || Number(g(l, "item_id")))));
  }, [data]);
  const days = (a: string, b: string) => {
    const difference = Date.parse(b) - Date.parse(a);
    return Number.isFinite(difference) ? Math.max(1, Math.round(difference / 86400000) + 1) : 1;
  };
  const selectedLines = lines.filter((line) => selectedIds.has(line.id));
  const selectedRental = selectedLines.reduce((total, line) => total + line.price * line.qty * days(line.start, line.end), 0);
  const selectedDeposit = selectedLines.reduce((total, line) => total + line.deposit * line.qty, 0);
  const chosen = selectedLines.length === 1 ? selectedLines[0] : undefined;
  const missingItem = selectedLines.some((l) => !l.item);
  const tooMany = selectedLines.length > MAX_CHECKOUT_LINES;
  const canCheckout = selectedLines.length > 0 && !missingItem && !tooMany && (selectedLines.length === 1 || !!onCheckoutLines);
  const checkout = () => {
    if (!canCheckout) return;
    if (chosen?.item) {
      onCheckoutItem(chosen.item, chosen.start, chosen.end, { variantId: chosen.variantId, qty: chosen.qty, cartItemId: chosen.id });
      return;
    }
    onCheckoutLines?.(selectedLines.map((l) => ({ item: l.item, start: l.start, end: l.end, pick: { variantId: l.variantId, qty: l.qty }, cartItemId: l.id })));
  };
  const allSelected = lines.length > 0 && selectedLines.length === lines.length;
  const recommendations = items
    .filter((item) => !lines.some((line) => line.itemId === item.id) && (item.status === "active" || item.status === undefined))
    .slice(0, 4);
  const toggleSelected = (id: number) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const removeSelected = async (ids: number[]) => {
    setBusy(true);
    setActionError("");
    try {
      await Promise.all(ids.map((id) => api.removeCartLine(id)));
      reload();
      onChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Không thể xóa sản phẩm khỏi giỏ hàng.");
      reload();
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1640px] px-4 pb-12 pt-5 sm:px-6 lg:px-8">
      <nav aria-label="Điều hướng" className="mb-7 flex items-center gap-2 text-sm text-[#647584]">
        <button type="button" onClick={onBrowse} className="hover:text-[#FF5428]">Trang chủ</button>
        <span aria-hidden="true">›</span>
        <span className="text-[#203747]">Giỏ hàng</span>
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2.1fr)_minmax(320px,0.9fr)]">
        <main className="min-w-0">
          <h1 className="mb-1 text-3xl font-bold text-[#102b3b] sm:text-4xl">Giỏ hàng của bạn ({lines.length})</h1>
          <p className="mb-5 text-sm text-[#647584] sm:text-base">Kiểm tra lại sản phẩm và thông tin thuê trước khi thanh toán.</p>

          {loading && <p role="status" className="rounded-2xl border border-[#e5ebef] bg-white p-6 text-[#647584]">Đang tải giỏ hàng…</p>}
          {err && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{err}</p>}
          {actionError && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{actionError}</p>}

          {!loading && lines.length === 0 && (
            <section className="rounded-2xl border border-[#e5ebef] bg-white px-6 py-16 text-center shadow-[0_8px_24px_rgba(16,43,59,0.04)]">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#fff1ec] text-3xl" aria-hidden="true">🛍️</div>
              <h2 className="mb-2 text-2xl font-bold text-[#102b3b]">Giỏ hàng của bạn đang trống</h2>
              <p className="mb-6 text-sm text-[#647584]">Khám phá những món đồ thú vị để bắt đầu kế hoạch thuê của bạn.</p>
              <button type="button" className="rounded-xl px-5 py-3 font-semibold text-white transition hover:brightness-95" style={{ background: ORANGE }} onClick={onBrowse}>Khám phá sản phẩm</button>
            </section>
          )}

          {!loading && lines.length > 0 && (
            <>
              <section className="overflow-hidden rounded-2xl border border-[#e5ebef] bg-white shadow-[0_8px_24px_rgba(16,43,59,0.04)]">
                <div className="flex min-h-16 items-center justify-between gap-3 border-b border-[#e9eef1] px-4 sm:px-6">
                  <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-[#102b3b]">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      disabled={busy}
                      onChange={() => setSelectedIds(allSelected ? new Set() : new Set(lines.map((line) => line.id)))}
                      className="h-5 w-5 accent-[#FF5428]"
                      aria-label="Chọn tất cả sản phẩm"
                    />
                    Chọn tất cả ({lines.length})
                  </label>
                  <button
                    type="button"
                    disabled={selectedIds.size === 0 || busy}
                    onClick={() => removeSelected([...selectedIds])}
                    className="text-sm font-medium text-red-600 transition hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy ? "Đang cập nhật…" : "Xóa đã chọn"}
                  </button>
                </div>

                {lines.map((line) => (
                  <article key={line.id} className={`flex flex-col gap-4 border-b border-[#edf1f3] p-4 last:border-b-0 sm:flex-row sm:items-center sm:px-6 sm:py-6 ${selectedIds.has(line.id) ? "bg-white" : "bg-[#fbfcfd]"}`}>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(line.id)}
                      disabled={busy}
                      onChange={() => toggleSelected(line.id)}
                      className="h-5 w-5 shrink-0 accent-[#FF5428]"
                      aria-label={`Chọn ${line.item?.title ?? `sản phẩm #${line.id}`}`}
                    />
                    {line.item?.images?.[0] ? (
                      <img src={imgUrl(line.item.images[0])} alt={line.item.title} className="h-28 w-full shrink-0 rounded-2xl bg-[#f0f3f5] object-cover sm:h-36 sm:w-36" />
                    ) : (
                      <div className="flex h-28 w-full shrink-0 items-center justify-center rounded-2xl bg-[#f0f3f5] text-xs text-[#87949d] sm:h-36 sm:w-36">Chưa có hình ảnh</div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-lg font-bold text-[#102b3b]">{line.item?.title ?? `Sản phẩm #${line.id}`}</h2>
                      {line.item?.ownerName && (
                        <button type="button" onClick={() => onOpenShop(line.item.ownerId)} className="mt-0.5 text-left text-sm text-[#647584] hover:text-[#FF5428]">
                          Người cho thuê: {line.item.ownerName}
                        </button>
                      )}
                      <dl className="mt-3 space-y-1.5 text-sm text-[#536777]">
                        <div className="flex flex-wrap items-center gap-x-2">
                          <dt className="font-medium">Thời gian thuê:</dt>
                          <dd>{line.start} → {line.end} ({days(line.start, line.end)} ngày)</dd>
                        </div>
                        {line.variantLabel && (
                          <div className="flex flex-wrap items-center gap-x-2">
                            <dt className="font-medium">Phân loại:</dt>
                            <dd className="font-semibold text-[#102b3b]">{line.variantLabel}</dd>
                          </div>
                        )}
                        {line.item && (
                          <>
                            <div className="flex flex-wrap items-center gap-x-2">
                              <dt className="font-medium">Giá thuê:</dt>
                              <dd>{vnd(line.price)} / ngày{line.qty > 1 ? " / cái" : ""}</dd>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2">
                              <dt className="font-medium">Cọc:</dt>
                              <dd>{vnd(line.deposit)}{line.qty > 1 ? " / cái" : ""}</dd>
                            </div>
                          </>
                        )}
                      </dl>
                      {line.item && <p className="mt-3 text-lg font-semibold text-[#FF5428]">{vnd(line.price * line.qty * days(line.start, line.end))} + cọc {vnd(line.deposit * line.qty)}</p>}
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => removeSelected([line.id])}
                      className="self-end text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-50 sm:self-center"
                      aria-label={`Xóa ${line.item?.title ?? `sản phẩm #${line.id}`}`}
                    >
                      Xóa
                    </button>
                  </article>
                ))}
              </section>

              <aside className="mt-4 flex gap-3 rounded-xl border border-[#ffc9c1] bg-[#fff1ef] p-4 text-sm leading-6 text-[#c33b2a]">
                <span aria-hidden="true" className="mt-0.5 text-lg">ⓘ</span>
                <p><strong>Lưu ý:</strong> Tiền cọc sẽ được hoàn trả sau khi kết thúc thời gian thuê nếu sản phẩm không bị hư hỏng.</p>
              </aside>
            </>
          )}

          {recommendations.length > 0 && (
            <section className="mt-7">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-2xl font-bold text-[#102b3b] sm:text-3xl">Có thể bạn cũng thích</h2>
                <button type="button" onClick={onBrowse} className="shrink-0 text-sm font-medium text-[#FF5428] hover:underline">Xem thêm ›</button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                {recommendations.map((item) => (
                  <button key={item.id} type="button" onClick={onBrowse} className="min-w-0 overflow-hidden rounded-xl border border-[#e5ebef] bg-white p-2 text-left transition hover:-translate-y-0.5 hover:shadow-md">
                    {item.images?.[0] ? (
                      <img src={imgUrl(item.images[0])} alt={item.title} className="h-28 w-full rounded-lg bg-[#f0f3f5] object-cover sm:h-36" />
                    ) : (
                      <span className="flex h-28 items-center justify-center rounded-lg bg-[#f0f3f5] text-xs text-[#87949d] sm:h-36">Chưa có hình ảnh</span>
                    )}
                    <span className="mt-2 block truncate text-sm font-medium text-[#102b3b]">{item.title}</span>
                    <span className="mt-1 block text-sm font-semibold text-[#FF5428]">{vnd(item.dailyPrice)} / ngày</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </main>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className="rounded-2xl border border-[#e5ebef] bg-white p-5 shadow-[0_8px_24px_rgba(16,43,59,0.04)] sm:p-6">
            <h2 className="mb-5 text-2xl font-bold text-[#102b3b]">Tổng quan đơn hàng</h2>
            <div className="space-y-3 text-sm text-[#344a5b]">
              <div className="flex justify-between gap-4">
                <span>Tạm tính ({selectedLines.length} món)</span>
                <span className="text-right">{vnd(selectedRental)}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span>Tiền cọc</span>
                <span className="text-right">{vnd(selectedDeposit)}</span>
              </div>
            </div>
            <div className="my-4 border-t border-[#e9eef1]" />
            <div className="flex items-center justify-between gap-3">
              <span className="text-lg font-bold text-[#102b3b]">Tổng thanh toán</span>
              <span className="text-xl font-bold text-[#FF5428] sm:text-2xl">{vnd(selectedRental + selectedDeposit)}</span>
            </div>
            <button
              type="button"
              disabled={!canCheckout || busy}
              onClick={checkout}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 font-semibold text-white transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-45"
              style={{ background: ORANGE }}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3" />
              </svg>
              {selectedLines.length > 1 ? `Thanh toán ${selectedLines.length} món` : "Tiến hành thanh toán"}
            </button>
            {selectedLines.length > 1 && !tooMany && <p className="mt-2 text-center text-xs text-[#647584]">Mỗi món là một đơn riêng với chủ đồ của nó, bạn chỉ thanh toán một lần.</p>}
            {tooMany && <p className="mt-2 text-center text-xs text-red-600">Mỗi lần thanh toán tối đa {MAX_CHECKOUT_LINES} món, hãy bỏ chọn bớt.</p>}
            {missingItem && <p className="mt-2 text-center text-xs text-red-600">Có món không còn cho thuê, hãy xóa khỏi giỏ.</p>}
            <div className="my-4 flex items-center gap-3 text-sm text-[#647584]"><span className="h-px flex-1 bg-[#e9eef1]" />Hoặc<span className="h-px flex-1 bg-[#e9eef1]" /></div>
            <button type="button" onClick={onBrowse} className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#dce4e9] px-4 py-3 font-medium text-[#203747] transition hover:bg-[#f8fafb]">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 1.9-1.4L22 8H6" />
                <circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" />
              </svg>
              Tiếp tục thuê thêm
            </button>
            <div className="mt-4 rounded-xl border border-[#cef0dc] bg-[#f0fbf4] p-4">
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#11a65a] text-lg font-bold text-white">✓</span>
                <div>
                  <h3 className="font-semibold text-[#168346]">Thanh toán an toàn</h3>
                  <p className="mt-1 text-sm leading-5 text-[#536777]">Được bảo vệ bởi EventKit. Thông tin thanh toán của bạn luôn được mã hóa.</p>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#e5ebef] bg-white p-5 shadow-[0_8px_24px_rgba(16,43,59,0.04)] sm:p-6">
            <h2 className="mb-4 text-xl font-bold text-[#102b3b]">Vì sao chọn MUON.CHO?</h2>
            <ul className="space-y-3 text-sm text-[#344a5b]">
              <li className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eaf9f1] text-[#11a65a]" aria-hidden="true">◇</span>Sản phẩm chính chủ, đáng tin cậy</li>
              <li className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eef5ff] text-[#3388ed]" aria-hidden="true">▣</span>Linh hoạt thời gian thuê</li>
              <li className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eef5ff] text-[#3388ed]" aria-hidden="true">◉</span>Hỗ trợ 24/7</li>
              <li className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#fff0ed] text-[#FF5428]" aria-hidden="true">♡</span>Cộng đồng thuê đồ văn minh</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

/* ---------------- Trang shop ---------------- */
export function ShopScreen({ ownerId, items, renderItem, canFollow, loggedIn, onAuthClick, onBack }: {
  ownerId: number; items: any[]; canFollow: boolean; loggedIn: boolean;
  renderItem: (item: any) => React.ReactNode;
  onAuthClick: () => void; onBack: () => void;
}) {
  const { data, reload } = useAsync(() => api.shop(ownerId).catch(() => null), [ownerId]);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"new" | "priceAsc" | "priceDesc">("new");
  const mine = items.filter((i) => i.ownerId === ownerId && (i.status === "active" || i.status === undefined));
  const shopName = mine[0]?.ownerName ?? g(data?.owner, "full_name") ?? `Shop #${ownerId}`;
  let list = mine.filter((i) => String(i.title).toLowerCase().includes(q.toLowerCase()));
  if (sort === "priceAsc") list = [...list].sort((a, b) => a.dailyPrice - b.dailyPrice);
  if (sort === "priceDesc") list = [...list].sort((a, b) => b.dailyPrice - a.dailyPrice);
  if (sort === "new") list = [...list].sort((a, b) => b.id - a.id);
  const toggle = async () => {
    if (!loggedIn) { onAuthClick(); return; }
    try { data?.following ? await api.unfollow(ownerId) : await api.follow(ownerId); reload(); } catch { /* bỏ qua */ }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <button className="text-sm text-[#737373] mb-3" onClick={onBack}>← Quay lại</button>
      <div className="rounded-2xl p-5 mb-5 text-white flex items-center justify-between gap-3" style={{ background: ORANGE }}>
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold">{String(shopName)[0]}</div>
          <div>
            <div className="text-lg font-bold">{shopName}</div>
            <div className="text-sm opacity-90">
              {mine.length} sản phẩm
              {data && <> · {data.followers ?? 0} người theo dõi · {data.completedRentals ?? 0} đơn hoàn tất</>}
            </div>
          </div>
        </div>
        {canFollow && (
          <button onClick={toggle} className="px-4 py-2 rounded-full bg-white text-sm font-semibold shrink-0" style={{ color: ORANGE }}>
            {data?.following ? "Đang theo dõi" : "+ Theo dõi"}
          </button>
        )}
      </div>
      <div className="flex gap-2 mb-4">
        <input className="border border-[#E2E2E2] rounded-xl px-3 py-2 flex-1" placeholder="Tìm trong shop…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="border border-[#E2E2E2] rounded-xl px-2" value={sort} onChange={(e) => setSort(e.target.value as any)}>
          <option value="new">Mới nhất</option>
          <option value="priceAsc">Giá thấp → cao</option>
          <option value="priceDesc">Giá cao → thấp</option>
        </select>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {list.map((i) => <div key={i.id}>{renderItem(i)}</div>)}
      </div>
      {list.length === 0 && <p className="text-[#737373] mt-6">Shop chưa có sản phẩm phù hợp.</p>}
    </div>
  );
}

/* ---------------- Hợp đồng ---------------- */
export function ContractModal({ rentalId, onClose }: { rentalId: string; onClose: () => void }) {
  const { data, err, loading, reload } = useAsync(() => api.contract(rentalId), [rentalId]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const agree = async () => { setBusy(true); try { await api.agreeContract(rentalId); reload(); } catch (e: any) { setMsg(e.message); } finally { setBusy(false); } };
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 border-b font-semibold">Hợp đồng thuê điện tử {data && `· ${g(data, "contract_no")}`}</div>
        <div className="p-4 overflow-auto flex-1">
          {loading && <p>Đang tải…</p>}
          {(err || msg) && <p className="text-red-600">{err || msg}</p>}
          {data && <pre className="whitespace-pre-wrap text-sm font-sans">{String(g(data, "content"))}</pre>}
        </div>
        {data && (
          <div className="p-4 border-t text-sm space-y-1">
            <div>Bên thuê: {g(data, "renter_agreed_at") ? "✅ đã đồng ý " + String(g(data, "renter_agreed_at")).slice(0, 16) : "⏳ chưa"}</div>
            <div>Chủ đồ: {g(data, "owner_agreed_at") ? "✅ đã đồng ý " + String(g(data, "owner_agreed_at")).slice(0, 16) : "⏳ chưa"}</div>
            <div className="text-xs text-gray-500 break-all">Mã băm: {String(g(data, "content_hash"))}</div>
          </div>
        )}
        <div className="p-3 border-t flex justify-end gap-2">
          <button className="px-3 py-2 border rounded-lg" onClick={onClose}>Đóng</button>
          <button className="px-3 py-2 rounded-lg text-white disabled:opacity-40" style={{ background: ORANGE }} disabled={busy || loading} onClick={agree}>
            Tôi đã đọc và đồng ý
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tiền cọc ---------------- */
export function DepositPanel({ rentalId, role, rentalStatus }: { rentalId: string; role: "owner" | "renter" | "admin"; rentalStatus: string }) {
  const { data, err, loading, reload } = useAsync(() => api.deposit(rentalId), [rentalId, rentalStatus]);
  const [amount, setAmount] = useState(0);
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const run = async (f: () => Promise<unknown>) => { setMsg(""); try { await f(); reload(); } catch (e: any) { setMsg(e.message); } };
  if (loading) return <p className="text-sm">Đang tải thông tin cọc…</p>;
  if (err || !data) return <p className="text-sm text-red-600">{err}</p>;
  const dep = Number(g(data, "deposit"));
  const st = String(g(data, "deposit_status") ?? "held");
  // Hạn chủ đồ yêu cầu khấu trừ = lúc khách trả đồ + 3 ngày; quá hạn hệ thống tự hoàn 100%
  const returnedAt = g(data, "returned_at") ? new Date(String(g(data, "returned_at")).replace(" ", "T")) : null;
  const autoAt = returnedAt && !isNaN(returnedAt.getTime()) ? new Date(returnedAt.getTime() + 3 * 864e5) : null;
  const claim = (data.claim ?? [])[0];
  const claimSt = claim ? String(g(claim, "status")) : "";
  const LABEL: Record<string, string> = { held: "Đang được nền tảng giữ", claimed: "Chủ đồ yêu cầu khấu trừ", released: "Đã hoàn đủ", partially_deducted: "Đã khấu trừ một phần", forfeited: "Đã khấu trừ toàn bộ", disputed: "Đang tranh chấp (chờ admin)" };

  return (
    <div className="border rounded-xl p-3 text-sm space-y-2">
      <div className="font-semibold">Tiền cọc: {vnd(dep)} — {LABEL[st] ?? st}</div>
      {role === "renter" && st === "held" && rentalStatus === "returned" && autoAt && (
        <p className="text-xs text-gray-600">Nếu chủ đồ không yêu cầu khấu trừ, cọc tự hoàn về ví Mượn.Chợ của bạn sau {autoAt.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}.</p>
      )}
      {claim && (
        <div className="bg-orange-50 rounded-lg p-2">
          Yêu cầu khấu trừ {vnd(Number(g(claim, "amount")))}: {String(g(claim, "reason"))}
          <div className="text-xs text-gray-600 break-all">Bằng chứng: {String(g(claim, "evidence_urls"))}</div>
          {g(claim, "renter_response") && <div className="text-xs">Phản hồi của khách: {String(g(claim, "renter_response"))}</div>}
        </div>
      )}
      {role === "owner" && st === "held" && rentalStatus === "returned" && (
        <div className="space-y-1">
          <input type="number" className="border rounded px-2 py-1 w-full" placeholder={`Số tiền khấu trừ (tối đa ${dep})`} onChange={(e) => setAmount(Number(e.target.value))} />
          <textarea className="border rounded px-2 py-1 w-full" placeholder="Lý do (ít nhất 10 ký tự)" onChange={(e) => setReason(e.target.value)} />
          <input className="border rounded px-2 py-1 w-full" placeholder="Link ảnh/video bằng chứng" onChange={(e) => setEvidence(e.target.value)} />
          <button className="px-3 py-1.5 rounded-lg text-white" style={{ background: ORANGE }} onClick={() => run(() => api.depositClaim(rentalId, amount, reason, evidence))}>Gửi yêu cầu khấu trừ</button>
          <p className="text-xs text-gray-500">
            Nếu không gửi trong 3 ngày kể từ khi khách trả đồ, cọc tự động hoàn 100% cho khách
            {autoAt ? ` (lúc ${autoAt.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })})` : ""}.
          </p>
        </div>
      )}
      {role === "renter" && claimSt === "pending" && (
        <div className="space-y-1">
          <textarea className="border rounded px-2 py-1 w-full" placeholder="Ghi chú / lý do phản đối" onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <button className="px-3 py-1.5 rounded-lg border" onClick={() => run(() => api.depositRespond(rentalId, true, note))}>Đồng ý khấu trừ</button>
            <button className="px-3 py-1.5 rounded-lg text-white" style={{ background: ORANGE }} onClick={() => run(() => api.depositRespond(rentalId, false, note))}>Phản đối</button>
          </div>
          <p className="text-xs text-gray-500">Bạn có 48 giờ phản hồi. Nếu phản đối, admin sẽ xem xét dựa trên bằng chứng hai bên.</p>
        </div>
      )}
      {role === "admin" && st === "disputed" && (
        <div className="space-y-1">
          <input type="number" className="border rounded px-2 py-1 w-full" placeholder={`Số tiền khấu trừ cuối cùng (0 – ${dep})`} onChange={(e) => setAmount(Number(e.target.value))} />
          <input className="border rounded px-2 py-1 w-full" placeholder="Ghi chú quyết định" onChange={(e) => setNote(e.target.value)} />
          <button className="px-3 py-1.5 rounded-lg text-white" style={{ background: ORANGE }} onClick={() => run(() => api.depositAdminResolve(rentalId, amount, note))}>Chốt quyết định</button>
        </div>
      )}
      {(data.ledger ?? []).length > 0 && (
        <ul className="text-xs text-gray-600 list-disc pl-4">
          {data.ledger.map((l: any, i: number) => <li key={i}>{String(g(l, "entry_type"))}: {vnd(Number(g(l, "amount")))} — {String(g(l, "note") ?? "")}</li>)}
        </ul>
      )}
      {msg && <p className="text-red-600">{msg}</p>}
    </div>
  );
}

/* ---------------- Gói tiện ích cho thẻ đơn hàng: Hợp đồng + Tiền cọc ---------------- */
export function OrderExtras({ rental, role }: { rental: { id: string; status: string }; role: "owner" | "renter" }) {
  const [contract, setContract] = useState(false);
  const [dep, setDep] = useState(false);
  if (rental.status === "cancelled" || rental.status === "pending_payment") return null;
  return (
    <div className="px-5 pb-4">
      <div className="flex flex-wrap gap-2">
        <button className="text-xs border border-[#E2E2E2] rounded-lg px-3 py-1.5 hover:border-[#FF5428] hover:text-[#FF5428]" onClick={() => setContract(true)}>📄 Hợp đồng thuê</button>
        <button className="text-xs border border-[#E2E2E2] rounded-lg px-3 py-1.5 hover:border-[#FF5428] hover:text-[#FF5428]" onClick={() => setDep(!dep)}>🔒 Tiền cọc {dep ? "▲" : "▼"}</button>
      </div>
      {dep && <div className="mt-3"><DepositPanel rentalId={rental.id} role={role} rentalStatus={rental.status} /></div>}
      {contract && <ContractModal rentalId={rental.id} onClose={() => setContract(false)} />}
    </div>
  );
}

/* ---------------- Admin: tranh chấp tiền cọc ---------------- */
export function AdminDepositDisputes() {
  const { data, err, loading, reload } = useAsync(() => api.adminDepositDisputes(), []);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="mt-8 bg-white border border-slate-200 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-slate-900">Tranh chấp tiền cọc (khấu trừ bị khách phản đối)</h3>
        <button className="text-xs text-slate-500 hover:text-slate-900" onClick={reload}>Làm mới</button>
      </div>
      {loading && <p className="text-sm">Đang tải…</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
      {!loading && !err && (data ?? []).length === 0 && <p className="text-sm text-slate-500">Không có tranh chấp cọc nào.</p>}
      <div className="space-y-2">
        {(data ?? []).map((d) => {
          const id = String(g(d, "rental_id"));
          return (
            <div key={id} className="border border-slate-200 rounded-xl p-3">
              <button className="w-full text-left text-sm flex justify-between" onClick={() => setOpen(open === id ? null : id)}>
                <span><b>{id}</b> · cọc {vnd(Number(g(d, "deposit")))} · yêu cầu trừ {vnd(Number(g(d, "claim_amount") ?? 0))}</span>
                <span>{open === id ? "▲" : "▼"}</span>
              </button>
              {open === id && <div className="mt-3"><DepositPanel rentalId={id} role="admin" rentalStatus="returned" /></div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
