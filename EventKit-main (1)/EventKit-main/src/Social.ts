// ============================================================================
// social.ts - Mo popup dang nhap Google / Facebook, tra ve access token.
// Copy vao src/social.ts. Can 2 bien trong file .env:
//   VITE_GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
//   VITE_FACEBOOK_APP_ID=1234567890
// ============================================================================

const GOOGLE_CLIENT_ID: string = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID ?? "";
const FACEBOOK_APP_ID: string = (import.meta as any).env?.VITE_FACEBOOK_APP_ID ?? "";

function loadScript(src: string, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.getElementById(id)) return resolve();
    const s = document.createElement("script");
    s.id = id; s.src = src; s.async = true; s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Không tải được thư viện đăng nhập. Kiểm tra kết nối mạng."));
    document.head.appendChild(s);
  });
}

// ------------------------------------------------------------------ GOOGLE
export async function getGoogleAccessToken(): Promise<string> {
  if (!GOOGLE_CLIENT_ID) throw new Error("Chưa cấu hình VITE_GOOGLE_CLIENT_ID trong file .env");
  await loadScript("https://accounts.google.com/gsi/client", "google-gsi");

  return new Promise((resolve, reject) => {
    const google = (window as any).google;
    if (!google?.accounts?.oauth2) return reject(new Error("Thư viện Google chưa sẵn sàng, thử lại sau vài giây"));
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: "openid email profile",
      callback: (resp: any) => {
        if (resp.error) return reject(new Error("Bạn đã hủy hoặc Google từ chối đăng nhập"));
        resolve(resp.access_token);
      },
      error_callback: () => reject(new Error("Không mở được cửa sổ Google (trình duyệt có thể đang chặn popup)")),
    });
    client.requestAccessToken();
  });
}

// ---------------------------------------------------------------- FACEBOOK
export async function getFacebookAccessToken(): Promise<string> {
  if (!FACEBOOK_APP_ID) throw new Error("Chưa cấu hình VITE_FACEBOOK_APP_ID trong file .env");
  await loadScript("https://connect.facebook.net/vi_VN/sdk.js", "facebook-jssdk");

  const FB = (window as any).FB;
  if (!FB) throw new Error("Thư viện Facebook chưa sẵn sàng, thử lại sau vài giây");
  FB.init({ appId: FACEBOOK_APP_ID, cookie: true, xfbml: false, version: "v19.0" });

  return new Promise((resolve, reject) => {
    FB.login((resp: any) => {
      if (resp.authResponse?.accessToken) resolve(resp.authResponse.accessToken);
      else reject(new Error("Bạn đã hủy hoặc Facebook từ chối đăng nhập"));
    }, { scope: "public_profile,email" });
  });
}