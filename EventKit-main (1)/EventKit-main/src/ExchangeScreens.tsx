// ExchangeScreens.tsx — Module Trao đổi (đổi tạm / đổi hẳn)
// Nguyên tắc chống sai luồng: giao diện KHÔNG tự quyết định bước nào hợp lệ.
// Nút hành động chỉ hiện khi server trả về trong `allowedActions`; số tiền, giá trị, trạng thái đều do server tính.
import React, { useEffect, useState } from "react";
import { api as rootApi, imgUrl, API_URL } from "./api1";
import { PAYMENT_METHODS } from "./data";
import { SepayQrPayment } from "./SepayQrPayment";
import { PromptDialog } from "./Dialogs";
const api = rootApi.exchange;

// "Chuyen khoan ngan hang" = nop coc that qua QR SePay; cac phuong thuc khac van la mo phong.
const QR_PAYMENT_METHOD = "bank";

const ORANGE = "#FF5428";
const vnd = (n: number) => (n ?? 0).toLocaleString("vi-VN") + " đ";
const relImg = (u: string) =>
  u.startsWith(API_URL) ? u.slice(API_URL.length) : u;

const STATUS_LABEL: Record<string, string> = {
  proposed: "Chờ phản hồi",
  accepted: "Chờ ký hợp đồng",
  signed: "Chờ nộp cọc",
  funded: "Chờ giao nhận",
  in_exchange: "Đang trao đổi",
  disputed: "Đang tranh chấp",
  settled: "Hoàn tất",
  rejected: "Bị từ chối",
  cancelled: "Đã hủy",
  expired: "Hết hạn",
};
const STATUS_COLOR: Record<string, string> = {
  settled: "bg-green-100 text-green-700",
  disputed: "bg-red-100 text-red-700",
  rejected: "bg-gray-100 text-gray-600",
  cancelled: "bg-gray-100 text-gray-600",
  expired: "bg-gray-100 text-gray-600",
};
const STEPS = [
  "proposed",
  "accepted",
  "signed",
  "funded",
  "in_exchange",
  "settled",
];
const KIND_LABEL: Record<string, string> = { temp: "Đổi tạm", perm: "Đổi hẳn" };
const DERIVED_LABEL: Record<string, string> = {
  due_soon: "Sắp đến hạn trả",
  overdue: "Quá hạn trả",
};
const VERIFY_LABEL: Record<string, string> = {
  document: "Có serial + hóa đơn",
  serial: "Có serial",
  basic: "Cơ bản",
};
const STEP_LABEL: Record<string, string> = {
  sign: "Ký hợp đồng",
  deposit: "Nộp cọc",
  received: "Đã nhận đồ",
  returned: "Đã nhận lại đồ",
  close_ok: "Hài lòng",
};

function actionLabel(slug: string, kind: string) {
  switch (slug) {
    case "accept":
      return "Chấp nhận đề nghị";
    case "reject":
      return "Từ chối";
    case "cancel":
      return "Hủy giao dịch";
    case "sign":
      return "Đồng ý và ký hợp đồng";
    case "pay-deposit":
      return "Nộp cọc vào ký quỹ";
    case "received":
      return "Tôi đã nhận đồ";
    case "close":
      return kind === "temp"
        ? "Tôi đã nhận lại đồ của mình"
        : "Tôi hài lòng, hoàn tất";
    case "dispute":
      return "Mở tranh chấp";
    case "resolve":
      return "Giải quyết tranh chấp";
    default:
      return slug;
  }
}

function Badge({
  status,
  derived,
}: {
  status: string;
  derived?: string | null;
}) {
  return (
    <span className="inline-flex gap-1.5 items-center">
      <span
        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_COLOR[status] ?? "bg-orange-100 text-orange-700"}`}
      >
        {STATUS_LABEL[status] ?? status}
      </span>
      {derived && (
        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
          {DERIVED_LABEL[derived]}
        </span>
      )}
    </span>
  );
}

function useAsync<T>(fn: () => Promise<T>, deps: any[]) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const reload = () => {
    setLoading(true);
    setErr("");
    fn()
      .then(setData)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(reload, deps); // eslint-disable-line
  return { data, setData, err, loading, reload };
}

/** Chọn và tải ảnh lên (dùng POST /api/uploads sẵn có). Lưu đường dẫn tương đối. */
function PhotoPicker({
  label,
  value,
  onChange,
  max = 4,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  max?: number;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pick = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setErr("Chỉ nhận tệp ảnh");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setErr("Ảnh tối đa 5MB");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const u = await rootApi.upload(f);
      onChange([...value, relImg(u)].slice(0, max));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <p className="text-sm font-medium mb-1">{label}</p>
      <div className="flex flex-wrap gap-2">
        {value.map((u, i) => (
          <div key={u} className="relative w-16 h-16">
            <img
              src={imgUrl(u)}
              className="w-16 h-16 object-cover rounded-lg border"
            />
            <button
              className="absolute -top-1 -right-1 bg-black/70 text-white rounded-full w-5 h-5 text-xs"
              onClick={() => onChange(value.filter((_, j) => j !== i))}
            >
              ×
            </button>
          </div>
        ))}
        {value.length < max && (
          <label className="w-16 h-16 border-2 border-dashed rounded-lg flex items-center justify-center text-gray-400 cursor-pointer text-2xl">
            {busy ? "…" : "+"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>
      {err && <p className="text-xs text-red-600 mt-1">{err}</p>}
    </div>
  );
}

/* ====================================================================== Trang chính */
export function ExchangeScreen({
  user,
  initialTarget,
  onNeedLogin,
  onTargetConsumed,
}: {
  user: any | null;
  initialTarget?: any | null;
  onNeedLogin: () => void;
  onTargetConsumed?: () => void;
}) {
  const [tab, setTab] = useState<"market" | "mine" | "items">(
    initialTarget ? "market" : "market",
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const [target, setTarget] = useState<any | null>(initialTarget ?? null);
  useEffect(() => {
    if (initialTarget) {
      setTarget(initialTarget);
      setTab("market");
    }
  }, [initialTarget]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold mb-2">Trao đổi đồ</h1>
        <p className="text-[#737373] mb-4">
          Đăng nhập để xem chợ trao đổi và gửi đề nghị.
        </p>
        <button
          className="px-5 py-2.5 rounded-xl text-white"
          style={{ background: ORANGE }}
          onClick={onNeedLogin}
        >
          Đăng nhập
        </button>
      </div>
    );
  }
  if (openId)
    return <ExchangeDetail id={openId} onBack={() => setOpenId(null)} />;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 pb-28">
      <h1 className="text-2xl font-bold mb-1">Trao đổi đồ</h1>
      <p className="text-sm text-[#737373] mb-4">
        Đổi tạm (dùng nhờ rồi trả lại) hoặc đổi hẳn. Cọc hai phía được giữ trong
        ký quỹ của ứng dụng.
      </p>
      <div className="flex gap-2 mb-5">
        {(
          [
            ["market", "Chợ trao đổi"],
            ["mine", "Giao dịch của tôi"],
            ["items", "Hồ sơ đồ của tôi"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-full text-sm font-semibold border ${tab === k ? "text-white border-transparent" : "bg-white"}`}
            style={tab === k ? { background: ORANGE } : {}}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === "market" && <MarketTab onPropose={setTarget} />}
      {tab === "mine" && <MineTab onOpen={setOpenId} />}
      {tab === "items" && <MyItemsTab />}
      {target && (
        <ProposeModal
          target={target}
          onClose={() => {
            setTarget(null);
            onTargetConsumed?.();
          }}
          onDone={(id) => {
            setTarget(null);
            onTargetConsumed?.();
            setTab("mine");
            setOpenId(id);
          }}
        />
      )}
    </div>
  );
}

