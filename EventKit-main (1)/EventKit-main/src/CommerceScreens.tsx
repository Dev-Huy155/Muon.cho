// CommerceScreens.tsx — CartScreen, ShopScreen, ContractModal, DepositPanel
// Chỉ dùng React + Tailwind. Không phụ thuộc component trong App.tsx.
import React, { useEffect, useState } from "react";
import { api as rootApi, imgUrl } from "./api1";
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
export function CartScreen({ items, onCheckoutItem, onOpenShop, onChanged, onBrowse }: {
  items: any[]; // danh sách Item đã load ở App (để hiện tên, ảnh, giá)
  onCheckoutItem: (item: any, startDate: string, endDate: string) => void;
  onOpenShop: (ownerId: number) => void;
  onChanged: () => void;
  onBrowse: () => void;
}) {
  const { data, err, loading, reload } = useAsync(() => api.cart(), []);
  const [picked, setPicked] = useState<number | null>(null);
  const lines = (data ?? []).map((l) => {
    const id = Number(g(l, "item_id"));
    return { id, start: String(g(l, "start_date")).slice(0, 10), end: String(g(l, "end_date")).slice(0, 10), item: items.find((i) => i.id === id) };
  });
  const byOwner = new Map<number, typeof lines>();
  lines.forEach((l) => { const o = l.item?.ownerId ?? 0; byOwner.set(o, [...(byOwner.get(o) ?? []), l]); });
  const remove = async (id: number) => { await api.removeFromCart(id); reload(); onChanged(); };
  const chosen = lines.find((l) => l.id === picked && l.item);
  const days = (a: string, b: string) => Math.max(1, Math.round((+new Date(b) - +new Date(a)) / 86400000) + 1);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 pb-28">
      <h1 className="text-2xl font-bold mb-4">Giỏ hàng ({lines.length})</h1>
      {loading && <p>Đang tải…</p>}
      {err && <p className="text-red-600">{err}</p>}
      {!loading && lines.length === 0 && (
        <div className="text-center py-16 text-[#737373]">
          <p className="mb-4">Giỏ hàng của bạn đang trống.</p>
          <button className="px-4 py-2 rounded-xl text-white" style={{ background: ORANGE }} onClick={onBrowse}>Khám phá sản phẩm</button>
        </div>
      )}
      {[...byOwner.entries()].map(([owner, ls]) => (
        <div key={owner} className="bg-white border border-[#EBEBEB] rounded-2xl mb-3 overflow-hidden">
          <button className="w-full text-left px-4 py-2.5 border-b border-[#EBEBEB] bg-[#FAFAFA] font-semibold text-sm" onClick={() => owner && onOpenShop(owner)}>
            🏪 {ls[0].item?.ownerName ?? `Shop #${owner}`} ›
          </button>
          {ls.map((l) => (
            <label key={l.id} className="flex items-center gap-3 px-4 py-3 border-b border-[#F0F0F0] last:border-b-0 cursor-pointer">
              <input type="radio" name="cart-pick" checked={picked === l.id} onChange={() => setPicked(l.id)} />
              {l.item?.images?.[0] && <img src={imgUrl(l.item.images[0])} alt="" className="w-16 h-16 rounded-xl object-cover bg-[#F0F0F0]" />}
              <div className="flex-1 min-w-0 text-sm">
                <div className="font-semibold truncate">{l.item?.title ?? `Sản phẩm #${l.id}`}</div>
                <div className="text-[#737373] text-xs">{l.start} → {l.end} · {days(l.start, l.end)} ngày</div>
                {l.item && <div className="text-xs mt-0.5" style={{ color: ORANGE }}>{vnd(l.item.dailyPrice * days(l.start, l.end))} + cọc {vnd(l.item.deposit)}</div>}
              </div>
              <button type="button" className="text-sm text-red-600" onClick={(e) => { e.preventDefault(); remove(l.id); }}>Xóa</button>
            </label>
          ))}
        </div>
      ))}
      {lines.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 bg-white border-t border-[#EBEBEB] p-3 flex items-center justify-between gap-3 z-30">
          <span className="text-xs text-[#737373]">Mỗi lần đặt thuê một sản phẩm. Tiền thuê và cọc đều do EventKit giữ an toàn.</span>
          <button disabled={!chosen} className="px-5 py-2.5 rounded-xl text-white font-semibold disabled:opacity-40 shrink-0" style={{ background: ORANGE }}
            onClick={() => chosen && onCheckoutItem(chosen.item, chosen.start, chosen.end)}>Đặt thuê</button>
        </div>
      )}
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
  const st = String(g(data, "deposit_status"));
  const claim = (data.claim ?? [])[0];
  const claimSt = claim ? String(g(claim, "status")) : "";
  const LABEL: Record<string, string> = { held: "Đang được nền tảng giữ", claimed: "Chủ đồ yêu cầu khấu trừ", released: "Đã hoàn đủ", partially_deducted: "Đã khấu trừ một phần", forfeited: "Đã khấu trừ toàn bộ", disputed: "Đang tranh chấp (chờ admin)" };

  return (
    <div className="border rounded-xl p-3 text-sm space-y-2">
      <div className="font-semibold">Tiền cọc: {vnd(dep)} — {LABEL[st] ?? st}</div>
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
          <p className="text-xs text-gray-500">Nếu không gửi trong 3 ngày kể từ khi khách trả đồ, cọc tự động hoàn 100% cho khách.</p>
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
