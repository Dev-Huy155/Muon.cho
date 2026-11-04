// ============================================================================
// api.ts - Lop goi API duy nhat cua frontend EventKit (ban day du - v2)
// Copy file nay vao thu muc src/ (cung cap voi App.tsx, data.ts), GHI DE file cu.
// ============================================================================
import type {
  User, Item, Rental, Review, Payout, Dispute, KYCApplication, OwnerProfile,
} from "./data";

export const API_URL: string =
  (import.meta as any).env?.VITE_API_URL ?? "http://localhost:8082";

// ----------------------------------------------------------------------------
// Token store: access token (JWT, 24h) + refresh token (30 ngay)
// ----------------------------------------------------------------------------
const TOKEN_KEY = "eventkit_token";
const REFRESH_KEY = "eventkit_refresh_token";

export const tokenStore = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  getRefresh: (): string | null => localStorage.getItem(REFRESH_KEY),
  setRefresh: (t: string) => localStorage.setItem(REFRESH_KEY, t),
  clear: () => { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(REFRESH_KEY); },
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

const get = <T>(p: string) => request<T>("GET", p);
const post = <T>(p: string, b?: unknown) => request<T>("POST", p, b ?? {});
const put = <T>(p: string, b?: unknown) => request<T>("PUT", p, b ?? {});
const del = <T>(p: string) => request<T>("DELETE", p);

const fixItem = (i: Item): Item => ({ ...i, images: (i.images ?? []).map(imgUrl) });
const fixRental = (r: Rental): Rental => ({ ...r, itemImg: imgUrl(r.itemImg) });
const fixKyc = (k: KYCApplication): KYCApplication => ({
  ...k, idFrontUrl: imgUrl(k.idFrontUrl), idBackUrl: imgUrl(k.idBackUrl), selfieUrl: imgUrl(k.selfieUrl),
});
const relImg = (u: string) => (u.startsWith(API_URL) ? u.slice(API_URL.length) : u);

export interface AuthResult { token: string; refreshToken: string; user: User }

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
    logout: () => tokenStore.clear(),
  },

  users: {
    updateMe: (p: { name?: string; phone?: string; city?: string }) => put<User>("/api/users/me", p),
  },

  ownerProfile: {
    becomeOwner: (p: { shopName: string; pickupAddress: string; bankAccount: string }) =>
      post<OwnerProfile>("/api/owner-profile", p),
    me: () => get<OwnerProfile>("/api/owner-profile/me"),
    update: (p: Partial<{ shopName: string; pickupAddress: string; bankAccount: string }>) =>
      put<OwnerProfile>("/api/owner-profile/me", p),
  },

  categories: { list: () => get<{ id: number; name: string }[]>("/api/categories") },

  items: {
    async list(f: { category?: string; city?: string; keyword?: string; minPrice?: number; maxPrice?: number } = {}) {
      const q = new URLSearchParams();
      Object.entries(f).forEach(([k, v]) => { if (v !== undefined && v !== "") q.set(k, String(v)); });
      const s = q.toString();
      return (await get<Item[]>("/api/items" + (s ? "?" + s : ""))).map(fixItem);
    },
    async mine() { return (await get<Item[]>("/api/items/mine")).map(fixItem); },
    async get(id: number) { return fixItem(await get<Item>(`/api/items/${id}`)); },
    async create(d: Partial<Item>) { return fixItem(await post<Item>("/api/items", { ...d, images: (d.images ?? []).map(relImg) })); },
    async update(id: number, d: Partial<Item>) { return fixItem(await put<Item>(`/api/items/${id}`, { ...d, images: d.images?.map(relImg) })); },
    remove: (id: number) => del<void>(`/api/items/${id}`),
  },

  rentals: {
    async create(p: { itemId: number; startDate: string; endDate: string; paymentMethod: string; eventType?: string; returnUrl?: string }) {
      return fixRental(await post<Rental>("/api/rentals", p));
    },
    async mine() { return (await get<Rental[]>("/api/rentals/mine")).map(fixRental); },
    async owner() { return (await get<Rental[]>("/api/rentals/owner")).map(fixRental); },
    async updateStatus(id: string, action: string) { return fixRental(await put<Rental>(`/api/rentals/${id}/status`, { action })); },
    async reportDispute(id: string, message: string) { return fixRental(await post<Rental>(`/api/rentals/${id}/dispute`, { message })); },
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
    history: (conversationId: number) => get<{
      id: number; conversationId: number; senderId: number; senderName: string;
      content: string; read: boolean; createdAt: string;
    }[]>(`/api/conversations/${conversationId}/messages`),
    send: (conversationId: number, content: string) => post<{
      id: number; conversationId: number; senderId: number; senderName: string;
      content: string; read: boolean; createdAt: string;
    }>(`/api/conversations/${conversationId}/messages`, { content }),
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
    chat: (message: string, history?: { role: "user" | "assistant"; content: string }[]) =>
      post<{ reply: string }>("/api/ai/chat", { message, history }),
  },

  commerce: {
    // Giỏ hàng
    cart: () => get<any[]>("/api/cart"),
    addToCart: (itemId: number, startDate: string, endDate: string) =>
      post<any>("/api/cart", { itemId, startDate, endDate }),
    removeFromCart: (itemId: number) => del<any>(`/api/cart/${itemId}`),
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
