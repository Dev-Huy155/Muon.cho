import {
  useEffect,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TableHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react"
import { STATUS_LABELS } from "./data"

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger"

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      className={`ui-button ui-button--${variant}${
        className ? ` ${className}` : ""
      }`}
      {...props}
    />
  )
}

export function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`ui-input${className ? ` ${className}` : ""}`}
      {...props}
    />
  )
}

export function Select({
  className = "",
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`ui-select${className ? ` ${className}` : ""}`}
      {...props}
    />
  )
}

export function Textarea({
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`ui-textarea${className ? ` ${className}` : ""}`}
      {...props}
    />
  )
}

export function Card({
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`ui-card${className ? ` ${className}` : ""}`} {...props} />
  )
}

type BadgeVariant = "neutral" | "primary" | "success" | "warning" | "danger" | "info"

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

export function Badge({
  variant = "neutral",
  className = "",
  ...props
}: BadgeProps) {
  return (
    <span
      className={`ui-badge ui-badge--${variant}${
        className ? ` ${className}` : ""
      }`}
      {...props}
    />
  )
}

type StatusVariant = "neutral" | "success" | "warning" | "danger" | "info"

const STATUS_VARIANTS: Record<string, StatusVariant> = {
  active: "success",
  pending_review: "warning",
  rejected: "danger",
  inactive: "neutral",
  available: "success",
  almost_full: "warning",
  unavailable: "danger",
  verified: "success",
  pending: "warning",
  none: "neutral",
  released: "success",
  held: "warning",
  open: "warning",
  resolved: "success",
  closed: "neutral",
  escrow_held: "info",
  confirmed: "info",
  item_received: "info",
  in_use: "info",
  returned: "info",
  deposit_refunded: "success",
  cancelled: "neutral",
  disputed: "danger",
}

const STATUS_FALLBACK_LABELS: Record<string, string> = {
  active: "Hoạt động",
  pending_review: "Chờ duyệt",
  rejected: "Từ chối",
  inactive: "Ẩn",
  available: "Còn trống",
  almost_full: "Sắp hết chỗ",
  unavailable: "Hết hàng",
  verified: "Đã xác thực",
  pending: "Chờ duyệt",
  none: "Chưa xác thực",
  released: "Đã giải ngân",
  held: "Đang giữ",
  open: "Đang mở",
  resolved: "Đã giải quyết",
  closed: "Đóng",
}

interface StatusBadgeProps extends Omit<BadgeProps, "variant"> {
  status: string
  label?: ReactNode
}

export function StatusBadge({
  status,
  label,
  className = "",
  ...props
}: StatusBadgeProps) {
  const variant = STATUS_VARIANTS[status] ?? "neutral"
  const text =
    label ?? STATUS_FALLBACK_LABELS[status] ?? STATUS_LABELS[status] ?? status

  return (
    <Badge
      className={`ui-status-badge${className ? ` ${className}` : ""}`}
      variant={variant}
      {...props}
    >
      {text}
    </Badge>
  )
}

type StatTone = "primary" | "success" | "warning" | "danger" | "info"

interface StatCardProps extends HTMLAttributes<HTMLDivElement> {
  label: ReactNode
  value: ReactNode
  description?: ReactNode
  icon?: ReactNode
  trend?: {
    direction: "up" | "down"
    label: ReactNode
  }
  tone?: StatTone
}

export function StatCard({
  label,
  value,
  description,
  icon,
  trend,
  tone = "primary",
  className = "",
  ...props
}: StatCardProps) {
  return (
    <div
      className={`ui-stat-card${className ? ` ${className}` : ""}`}
      {...props}
    >
      <div className="ui-stat-card-header">
        {icon && (
          <span
            aria-hidden="true"
            className={`ui-stat-card-icon ui-stat-card-icon--${tone}`}
          >
            {icon}
          </span>
        )}
        {trend && (
          <span
            className={`ui-stat-card-trend ui-stat-card-trend--${trend.direction}`}
          >
            <span aria-hidden="true">
              {trend.direction === "up" ? "↑" : "↓"}
            </span>{" "}
            {trend.label}
          </span>
        )}
      </div>
      <p className="ui-stat-card-label">{label}</p>
      <p className="ui-stat-card-value">{value}</p>
      {description && (
        <p className="ui-stat-card-description">{description}</p>
      )}
    </div>
  )
}

