// ─── TYPES ──────────────────────────────────────────────────────────────────
// role is kept only to distinguish admin accounts — regular users use isOwner
export type Role = "user" | "admin";
export type KYCStatus = "none" | "pending" | "verified" | "rejected";
export type ItemStatus = "draft" | "pending_review" | "active" | "rejected" | "inactive";
export type RentalStatus = "escrow_held" | "confirmed" | "item_received" | "in_use" | "returned" | "deposit_refunded" | "cancelled" | "disputed";
export type PayoutStatus = "pending" | "released" | "held";
export type DisputeStatus = "open" | "resolved" | "closed";

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: Role;        // "user" | "admin" — regular users are all "user"
  isOwner: boolean;  // true once the user has completed the owner onboarding
  avatar: string;
  city: string;
  kycStatus: KYCStatus;
  kycRejectedReason?: string;
  isLocked: boolean;
  joinedAt: string;
}

// Separate owner-profile record — mirrors a future OWNER_PROFILES DB table
export interface OwnerProfile {
  userId: number;
  shopName: string;
  pickupAddress: string;
  bankAccount: string; // e.g. "Vietcombank — 123456789"
  verifiedAt: string;  // ISO date string, set when admin approves KYC
  // ---- Đăng ký 3 bước ----
  city?: string;
  district?: string;
  addressDetail?: string;
  deliveryPickup?: boolean;
  deliveryShip?: boolean;
  bankBin?: string;
  bankName?: string;
  bankAccountNoMasked?: string;
  bankAccountName?: string;
  hasBank?: boolean;
  /** 0 chưa xong · 1 xong gian hàng · 2 xong tài khoản nhận tiền (bước 3 là KYC) */
  onboardingStep?: number;
  kycStatus?: string;
  bankNameMatchesUser?: boolean;
}

export interface Item {
  id: number;
  ownerId: number;
  ownerName: string;
  ownerKyc: KYCStatus;
  category: string;
  title: string;
  description: string;
  dailyPrice: number;
  deposit: number;
  city: string;
  district: string;
  rating: number;
  reviewCount: number;
  images: string[];
  tags: string[];
  status: ItemStatus;
  availability: "available" | "almost_full" | "unavailable";
  createdAt: string;
  adminRejectReason?: string;
  // ---- Phân loại + số lượng ----
  /** "Size", "Màu"... ; không có = sản phẩm một loại */
  variantLabel?: string | null;
  /** Thuê tối thiểu bao nhiêu cái mỗi đơn */
  minQuantity?: number;
  /** Tổng số cái của các phân loại đang hiện */
  totalQuantity?: number;
  variants?: ItemVariant[];
}

export interface ItemVariant {
  id: number;
  /** "default" khi sản phẩm một loại */
  name: string;
  quantity: number;
  dailyPrice: number;
  deposit: number;
  hidden?: boolean;
}

export interface Rental {
  id: string;
  itemId: number;
  itemTitle: string;
  itemImg: string;
  renterId: number;
  renterName: string;
  ownerId: number;
  ownerName: string;
  startDate: string;
  endDate: string;
  days: number;
  rentalFee: number;
  deposit: number;
  serviceFee: number;
  total: number;
  paymentMethod: string;
  status: RentalStatus;
  eventType: string;
  city: string;
  createdAt: string;
  escrowReleasedAt?: string;
  hasDispute?: boolean;
  incidentReport?: string;
  /** Các đơn đặt cùng lúc từ giỏ hàng (trả tiền một lần) */
  paymentGroupId?: string | null;
  /** held | claimed | disputed | released | partially_deducted | forfeited */
  depositStatus?: string | null;
  returnedAt?: string | null;
  // ---- Phân loại + số lượng ----
  variantId?: number | null;
  /** null khi sản phẩm một loại */
  variantName?: string | null;
  quantity?: number;
  // ---- Hủy đơn ----
  cancelReason?: string;
  cancelNote?: string;
  cancelFee?: number;
  cancelledAt?: string;
  cancelledBy?: "renter" | "owner" | "system" | null;
}

