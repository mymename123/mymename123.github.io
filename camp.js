// 협찬 지도 화면 (camp.html): 지도 핀 → 가게 카드 → 오늘 방문 시간 잡기 → 확정 화면, 내 방문·리뷰 확인
// 부드럽게 움직이게 하는 규칙:
//  1) 핀 목록은 한 번만 받아 기억해 둠 (지도를 움직여도 서버에 다시 묻지 않음)
//  2) 지도가 멈췄을 때만 다시 그림 (움직이는 동안에는 아무것도 계산하지 않음)
//  3) 화면에 보이는 핀만 그리고, 멀리서 볼 때는 겹치는 핀을 묶음
//  4) 이미 그려진 핀은 그대로 두고 달라진 것만 넣고 뺌
//  5) 가게 상세는 핀을 눌렀을 때만 받음
(function () {
  "use strict";
  var C = window.Camp, CAMP = C.CAMP, esc = C.esc;
  C.readSwitch(location.search);
  var live = C.isLive();
  var $ = function (id) { return document.getElementById(id); };
  var S = { pins: [], at: 0, onlyNow: true, sel: "", view: "list", detail: null, slot: "", busy: false, demo: null, seq: 0 };
  var X = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  Array.prototype.forEach.call(document.querySelectorAll("[data-camp-name]"), function (el) { el.textContent = CAMP.name; });
  document.title = CAMP.name + " | 오늘 갈 수 있는 협찬";
  if (!live) { $("pv").classList.add("on"); $("app").classList.add("pv"); }

  // ---- 지도 (다른 지도로 바꿀 때는 이 묶음만 다시 만들면 됨) ----
  var M = (function () {
    var map = null, marks = {}, meMark = null, pick = null;
    function icon(it) {
      var html = it.kind === "pin"
        ? '<button type="button" class="cp-pin' + (it.sel ? " sel" : it.now ? "" : " off") + '" aria-label="' + esc((it.name || "가게") + " " + C.won(it.price) + (it.now ? " 지금 가능" : " 오늘 마감")) + '">' + esc(it.label) + "</button>"
        : '<button type="button" class="cp-grp' + (it.now ? "" : " off") + '" aria-label="' + it.n + '곳 묶음, 눌러서 확대">' + it.n + "</button>";
      return window.L.divIcon({ className: "cp-ic", html: html, iconSize: [0, 0] });
    }
    var sig = function (it) { return it.kind + "|" + (it.label || it.n) + "|" + (it.now ? 1 : 0) + "|" + (it.sel ? 1 : 0); };
    return {
      ok: function () { return !!map; },
      init: function (el, center, zoom, onMoved, onPick) {
        var L = window.L;
        if (!L) return false;
        pick = onPick;
        map = L.map(el, { center: center, zoom: zoom, minZoom: 7, maxZoom: 19, zoomControl: false, maxBounds: [[32.5, 123.5], [39.5, 132.5]], maxBoundsViscosity: 0.8 });
        L.control.zoom({ position: "topright", zoomInTitle: "확대", zoomOutTitle: "축소" }).addTo(map);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
        map.on("moveend", onMoved);
        return true;
      },
      view: function () {
        var b = map.getBounds(), z = map.getZoom();
        return { zoom: z, bounds: { north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() }, project: function (p) { return map.project([p.lat, p.lng], z); } };
      },
      // items: Camp.plan 이 준 목록. 이미 있는 핀은 그대로 두고, 달라진 것만 바꿈
      draw: function (items) {
        var L = window.L, keep = {};
        items.forEach(function (it) {
          keep[it.key] = 1;
          var m = marks[it.key], s = sig(it);
          if (!m) {
            m = marks[it.key] = L.marker([it.lat, it.lng], { icon: icon(it), keyboard: false, zIndexOffset: it.sel ? 1000 : 0 }).addTo(map);
            m.on("click", function () { pick(m.cpItem); });
          } else if (m.cpSig !== s) { m.setIcon(icon(it)); m.setZIndexOffset(it.sel ? 1000 : 0); }
          m.cpSig = s; m.cpItem = it;
        });
        Object.keys(marks).forEach(function (k) { if (!keep[k]) { map.removeLayer(marks[k]); delete marks[k]; } });
      },
      go: function (lat, lng, zoom) { map.setView([lat, lng], zoom || Math.max(map.getZoom(), 16), { animate: true }); },
      zoomTo: function (lat, lng) { map.setView([lat, lng], Math.min(19, map.getZoom() + 2), { animate: true }); },
      me: function (lat, lng) {
        if (meMark) meMark.setLatLng([lat, lng]);
        else meMark = window.L.marker([lat, lng], { icon: window.L.divIcon({ className: "cp-ic", html: '<div class="cp-me"></div>', iconSize: [0, 0] }), interactive: false, keyboard: false }).addTo(map);
      },
      // 옆 칸 크기가 바뀐 뒤: 지도 크기를 다시 재고, 고른 핀이 가려졌으면 보이는 곳으로 옮김
      resize: function (lat, lng) {
        if (!map) return;
        map.invalidateSize({ pan: false });
        if (lat == null) return;
        var pt = map.latLngToContainerPoint([lat, lng]), sz = map.getSize();
        if (pt.x < 40 || pt.y < 50 || pt.x > sz.x - 40 || pt.y > sz.y - 40) map.panTo([lat, lng], { animate: true });
      },
      count: function () { return Object.keys(marks).length; }
    };
  })();

  // ---- 그리기 ----
  function redraw() {
    if (!M.ok()) return;
    var v = M.view();
    M.draw(C.plan(S.pins, { onlyNow: S.onlyNow, bounds: v.bounds, zoom: v.zoom, project: v.project, selected: S.sel }));
    var seen = C.listIn(S.pins, { onlyNow: S.onlyNow, bounds: v.bounds });
    $("count").textContent = (S.onlyNow ? "지금 " : "") + seen.length + "곳";
    if (S.view === "list") paintList(seen);
  }
  function setBody(html, mini) {
    var b = $("body");
    b.innerHTML = html;
    b.scrollTop = 0;
    $("side").classList.toggle("mini", !!mini);
    requestAnimationFrame(function () {
      var p = S.sel && S.view !== "list" ? S.pins.filter(function (x) { return x.id === S.sel; })[0] : null;
      if (p) M.resize(p.lat, p.lng); else M.resize();
    });
  }
  function note(msg, err) { return msg ? '<div class="cp-note' + (err ? " err" : "") + '" role="' + (err ? "alert" : "status") + '">' + esc(msg) + "</div>" : ""; }
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 2600);
  }

  // 목록 (아무것도 고르지 않았을 때)
  var listSig = "";
  function row(p) {
    return '<button type="button" class="cp-li" data-id="' + esc(p.id) + '"><span class="n">' + esc(p.name || "가게") + '</span><span class="c">' + esc(p.cat) + '</span><b>' + esc(C.pinLabel(p.price)) + '원</b><span class="cp-badge' + (p.now ? "" : " off") + '">' + (p.now ? "지금 가능" : "오늘 마감") + "</span></button>";
  }
  // 같은 자리(같은 건물)에 겹친 가게들: 묶음을 누르면 목록으로 보여 줌
  function paintGroup(ids) {
    var list = S.pins.filter(function (p) { return ids.indexOf(p.id) >= 0; }).sort(function (a, b) { return (b.now - a.now) || (b.price - a.price); });
    S.view = "group"; S.sel = ""; S.seq++;
    setUrl("");
    $("body").setAttribute("data-v", "group");
    setBody('<div class="cp-head2"><h2 class="cp-title">이 자리 ' + list.length + '곳</h2><button type="button" class="cp-x" id="stClose" aria-label="닫기">' + X + '</button></div><div class="cp-list">' + list.map(row).join("") + "</div>", false);
    redraw();
  }
  function paintList(seen) {
    var s = seen.map(function (p) { return p.id + (p.now ? 1 : 0); }).join(",") + "|" + S.onlyNow;
    if (s === listSig && $("body").getAttribute("data-v") === "list") return; // 같은 내용이면 다시 그리지 않음
    listSig = s;
    var rows = seen.slice(0, 40).map(row).join("");
    var empty = S.pins.length ? (S.onlyNow ? "지금 갈 수 있는 곳이 없어요" : "이 근처엔 아직 없어요") : (S.at ? "아직 등록된 가게가 없어요" : "불러오는 중");
    $("body").setAttribute("data-v", "list");
    setBody((rows ? '<div class="cp-list">' + rows + "</div>" : '<div class="cp-empty">' + empty + "</div>") +
      '<button type="button" class="cp-btn sm" id="sugOpen">가게 추천</button>', true);
  }

  // 가게 카드
  function stateBox(d) {
    var me = d.me || {}, st = d.store;
    if (d.sample) return "";
    if (!me.login) return '<a class="cp-btn pri" href="login.html?r=' + encodeURIComponent("/camp.html?s=" + st.id) + '">로그인하고 방문 잡기</a>';
    if (me.bookedHere) return note("오늘 이 가게 확정됨") + '<a class="cp-btn dark" href="#mine">내 방문 보기</a>';
    if (me.why === "need_blog") return note("내 블로그 확인 필요") + '<a class="cp-btn pri" href="me.html">내 블로그 확인</a>';
    if (me.why === "strikes") return note("노쇼 " + me.strikes + "회 · 방문 잡기 정지", true);
    if (me.why === "booked_today") return note("오늘은 이미 한 곳 확정") + '<a class="cp-btn dark" href="#mine">내 방문 보기</a>';
    if (me.why === "buddy") return note("이웃 " + Number(st.minBuddy).toLocaleString("ko-KR") + "명부터 · 내 이웃 " + (me.buddy == null ? "확인 전" : Number(me.buddy).toLocaleString("ko-KR") + "명"));
    return "";
  }
  function paintStore(d, msg) {
    var st = d.store, can = d.sample || (d.me && d.me.ok);
    var badge = d.now ? "지금 방문 가능 · " + d.left + "팀 남음" : "오늘 마감" + (d.next ? " · " + d.next : "");
    // 지나간 시간·마감된 시간은 아예 안 보임
    var free = (d.slots || []).filter(function (s) { return s.ok; });
    var slots = free.length ? '<div class="cp-slots" role="group" aria-label="오늘 방문 시간">' + free.map(function (s) {
      return '<button type="button" class="cp-slot" data-t="' + s.t + '" aria-pressed="' + (S.slot === s.t) + '">' + s.t + "</button>";
    }).join("") + "</div>" : "";
    var kw = st.keywords && st.keywords.length ? '<div class="cp-kv"><span>필수 키워드</span><b>' + esc(st.keywords.join(", ")) + "</b></div>" : "";
    $("body").setAttribute("data-v", "store");
    setBody(
      '<div class="cp-head2"><div><h2 class="cp-title" id="stTitle" tabindex="-1">' + esc(st.name) + '</h2><div class="cp-meta">' + esc(st.cat + " · " + st.addr) + '</div></div><button type="button" class="cp-x" id="stClose" aria-label="닫기">' + X + "</button></div>" +
      '<div><span class="cp-badge' + (d.now ? "" : " off") + '">' + esc(badge) + "</span></div>" +
      '<div class="cp-facts"><div class="cp-fact"><span>제공</span><b>' + esc(C.won(st.price)) + '</b></div><div class="cp-fact"><span>당일 방문</span><b>' + esc(C.dayText(st.days) + " " + C.hourText(st.from, st.to)) + '</b></div><div class="cp-fact"><span>기준</span><b>' + (st.minBuddy ? "이웃 " + Number(st.minBuddy).toLocaleString("ko-KR") + "명+" : "누구나") + "</b></div></div>" +
      '<div class="cp-offer">' + esc(st.offer) + "</div>" + kw + slots + note(msg, true) + stateBox(d) +
      (can && d.now ? '<button type="button" class="cp-btn pri" id="book"' + (S.slot ? "" : " disabled") + ">" + (S.slot ? esc(S.slot) + " 방문 확정" : "시간 고르기") + "</button>" : "") +
      '<div class="cp-row">' + (st.place ? '<a class="cp-btn sm" href="' + esc(st.place) + '" target="_blank" rel="noopener">네이버 지도</a>' : "") + '<button type="button" class="cp-btn sm" id="share">링크 복사</button></div>', false);
  }
  function select(id, move) {
    var p = S.pins.filter(function (x) { return x.id === id; })[0];
    S.sel = id; S.view = "store"; S.slot = ""; S.detail = null;
    setUrl(id); navOn(false);
    if (p && move && M.ok()) M.go(p.lat, p.lng);
    $("body").setAttribute("data-v", "store");
    setBody('<div class="cp-empty">불러오는 중</div>', false);
    redraw();
    var my = ++S.seq;
    (live ? C.api("/camp/store?id=" + encodeURIComponent(id)) : Promise.resolve(C.sampleStore(id))).then(function (d) {
      if (my !== S.seq || S.sel !== id) return; // 그사이 다른 가게를 누름
      if (!d || !d.ok) { setBody('<div class="cp-head2"><div class="cp-empty">' + esc((d && d.error) || "가게를 불러오지 못했어요.") + '</div><button type="button" class="cp-x" id="stClose" aria-label="닫기">' + X + "</button></div>", false); return; }
      S.detail = d;
      if (!p && M.ok() && d.store.lat != null) M.go(d.store.lat, d.store.lng);
      paintStore(d);
      var t = $("stTitle"); if (t) t.focus({ preventScroll: true });
    });
  }
  function closeStore() {
    if (S.view === "mine") { location.hash = "#map"; return; }
    S.sel = ""; S.view = "list"; S.detail = null; S.slot = ""; S.seq++;
    setUrl("");
    listSig = "";
    redraw();
  }
  function setUrl(id) {
    try { history.replaceState(null, "", location.pathname + (id ? "?s=" + encodeURIComponent(id) : "") + (S.view === "mine" ? "#mine" : "")); } catch (e) {}
  }

  // 확정 화면
  function paintDone(b, sample) {
    var st = b.store || {};
    S.view = "done";
    $("body").setAttribute("data-v", "done");
    setBody(
      '<div class="cp-done"><span class="k">방문 확정' + (sample ? " · 예시" : "") + '</span><span class="n">' + esc(st.name || "") + '</span><span class="t">오늘 ' + esc(b.slot) + '</span>' +
      '<div class="cp-code"><span>확인 번호</span><b>' + esc(b.code) + '</b></div><span class="h">가게에서 이 화면 보여주기</span></div>' +
      '<div class="cp-kv"><span>제공</span><b>' + esc(st.offer || "") + "</b></div>" +
      '<div class="cp-kv"><span>주소</span><b>' + esc(st.addr || "") + "</b></div>" +
      '<div class="cp-kv"><span>리뷰 마감</span><b>' + esc(C.mdText(C.kstDay(b.due))) + "</b></div>" +
      '<div class="cp-row">' + (st.place ? '<a class="cp-btn sm" href="' + esc(st.place) + '" target="_blank" rel="noopener">네이버 지도</a>' : "") + '<a class="cp-btn sm dark" href="#mine">내 방문</a></div>', false);
  }
  function book() {
    var d = S.detail;
    if (!d || !S.slot || S.busy) return;
    if (d.sample) {
      S.demo = { id: "demo", day: C.kstDay(), slot: S.slot, code: "4827", status: "booked", due: Date.now() + 7 * 86400000, reviewUrl: "", check: null, sample: true, store: d.store };
      paintDone(S.demo, true);
      return;
    }
    S.busy = true;
    var btn = $("book"); if (btn) { btn.disabled = true; btn.textContent = "확정하는 중"; }
    C.post("/camp/book", { id: d.store.id, slot: S.slot }).then(function (j) {
      S.busy = false;
      if (j && j.ok) { paintDone(j.booking, false); loadPins(true); return; }
      var msg = (j && j.error) || "잡지 못했어요. 다시 해 주세요.";
      S.slot = "";
      C.api("/camp/store?id=" + encodeURIComponent(d.store.id)).then(function (n) {
        if (S.sel !== d.store.id) return;
        if (n && n.ok) { S.detail = n; paintStore(n, msg); } else paintStore(d, msg);
      });
    });
  }

  // 내 방문
  var ST = { booked: "확정", visited: "방문 완료", reviewed: "리뷰 확인됨", noshow: "노쇼", cancelled: "취소" };
  function checks(c) {
    if (!c) return "";
    var out = ['<span class="cp-ck' + (c.ad ? "" : " no") + '">' + (c.ad ? "광고 표시 확인" : c.adLate ? "광고 표시가 글 끝에만 있음" : "광고 표시 없음") + "</span>"];
    (c.keywords || []).forEach(function (k) { out.push('<span class="cp-ck' + (k.ok ? "" : " no") + '">' + esc(k.k) + (k.ok ? "" : " 없음") + "</span>"); });
    out.push('<span class="cp-ck">사진 ' + (c.photos || 0) + "장</span>");
    return '<div class="cp-checks">' + out.join("") + "</div>";
  }
  function mineItem(b) {
    var st = b.store || {}, today = b.day === C.kstDay(), open = b.status === "booked" || b.status === "visited" || b.status === "reviewed";
    return '<article class="cp-item" data-b="' + esc(b.id) + '"><div class="cp-head2"><h3>' + esc(st.name || "가게") + '</h3><span class="cp-st' + (b.status === "noshow" ? " rejected" : b.status === "cancelled" ? "" : " live") + '">' + (ST[b.status] || "") + "</span></div>" +
      '<div class="cp-kv"><span>방문</span><b>' + esc((today ? "오늘" : C.mdText(b.day)) + " " + b.slot) + "</b></div>" +
      (b.status === "booked" && today ? '<div class="cp-kv"><span>확인 번호</span><b class="cp-codes">' + esc(b.code) + "</b></div>" : "") +
      (open ? '<div class="cp-kv"><span>리뷰 마감</span><b>' + esc(C.mdText(C.kstDay(b.due))) + "</b></div>" : "") +
      (b.reviewUrl ? '<a class="cp-meta" href="' + esc(b.reviewUrl) + '" target="_blank" rel="noopener">' + esc(b.reviewUrl.replace("https://", "")) + "</a>" : "") + checks(b.check) +
      (open ? '<div class="cp-row"><input class="cp-in" type="url" inputmode="url" placeholder="리뷰 글 주소" aria-label="리뷰 글 주소" value=""><button type="button" class="cp-btn sm dark" data-act="review" style="flex:none">리뷰 확인</button></div>' : "") +
      '<div class="cp-msg"></div>' +
      (b.status === "booked" && today ? '<button type="button" class="cp-btn sm" data-act="cancel">방문 취소</button>' : "") + "</article>";
  }
  function paintMine(list, msg) {
    $("body").setAttribute("data-v", "mine");
    setBody('<div class="cp-head2"><h2 class="cp-title">내 방문</h2><button type="button" class="cp-x" id="stClose" aria-label="닫기">' + X + "</button></div>" + (msg || "") +
      (list && list.length ? list.map(mineItem).join("") : msg ? "" : '<div class="cp-empty">아직 없어요</div>'), false);
  }
  function openMine() {
    S.view = "mine"; S.seq++;
    if (!live) { paintMine(S.demo ? [S.demo] : []); return; }
    if (!window.BLAuth || !window.BLAuth.token()) { paintMine(null, '<a class="cp-btn pri" href="login.html?r=' + encodeURIComponent("/camp.html") + '">로그인</a>'); return; }
    paintMine(null, '<div class="cp-empty">불러오는 중</div>');
    var my = S.seq;
    C.api("/camp/mine").then(function (j) {
      if (my !== S.seq) return;
      if (j && j.ok) paintMine(j.list);
      else if (j && j.login === false) paintMine(null, '<a class="cp-btn pri" href="login.html?r=' + encodeURIComponent("/camp.html") + '">로그인</a>');
      else paintMine(null, note((j && j.error) || "불러오지 못했어요.", true));
    });
  }
  function mineAct(card, act) {
    var id = card.getAttribute("data-b"), box = card.querySelector(".cp-msg");
    var say = function (m, err) { box.innerHTML = note(m, err); };
    if (id === "demo") { if (act === "cancel") { S.demo = null; openMine(); } else say("미리보기에서는 확인하지 않아요"); return; }
    if (S.busy) return;
    if (act === "cancel") {
      S.busy = true;
      C.post("/camp/cancel", { id: id }).then(function (j) { S.busy = false; if (j && j.ok) { loadPins(true); openMine(); } else say((j && j.error) || "취소하지 못했어요.", true); });
    } else if (act === "review") {
      var url = card.querySelector(".cp-in").value.trim();
      if (!url) { say("리뷰 글 주소를 넣어 주세요.", true); return; }
      S.busy = true; say("글 읽는 중");
      C.post("/camp/review", { id: id, url: url }).then(function (j) { S.busy = false; if (j && j.ok) openMine(); else say((j && j.error) || "확인하지 못했어요.", true); });
    }
  }

  // 가게 추천
  function paintSuggest(msg, err) {
    S.view = "suggest";
    $("body").setAttribute("data-v", "suggest");
    setBody('<div class="cp-head2"><h2 class="cp-title">가게 추천</h2><button type="button" class="cp-x" id="stClose" aria-label="닫기">' + X + "</button></div>" +
      '<form id="sugForm" class="cp-f" style="gap:12px"><input class="cp-in" id="sugName" maxlength="40" placeholder="가게 이름" aria-label="가게 이름" required><input class="cp-in" id="sugPlace" type="url" inputmode="url" maxlength="300" placeholder="네이버 지도 주소 (선택)" aria-label="네이버 지도 주소"><button class="cp-btn pri" type="submit">보내기</button></form>' + note(msg, err), false);
    var n = $("sugName"); if (n && !msg) n.focus({ preventScroll: true });
  }
  function sendSuggest() {
    var name = $("sugName").value.trim(), place = $("sugPlace").value.trim();
    if (name.length < 2) { paintSuggest("가게 이름을 넣어 주세요.", true); return; }
    if (!live) { paintSuggest("미리보기에서는 보내지 않아요"); return; }
    if (!window.BLAuth || !window.BLAuth.token()) { location.href = "login.html?r=" + encodeURIComponent("/camp.html"); return; }
    C.post("/camp/suggest", { name: name, place: place }).then(function (j) { paintSuggest(j && j.ok ? "보냈어요" : (j && j.error) || "보내지 못했어요.", !(j && j.ok)); });
  }

  // ---- 핀 받기 (한 번만. 탭을 다시 볼 때 1분이 지났으면 새로) ----
  function loadPins(force) {
    if (!live) { S.pins = C.samplePins(); S.at = Date.now(); redraw(); return Promise.resolve(); }
    if (!force && S.at && Date.now() - S.at < 60000) return Promise.resolve();
    return C.api("/camp/list" + (force ? "?t=" + Date.now() : "")).then(function (j) {
      if (j && j.ok) { S.pins = C.toPins(j.pins); S.at = Date.now(); listSig = ""; redraw(); }
      else if (!S.at) { $("body").setAttribute("data-v", "err"); setBody(note((j && j.error) || "불러오지 못했어요.", true) + '<button type="button" class="cp-btn sm" id="retry">다시 시도</button>', true); }
    });
  }

  // ---- 누르기 ----
  $("body").addEventListener("click", function (e) {
    var t = e.target.closest("button, a");
    if (!t) return;
    if (t.id === "stClose") closeStore();
    else if (t.id === "book") book();
    else if (t.id === "retry") loadPins(true);
    else if (t.id === "sugOpen") paintSuggest();
    else if (t.id === "share") {
      var link = location.origin + location.pathname + "?s=" + encodeURIComponent(S.sel);
      var done = function () { t.textContent = "복사했어요"; setTimeout(function () { t.textContent = "링크 복사"; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { toast(link); }); else toast(link);
    }
    else if (t.classList.contains("cp-li")) select(t.getAttribute("data-id"), true);
    else if (t.classList.contains("cp-slot")) {
      S.slot = t.getAttribute("data-t");
      Array.prototype.forEach.call($("body").querySelectorAll(".cp-slot"), function (b) { b.setAttribute("aria-pressed", String(b === t)); });
      var b = $("book"); if (b) { b.disabled = false; b.textContent = S.slot + " 방문 확정"; }
    }
    else if (t.getAttribute("data-act")) mineAct(t.closest(".cp-item"), t.getAttribute("data-act"));
  });
  $("body").addEventListener("submit", function (e) { if (e.target.id === "sugForm") { e.preventDefault(); sendSuggest(); } });
  function setFilter(now) {
    S.onlyNow = now;
    $("fNow").setAttribute("aria-pressed", String(now)); $("fAll").setAttribute("aria-pressed", String(!now));
    listSig = "";
    redraw();
  }
  $("fNow").addEventListener("click", function () { setFilter(true); });
  $("fAll").addEventListener("click", function () { setFilter(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && S.view !== "list") closeStore(); });
  $("locate").addEventListener("click", function () {
    if (!navigator.geolocation || !M.ok()) { toast("이 기기에서는 위치를 쓸 수 없어요"); return; }
    navigator.geolocation.getCurrentPosition(function (p) { M.me(p.coords.latitude, p.coords.longitude); M.go(p.coords.latitude, p.coords.longitude, 16); },
      function () { toast("위치 권한을 허용해 주세요"); }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
  });
  function navOn(mine) { $("navMine").classList.toggle("on", mine); $("navMap").classList.toggle("on", !mine); }
  function route() {
    var mine = location.hash === "#mine";
    navOn(mine);
    if (mine) openMine();
    else if (S.view === "mine" || S.view === "done") { S.view = "list"; if (S.sel) select(S.sel, false); else { listSig = ""; redraw(); } }
  }
  window.addEventListener("hashchange", route);
  document.addEventListener("visibilitychange", function () { if (!document.hidden && live) loadPins(false); });

  // ---- 시작 ----
  var first = (/[?&]s=([A-Za-z0-9_-]{1,40})/.exec(location.search) || [])[1] || "";
  if (!M.init("map", CAMP.center, CAMP.zoom, redraw, function (it) {
    if (it.kind !== "group") select(it.id, false);
    else if (M.view().zoom >= CAMP.listZoom) paintGroup(it.ids);
    else M.zoomTo(it.lat, it.lng);
  })) {
    $("map").innerHTML = '<div class="cp-empty">지도를 불러오지 못했어요</div>';
  }
  loadPins(false).then(function () {
    if (location.hash === "#mine") route();
    else if (first) select(first, true);
  });
})();
