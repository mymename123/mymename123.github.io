// 블로랩 서비스 워커: 홈 화면 추가(앱처럼 설치), '공유하기로 받기', 예약 발행 알림(푸시), 인터넷이 끊겼을 때 화면.
// 항상 인터넷에서 먼저 받아 와서 사이트를 고치면 바로 최신 내용이 보여요.
// 받아 온 사이트 파일(화면·글꼴 설정·아이콘)만 따로 담아 두었다가 인터넷이 끊겼을 때만 꺼내 써요 (일정 관리는 끊겨도 열림).
// 분석 서버 답(진단·히스토리 결과)은 다른 주소라 여기서 건드리지도, 담아 두지도 않아요.
const CACHE = "bl-offline-v2";
const SHELL = ["/", "/schedule.html", "/site.css", "/auth.js", "/blnet.js", "/blogsuggest.js", "/favicon.svg", "/logo.svg", "/icon-192.png"];
self.addEventListener("install", (e) => {
  self.skipWaiting();
  // 하나가 실패해도 설치는 되게 따로따로 담음
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).catch(() => {}));
});
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).catch(() => {})
    // 화면을 열 때 워커가 깨어나는 동안에도 인터넷 요청이 먼저 나가게 (느린 폰에서 늦어지지 않게)
    .then(() => self.registration.navigationPreload && self.registration.navigationPreload.enable()).catch(() => {})
    .then(() => self.clients.claim())
));
// 이 파일을 예전처럼 "아무것도 안 담는" 것으로 되돌릴 때는 activate 에서 caches 를 모두 지워야 기기에 남지 않아요.
const OFFLINE = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>블로랩</title>' +
  '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,"Malgun Gothic",sans-serif;background:#f5f7fa;color:#0e1a2b}' +
  '@media(prefers-color-scheme:dark){body{background:#0b1420;color:#e8eef5}a{color:#e8eef5!important;border-color:#33445a!important}}' +
  'main{text-align:center;padding:24px}h1{font-size:20px;margin:0 0 16px}div{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}' +
  'button,a{font:inherit;min-height:44px;padding:0 18px;border-radius:10px;border:1px solid #c9d3df;background:none;color:#0e1a2b;display:inline-flex;align-items:center;text-decoration:none;cursor:pointer}' +
  'button{background:#0a7a52;border-color:#0a7a52;color:#fff}</style></head><body><main><h1>인터넷 연결이 끊겼어요</h1><div><button type="button" onclick="location.reload()">다시 시도</button><a href="/schedule.html">일정 관리</a></div></main></body></html>';
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  const nav = r.mode === "navigate";
  const key = nav ? u.pathname.replace(/\/index\.html$/, "/") : r; // 화면은 ?blog=… 가 달라도 한 벌만 담음
  const net = nav ? Promise.resolve(e.preloadResponse).then((p) => p || fetch(r)) : fetch(r);
  e.respondWith(
    net.then((res) => {
      if (res.ok && res.type === "basic" && !res.redirected) {
        const copy = res.clone();
        // 화면은 내용만 새로 싸서 담음: 그대로 담으면 연 주소(?blog=…, 공유받은 글 제목·주소)가 같이 기기에 남음
        const keep = nav ? copy.blob().then((b) => new Response(b, { status: copy.status, statusText: copy.statusText, headers: copy.headers })) : Promise.resolve(copy);
        e.waitUntil(Promise.all([caches.open(CACHE), keep]).then(([c, x]) => c.put(key, x)).catch(() => {}));
      }
      return res;
    }).catch(() => caches.match(key).catch(() => null).then((hit) => hit || (nav ? new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } }) : Response.error())))
  );
});
// 예약 발행 알림: 서버가 보낸 푸시를 알림으로 띄움
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || "블로랩", { body: d.body || "", icon: "/icon-192.png", badge: "/icon-192.png", tag: d.tag || "bloglab", data: { url: d.url || "/draft.html" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/draft.html", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.split("#")[0].split("?")[0] === url && "focus" in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