export interface Review {
  id: number;
  rentalId: string;
  itemId: number;
  reviewerName: string;
  rating: number;
  comment: string;
  date: string;
}

export interface Payout {
  id: string;
  ownerId: number;
  rentalId: string;
  itemTitle: string;
  amount: number;
  status: PayoutStatus;
  releasedAt?: string;
  expectedAt?: string;
  transferredAt?: string | null;
  /** Đã cộng vào ví Mượn.Chợ (chủ đồ tự rút) */
  inWallet?: boolean;
}

export interface Dispute {
  id: string;
  rentalId: string;
  itemTitle: string;
  renterName: string;
  ownerName: string;
  description: string;
  status: DisputeStatus;
  depositAmount: number;
  renterRefundPct?: number;
  ownerKeepPct?: number;
  createdAt: string;
  resolvedAt?: string;
  resolution?: string;
}

export interface KYCApplication {
  userId: number;
  userName: string;
  userEmail: string;
  submittedAt: string;
  status: KYCStatus;
  rejectedReason?: string;
  idFrontUrl: string;
  idBackUrl: string;
  selfieUrl: string;
}

// ─── CITIES ─────────────────────────────────────────────────────────────────
export const CITIES = ["TP.HCM", "Hà Nội", "Đà Nẵng", "Đà Lạt", "Cần Thơ", "Hội An"];
export const CATEGORIES = ["Váy & Đầm", "Máy ảnh", "Đồ cắm trại", "Âm thanh", "Phụ kiện chụp ảnh", "Trang trí sự kiện"];
export const EVENT_TYPES = ["Đám cưới", "Cắm trại", "Chụp ảnh", "Sinh nhật", "Dã ngoại", "Tết / Lễ hội"];
export const AI_MAP: Record<string, string[]> = {
  "Đám cưới": ["Váy & Đầm", "Máy ảnh", "Âm thanh", "Trang trí sự kiện"],
  "Cắm trại": ["Đồ cắm trại", "Âm thanh", "Máy ảnh"],
  "Chụp ảnh": ["Máy ảnh", "Phụ kiện chụp ảnh", "Váy & Đầm"],
  "Sinh nhật": ["Âm thanh", "Trang trí sự kiện", "Máy ảnh"],
  "Dã ngoại": ["Đồ cắm trại", "Âm thanh", "Máy ảnh"],
  "Tết / Lễ hội": ["Váy & Đầm", "Âm thanh", "Trang trí sự kiện"],
};
export const PAYMENT_METHODS = [
  { id: "atm", label: "Thẻ ATM / Napas", icon: "🏧" },
  { id: "intl", label: "Thẻ quốc tế (Visa/MC)", icon: "💳" },
  { id: "momo", label: "Ví MoMo", icon: "💜" },
  { id: "zalopay", label: "ZaloPay", icon: "🔵" },
  { id: "vnpay", label: "VNPay", icon: "🔴" },
  { id: "bank", label: "Chuyển khoản ngân hàng", icon: "🏦" },
];