interface TableProps extends TableHTMLAttributes<HTMLTableElement> {
  wrapperClassName?: string
}

export function Table({
  className = "",
  wrapperClassName = "",
  children,
  ...props
}: TableProps) {
  return (
    <div
      className={`ui-table-wrap${wrapperClassName ? ` ${wrapperClassName}` : ""}`}
    >
      <table
        className={`ui-table${className ? ` ${className}` : ""}`}
        {...props}
      >
        {children}
      </table>
    </div>
  )
}

interface ConfirmModalProps {
  open: boolean
  title: string
  children: ReactNode
  onClose: () => void
  onConfirm: () => void
  confirmLabel?: string
  cancelLabel?: string
  confirmVariant?: "primary" | "danger"
  busy?: boolean
}

export function ConfirmModal({
  open,
  title,
  children,
  onClose,
  onConfirm,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  confirmVariant = "primary",
  busy = false,
}: ConfirmModalProps) {
  return (
    <Modal
      className="ui-confirm-modal"
      footer={
        <>
          <Button
            disabled={busy}
            onClick={onClose}
            type="button"
            variant="secondary"
          >
            {cancelLabel}
          </Button>
          <Button
            disabled={busy}
            onClick={onConfirm}
            type="button"
            variant={confirmVariant}
          >
            {confirmLabel}
          </Button>
        </>
      }
      onClose={onClose}
      open={open}
      title={title}
    >
      {children}
    </Modal>
  )
}

interface DrawerProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  className?: string
}

export function Drawer({
  open,
  title,
  onClose,
  children,
  footer,
  className = "",
}: DrawerProps) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="ui-drawer-backdrop" onClick={onClose}>
      <section
        aria-labelledby={titleId}
        aria-modal="true"
        className={`ui-drawer${className ? ` ${className}` : ""}`}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <header className="ui-drawer-header">
          <h2 className="ui-drawer-title" id={titleId}>
            {title}
          </h2>
          <Button
            aria-label="Đóng bảng chi tiết"
            onClick={onClose}
            type="button"
            variant="ghost"
          >
            ×
          </Button>
        </header>
        <div className="ui-drawer-body">{children}</div>
        {footer && <footer className="ui-drawer-footer">{footer}</footer>}
      </section>
    </div>
  )
}

export interface LightboxImage {
  src: string
  alt: string
  downloadName?: string
}

interface LightboxProps {
  open: boolean
  images: LightboxImage[]
  initialIndex?: number
  onClose: () => void
}

export function Lightbox({
  open,
  images,
  initialIndex = 0,
  onClose,
}: LightboxProps) {
  const [activeIndex, setActiveIndex] = useState(initialIndex)

  useEffect(() => {
    setActiveIndex(Math.min(Math.max(initialIndex, 0), images.length - 1))
  }, [images.length, initialIndex, open])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
      if (images.length < 2) return
      if (event.key === "ArrowLeft") {
        event.preventDefault()
        setActiveIndex((index) => (index - 1 + images.length) % images.length)
      }
      if (event.key === "ArrowRight") {
        event.preventDefault()
        setActiveIndex((index) => (index + 1) % images.length)
      }
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [images.length, onClose, open])

  if (!open || images.length === 0) return null
  const image = images[activeIndex]
  if (!image) return null

  const move = (offset: number) => {
    setActiveIndex((index) => (index + offset + images.length) % images.length)
  }

  return (
    <div
      className="ui-lightbox-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <section
        aria-label="Xem ảnh"
        aria-modal="true"
        className="ui-lightbox"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <header className="ui-lightbox-toolbar">
          <span className="ui-lightbox-count">
            {activeIndex + 1} / {images.length}
          </span>
          <div className="ui-lightbox-actions">
            <a
              className="ui-lightbox-download"
              download={image.downloadName}
              href={image.src}
            >
              Tải xuống
            </a>
            <Button
              aria-label="Đóng ảnh"
              onClick={onClose}
              type="button"
              variant="ghost"
            >
              ×
            </Button>
          </div>
        </header>
        <div className="ui-lightbox-content">
          {images.length > 1 && (
            <Button
              aria-label="Ảnh trước"
              className="ui-lightbox-nav"
              onClick={() => move(-1)}
              type="button"
              variant="ghost"
            >
              ‹
            </Button>
          )}
          <img
            alt={image.alt}
            className="ui-lightbox-image"
            src={image.src}
          />
          {images.length > 1 && (
            <Button
              aria-label="Ảnh tiếp theo"
              className="ui-lightbox-nav"
              onClick={() => move(1)}
              type="button"
              variant="ghost"
            >
              ›
            </Button>
          )}
        </div>
      </section>
    </div>
  )
}