/* ====================================================================== Chợ */
function MarketTab({ onPropose }: { onPropose: (it: any) => void }) {
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const { data, err, loading, reload } = useAsync(
    () => api.market(kind || undefined, q || undefined),
    [kind],
  );
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        <select
          className="border rounded-xl px-3 py-2 text-sm"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="">Tất cả hình thức</option>
          <option value="temp">Đổi tạm</option>
          <option value="perm">Đổi hẳn</option>
        </select>
        <input
          className="border rounded-xl px-3 py-2 text-sm flex-1 min-w-[160px]"
          placeholder="Tìm theo tên…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && reload()}
        />
        <button
          className="px-4 py-2 rounded-xl text-white text-sm"
          style={{ background: ORANGE }}
          onClick={reload}
        >
          Tìm
        </button>
      </div>
      {loading && <p>Đang tải…</p>}
      {err && <p className="text-red-600">{err}</p>}
      {!loading && !err && (data ?? []).length === 0 && (
        <p className="text-[#737373] py-10 text-center">
          Chưa có món nào mở trao đổi.
        </p>
      )}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {(data ?? []).map((it: any) => (
          <div
            key={it.id}
            className="bg-white border border-[#EBEBEB] rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="aspect-square bg-gray-100">
              {it.image && (
                <img
                  src={imgUrl(it.image)}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="p-3 flex-1 flex flex-col gap-1">
              <p className="font-semibold text-sm line-clamp-2">{it.title}</p>
              <p className="text-xs text-[#737373]">
                {it.ownerName}
                {it.city ? ` · ${it.city}` : ""}
              </p>
              <p className="text-sm font-bold" style={{ color: ORANGE }}>
                {vnd(it.estValue)}
              </p>
              <div className="flex flex-wrap gap-1 text-[11px]">
                {it.swapTemp && (
                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                    Đổi tạm
                  </span>
                )}
                {it.swapPerm && (
                  <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">
                    Đổi hẳn
                  </span>
                )}
                <span className="px-1.5 py-0.5 rounded bg-green-50 text-green-700">
                  ✓ {VERIFY_LABEL[it.verifyLevel] ?? "Đã duyệt"}
                </span>
              </div>
              <button
                className="mt-auto pt-2 text-sm font-semibold"
                style={{ color: ORANGE }}
                onClick={() => onPropose(it)}
              >
                Đề nghị đổi ›
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ====================================================================== Đề nghị */
function ProposeModal({
  target,
  onClose,
  onDone,
}: {
  target: any;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const items = useAsync(() => api.myItems(), []);
  const rules = useAsync(() => api.rules(), []);
  const [mineId, setMineId] = useState<number | null>(null);
  const [kind, setKind] = useState<"temp" | "perm" | "">("");
  const [due, setDue] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // Chỉ hiện món đã được duyệt trao đổi, chưa bị khóa; kind chỉ chọn được nếu CẢ HAI món cùng bật.
  const mine = (items.data ?? []).filter(
    (i: any) =>
      i.reviewStatus === "approved" && i.status === "active" && !i.locked,
  );
  const chosen = mine.find((i: any) => i.id === mineId);
  const kinds: ("temp" | "perm")[] = chosen
    ? (["temp", "perm"] as const).filter((k) =>
        k === "temp"
          ? chosen.swapTemp && target.swapTemp
          : chosen.swapPerm && target.swapPerm,
      )
    : [];
  useEffect(() => {
    if (kind && !kinds.includes(kind as any)) setKind("");
  }, [mineId]); // eslint-disable-line
  const rule = (cid: number) =>
    (rules.data ?? []).find((r: any) => r.categoryId === cid);
  const maxDays = chosen
    ? Math.min(
        rule(chosen.categoryId)?.maxTempDays ?? 7,
        rule(target.categoryId)?.maxTempDays ?? 7,
      )
    : 7;
  const diff = chosen ? (chosen.estValue ?? 0) - (target.estValue ?? 0) : 0;
  const pct = (cid: number) =>
    (kind === "temp" ? rule(cid)?.depositPctTemp : rule(cid)?.depositPctPerm) ??
    0;
  const myDeposit = chosen
    ? Math.floor(((target.estValue ?? 0) * pct(target.categoryId)) / 100)
    : 0;
  const theirDeposit = chosen
    ? Math.floor(((chosen.estValue ?? 0) * pct(chosen.categoryId)) / 100)
    : 0;
  const today = new Date();
  const minDue = new Date(today.getTime() + 86400000)
    .toISOString()
    .slice(0, 10);
  const maxDue = new Date(today.getTime() + maxDays * 86400000)
    .toISOString()
    .slice(0, 10);

  const submit = async () => {
    if (!chosen || !kind) return;
    setBusy(true);
    setErr("");
    try {
      const r = await api.propose({
        kind,
        myItemId: chosen.id,
        targetItemId: target.id,
        dueDate: kind === "temp" ? due : undefined,
        message: msg,
      });
      onDone(r.id);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-end md:items-center justify-center p-0 md:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full md:max-w-lg rounded-t-3xl md:rounded-2xl p-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold mb-1">Đề nghị đổi</h2>
        <p className="text-sm text-[#737373] mb-3">
          Món muốn đổi: <b>{target.title}</b> ({vnd(target.estValue)})
        </p>
        {items.loading && <p>Đang tải…</p>}
        {!items.loading && mine.length === 0 && (
          <p className="text-sm bg-orange-50 text-orange-800 rounded-xl p-3">
            Bạn chưa có món nào được duyệt trao đổi. Vào tab “Hồ sơ đồ của tôi”
            để gửi hồ sơ xác minh (serial, ảnh) và chờ quản trị viên duyệt.
          </p>
        )}
        {mine.length > 0 && (
          <>
            <p className="text-sm font-medium mb-1">Chọn món của bạn</p>
            <div className="grid grid-cols-2 gap-2 mb-3">
              {mine.map((i: any) => (
                <button
                  key={i.id}
                  onClick={() => setMineId(i.id)}
                  className={`text-left border rounded-xl p-2 text-sm ${mineId === i.id ? "border-[#FF5428] bg-orange-50" : ""}`}
                >
                  <p className="font-semibold line-clamp-2">{i.title}</p>
                  <p className="text-xs text-[#737373]">{vnd(i.estValue)}</p>
                </button>
              ))}
            </div>
            {chosen && kinds.length === 0 && (
              <p className="text-sm text-red-600 mb-2">
                Hai món không có hình thức trao đổi chung (đổi tạm / đổi hẳn).
              </p>
            )}
            {kinds.length > 0 && (
              <div className="flex gap-2 mb-3">
                {kinds.map((k) => (
                  <button
                    key={k}
                    onClick={() => setKind(k)}
                    className={`flex-1 py-2 rounded-xl border text-sm font-semibold ${kind === k ? "text-white border-transparent" : ""}`}
                    style={kind === k ? { background: ORANGE } : {}}
                  >
                    {KIND_LABEL[k]}
                  </button>
                ))}
              </div>
            )}
            {kind === "temp" && (
              <label className="block mb-3 text-sm">
                Ngày trả (tối đa {maxDays} ngày)
                <input
                  type="date"
                  min={minDue}
                  max={maxDue}
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                  className="block w-full border rounded-xl px-3 py-2 mt-1"
                />
              </label>
            )}
            {chosen && kind && (
              <div className="bg-[#FAFAFA] rounded-xl p-3 text-sm mb-3 space-y-1">
                <p className="text-xs text-[#737373]">
                  Ước tính, hệ thống sẽ tính lại chính xác khi gửi.
                </p>
                <p>
                  Cọc bạn nộp: <b>{vnd(myDeposit)}</b> · Cọc đối phương nộp:{" "}
                  <b>{vnd(theirDeposit)}</b>
                </p>
                {kind === "perm" && diff !== 0 && (
                  <p>
                    Tiền bù: <b>{vnd(Math.abs(diff))}</b> (
                    {diff > 0
                      ? "đối phương bù cho bạn"
                      : "bạn bù cho đối phương"}
                    )
                  </p>
                )}
              </div>
            )}
            <textarea
              className="w-full border rounded-xl px-3 py-2 text-sm mb-3"
              rows={2}
              maxLength={400}
              placeholder="Lời nhắn (tuỳ chọn)"
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
            />
          </>
        )}
        {err && <p className="text-sm text-red-600 mb-2">{err}</p>}
        <div className="flex gap-2">
          <button className="flex-1 py-2.5 rounded-xl border" onClick={onClose}>
            Đóng
          </button>
          <button
            disabled={busy || !chosen || !kind || (kind === "temp" && !due)}
            className="flex-1 py-2.5 rounded-xl text-white disabled:opacity-40"
            style={{ background: ORANGE }}
            onClick={submit}
          >
            {busy ? "Đang gửi…" : "Gửi đề nghị"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ====================================================================== Giao dịch của tôi */
function MineTab({ onOpen }: { onOpen: (id: string) => void }) {
  const { data, err, loading } = useAsync(() => api.mine(), []);
  if (loading) return <p>Đang tải…</p>;
  if (err) return <p className="text-red-600">{err}</p>;
  if (!data || data.length === 0)
    return (
      <p className="text-[#737373] py-10 text-center">
        Bạn chưa có giao dịch trao đổi nào.
      </p>
    );
  return (
    <div className="space-y-2">
      {data.map((x: any) => (
        <button
          key={x.id}
          onClick={() => onOpen(x.id)}
          className="w-full text-left bg-white border border-[#EBEBEB] rounded-2xl p-4 hover:shadow"
        >
          <div className="flex justify-between items-start gap-2">
            <div>
              <p className="font-semibold text-sm">
                {KIND_LABEL[x.kind]} · với {x.partner}
              </p>
              <p className="text-sm text-[#737373]">
                {x.myItem} ⇄ {x.theirItem}
              </p>
              {x.dueDate && (
                <p className="text-xs text-[#737373]">Hạn trả: {x.dueDate}</p>
              )}
            </div>
            <Badge status={x.status} derived={x.derived} />
          </div>
        </button>
      ))}
    </div>
  );
}

/* ====================================================================== Chi tiết giao dịch */
export function ExchangeDetail({
  id,
  onBack,
  adminView,
}: {
  id: string;
  onBack: () => void;
  adminView?: boolean;
}) {
  const {
    data: d,
    setData,
    err,
    loading,
    reload,
  } = useAsync(() => api.detail(id), [id]);
  const [payStep, setPayStep] = useState<null | "choose" | "qr">(null); // luong nop coc
  const [payMethod, setPayMethod] = useState("momo");
  const [form, setForm] = useState<string | null>(null); // hành động đang mở form
  const [note, setNote] = useState("");
  const [serial, setSerial] = useState("");
  const [evidence, setEvidence] = useState<string[]>([]);
  const [outcome, setOutcome] = useState("release_all");
  const [busy, setBusy] = useState(false);
  const [actErr, setActErr] = useState("");
  const [showContract, setShowContract] = useState(false);

  if (loading) return <div className="p-8">Đang tải…</div>;
  if (err || !d)
    return (
      <div className="p-8">
        <p className="text-red-600">{err || "Không tải được giao dịch"}</p>
        <button className="underline" onClick={onBack}>
          Quay lại
        </button>
      </div>
    );

  const mineSide =
    d.myRole === "proposer"
      ? d.proposer
      : d.myRole === "receiver"
        ? d.receiver
        : null;
  const otherSide = d.myRole === "proposer" ? d.receiver : d.proposer;
  const myDeposit =
    d.myRole === "proposer"
      ? d.deposit.proposer
      : d.myRole === "receiver"
        ? d.deposit.receiver
        : 0;
  const myPay =
    myDeposit +
    (mineSide && d.topup.payerId === mineSide.userId ? d.topup.amount : 0);
  const allowed: string[] = d.allowedActions ?? [];
  const stepIdx = STEPS.indexOf(d.status);

  const needsForm = (slug: string) =>
    ["received", "dispute", "resolve", "reject", "cancel"].includes(slug) ||
    (slug === "close" && d.kind === "temp");
  const run = async (slug: string, body: any = {}) => {
    setBusy(true);
    setActErr("");
    try {
      const r = await api.act(id, slug, body);
      setData(r);
      setForm(null);
      setNote("");
      setSerial("");
      setEvidence([]);
    } catch (e: any) {
      setActErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const click = (slug: string) => {
    setActErr("");
    if (needsForm(slug)) {
      setForm(slug);
      return;
    }
    if (slug === "pay-deposit") {
      setPayMethod("momo");
      setPayStep("choose");
      return;
    }
    run(slug);
  };
  const confirmPay = () => {
    if (payMethod === QR_PAYMENT_METHOD) {
      setPayStep("qr");
      return;
    }
    // Phuong thuc mo phong: giu nhu cu
    setPayStep(null);
    run("pay-deposit");
  };
  const submitForm = () => {
    if (!form) return;
    run(form, {
      note,
      evidenceUrls: evidence,
      serialSeen: serial,
      outcome: form === "resolve" ? outcome : undefined,
    });
  };

  // Những bước "cả hai cùng làm": hiện ai đã xong để người dùng biết đang chờ ai.
  const doneBy = (step: string) =>
    (d.steps ?? [])
      .filter((s: any) => s.step === step)
      .map((s: any) => s.userId);
  const waiting: string[] = [];
  const pending = (
    {
      accepted: "sign",
      signed: "deposit",
      funded: "received",
      in_exchange: d.kind === "temp" ? "returned" : "close_ok",
    } as any
  )[d.status];
  if (pending) {
    const done = doneBy(pending);
    [d.proposer, d.receiver].forEach((p: any) => {
      if (!done.includes(p.userId))
        waiting.push(p.userId === mineSide?.userId ? "bạn" : p.name);
    });
    if (waiting.length === 2) waiting.splice(0, 2, "cả hai bên");
  }

  const Side = ({ s, title }: { s: any; title: string }) => (
    <div className="flex-1 bg-white border border-[#EBEBEB] rounded-2xl p-3">
      <p className="text-xs text-[#737373]">
        {title}: {s.name}
      </p>
      <div className="flex gap-2 mt-1">
        <div className="w-14 h-14 bg-gray-100 rounded-lg overflow-hidden shrink-0">
          {s.image && (
            <img src={imgUrl(s.image)} className="w-full h-full object-cover" />
          )}
        </div>
        <div>
          <p className="text-sm font-semibold line-clamp-2">{s.itemTitle}</p>
          <p className="text-xs" style={{ color: ORANGE }}>
            {vnd(s.value)}
          </p>
          {s.serialHint && (
            <p className="text-xs text-[#737373]">Serial {s.serialHint}</p>
          )}
        </div>
      </div>
    </div>
  );

  if (payStep === "qr") {
    return (
      <div className="max-w-3xl mx-auto px-4 py-6 pb-28">
        <button
          className="text-sm underline mb-3"
          onClick={() => setPayStep("choose")}
        >
          ‹ Chọn phương thức khác
        </button>
        <h1 className="text-xl font-bold mb-1 text-center">Nộp cọc ký quỹ</h1>
        <p className="text-sm text-[#737373] mb-4 text-center">
          {d.proposer.itemTitle} ⇄ {d.receiver.itemTitle} · phần của bạn:{" "}
          <b>{vnd(myPay)}</b>
        </p>
        <SepayQrPayment
          exchangeId={id}
          onPaid={() => {
            setPayStep(null);
            reload();
          }}
          onCancel={() => setPayStep("choose")}
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 pb-28">
      <button className="text-sm underline mb-3" onClick={onBack}>
        ‹ Quay lại
      </button>
      <div className="flex justify-between items-start gap-2 mb-3">
        <h1 className="text-xl font-bold">
          {KIND_LABEL[d.kind]} · {d.proposer.itemTitle} ⇄ {d.receiver.itemTitle}
        </h1>
        <Badge status={d.status} derived={d.derived} />
      </div>

      {stepIdx >= 0 && (
        <div className="flex items-center gap-1 mb-4 overflow-x-auto">
          {STEPS.map((s, i) => (
            <React.Fragment key={s}>
              <div
                className={`px-2 py-1 rounded-full text-[11px] whitespace-nowrap font-semibold ${i <= stepIdx ? "text-white" : "bg-gray-100 text-gray-500"}`}
                style={i <= stepIdx ? { background: ORANGE } : {}}
              >
                {STATUS_LABEL[s]}
              </div>
              {i < STEPS.length - 1 && <span className="text-gray-300">›</span>}
            </React.Fragment>
          ))}
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-3 mb-3">
        <Side s={d.proposer} title="Người đề nghị" />
        <Side s={d.receiver} title="Người nhận đề nghị" />
      </div>

      <div className="bg-[#FAFAFA] rounded-2xl p-3 text-sm space-y-1 mb-3">
        <p>
          Cọc: người đề nghị <b>{vnd(d.deposit.proposer)}</b> · người nhận{" "}
          <b>{vnd(d.deposit.receiver)}</b>
        </p>
        {d.topup.amount > 0 && (
          <p>
            Tiền bù chênh lệch: <b>{vnd(d.topup.amount)}</b> (
            {d.topup.payerId === d.proposer.userId
              ? d.proposer.name
              : d.receiver.name}{" "}
            nộp)
          </p>
        )}
        {d.dueDate && (
          <p>
            Hạn trả: <b>{d.dueDate}</b>
          </p>
        )}
        {d.kind === "perm" && (
          <p>
            Thời gian kiểm tra sau nhận: <b>{d.warrantyDays} ngày</b>
          </p>
        )}
        {d.message && <p className="italic text-[#737373]">“{d.message}”</p>}
        {d.disputeReason && (
          <p className="text-red-700">Tranh chấp: {d.disputeReason}</p>
        )}
        {d.outcome && (
          <p>
            Kết quả tranh chấp:{" "}
            <b>
              {(
                {
                  release_all: "Hoàn tất, trả cọc",
                  refund_all: "Vô hiệu, hoàn mọi khoản",
                  forfeit_proposer: "Người đề nghị mất cọc",
                  forfeit_receiver: "Người nhận mất cọc",
                } as any
              )[d.outcome] ?? d.outcome}
            </b>
          </p>
        )}
      </div>

      {waiting.length > 0 && !adminView && (
        <p className="text-sm bg-blue-50 text-blue-800 rounded-xl p-3 mb-3">
          Đang chờ {waiting.join(", ")} hoàn thành bước này.
        </p>
      )}

      {payStep === "choose" && (
        <div className="bg-white border-2 border-[#FF5428] rounded-2xl p-4 mb-3 space-y-3">
          <div>
            <p className="font-semibold">Nộp cọc vào ký quỹ · {vnd(myPay)}</p>
            <p className="text-xs text-[#737373]">
              Chọn hình thức thanh toán. Tiền được nền tảng giữ và hoàn lại khi
              giao dịch kết thúc đúng hợp đồng.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PAYMENT_METHODS.filter((pm: any) => pm.id !== "vnpay").map(
              (pm: any) => (
                <button
                  key={pm.id}
                  type="button"
                  aria-pressed={payMethod === pm.id}
                  onClick={() => setPayMethod(pm.id)}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm ${payMethod === pm.id ? "border-[#FF5428] bg-[#FFF7F4]" : "border-[#E0E8F1] bg-white"}`}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F0F5FB] text-lg">
                    {pm.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold leading-tight">
                      {pm.label}
                    </span>
                    <span className="block text-[11px] text-[#737373]">
                      {pm.id === QR_PAYMENT_METHOD
                        ? "Quét QR · xác nhận tự động"
                        : "Mô phỏng · không trừ tiền thật"}
                    </span>
                  </span>
                  {payMethod === pm.id && (
                    <span
                      className="ml-auto grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs text-white"
                      style={{ background: ORANGE }}
                    >
                      ✓
                    </span>
                  )}
                </button>
              ),
            )}
          </div>
          <div className="flex gap-2">
            <button
              className="flex-1 py-2 rounded-xl border"
              onClick={() => setPayStep(null)}
            >
              Đóng
            </button>
            <button
              disabled={busy}
              className="flex-1 py-2 rounded-xl text-white disabled:opacity-40"
              style={{ background: ORANGE }}
              onClick={confirmPay}
            >
              {payMethod === QR_PAYMENT_METHOD
                ? "Tiếp tục: hiện mã QR"
                : busy
                  ? "Đang xử lý…"
                  : `Nộp ${vnd(myPay)}`}
            </button>
          </div>
        </div>
      )}

      {allowed.length > 0 && !form && !payStep && (
        <div className="flex flex-wrap gap-2 mb-3">
          {allowed.map((slug) => (
            <button
              key={slug}
              disabled={busy}
              onClick={() => click(slug)}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40 ${["reject", "cancel", "dispute"].includes(slug) ? "border" : "text-white"}`}
              style={
                ["reject", "cancel", "dispute"].includes(slug)
                  ? {}
                  : { background: ORANGE }
              }
            >
              {actionLabel(slug, d.kind)}
              {slug === "pay-deposit" ? ` (${vnd(myPay)})` : ""}
            </button>
          ))}
        </div>
      )}

      {form && (
        <div className="bg-white border-2 border-[#FF5428] rounded-2xl p-4 mb-3 space-y-3">
          <p className="font-semibold">{actionLabel(form, d.kind)}</p>
          {form === "received" && (
            <>
              <p className="text-xs text-[#737373]">
                Nhập số serial/IMEI/số khung bạn thấy trên món đồ nhận được. Nếu
                không khớp với tin đăng, hãy mở tranh chấp thay vì xác nhận.
              </p>
              <input
                className="w-full border rounded-xl px-3 py-2 text-sm"
                placeholder="Serial / IMEI / số khung đang thấy"
                value={serial}
                onChange={(e) => setSerial(e.target.value)}
              />
            </>
          )}
          {(form === "received" || form === "close") && (
            <PhotoPicker
              label="Ảnh tình trạng lúc nhận (bắt buộc)"
              value={evidence}
              onChange={setEvidence}
            />
          )}
          {form === "resolve" && (
            <select
              className="w-full border rounded-xl px-3 py-2 text-sm"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
            >
              <option value="release_all">
                Hoàn tất bình thường: trả cọc cho cả hai
              </option>
              <option value="refund_all">
                Vô hiệu: hoàn mọi khoản cho người nộp
              </option>
              <option value="forfeit_proposer">
                Người đề nghị vi phạm: mất cọc cho người nhận
              </option>
              <option value="forfeit_receiver">
                Người nhận vi phạm: mất cọc cho người đề nghị
              </option>
            </select>
          )}
          {(form === "dispute" ||
            form === "resolve" ||
            form === "reject" ||
            form === "cancel") && (
            <textarea
              className="w-full border rounded-xl px-3 py-2 text-sm"
              rows={3}
              placeholder={
                form === "dispute"
                  ? "Mô tả vấn đề (ít nhất 10 ký tự)"
                  : "Ghi chú (tuỳ chọn)"
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
          <div className="flex gap-2">
            <button
              className="flex-1 py-2 rounded-xl border"
              onClick={() => {
                setForm(null);
                setActErr("");
              }}
            >
              Đóng
            </button>
            <button
              disabled={busy}
              className="flex-1 py-2 rounded-xl text-white disabled:opacity-40"
              style={{ background: ORANGE }}
              onClick={submitForm}
            >
              {busy ? "Đang xử lý…" : "Xác nhận"}
            </button>
          </div>
        </div>
      )}
      {actErr && <p className="text-sm text-red-600 mb-3">{actErr}</p>}

      {d.contract && (
        <div className="mb-3">
          <button
            className="text-sm font-semibold underline"
            onClick={() => setShowContract(!showContract)}
          >
            {showContract ? "Ẩn" : "Xem"} hợp đồng {d.contract.no}
          </button>
          {showContract && (
            <div className="mt-2 bg-white border rounded-xl p-3">
              <pre className="whitespace-pre-wrap text-xs font-sans">
                {d.contract.text}
              </pre>
              <p className="text-[11px] text-[#737373] mt-2 break-all">
                Mã băm SHA-256: {d.contract.hash}
              </p>
              <p className="text-[11px] text-[#737373]">
                Đây là xác nhận điện tử, không phải chữ ký số có chứng thực.
              </p>
            </div>
          )}
        </div>
      )}

      <Timeline d={d} />
    </div>
  );
}

function Timeline({ d }: { d: any }) {
  const name = (uid: number | null) =>
    uid == null
      ? "Hệ thống"
      : uid === d.proposer.userId
        ? d.proposer.name
        : uid === d.receiver.userId
          ? d.receiver.name
          : "Quản trị viên";
  return (
    <div className="grid md:grid-cols-2 gap-3">
      <div className="bg-white border rounded-2xl p-3">
        <p className="font-semibold text-sm mb-2">Nhật ký</p>
        <ul className="space-y-1.5 text-xs">
          {(d.events ?? []).map((e: any, i: number) => (
            <li key={i}>
              <span className="text-[#737373]">
                {String(e.at).slice(0, 16).replace("T", " ")}
              </span>{" "}
              · <b>{name(e.actorId)}</b> {e.action}
              {e.to && e.to !== e.from
                ? ` → ${STATUS_LABEL[e.to] ?? e.to}`
                : ""}
              {e.note ? ` (${e.note})` : ""}
            </li>
          ))}
        </ul>
      </div>
      <div className="bg-white border rounded-2xl p-3">
        <p className="font-semibold text-sm mb-2">Ký quỹ & xác nhận</p>
        <ul className="space-y-1.5 text-xs">
          {(d.steps ?? []).map((s: any, i: number) => (
            <li key={"s" + i}>
              ✔ {STEP_LABEL[s.step] ?? s.step} · {name(s.userId)} ·{" "}
              {String(s.doneAt).slice(0, 16).replace("T", " ")}
            </li>
          ))}
          {(d.ledger ?? []).map((l: any, i: number) => (
            <li key={"l" + i}>
              💰{" "}
              {
                ({ HOLD: "Giữ", REFUND: "Hoàn", PAYOUT: "Chuyển" } as any)[
                  l.type
                ]
              }{" "}
              {vnd(l.amount)} · {name(l.userId)}
              {l.note ? ` (${l.note})` : ""}
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-[#737373] mt-2">
          Nộp cọc bằng “Chuyển khoản ngân hàng” là tiền thật qua QR. Các phương
          thức khác là mô phỏng.
        </p>
      </div>
    </div>
  );
}

/* ====================================================================== Hồ sơ đồ của tôi */
function MyItemsTab() {
  const { data, err, loading, reload } = useAsync(() => api.myItems(), []);
  const [edit, setEdit] = useState<any | null>(null);
  if (loading) return <p>Đang tải…</p>;
  if (err) return <p className="text-red-600">{err}</p>;
  return (
    <div className="space-y-2">
      <p className="text-sm text-[#737373]">
        Món muốn đổi cần hồ sơ xác minh (serial, ảnh tem, ảnh kèm giấy ghi tên
        tài khoản). Quản trị viên duyệt xong mới hiện ở chợ.
      </p>
      {(data ?? []).map((i: any) => (
        <div
          key={i.id}
          className="bg-white border rounded-2xl p-3 flex gap-3 items-center"
        >
          <div className="w-14 h-14 bg-gray-100 rounded-lg overflow-hidden shrink-0">
            {i.image && (
              <img
                src={imgUrl(i.image)}
                className="w-full h-full object-cover"
              />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{i.title}</p>
            <p className="text-xs text-[#737373]">
              {i.reviewStatus === "none" && "Chưa mở trao đổi"}
              {i.reviewStatus === "pending" && "Chờ duyệt hồ sơ"}
              {i.reviewStatus === "approved" &&
                `Đã duyệt · ${[i.swapTemp && "đổi tạm", i.swapPerm && "đổi hẳn"].filter(Boolean).join(", ")} · ${vnd(i.estValue)}`}
              {i.reviewStatus === "rejected" &&
                `Bị từ chối: ${i.rejectReason ?? ""}`}
            </p>
            {i.locked && (
              <p className="text-xs text-blue-700">
                Đang nằm trong một giao dịch trao đổi
              </p>
            )}
            {!i.categoryOpen && (
              <p className="text-xs text-[#737373]">
                Nhóm hàng “{i.categoryName}” chưa mở trao đổi
              </p>
            )}
          </div>
          <button
            disabled={i.locked || !i.categoryOpen || i.status === "rejected"}
            className="px-3 py-1.5 rounded-lg border text-sm disabled:opacity-40"
            onClick={() => setEdit(i)}
          >
            {i.reviewStatus === "none" ? "Mở trao đổi" : "Sửa hồ sơ"}
          </button>
        </div>
      ))}
      {edit && (
        <ProfileModal
          item={edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function ProfileModal({
  item,
  onClose,
  onSaved,
}: {
  item: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [temp, setTemp] = useState(!!item.swapTemp);
  const [perm, setPerm] = useState(!!item.swapPerm);
  const [value, setValue] = useState<string>(
    item.estValue ? String(item.estValue) : "",
  );
  const [serial, setSerial] = useState(item.serialNo ?? "");
  const [serialPhoto, setSerialPhoto] = useState<string[]>(
    item.serialPhotoUrl ? [item.serialPhotoUrl] : [],
  );
  const [holderPhoto, setHolderPhoto] = useState<string[]>(
    item.holderPhotoUrl ? [item.holderPhotoUrl] : [],
  );
  const [receipt, setReceipt] = useState<string[]>(
    item.receiptPhotoUrl ? [item.receiptPhotoUrl] : [],
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      await api.saveProfile(item.id, {
        swapTemp: temp,
        swapPerm: perm,
        estValue: value ? Number(value) : null,
        serialNo: serial || null,
        serialPhotoUrl: serialPhoto[0] ?? null,
        holderPhotoUrl: holderPhoto[0] ?? null,
        receiptPhotoUrl: receipt[0] ?? null,
      });
      onSaved();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  const on = temp || perm;
  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-end md:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-white w-full md:max-w-lg rounded-t-3xl md:rounded-2xl p-5 max-h-[90vh] overflow-y-auto space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold">Hồ sơ trao đổi: {item.title}</h2>
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={temp}
              onChange={(e) => setTemp(e.target.checked)}
            />
            Cho đổi tạm
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={perm}
              onChange={(e) => setPerm(e.target.checked)}
            />
            Cho đổi hẳn
          </label>
        </div>
        {on && (
          <>
            <label className="block text-sm">
              Giá trị quy đổi (đ) — hai bên dựa vào đây để tính cọc và tiền bù
              <input
                type="number"
                min={1}
                className="w-full border rounded-xl px-3 py-2 mt-1"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Số serial / IMEI / số khung
              <input
                className="w-full border rounded-xl px-3 py-2 mt-1"
                value={serial}
                onChange={(e) => setSerial(e.target.value)}
              />
            </label>
            <PhotoPicker
              label="Ảnh chụp tem / số serial"
              value={serialPhoto}
              onChange={setSerialPhoto}
              max={1}
            />
            <PhotoPicker
              label="Ảnh món đồ kèm giấy ghi tên tài khoản và ngày hôm nay"
              value={holderPhoto}
              onChange={setHolderPhoto}
              max={1}
            />
            <PhotoPicker
              label="Ảnh hóa đơn / phiếu bảo hành (tuỳ chọn)"
              value={receipt}
              onChange={setReceipt}
              max={1}
            />
            <p className="text-xs text-[#737373]">
              Lưu hồ sơ sẽ chuyển về trạng thái chờ duyệt. Xác minh chỉ làm khó
              người gian chứ không chứng minh tuyệt đối quyền sở hữu.
            </p>
          </>
        )}
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex gap-2">
          <button className="flex-1 py-2.5 rounded-xl border" onClick={onClose}>
            Đóng
          </button>
          <button
            disabled={busy}
            className="flex-1 py-2.5 rounded-xl text-white disabled:opacity-40"
            style={{ background: ORANGE }}
            onClick={save}
          >
            {busy ? "Đang lưu…" : on ? "Gửi duyệt" : "Tắt trao đổi"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ====================================================================== Admin */
export function AdminExchangePanel() {
  const [tab, setTab] = useState<"reviews" | "disputes" | "rules">("reviews");
  const [openId, setOpenId] = useState<string | null>(null);
  if (openId)
    return (
      <ExchangeDetail id={openId} adminView onBack={() => setOpenId(null)} />
    );
  return (
    <div className="bg-white border rounded-2xl p-4 mb-6">
      <h2 className="text-lg font-bold mb-3">Trao đổi đồ</h2>
      <div className="flex gap-2 mb-4">
        {(
          [
            ["reviews", "Duyệt hồ sơ"],
            ["disputes", "Tranh chấp"],
            ["rules", "Quy tắc nhóm hàng"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-1.5 rounded-full text-sm font-semibold border ${tab === k ? "text-white border-transparent" : ""}`}
            style={tab === k ? { background: ORANGE } : {}}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === "reviews" && <AdminReviews />}
      {tab === "disputes" && <AdminDisputes onOpen={setOpenId} />}
      {tab === "rules" && <AdminRules />}
    </div>
  );
}

function AdminReviews() {
  const { data, err, loading, reload } = useAsync(
    () => api.admin.reviews(),
    [],
  );
  const [msg, setMsg] = useState("");
  const [rejectId, setRejectId] = useState<number | null>(null);
  const decide = async (id: number, ok: boolean, reason = "") => {
    if (!ok && !reason) {
      setRejectId(id); // mở hộp thoại nhập lý do
      return;
    }
    try {
      ok ? await api.admin.approve(id) : await api.admin.reject(id, reason);
      setMsg("");
      reload();
    } catch (e: any) {
      setMsg(e.message);
    }
  };
  if (loading) return <p>Đang tải…</p>;
  if (err) return <p className="text-red-600">{err}</p>;
  if (!data || data.length === 0)
    return <p className="text-[#737373]">Không có hồ sơ chờ duyệt.</p>;
  return (
    <div className="space-y-3">
      <PromptDialog
        open={rejectId !== null}
        title="Từ chối hồ sơ"
        label="Lý do từ chối (người gửi sẽ thấy)"
        placeholder="Ảnh mờ, thông tin chưa khớp..."
        minLength={5}
        multiline
        danger
        confirmText="Từ chối"
        onSubmit={async (reason) => {
          if (rejectId === null) return;
          await api.admin.reject(rejectId, reason);
          setMsg("");
          reload();
        }}
        onClose={() => setRejectId(null)}
      />
      {msg && <p className="text-red-600 text-sm">{msg}</p>}
      {data.map((r: any) => (
        <div key={r.id} className="border rounded-xl p-3 text-sm">
          <p className="font-semibold">
            {r.title}{" "}
            <span className="text-[#737373] font-normal">
              · {r.categoryName} · chủ: {r.ownerName} (KYC: {r.kycStatus})
            </span>
          </p>
          <p>
            Giá trị quy đổi {vnd(r.estValue)} ·{" "}
            {[r.swapTemp && "đổi tạm", r.swapPerm && "đổi hẳn"]
              .filter(Boolean)
              .join(", ")}
          </p>
          <p>
            Serial: <b>{r.serialNo ?? "(không có)"}</b>{" "}
            {r.duplicateSerial && (
              <span className="text-red-600 font-semibold">
                ⚠ trùng với tin khác
              </span>
            )}
          </p>
          <div className="flex gap-2 my-2">
            {[r.serialPhotoUrl, r.holderPhotoUrl, r.receiptPhotoUrl]
              .filter(Boolean)
              .map((u: string) => (
                <a key={u} href={imgUrl(u)} target="_blank" rel="noreferrer">
                  <img
                    src={imgUrl(u)}
                    className="w-20 h-20 object-cover rounded-lg border"
                  />
                </a>
              ))}
          </div>
          <div className="flex gap-2">
            <button
              className="px-3 py-1.5 rounded-lg text-white"
              style={{ background: "#16a34a" }}
              onClick={() => decide(r.id, true)}
            >
              Duyệt
            </button>
            <button
              className="px-3 py-1.5 rounded-lg border"
              onClick={() => decide(r.id, false)}
            >
              Từ chối
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function AdminDisputes({ onOpen }: { onOpen: (id: string) => void }) {
  const { data, err, loading } = useAsync(() => api.admin.disputes(), []);
  if (loading) return <p>Đang tải…</p>;
  if (err) return <p className="text-red-600">{err}</p>;
  if (!data || data.length === 0)
    return <p className="text-[#737373]">Không có tranh chấp trao đổi.</p>;
  return (
    <div className="space-y-2">
      {data.map((x: any) => (
        <button
          key={x.id}
          onClick={() => onOpen(x.id)}
          className="w-full text-left border rounded-xl p-3 text-sm hover:bg-gray-50"
        >
          <p className="font-semibold">
            {KIND_LABEL[x.kind]} · {x.proposer} ⇄ {x.receiver}
          </p>
          <p className="text-[#737373] line-clamp-2">{x.reason}</p>
        </button>
      ))}
    </div>
  );
}

function AdminRules() {
  const { data, err, loading, reload } = useAsync(() => api.admin.rules(), []);
  const [rows, setRows] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (data) setRows(data.map((r: any) => ({ ...r })));
  }, [data]);
  const set = (i: number, k: string, v: any) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const save = async (r: any) => {
    try {
      await api.admin.saveRule(r.categoryId, r);
      setMsg("Đã lưu");
      reload();
    } catch (e: any) {
      setMsg(e.message);
    }
  };
  if (loading) return <p>Đang tải…</p>;
  if (err) return <p className="text-red-600">{err}</p>;
  return (
    <div className="space-y-2">
      <p className="text-xs text-[#737373]">
        Nhóm chưa cấu hình = chưa cho trao đổi. Các số mặc định (7 ngày, 3 ngày
        bảo hành, cọc 30% / 10%) chỉ là giá trị khởi đầu, cần chốt với thầy.
      </p>
      {msg && <p className="text-sm">{msg}</p>}
      {rows.map((r, i) => (
        <div
          key={r.categoryId}
          className="border rounded-xl p-3 text-sm flex flex-wrap gap-3 items-center"
        >
          <b className="w-32">
            {r.name}
            {!r.configured && (
              <span className="text-[#737373] font-normal"> (chưa mở)</span>
            )}
          </b>
          <label>
            <input
              type="checkbox"
              checked={r.allowTemp}
              onChange={(e) => set(i, "allowTemp", e.target.checked)}
            />{" "}
            Đổi tạm
          </label>
          <label>
            <input
              type="checkbox"
              checked={r.allowPerm}
              onChange={(e) => set(i, "allowPerm", e.target.checked)}
            />{" "}
            Đổi hẳn
          </label>
          <label>
            <input
              type="checkbox"
              checked={r.requireSerial}
              onChange={(e) => set(i, "requireSerial", e.target.checked)}
            />{" "}
            Bắt buộc serial
          </label>
          <label>
            Ngày tối đa{" "}
            <input
              type="number"
              className="w-14 border rounded px-1"
              value={r.maxTempDays}
              onChange={(e) => set(i, "maxTempDays", Number(e.target.value))}
            />
          </label>
          <label>
            Bảo hành{" "}
            <input
              type="number"
              className="w-14 border rounded px-1"
              value={r.warrantyDays}
              onChange={(e) => set(i, "warrantyDays", Number(e.target.value))}
            />
          </label>
          <label>
            Cọc tạm %{" "}
            <input
              type="number"
              className="w-14 border rounded px-1"
              value={r.depositPctTemp}
              onChange={(e) => set(i, "depositPctTemp", Number(e.target.value))}
            />
          </label>
          <label>
            Cọc hẳn %{" "}
            <input
              type="number"
              className="w-14 border rounded px-1"
              value={r.depositPctPerm}
              onChange={(e) => set(i, "depositPctPerm", Number(e.target.value))}
            />
          </label>
          <button
            className="px-3 py-1 rounded-lg text-white"
            style={{ background: ORANGE }}
            onClick={() => save(r)}
          >
            Lưu
          </button>
        </div>
      ))}
    </div>
  );
}
