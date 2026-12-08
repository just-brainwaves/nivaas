import { NextResponse, type NextRequest } from "next/server"

/**
 * Maintenance switch. While on, every page and API call gets a maintenance
 * response and the app itself is never served.
 * Turn it off by setting MAINTENANCE_MODE=off in the hosting environment and redeploying.
 */
const ON = (process.env.MAINTENANCE_MODE ?? "on").toLowerCase() !== "off"

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>Under maintenance</title>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { min-height: 100dvh; display: grid; place-items: center; padding: 24px;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #16151d;
    background: radial-gradient(1200px 600px at 20% 0%, #ece9ff 0%, transparent 60%),
                radial-gradient(900px 500px at 100% 100%, #ffe8db 0%, transparent 60%), #faf9f7; }
  .card { width: 100%; max-width: 460px; text-align: center; padding: 40px 32px; border-radius: 28px;
    background: rgba(255,255,255,.75); border: 1px solid #ebe8f2; box-shadow: 0 30px 60px -30px rgba(91,76,240,.35);
    backdrop-filter: blur(12px); }
  .icon { width: 64px; height: 64px; margin: 0 auto 20px; display: grid; place-items: center; border-radius: 20px;
    background: linear-gradient(135deg, #5b4cf0, #f47230); color: #fff; }
  h1 { font-size: 26px; letter-spacing: -.02em; }
  p { margin-top: 10px; font-size: 15px; line-height: 1.6; color: #5b5966; }
  small { display: block; margin-top: 24px; font-size: 12px; color: #9a97a6; }
</style>
</head>
<body>
  <main class="card">
    <div class="icon" aria-hidden="true">
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
    </div>
    <h1>We'll be back soon</h1>
    <p>The site is under scheduled maintenance while we make some improvements. Please check back a little later.</p>
    <small>Thank you for your patience.</small>
  </main>
</body>
</html>`

export function proxy(request: NextRequest) {
  if (!ON) return NextResponse.next()
  const headers = { "Cache-Control": "no-store", "Retry-After": "3600", "X-Robots-Tag": "noindex" }
  if (request.nextUrl.pathname.startsWith("/api")) {
    return NextResponse.json({ detail: "Under maintenance" }, { status: 503, headers })
  }
  return new NextResponse(PAGE, { status: 503, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } })
}

export const config = {
  // Everything, including the API rewrite. Only Next's own build assets are skipped.
  matcher: ["/((?!_next/static|_next/image).*)"],
}