// ─── SEED DATA ───────────────────────────────────────────────────────────────
export const USERS: User[] = [
  { id: 1, name: "Tuấn Anh", email: "tuananh@mail.com", phone: "0912345678", role: "user", isOwner: true,  avatar: "T", city: "Hà Nội", kycStatus: "verified", isLocked: false, joinedAt: "2026-01-15" },
  { id: 2, name: "Minh Châu", email: "minhchau@mail.com", phone: "0987654321", role: "user", isOwner: true,  avatar: "M", city: "TP.HCM", kycStatus: "verified", isLocked: false, joinedAt: "2026-02-10" },
  { id: 3, name: "Thu Hiền", email: "thuhien@mail.com", phone: "0901234567", role: "user", isOwner: false, avatar: "H", city: "TP.HCM", kycStatus: "none",     isLocked: false, joinedAt: "2026-03-05" },
  { id: 4, name: "Admin", email: "admin@mail.com", phone: "0900000000", role: "admin", isOwner: false, avatar: "A", city: "TP.HCM", kycStatus: "verified", isLocked: false, joinedAt: "2025-12-01" },
  { id: 5, name: "Phúc Hải", email: "phuchai@mail.com", phone: "0933445566", role: "user", isOwner: true,  avatar: "P", city: "Đà Nẵng", kycStatus: "pending",  isLocked: false, joinedAt: "2026-08-20" },
  { id: 6, name: "Lan Phương", email: "lanphuong@mail.com", phone: "0966778899", role: "user", isOwner: true, avatar: "L", city: "Đà Lạt", kycStatus: "rejected", kycRejectedReason: "Ảnh CCCD bị mờ, không đọc được số CCCD", isLocked: false, joinedAt: "2026-07-12" },
];

export const OWNER_PROFILES: OwnerProfile[] = [
  { userId: 1, shopName: "Studio Tuấn Anh", pickupAddress: "15 Hàng Bông, Hoàn Kiếm, Hà Nội", bankAccount: "Vietcombank — 1234567890", verifiedAt: "2026-01-16" },
  { userId: 2, shopName: "Minh Châu Fashion", pickupAddress: "72 Nguyễn Huệ, Quận 1, TP.HCM", bankAccount: "Techcombank — 9876543210", verifiedAt: "2026-02-11" },
  { userId: 5, shopName: "Shop Phúc Hải", pickupAddress: "34 Lê Duẩn, Hải Châu, Đà Nẵng", bankAccount: "BIDV — 1122334455", verifiedAt: "" },
  { userId: 6, shopName: "Lan Phương Store", pickupAddress: "8 Phan Đình Phùng, Đà Lạt", bankAccount: "Agribank — 5566778899", verifiedAt: "" },
];