interface EmptyStateProps {
  title: ReactNode
  description?: ReactNode
  icon?: ReactNode
  action?: ReactNode
  className?: string
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`ui-empty-state${className ? ` ${className}` : ""}`}
      role="status"
    >
      {icon && (
        <span aria-hidden="true" className="ui-empty-state-icon">
          {icon}
        </span>
      )}
      <h2 className="ui-empty-state-title">{title}</h2>
      {description && (
        <p className="ui-empty-state-description">{description}</p>
      )}
      {action && <div className="ui-empty-state-action">{action}</div>}
    </div>
  )
}

export function Skeleton({
  className = "",
  ...props
}: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      aria-hidden="true"
      className={`ui-skeleton${className ? ` ${className}` : ""}`}
      {...props}
    />
  )
}

interface ModalProps {
  open: boolean

  title: string

  onClose: () => void

  children: ReactNode

  footer?: ReactNode

  className?: string
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  className = "",
}: ModalProps) {
  const titleId = useId()

  if (!open) return null

  return (
    <div className="ui-modal-backdrop">
      <section
        aria-labelledby={titleId}
        aria-modal="true"
        className={`ui-modal${className ? ` ${className}` : ""}`}
        role="dialog"
      >
        <header className="ui-modal-header">
          <h2 className="ui-modal-title" id={titleId}>
            {title}
          </h2>
          <Button
            aria-label="Đóng"
            className="ui-modal-close"
            onClick={onClose}
            type="button"
            variant="ghost"
          >
            ×
          </Button>
        </header>
        <div className="ui-modal-body">{children}</div>
        {footer && <footer className="ui-modal-footer">{footer}</footer>}
      </section>
    </div>
  )
}

type ToastVariant = "success" | "error" | "info" | "warning"

interface ToastProps extends HTMLAttributes<HTMLDivElement> {
  variant?: ToastVariant

  onDismiss?: () => void
}

export function Toast({
  variant = "info",
  onDismiss,
  className = "",
  children,
  ...props
}: ToastProps) {
  return (
    <div
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={`ui-toast ui-toast--${variant}${
        className ? ` ${className}` : ""
      }`}
      role={variant === "error" ? "alert" : "status"}
      {...props}
    >
      <div className="ui-toast-content">{children}</div>
      {onDismiss && (
        <Button
          aria-label="Đóng thông báo"
          className="ui-toast-dismiss"
          onClick={onDismiss}
          type="button"
          variant="ghost"
        >
          ×
        </Button>
      )}
    </div>
  )
}

interface PaginationProps {
  label: ReactNode

  previousDisabled?: boolean

  nextDisabled?: boolean

  onPrevious: () => void

  onNext: () => void

  className?: string
}

export function Pagination({
  label,

  previousDisabled = false,

  nextDisabled = false,

  onPrevious,

  onNext,

  className = "",
}: PaginationProps) {
  return (
    <nav
      aria-label="Phân trang"
      className={`ui-pagination${className ? ` ${className}` : ""}`}
    >
      <Button
        aria-label="Trang trước"
        disabled={previousDisabled}
        onClick={onPrevious}
        type="button"
        variant="secondary"
      >
        Trước
      </Button>
      <span aria-current="page" className="ui-pagination-label">
        {label}
      </span>
      <Button
        aria-label="Trang sau"
        disabled={nextDisabled}
        onClick={onNext}
        type="button"
        variant="secondary"
      >
        Sau
      </Button>
    </nav>
  )
}
