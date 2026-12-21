// 협찬 지도 공통: 설정, 계산(핀 글자·묶기), 서버 묻기, 미리보기용 예시 데이터
// 이름·시작 지역을 바꿀 때는 아래 CAMP 만 고치면 됨
(function (root) {
  "use strict";
  var CAMP = {
    name: "협찬지도",            // 서비스 이름 (임시). 화면의 [data-camp-name] 자리에 들어감
    live: false,                 // 서버를 배포하고 공개하는 날 true. 그 전에는 예시 데이터로만 보임
    center: [37.5407, 127.0721], // 지도 처음 위치 (서울 광진구 건대입구 근처, 임시)
    zoom: 15,
    clusterBelow: 16,            // 이 확대 단계보다 멀리서 볼 때는 겹치는 핀을 묶음
    cell: 72,                    // 묶는 칸 크기(px)
    cellNear: 44,                // 가까이서 볼 때: 같은 건물처럼 거의 겹치는 핀만 묶음
    listZoom: 18                 // 이 확대 단계부터는 묶음을 누르면 확대 대신 그 자리 가게 목록을 보여 줌
  };
  var LK = "camp-live-preview";
  function get(k) { try { return root.localStorage ? root.localStorage.getItem(k) || "" : ""; } catch (e) { return ""; } }
  function put(k, v) { try { if (v) root.localStorage.setItem(k, v); else root.localStorage.removeItem(k); } catch (e) {} }
  // 공개 전 시험: camp.html?live=1 로 한 번 열면 그 브라우저만 실제 서버를 씀 (?live=0 으로 끔)
  function isLive() { return CAMP.live || get(LK) === "1"; }
  function readSwitch(search) {
    var m = /[?&]live=([01])/.exec(String(search || ""));
    if (m) put(LK, m[1] === "1" ? "1" : "");
  }

  // ---- 글자 ----
  function won(n) { return Number(n || 0).toLocaleString("ko-KR") + "원"; }
  // 핀에 쓰는 짧은 금액: 30000 → "3만", 15000 → "1.5만", 8000 → "8천"
  function pinLabel(n) {
    n = Number(n) || 0;
    if (n >= 10000) { var v = Math.round(n / 1000) / 10; return (v % 1 ? v.toFixed(1) : String(v)) + "만"; }
    if (n >= 1000) return Math.round(n / 1000) + "천";
    return String(n);
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var DAY = ["", "월", "화", "수", "목", "금", "토", "일"];
  function dayText(days) {
    days = String(days || "");
    if (days === "1234567") return "매일";
    if (days === "12345") return "평일";
    if (days === "67") return "주말";
    return days.split("").map(function (d) { return DAY[+d] || ""; }).join("·");
  }
  function hourText(from, to) {
    from = String(from || ""); to = String(to || "");
    if (from.slice(3) === "00" && to.slice(3) === "00") return +from.slice(0, 2) + "~" + +to.slice(0, 2) + "시";
    return from + "~" + to;
  }

  // ---- 핀 ----
  // 서버는 [아이디, 위도, 경도, 금액, 지금 가능(1/0), 종류, 이름] 으로 줌
  function toPins(rows) {
    return (rows || []).map(function (r) { return { id: r[0], lat: r[1], lng: r[2], price: r[3], now: !!r[4], cat: r[5] || "", name: r[6] || "" }; });
  }
  // 화면에 보이는 핀만 (가장자리 여유 pad 비율)
  function inView(pins, b, pad) {
    var dy = (b.north - b.south) * (pad || 0), dx = (b.east - b.west) * (pad || 0);
    return pins.filter(function (p) { return p.lat >= b.south - dy && p.lat <= b.north + dy && p.lng >= b.west - dx && p.lng <= b.east + dx; });
  }
  // 화면 좌표로 칸을 나눠 같은 칸의 핀을 묶음. project(p) → {x, y}. 고른 핀(keepId)은 묶지 않음
  function cluster(pins, project, cell, keepId) {
    var map = {}, out = [];
    pins.forEach(function (p) {
      if (p.id === keepId) { out.push({ pins: [p], lat: p.lat, lng: p.lng }); return; }
      var pt = project(p), k = Math.floor(pt.x / cell) + ":" + Math.floor(pt.y / cell);
      (map[k] = map[k] || []).push(p);
    });
    Object.keys(map).forEach(function (k) {
      var g = map[k], lat = 0, lng = 0;
      g.forEach(function (p) { lat += p.lat; lng += p.lng; });
      out.push({ pins: g, lat: lat / g.length, lng: lng / g.length });
    });
    return out;
  }
  // 무엇을 그릴지: [{key, lat, lng, kind:"pin"|"group", ...}]
  function plan(pins, opt) {
    var list = opt.onlyNow ? pins.filter(function (p) { return p.now || p.id === opt.selected; }) : pins; // 고른 가게는 마감이어도 보임
    var seen = inView(list, opt.bounds, 0.2);
    var groups = cluster(seen, opt.project, opt.zoom < CAMP.clusterBelow ? CAMP.cell : CAMP.cellNear, opt.selected);
    return groups.map(function (g) {
      if (g.pins.length === 1) { var p = g.pins[0]; return { key: "p:" + p.id, kind: "pin", id: p.id, lat: p.lat, lng: p.lng, label: pinLabel(p.price), name: p.name || "", price: p.price, now: p.now, sel: p.id === opt.selected }; }
      return { key: "g:" + g.pins.map(function (p) { return p.id; }).sort().join(","), kind: "group", lat: g.lat, lng: g.lng, n: g.pins.length, ids: g.pins.map(function (p) { return p.id; }), now: g.pins.some(function (p) { return p.now; }) };
    });
  }

  // 옆 목록: 화면 안의 가게만, 지금 가능한 곳 먼저 → 금액 큰 순
  function listIn(pins, opt) {
    var l = inView(opt.onlyNow ? pins.filter(function (p) { return p.now; }) : pins, opt.bounds, 0);
    return l.sort(function (a, b) { return (b.now - a.now) || (b.price - a.price) || (a.id < b.id ? -1 : 1); });
  }
  // 오늘 날짜 (한국 시간, "2026-12-21")
  function kstDay(ms) { return new Date((ms == null ? Date.now() : ms) + 9 * 3600000).toISOString().slice(0, 10); }
  function mdText(day) { var m = /^\d{4}-(\d{2})-(\d{2})$/.exec(String(day || "")); return m ? +m[1] + "/" + +m[2] : ""; }

  // ---- 서버 ----
  function api(path, opt) {
    var A = root.BLAuth;
    if (!A) return Promise.reject(new Error("로그인 도구를 불러오지 못했어요."));
    return A.fetch(path, opt).then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: "인터넷 연결을 확인하고 다시 해 주세요." }; });
  }
  function post(path, body) { return api(path, { method: "POST", body: JSON.stringify(body || {}) }); }

  // ---- 미리보기용 예시 (서버 배포 전) ----
  var SAMPLE = [
    { id: "s1", name: "예시 파스타", cat: "맛집", addr: "예시 주소 1", lat: 37.5418, lng: 127.0689, offer: "2인 식사", price: 30000, days: "1234567", from: "11:00", to: "23:30", teams: 2, left: 2, minBuddy: 300, keywords: ["건대 파스타"] },
    { id: "s2", name: "예시 카페", cat: "카페", addr: "예시 주소 2", lat: 37.5432, lng: 127.0741, offer: "음료 2잔과 디저트", price: 15000, days: "1234567", from: "10:00", to: "23:30", teams: 1, left: 1, minBuddy: 100, keywords: [] },
    { id: "s3", name: "예시 고깃집", cat: "맛집", addr: "예시 주소 3", lat: 37.5391, lng: 127.0752, offer: "2인 세트", price: 50000, days: "1234567", from: "17:00", to: "19:00", teams: 2, left: 0, minBuddy: 500, keywords: ["건대 고기집"] },
    { id: "s4", name: "예시 베이커리", cat: "디저트", addr: "예시 주소 4", lat: 37.5384, lng: 127.0698, offer: "빵과 음료 세트", price: 20000, days: "1234567", from: "10:00", to: "23:30", teams: 3, left: 3, minBuddy: 100, keywords: [] },
    { id: "s5", name: "예시 라멘", cat: "맛집", addr: "예시 주소 5", lat: 37.5441, lng: 127.0668, offer: "라멘 2그릇과 사이드", price: 24000, days: "1234567", from: "14:00", to: "16:00", teams: 2, left: 0, minBuddy: 300, keywords: [] },
    { id: "s6", name: "예시 브런치", cat: "카페", addr: "예시 주소 6", lat: 37.5369, lng: 127.0733, offer: "2인 브런치 세트", price: 40000, days: "1234567", from: "09:00", to: "23:30", teams: 2, left: 2, minBuddy: 300, keywords: [] }
  ];
  function hmToMin(t) { return +String(t).slice(0, 2) * 60 + +String(t).slice(3); }
  function minToHm(m) { return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  // 예시 가게의 오늘 시간 칸 (서버 campSlots 와 같은 규칙: 30분 단위, 방문 30분 전까지)
  function sampleSlots(s, nowMin) {
    var out = [];
    for (var t = hmToMin(s.from); t < hmToMin(s.to); t += 30) out.push({ t: minToHm(t), ok: s.left > 0 && t >= nowMin + 30 });
    return out;
  }
  function sampleStore(id, date) {
    var s = SAMPLE.filter(function (x) { return x.id === id; })[0];
    if (!s) return { ok: false, status: "gone", error: "지금은 받지 않는 가게예요." };
    var d = date || new Date(), slots = sampleSlots(s, d.getHours() * 60 + d.getMinutes());
    var now = slots.some(function (x) { return x.ok; });
    return { ok: true, sample: true, store: s, open: true, left: s.left, slots: slots, now: now, next: now ? "" : "내일 " + +s.from.slice(0, 2) + "시", me: { login: false } };
  }
  function samplePins(date) {
    return SAMPLE.map(function (s) { return { id: s.id, lat: s.lat, lng: s.lng, price: s.price, now: sampleStore(s.id, date).now, cat: s.cat, name: s.name }; });
  }

  var C = { CAMP: CAMP, isLive: isLive, readSwitch: readSwitch, won: won, pinLabel: pinLabel, esc: esc, dayText: dayText, hourText: hourText, toPins: toPins, inView: inView, cluster: cluster, plan: plan, listIn: listIn, kstDay: kstDay, mdText: mdText, api: api, post: post, SAMPLE: SAMPLE, sampleStore: sampleStore, samplePins: samplePins, sampleSlots: sampleSlots };
  if (typeof module !== "undefined" && module.exports) module.exports = C; else root.Camp = C;
})(typeof window !== "undefined" ? window : globalThis);