export const ITEMS: Item[] = [
  {
    id: 1, ownerId: 2, ownerName: "Minh Châu", ownerKyc: "verified", category: "Váy & Đầm",
    title: "Váy dạ hội đuôi cá Elara", description: "Váy đuôi cá dòng premium, vải lụa Ý nhập khẩu, size S–L. Kèm phụ kiện cài tóc đính đá. Phù hợp dạ tiệc, đám cưới, sự kiện sang trọng.",
    dailyPrice: 450000, deposit: 1500000, city: "TP.HCM", district: "Quận 1",
    rating: 4.9, reviewCount: 38, images: [
      "https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&h=1000&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&h=1000&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=800&h=1000&fit=crop&auto=format",
    ],
    tags: ["Đám cưới", "Dạ tiệc"], status: "active", availability: "available", createdAt: "2026-07-01",
  },
  {
    id: 2, ownerId: 1, ownerName: "Tuấn Anh", ownerKyc: "verified", category: "Máy ảnh",
    title: "Sony A7 IV + Ống kính 50mm f/1.8", description: "Full-frame mirrorless 33MP, kèm pin dự phòng, túi đựng chuyên dụng, thẻ nhớ 256GB.",
    dailyPrice: 650000, deposit: 8000000, city: "Hà Nội", district: "Tây Hồ",
    rating: 4.8, reviewCount: 62, images: [
      "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800&h=1000&fit=crop&auto=format",
      "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?w=800&h=1000&fit=crop&auto=format",
    ],
    tags: ["Chụp ảnh", "Video"], status: "active", availability: "almost_full", createdAt: "2026-06-15",
  },
  {
    id: 3, ownerId: 2, ownerName: "Minh Châu", ownerKyc: "verified", category: "Đồ cắm trại",
    title: "Bộ lều cắm trại 4 người Naturehike", description: "Lều 3 mùa, chịu gió cấp 7, setup nhanh 10 phút. Kèm thảm lót sàn và túi ngủ.",
    dailyPrice: 280000, deposit: 1200000, city: "Đà Lạt", district: "Phường 1",
    rating: 4.7, reviewCount: 25, images: [
      "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=800&h=1000&fit=crop&auto=format",
    ],
    tags: ["Cắm trại", "Dã ngoại"], status: "active", availability: "available", createdAt: "2026-05-20",
  },
  {
    id: 4, ownerId: 1, ownerName: "Tuấn Anh", ownerKyc: "verified", category: "Âm thanh",
    title: "Loa JBL Xtreme 3 — Công suất 100W", description: "Pin 15h liên tục, chống nước IP67, Bluetooth 5.1.",
    dailyPrice: 180000, deposit: 800000, city: "Hà Nội", district: "Hoàn Kiếm",
    rating: 4.6, reviewCount: 41, images: [
      "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&h=1000&fit=crop&auto=format",
    ],
    tags: ["Sinh nhật", "Sự kiện"], status: "active", availability: "unavailable", createdAt: "2026-04-10",
  },
  {
    id: 5, ownerId: 1, ownerName: "Tuấn Anh", ownerKyc: "verified", category: "Phụ kiện chụp ảnh",
    title: "Bộ đèn flash studio 3 đèn Godox", description: "3 đèn AD300Pro, softbox 80×80cm, octabox 95cm.",
    dailyPrice: 350000, deposit: 3000000, city: "Hà Nội", district: "Cầu Giấy",
    rating: 4.8, reviewCount: 19, images: [
      "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?w=800&h=1000&fit=crop&auto=format",
    ],
    tags: ["Chụp ảnh", "Studio"], status: "pending_review", availability: "available", createdAt: "2026-09-10",
  },
  {
    id: 6, ownerId: 2, ownerName: "Minh Châu", ownerKyc: "verified", category: "Váy & Đầm",
    title: "Áo dài cách tân Phượng Hoàng", description: "Gấm tơ tằm Vạn Phúc thêu tay, size XS–XL.",
    dailyPrice: 320000, deposit: 900000, city: "TP.HCM", district: "Quận 3",
    rating: 4.9, reviewCount: 53, images: [
      "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=800&h=1000&fit=crop&auto=format",
    ],
    tags: ["Tết", "Lễ hội"], status: "active", availability: "available", createdAt: "2026-03-15",
  },
];

export const RENTALS: Rental[] = [
  {
    id: "R-2042", itemId: 1, itemTitle: "Váy dạ hội đuôi cá Elara", itemImg: ITEMS[0].images[0],
    renterId: 3, renterName: "Thu Hiền", ownerId: 2, ownerName: "Minh Châu",
    startDate: "2026-09-20", endDate: "2026-09-20", days: 1,
    rentalFee: 450000, deposit: 1500000, serviceFee: 22500, total: 1972500,
    paymentMethod: "momo", status: "in_use", eventType: "Đám cưới", city: "TP.HCM",
    createdAt: "2026-09-14", hasDispute: false,
  },
  {
    id: "R-2039", itemId: 2, itemTitle: "Sony A7 IV + 50mm", itemImg: ITEMS[1].images[0],
    renterId: 3, renterName: "Thu Hiền", ownerId: 1, ownerName: "Tuấn Anh",
    startDate: "2026-09-01", endDate: "2026-09-03", days: 3,
    rentalFee: 1950000, deposit: 8000000, serviceFee: 97500, total: 10047500,
    paymentMethod: "zalopay", status: "deposit_refunded", eventType: "Chụp ảnh", city: "Hà Nội",
    createdAt: "2026-08-28", escrowReleasedAt: "2026-09-05", hasDispute: false,
  },
  {
    id: "R-2045", itemId: 3, itemTitle: "Lều cắm trại Naturehike", itemImg: ITEMS[2].images[0],
    renterId: 3, renterName: "Thu Hiền", ownerId: 2, ownerName: "Minh Châu",
    startDate: "2026-09-27", endDate: "2026-09-29", days: 3,
    rentalFee: 840000, deposit: 1200000, serviceFee: 42000, total: 2082000,
    paymentMethod: "bank", status: "escrow_held", eventType: "Cắm trại", city: "Đà Lạt",
    createdAt: "2026-09-15", hasDispute: false,
  },
];

