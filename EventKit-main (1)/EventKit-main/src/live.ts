// live.ts — tự cập nhật dữ liệu không cần F5
// Gọi fn mỗi `ms` mili-giây khi tab đang hiển thị, và gọi ngay khi người dùng quay lại tab / cửa sổ.
import { useEffect, useRef } from "react"

export function useLiveRefresh(fn: () => void, ms: number, deps: unknown[]) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    let last = Date.now()
    const run = () => {
      if (document.visibilityState !== "visible") return
      last = Date.now()
      try {
        ref.current()
      } catch {
        /* bỏ qua: lần sau thử lại */
      }
    }
    const t = setInterval(run, ms)
    // Quay lại tab: cập nhật ngay nếu đã quá 3 giây kể từ lần trước
    const onBack = () => {
      if (document.visibilityState === "visible" && Date.now() - last > 3000) run()
    }
    document.addEventListener("visibilitychange", onBack)
    window.addEventListener("focus", onBack)
    return () => {
      clearInterval(t)
      document.removeEventListener("visibilitychange", onBack)
      window.removeEventListener("focus", onBack)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms, ...deps])
}
