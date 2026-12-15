import {
  maintenanceAccountAction,
  maintenanceLoginAction,
  maintenanceTitle,
} from "./maintenance-content";

// A rewritten App Router page resets the HTTP status. This document is served directly.
function maintenanceDocument(showAccountEntry: boolean) {
  const actions = showAccountEntry
    ? [maintenanceLoginAction, maintenanceAccountAction]
    : [maintenanceLoginAction];
  const links = actions.map(({ href, label }) => `<a href="${href}">${label}</a>`).join("");

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>${maintenanceTitle} · neon cat</title>
  <style>
    :root { font-family: ui-sans-serif, system-ui, sans-serif; color-scheme: light dark; }
    body { margin: 0; background: Canvas; color: CanvasText; }
    main { box-sizing: border-box; max-width: 36rem; margin: 0 auto; padding: 1.5rem .75rem; }
    h1 { margin: 0 0 .5rem; font-size: 1.5rem; font-weight: 600; }
    nav { display: flex; flex-wrap: wrap; gap: .5rem; }
    a { color: LinkText; padding: .5rem; text-underline-offset: .25em; }
    a:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
  </style>
</head>
<body>
  <main>
    <h1>${maintenanceTitle}</h1>
    <nav aria-label="账号操作">${links}</nav>
  </main>
</body>
</html>`;
}

export function maintenanceResponse(showAccountEntry = false) {
  return new Response(maintenanceDocument(showAccountEntry), {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": "60",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}
