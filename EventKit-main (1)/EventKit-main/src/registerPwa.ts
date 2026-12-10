// Dang ky service worker de web cai duoc len dien thoai nhu mot app (PWA).
// Chi chay ban build that (npm run build / preview / deploy), khong chay khi `npm run dev`
// de tranh cache lam roi viec sua code.
export function registerPwa() {
  if (!(import.meta as ImportMeta & { readonly env: { readonly PROD: boolean } }).env.PROD) return
  if (!("serviceWorker" in navigator)) return
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((err) => {
      console.warn("Khong dang ky duoc service worker:", err)
    })
  })
}