export const REVIEWS: Review[] = [
  { id: 1, rentalId: "R-2039", itemId: 2, reviewerName: "Thu Hiền", rating: 5, comment: "Máy ảnh tuyệt vời, chụp sắc nét, chủ nhiệt tình!", date: "04/09/2026" },
  { id: 2, rentalId: "R-2039", itemId: 1, reviewerName: "Nguyễn Bảo Long", rating: 5, comment: "Váy đẹp đúng ảnh, rất hài lòng!", date: "22/08/2026" },
];

export const PAYOUTS: Payout[] = [
  { id: "P-001", ownerId: 1, rentalId: "R-2039", itemTitle: "Sony A7 IV + 50mm", amount: 1852500, status: "released", releasedAt: "2026-09-05" },
  { id: "P-002", ownerId: 2, rentalId: "R-2042", itemTitle: "Váy dạ hội Elara", amount: 427500, status: "pending", expectedAt: "2026-09-22" },
  { id: "P-003", ownerId: 1, rentalId: "R-1035", itemTitle: "Loa JBL Xtreme 3", amount: 171000, status: "released", releasedAt: "2026-09-10" },
];

export const DISPUTES: Dispute[] = [
  {
    id: "D-001", rentalId: "R-1038", itemTitle: "Bộ lều Naturehike", renterName: "Văn Đức", ownerName: "Minh Châu",
    description: "Đồ trả về bị rách góc, chủ yêu cầu giữ toàn bộ cọc nhưng tôi không đồng ý.",
    status: "open", depositAmount: 1200000, createdAt: "2026-09-12",
  },
];

export const KYC_APPLICATIONS: KYCApplication[] = [
  {
    userId: 5, userName: "Phúc Hải", userEmail: "phuchai@mail.com", submittedAt: "2026-09-13",
    status: "pending",
    idFrontUrl: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&h=400&fit=crop&auto=format",
    idBackUrl: "https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?w=600&h=400&fit=crop&auto=format",
    selfieUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop&auto=format",
  },
];

export const REVENUE_DATA = [
  { month: "T4", revenue: 12400000, orders: 18 }, { month: "T5", revenue: 18200000, orders: 27 },
  { month: "T6", revenue: 15600000, orders: 23 }, { month: "T7", revenue: 24100000, orders: 36 },
  { month: "T8", revenue: 21300000, orders: 31 }, { month: "T9", revenue: 28500000, orders: 42 },
];

// ─── HELPERS ─────────────────────────────────────────────────────────────────
export const fmt = (n: number) => n.toLocaleString("vi-VN") + "₫";
export function daysBetween(a: string, b: string) {
  if (!a || !b) return 0;
  return Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000) + 1);
}
export function toDisplay(iso: string) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
export function genId(prefix = "R") { return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`; }

export const BOOKED_DAYS: Record<number, number[]> = { 1: [20, 21], 2: [14, 15, 16, 20, 21, 22, 27, 28], 3: [27, 28, 29], 4: [] };
export const STATUS_LABELS: Record<string, string> = {
  escrow_held: "Đã đặt cọc — Đang giữ tiền",
  confirmed: "Đã xác nhận",
  item_received: "Đã nhận đồ",
  in_use: "Đang sử dụng",
  returned: "Đã trả đồ",
  deposit_refunded: "Đã hoàn cọc",
  cancelled: "Đã hủy",
  disputed: "Đang tranh chấp",
};
