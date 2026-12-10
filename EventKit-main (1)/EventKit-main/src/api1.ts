// ============================================================================
// api.ts - Lop goi API duy nhat cua frontend EventKit (ban day du - v2)
// Copy file nay vao thu muc src/ (cung cap voi App.tsx, data.ts), GHI DE file cu.
// ============================================================================
import type {
  User, Item, Rental, Review, Payout, Dispute, KYCApplication, OwnerProfile,
} from "./data";

/** Một trang kết quả tìm kiếm sản phẩm từ server */
export interface ItemPage {
  content: Item[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

export const API_URL: string =
  (import.meta as any).env?.VITE_API_URL ?? "http://localhost:8082";

// ----------------------------------------------------------------------------
// Token store: access token (JWT, 24h) + refresh token (30 ngay)
// ----------------------------------------------------------------------------
const TOKEN_KEY = "eventkit_token";
const REFRESH_KEY = "eventkit_refresh_token";
// Khu /admin dung khoa rieng: dang nhap admin o tab nay khong lam mat phien nguoi dung o tab khac (va nguoc lai)
const ADMIN_TOKEN_KEY = "eventkit_admin_token";
const ADMIN_REFRESH_KEY = "eventkit_admin_refresh_token";
const inAdmin = () => typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
const tk = () => (inAdmin() ? ADMIN_TOKEN_KEY : TOKEN_KEY);
const rk = () => (inAdmin() ? ADMIN_REFRESH_KEY : REFRESH_KEY);

export const tokenStore = {
  get: (): string | null => localStorage.getItem(tk()),
  set: (t: string) => localStorage.setItem(tk(), t),
  getRefresh: (): string | null => localStorage.getItem(rk()),
  setRefresh: (t: string) => localStorage.setItem(rk(), t),
  clear: () => { localStorage.removeItem(tk()); localStorage.removeItem(rk()); },
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export function imgUrl(u?: string | null): string {
  if (!u) return "";
  return u.startsWith("/uploads") ? API_URL + u : u;
}

let refreshing: Promise<boolean> | null = null;

/** Khi access token het han (401), tu dong goi /api/auth/refresh 1 lan roi thu lai request cu. */
async function tryRefresh(): Promise<boolean> {
  const rt = tokenStore.getRefresh();
  if (!rt) return false;
  if (!refreshing) {
    refreshing = fetch(API_URL + "/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: rt }),
    }).then(async (res) => {
      if (!res.ok) return false;
      const data = await res.json();
      tokenStore.set(data.token);
      tokenStore.setRefresh(data.refreshToken);
      return true;
    }).catch(() => false).finally(() => { refreshing = null; });
  }
  return refreshing;
}

async function request<T>(method: string, path: string, body?: unknown, isForm = false, _retried = false): Promise<T> {
  const headers: Record<string, string> = {};
  const token = tokenStore.get();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method, headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Không kết nối được máy chủ. Hãy kiểm tra backend đã chạy chưa.");
  }

  if (res.status === 401 && !_retried && !path.startsWith("/api/auth/")) {
    const ok = await tryRefresh();
    if (ok) return request<T>(method, path, body, isForm, true);
    tokenStore.clear();
  }

  if (res.status === 204) return undefined as T;

  let data: any = null;
  const text = await res.text();
  if (text) { try { data = JSON.parse(text); } catch { data = text; } }

  if (!res.ok) {
    const msg = (data && data.message) || (res.status === 401 ? "Phiên đăng nhập đã hết hạn" : `Lỗi ${res.status}`);
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

async function uploadWithProgress<T>(
  path: string,
  file: File,
  onProgress: (progress: number) => void,
  _retried = false,
): Promise<T> {
  const result = await new Promise<{ status: number; text: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", API_URL + path);
    xhr.timeout = 120000;
    const token = tokenStore.get();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new ApiError(0, "Không kết nối được máy chủ. Hãy kiểm tra backend đã chạy chưa."));
    xhr.ontimeout = () => reject(new ApiError(0, "Tải ảnh lên quá thời gian chờ."));
    xhr.onabort = () => reject(new ApiError(0, "Đã hủy tải ảnh lên."));
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText });
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });

  if (result.status === 401 && !_retried && !path.startsWith("/api/auth/")) {
    const refreshed = await tryRefresh();
    if (refreshed) return uploadWithProgress<T>(path, file, onProgress, true);
    tokenStore.clear();
  }

  let data: any = null;
  if (result.text) {
    try { data = JSON.parse(result.text); } catch { data = result.text; }
  }
  if (result.status < 200 || result.status >= 300) {
    const message = (data && data.message)
      || (result.status === 401 ? "Phiên đăng nhập đã hết hạn" : `Lỗi ${result.status}`);
    throw new ApiError(result.status, message);
  }
  onProgress(100);
  return data as T;
}

async function requestBlob(path: string, _retried = false): Promise<Blob> {
  const headers: Record<string, string> = {};
  const token = tokenStore.get();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(path.startsWith("http") ? path : API_URL + path, { headers });
  } catch {
    throw new ApiError(0, "Không kết nối được máy chủ. Hãy kiểm tra backend đã chạy chưa.");
  }

  if (response.status === 401 && !_retried) {
    const refreshed = await tryRefresh();
    if (refreshed) return requestBlob(path, true);
    tokenStore.clear();
  }
  if (!response.ok) {
    let data: any = null;
    const text = await response.text();
    if (text) { try { data = JSON.parse(text); } catch { data = text; } }
    const message = (data && data.message)
      || (response.status === 401 ? "Phiên đăng nhập đã hết hạn" : `Lỗi ${response.status}`);
    throw new ApiError(response.status, message);
  }
  return response.blob();
}

const get = <T>(p: string) => request<T>("GET", p);
const post = <T>(p: string, b?: unknown) => request<T>("POST", p, b ?? {});
const put = <T>(p: string, b?: unknown) => request<T>("PUT", p, b ?? {});
const del = <T>(p: string) => request<T>("DELETE", p);

// Chuẩn hóa sản phẩm từ backend: trường chữ null -> "", mảng null -> [], số null -> 0.
// Tránh lỗi kiểu "Cannot read properties of null (reading 'toLowerCase')" khi DB có cột trống.
export interface RefundBankInfo {
  hasBank: boolean;
  /** refund = tài khoản nhận hoàn tiền; owner = dùng tạm tài khoản nhận tiền của chủ đồ */
  source?: "refund" | "owner";
  bankBin?: string;
  bankName?: string;
  accountNoMasked?: string;
  accountName?: string;
  pendingRefundTotal: number;
}
export interface WalletTxn {
  id: string;
  /** credit = tiền vào ví; withdraw = rút về ngân hàng */
  type: "credit" | "withdraw";
  amount: number;
  /** done | pending (chờ admin chuyển) | rejected (đã trả lại ví) */
  status: "done" | "pending" | "rejected";
  rentalId: string | null;
  note: string | null;
  transferNote: string | null;
  simulated: boolean;
  createdAt: string | null;
  processedAt: string | null;
}
export interface WalletSummary {
  balance: number;
  pendingWithdraw: number;
  minWithdraw: number;
  /** Máy chủ đang bật tự duyệt mô phỏng khi rút */
  autoSimulate: boolean;
  bank: RefundBankInfo;
  txns: WalletTxn[];
}
export interface MyRefund {
  id: string;
  rentalId: string;
  itemTitle: string;
  amount: number;
  reason: string;
  status: "pending" | "transferred";
  createdAt: string | null;
  transferredAt: string | null;
  transferNote: string | null;
}
/** Lịch theo số lượng (GET /api/items/{id}/calendar) */
export interface ItemCalendar {
  itemId: number;
  from: string;
  to: string;
  /** Món đang nằm trong một giao dịch trao đổi -> tạm thời không cho thuê */
  exchangeLocked?: boolean;
  variants: { variantId: number; name: string; quantity: number; hidden: boolean; booked: { date: string; qty: number }[] }[];
}
const fixItem = (i: Item): Item => ({
  ...i,
  title: i.title ?? "",
  description: i.description ?? "",
  category: i.category ?? "",
  city: i.city ?? "",
  district: i.district ?? "",
  ownerName: i.ownerName ?? "",
  tags: (i.tags ?? []).filter((t): t is string => typeof t === "string"),
  rating: i.rating ?? 0,
  reviewCount: i.reviewCount ?? 0,
  dailyPrice: i.dailyPrice ?? 0,
  deposit: i.deposit ?? 0,
  images: (i.images ?? []).filter(Boolean).map(imgUrl),
  minQuantity: i.minQuantity ?? 1,
  variants: (i.variants ?? []).map((v) => ({ ...v, deposit: v.deposit ?? 0, hidden: !!v.hidden })),
});
const fixRental = (r: Rental): Rental => ({ ...r, itemImg: imgUrl(r.itemImg) });
const fixKyc = (k: KYCApplication): KYCApplication => ({
  ...k, idFrontUrl: imgUrl(k.idFrontUrl), idBackUrl: imgUrl(k.idBackUrl), selfieUrl: imgUrl(k.selfieUrl),
});
const relImg = (u: string) => (u.startsWith(API_URL) ? u.slice(API_URL.length) : u);

export interface AuthResult { token: string; refreshToken: string; user: User }

export interface ChatAttachment {
  id: string;
  url: string;
  contentType: string;
  size: number;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderId: number;
  senderName: string;
  content: string;
  read: boolean;
  createdAt: string;
  attachments?: ChatAttachment[];
}

function fixChatMessage(message: ChatMessage): ChatMessage {
  return {
    ...message,
    attachments: message.attachments?.map((attachment) => ({
      ...attachment,
      url: attachment.url.startsWith("/api/") ? API_URL + attachment.url : attachment.url,
    })),
  };
}

export const api = {
  auth: {
    sendOtp: (email: string, purpose: "REGISTER" | "RESET_PASSWORD" = "REGISTER") =>
      request<void>("POST", "/api/auth/send-otp", { email, purpose }),

    async register(p: { name: string; email: string; password: string; otp: string; phone?: string; city?: string }) {
      const r = await post<AuthResult>("/api/auth/register", p);
      tokenStore.set(r.token); tokenStore.setRefresh(r.refreshToken); return r;
    },

    /** Dang nhap/dang ky bang Google - truyen access_token tu getGoogleAccessToken(). */
    async googleLogin(accessToken: string) {
      const r = await post<AuthResult>("/api/auth/google", { accessToken });
      tokenStore.set(r.token); tokenStore.setRefresh(r.refreshToken); return r;
    },
    /** Dang nhap/dang ky bang Facebook - truyen accessToken tu getFacebookAccessToken(). */
    async facebookLogin(accessToken: string) {
      const r = await post<AuthResult>("/api/auth/facebook", { accessToken });
      tokenStore.set(r.token); tokenStore.setRefresh(r.refreshToken); return r;
    },

    /** Kiểm tra mã OTP trước khi cho nhập mật khẩu mới (chưa dùng mã) */
    verifyOtp: (email: string, otp: string, purpose: "REGISTER" | "RESET_PASSWORD" = "RESET_PASSWORD") =>
      request<void>("POST", "/api/auth/verify-otp", { email, otp, purpose }),

    resetPassword: (email: string, otp: string, newPassword: string) =>
      request<void>("POST", "/api/auth/reset-password", { email, otp, newPassword }),

    async login(email: string, password: string) {
      const r = await post<AuthResult>("/api/auth/login", { email, password });
      tokenStore.set(r.token); tokenStore.setRefresh(r.refreshToken); return r;
    },
    async adminLogin(email: string, password: string) {
      const r = await post<AuthResult>("/api/auth/admin/login", { email, password });
      tokenStore.set(r.token); tokenStore.setRefresh(r.refreshToken); return r;
    },
    me: () => get<User>("/api/auth/me"),
    /** Đăng xuất: xóa token trên máy và báo máy chủ thu hồi phiên (không chờ kết quả). */
    logout: () => {
      const refreshToken = tokenStore.getRefresh();
      tokenStore.clear();
      if (refreshToken) {
        fetch(`${API_URL}/api/auth/logout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        }).catch(() => undefined);
      }
    },
  },

  users: {
    updateMe: (p: { name?: string; phone?: string; city?: string }) => put<User>("/api/users/me", p),
    /** Đổi mật khẩu khi đang đăng nhập. Máy chủ đăng xuất mọi thiết bị, nên đăng nhập lại ngay bằng mật khẩu mới. */
    async changePassword(email: string, currentPassword: string, newPassword: string) {
      await request<void>("PUT", "/api/users/me/password", { currentPassword, newPassword });
      const r = await post<AuthResult>("/api/auth/login", { email, password: newPassword });
      tokenStore.set(r.token); tokenStore.setRefresh(r.refreshToken); return r;
    },
  },

  ownerProfile: {
    becomeOwner: (p: { shopName: string; pickupAddress: string; bankAccount: string }) =>
      post<OwnerProfile>("/api/owner-profile", p),
    me: () => get<OwnerProfile>("/api/owner-profile/me"),
    update: (p: Partial<{ shopName: string; pickupAddress: string; bankAccount: string }>) =>
      put<OwnerProfile>("/api/owner-profile/me", p),
    /** Bước 1: thông tin gian hàng */
    saveShop: (p: { shopName: string; city: string; district: string; addressDetail: string; deliveryPickup: boolean; deliveryShip: boolean }) =>
      put<OwnerProfile>("/api/owner-profile/shop", p),
    /** Gửi OTP về email trước khi đổi tài khoản nhận tiền đã có */
    sendBankOtp: () => request<void>("POST", "/api/owner-profile/bank/otp"),
    /** Bước 2: tài khoản nhận tiền (otp bắt buộc khi đổi tài khoản đã có) */
    saveBank: (p: { bankBin: string; bankName: string; accountNo: string; accountName: string; otp?: string }) =>
      put<OwnerProfile>("/api/owner-profile/bank", p),
  },

  categories: { list: () => get<{ id: number; name: string }[]>("/api/categories") },

  items: {
    async list(f: { category?: string; city?: string; keyword?: string; minPrice?: number; maxPrice?: number } = {}) {
      const q = new URLSearchParams();
      Object.entries(f).forEach(([k, v]) => { if (v !== undefined && v !== "") q.set(k, String(v)); });
      const s = q.toString();
      return (await get<Item[]>("/api/items" + (s ? "?" + s : ""))).map(fixItem);
    },
    /**
     * Phân trang ở server: lọc + tìm (không dấu) + sắp xếp chạy trong Oracle, mỗi lần chỉ lấy 1 trang.
     * page tính từ 0. sort: rating | newest | price_asc | price_desc
     */
    async page(f: {
      page: number; size?: number; category?: string; city?: string; keyword?: string;
      minPrice?: number; maxPrice?: number; availability?: string; tag?: string; sort?: string;
    }) {
      const q = new URLSearchParams();
      Object.entries(f).forEach(([k, v]) => { if (v !== undefined && v !== "" && v !== null) q.set(k, String(v)); });
      const r = await get<ItemPage>("/api/items?" + q.toString());
      return { ...r, content: r.content.map(fixItem) };
    },
    async mine() { return (await get<Item[]>("/api/items/mine")).map(fixItem); },
    async get(id: number) { return fixItem(await get<Item>(`/api/items/${id}`)); },
    async create(d: Partial<Item>) { return fixItem(await post<Item>("/api/items", { ...d, images: (d.images ?? []).map(relImg) })); },
    async update(id: number, d: Partial<Item>) { return fixItem(await put<Item>(`/api/items/${id}`, { ...d, images: d.images?.map(relImg) })); },
    remove: (id: number) => del<void>(`/api/items/${id}`),
    /** Lịch theo số lượng: mỗi phân loại có bao nhiêu cái và đã đặt bao nhiêu mỗi ngày */
    calendar: (id: number) => get<ItemCalendar>(`/api/items/${id}/calendar`),
    /** Ngày đã có người đặt ("YYYY-MM-DD"), từ hôm nay tới 12 tháng tới */
    bookedDates: (id: number) => get<string[]>(`/api/items/${id}/booked-dates`),
    /** Chủ đồ ẩn / hiện sản phẩm */
    async setVisibility(id: number, visible: boolean) {
      return fixItem(await request<Item>("PATCH", `/api/items/${id}/visibility`, { visible }));
    },
  },

  rentals: {
    async create(p: {
      itemId: number
      variantId?: number | null
      quantity?: number
      startDate: string
      endDate: string
      paymentMethod: string
      eventType?: string
      returnUrl?: string
      recipientName: string
      recipientPhone: string
      recipientAddress: string
      note?: string
    }) {
      return fixRental(await post<Rental>("/api/rentals", p));
    },
    /** Đặt nhiều món trong giỏ, thanh toán một lần. Trả mã nhóm G-... (dùng làm mã QR) */
    async batch(p: {
      lines: { itemId: number; variantId?: number | null; quantity?: number; startDate: string; endDate: string }[]
      paymentMethod: string
      eventType?: string
      recipientName: string
      recipientPhone: string
      recipientAddress: string
      deliveryMethod: "pickup" | "delivery"
      recipientDistrict?: string
      returnUrl?: string
    }) {
      const r = await post<{ groupId: string; total: number; rentals: Rental[]; paymentUrl?: string }>("/api/rentals/batch", p);
      return { ...r, rentals: r.rentals.map(fixRental) };
    },
    async mine() { return (await get<Rental[]>("/api/rentals/mine")).map(fixRental); },
    async owner() { return (await get<Rental[]>("/api/rentals/owner")).map(fixRental); },
    /** note: lý do hủy/từ chối (bắt buộc khi chủ đồ từ chối) */
    async updateStatus(id: string, action: string, note?: string) { return fixRental(await put<Rental>(`/api/rentals/${id}/status`, { action, note })); },
    async reportDispute(id: string, message: string) { return fixRental(await post<Rental>(`/api/rentals/${id}/dispute`, { message })); },
  },

  /** Người thuê: tài khoản nhận hoàn tiền (lưu/đổi cần OTP email) + các khoản hoàn của tôi */
  refundAccount: {
    get: () => get<RefundBankInfo>("/api/users/me/refund-bank"),
    sendOtp: () => request<void>("POST", "/api/users/me/refund-bank/otp"),
    save: (p: { bankBin: string; bankName: string; accountNo: string; accountName: string; otp: string }) =>
      put<RefundBankInfo>("/api/users/me/refund-bank", p),
    refunds: () => get<MyRefund[]>("/api/users/me/refunds"),
  },

  /** Ví Mượn.Chợ: tiền hoàn (cọc, hủy đơn) vào ví, người thuê tự rút về ngân hàng */
  wallet: {
    get: () => get<WalletSummary>("/api/wallet"),
    /** amount bỏ trống = rút hết */
    withdraw: (amount?: number) => post<WalletSummary>("/api/wallet/withdraw", { amount }),
  },

  reviews: {
    list: (itemId?: number) => get<Review[]>("/api/reviews" + (itemId ? `?itemId=${itemId}` : "")),
    create: (p: { rentalId: string; rating: number; comment: string }) => post<Review>("/api/reviews", p),
  },

  payouts: { mine: () => get<Payout[]>("/api/payouts/mine") },

  kyc: {
    submit: (p: { idFrontUrl: string; idBackUrl: string; selfieUrl: string }) =>
      post<KYCApplication>("/api/kyc", { idFrontUrl: relImg(p.idFrontUrl), idBackUrl: relImg(p.idBackUrl), selfieUrl: relImg(p.selfieUrl) }),
    async me() { return fixKyc(await get<KYCApplication>("/api/kyc/me")); },
  },

  async upload(file: File): Promise<string> {
    const fd = new FormData(); fd.append("file", file);
    const r = await request<{ url: string }>("POST", "/api/uploads", fd, true);
    return r.url;
  },

  notifications: {
    list: () => get<{ id: number; message: string; type: string; read: boolean; createdAt: string }[]>("/api/notifications/me"),
    read: (id: number) => put<void>(`/api/notifications/${id}/read`),
    readAll: () => put<void>("/api/notifications/read-all"),
  },

  conversations: {
    start: (itemId: number) => post<{
      id: number; itemId: number; itemTitle: string; itemImage: string;
      otherUserId: number; otherUserName: string; lastMessageAt: string;
      lastMessagePreview: string; unreadCount: number;
    }>("/api/conversations", { itemId }),
    mine: () => get<{
      id: number; itemId: number; itemTitle: string; itemImage: string;
      otherUserId: number; otherUserName: string; lastMessageAt: string;
      lastMessagePreview: string; unreadCount: number;
    }[]>("/api/conversations/mine"),
    history: async (conversationId: number) =>
      (await get<ChatMessage[]>(`/api/conversations/${conversationId}/messages`)).map(fixChatMessage),
    send: async (conversationId: number, content: string) =>
      fixChatMessage(await post<ChatMessage>(`/api/conversations/${conversationId}/messages`, { content })),
    uploadAttachment: (
      conversationId: number,
      file: File,
      onProgress: (progress: number) => void,
    ) => uploadWithProgress<{ id: string; contentType: string; size: number }>(
      `/api/conversations/${conversationId}/attachments`,
      file,
      onProgress,
    ),
    deletePendingAttachment: (conversationId: number, attachmentId: string) =>
      del<void>(`/api/conversations/${conversationId}/attachments/${attachmentId}`),
    sendWithAttachments: async (
      conversationId: number,
      content: string,
      attachmentIds: string[],
    ) => fixChatMessage(await post<ChatMessage>(
      `/api/conversations/${conversationId}/messages/with-attachments`,
      { content, attachmentIds },
    )),
    attachmentBlob: (url: string) => requestBlob(url),
  },

  settings: {
    public: () => get<{ key: string; value: string; description: string }[]>("/api/settings/public"),
    adminList: () => get<{ key: string; value: string; description: string }[]>("/api/admin/settings"),
    update: (key: string, value: string) => put<{ key: string; value: string }>(`/api/admin/settings/${key}`, { value }),
  },

  payments: {
    checkReturn: (queryString: string) =>
      get<{ success: boolean; rentalId: string; message: string }>(`/api/payments/vnpay-return?${queryString}`),
  },

  ai: {
    chat: (
      message: string,
      history?: { role: "user" | "assistant"; content: string }[],
      image?: { base64: string; mimeType: string },
    ) =>
      post<{ reply: string; itemIds?: number[] }>("/api/ai/chat", {
        message,
        history,
        imageBase64: image?.base64,
        imageMimeType: image?.mimeType,
      }),
  },


  commerce: {
    // Giỏ hàng
    cart: () => get<any[]>("/api/cart"),
    addToCart: (itemId: number, startDate: string, endDate: string, variantId?: number | null, quantity?: number) =>
      post<any>("/api/cart", { itemId, startDate, endDate, variantId: variantId ?? undefined, quantity }),
    removeFromCart: (itemId: number) => del<any>(`/api/cart/${itemId}`),
    /** Xóa một dòng (một phân loại) trong giỏ */
    removeCartLine: (cartItemId: number) => del<any>(`/api/cart/line/${cartItemId}`),
    // Shop
    shop: (ownerId: number) => get<any>(`/api/shops/${ownerId}`),
    follow: (ownerId: number) => post<any>(`/api/shops/${ownerId}/follow`),
    unfollow: (ownerId: number) => del<any>(`/api/shops/${ownerId}/follow`),
    // Tiền cọc
    deposit: (rid: string) => get<any>(`/api/rentals/${rid}/deposit`),
    depositClaim: (rid: string, amount: number, reason: string, evidenceUrls: string) =>
      post<any>(`/api/rentals/${rid}/deposit/claim`, { amount, reason, evidenceUrls }),
    depositRespond: (rid: string, accept: boolean, message: string) =>
      post<any>(`/api/rentals/${rid}/deposit/respond`, { accept, message }),
    depositAdminResolve: (rid: string, finalDeduct: number, note: string) =>
      post<any>(`/api/rentals/${rid}/deposit/admin-resolve`, { finalDeduct, note }),
    adminDepositDisputes: () => get<any[]>("/api/admin/deposit-disputes"),
    // Hợp đồng
    contract: (rid: string) => get<any>(`/api/rentals/${rid}/contract`),
    agreeContract: (rid: string) => post<any>(`/api/rentals/${rid}/contract/agree`),
  },

  exchange: {
    market: (kind?: string, q?: string, categoryId?: number) => {
      const p = new URLSearchParams();
      if (kind) p.set("kind", kind);
      if (q) p.set("q", q);
      if (categoryId) p.set("categoryId", String(categoryId));
      return get<any[]>("/api/exchange/market" + (p.toString() ? "?" + p.toString() : ""));
    },
    rules: () => get<any[]>("/api/exchange/rules"),
    myItems: () => get<any[]>("/api/exchange/items/mine"),
    saveProfile: (itemId: number, p: any) => put<any>(`/api/exchange/items/${itemId}/swap-profile`, p),
    mine: () => get<any[]>("/api/exchange/mine"),
    detail: (id: string) => get<any>(`/api/exchange/${id}`),
    propose: (p: { kind: string; myItemId: number; targetItemId: number; dueDate?: string; message?: string }) =>
      post<{ id: string }>("/api/exchange", p),
    // slug: accept | reject | cancel | sign | pay-deposit | received | close | dispute | resolve. Server trả về chi tiết mới.
    act: (id: string, slug: string, body: any = {}) => post<any>(`/api/exchange/${id}/${slug}`, body),
    admin: {
      reviews: () => get<any[]>("/api/admin/exchange/swap-reviews"),
      approve: (itemId: number) => post<any>(`/api/admin/exchange/swap-reviews/${itemId}/approve`),
      reject: (itemId: number, reason: string) => post<any>(`/api/admin/exchange/swap-reviews/${itemId}/reject`, { reason }),
      rules: () => get<any[]>("/api/admin/exchange/category-rules"),
      saveRule: (categoryId: number, r: any) => put<any>(`/api/admin/exchange/category-rules/${categoryId}`, r),
      disputes: () => get<any[]>("/api/admin/exchange/disputes"),
    },
  },

  admin: {
    users: () => get<User[]>("/api/admin/users"),
    toggleLock: (id: number) => put<User>(`/api/admin/users/${id}/lock`),
    async items() { return (await get<Item[]>("/api/admin/items")).map(fixItem); },
    approveItem: (id: number) => put<Item>(`/api/admin/items/${id}/approve`),
    rejectItem: (id: number, reason: string) => put<Item>(`/api/admin/items/${id}/reject`, { reason }),
    async kyc() { return (await get<KYCApplication[]>("/api/admin/kyc")).map(fixKyc); },
    decideKyc: (userId: number, status: "verified" | "rejected", reason?: string) =>
      put<KYCApplication>(`/api/admin/kyc/${userId}`, { status, reason }),
    async rentals() { return (await get<Rental[]>("/api/admin/rentals")).map(fixRental); },
    disputes: () => get<Dispute[]>("/api/admin/disputes"),
    resolveDispute: (id: string, renterRefundPct: number, resolution: string) =>
      put<Dispute>(`/api/admin/disputes/${id}/resolve`, { renterRefundPct, resolution }),
  },
};