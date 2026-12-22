// 협찬 지도 사장님 화면 (camp-owner.html): 입점 신청, 내 가게(오늘 방문 확인 번호·방문 확인·노쇼·리뷰 확인 결과)
(function () {
  "use strict";
  var C = window.Camp, CAMP = C.CAMP, esc = C.esc;
  C.readSwitch(location.search);
  var live = C.isLive();
  var $ = function (id) { return document.getElementById(id); };
  var DK = "camp-apply"; // 쓰던 신청서 (로그인하고 돌아와도 남게, 이 탭에만 둠)
  var busy = false;

  Array.prototype.forEach.call(document.querySelectorAll("[data-camp-name]"), function (el) { el.textContent = CAMP.name; });
  document.title = CAMP.name + " 사장님 | 가게 입점 신청";
  if (!live) $("pv").classList.add("on");
  function note(msg, err) { return msg ? '<div class="cp-note' + (err ? " err" : "") + '" role="' + (err ? "alert" : "status") + '">' + esc(msg) + "</div>" : ""; }
  function loggedIn() { return !!(window.BLAuth && window.BLAuth.token()); }

  // ---- 신청서 ----
  var DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  $("fDays").innerHTML = DAYS.map(function (d, i) { return '<button type="button" class="cp-day" data-d="' + (i + 1) + '" aria-pressed="true" aria-label="' + d + '요일">' + d + "</button>"; }).join("");
  function hm(m) { return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  function times(from, to, pick) { var o = ""; for (var t = from; t <= to; t += 30) o += '<option' + (hm(t) === pick ? " selected" : "") + ">" + hm(t) + "</option>"; return o; }
  $("fFrom").innerHTML = times(360, 1380, "14:00");
  $("fTo").innerHTML = times(420, 1440, "17:00");
  $("fTeams").innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return '<option value="' + n + '"' + (n === 2 ? " selected" : "") + ">" + n + "팀</option>"; }).join("");
  function days() { return Array.prototype.filter.call($("fDays").children, function (b) { return b.getAttribute("aria-pressed") === "true"; }).map(function (b) { return b.getAttribute("data-d"); }).join(""); }
  function read() {
    var f = $("form");
    return { name: f.name.value.trim(), cat: f.cat.value, place: f.place.value.trim(), addr: f.addr.value.trim(), offer: f.offer.value.trim(), price: f.price.value.replace(/[^\d]/g, ""), days: days(), from: f.from.value, to: f.to.value, teams: +f.teams.value, minBuddy: +f.minBuddy.value, keywords: f.keywords.value.trim(), phone: f.phone.value.trim() };
  }
  function keep() { try { sessionStorage.setItem(DK, JSON.stringify(read())); } catch (e) {} }
  function restore() {
    var v = null;
    try { v = JSON.parse(sessionStorage.getItem(DK) || "null"); } catch (e) {}
    if (!v) return;
    var f = $("form");
    ["name", "cat", "place", "addr", "offer", "price", "from", "to", "keywords", "phone"].forEach(function (k) { if (v[k] != null && f[k]) f[k].value = v[k]; });
    if (v.teams) f.teams.value = String(v.teams);
    if (v.minBuddy != null) f.minBuddy.value = String(v.minBuddy);
    if (typeof v.days === "string") Array.prototype.forEach.call($("fDays").children, function (b) { b.setAttribute("aria-pressed", String(v.days.indexOf(b.getAttribute("data-d")) >= 0)); });
  }
  // 서버(campClean)와 같은 규칙으로 먼저 확인
  function check(v) {
    if (v.name.length < 2) return ["fName", "가게 이름을 넣어 주세요."];
    if (!/^https:\/\/(naver\.me|map\.naver\.com|m\.place\.naver\.com|place\.naver\.com|m\.map\.naver\.com)\//.test(v.place)) return ["fPlace", "네이버 지도 주소를 넣어 주세요. (naver.me 또는 map.naver.com 주소)"];
    if (v.addr.length < 5) return ["fAddr", "가게 주소를 넣어 주세요."];
    if (v.offer.length < 2) return ["fOffer", "제공 내역을 넣어 주세요."];
    if (!(+v.price >= 5000 && +v.price <= 500000)) return ["fPrice", "제공 금액은 5,000원부터 500,000원까지 넣을 수 있어요."];
    if (!v.days) return ["", "당일 방문을 받을 요일을 하나 이상 골라 주세요."];
    if (v.to <= v.from || (+v.to.slice(0, 2) * 60 + +v.to.slice(3)) - (+v.from.slice(0, 2) * 60 + +v.from.slice(3)) < 60) return ["fTo", "방문 시간대는 1시간 이상 잡아 주세요."];
    return null;
  }
  $("fDays").addEventListener("click", function (e) {
    var b = e.target.closest(".cp-day");
    if (!b) return;
    b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
    keep();
  });
  $("form").addEventListener("input", function () { keep(); $("formMsg").innerHTML = ""; });
  $("form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    var v = read(), bad = check(v), msg = $("formMsg");
    if (bad) { msg.innerHTML = note(bad[1], true); if (bad[0]) $(bad[0]).focus(); return; }
    if (!live) { msg.innerHTML = note("미리보기에서는 보내지 않아요"); return; }
    if (!loggedIn()) { keep(); location.href = "login.html?r=" + encodeURIComponent("/camp-owner.html"); return; }
    busy = true; $("send").disabled = true; $("send").textContent = "보내는 중";
    C.post("/camp/apply", v).then(function (j) {
      busy = false; $("send").disabled = false; $("send").textContent = "신청 보내기";
      if (j && j.ok) {
        try { sessionStorage.removeItem(DK); } catch (e2) {}
        $("form").reset(); Array.prototype.forEach.call($("fDays").children, function (b) { b.setAttribute("aria-pressed", "true"); });
        msg.innerHTML = note("신청 완료 · 확인 뒤 지도에 공개");
        loadMine(true);
      } else if (j && j.login === false) { keep(); location.href = "login.html?r=" + encodeURIComponent("/camp-owner.html"); }
      else msg.innerHTML = note((j && j.error) || "보내지 못했어요.", true);
    });
  });
  restore();
  if (live && !loggedIn()) $("send").textContent = "로그인하고 신청";

  // ---- 내 가게 ----
  var ST = { pending: "확인 중", live: "공개 중", paused: "쉬는 중", rejected: "반려" };
  var BT = { booked: "확정", visited: "방문 완료", reviewed: "리뷰 확인됨", noshow: "노쇼" };
  function checks(c) {
    if (!c) return "";
    var out = ['<span class="cp-ck' + (c.ad ? "" : " no") + '">' + (c.ad ? "광고 표시 확인" : c.adLate ? "광고 표시가 글 끝에만 있음" : "광고 표시 없음") + "</span>"];
    (c.keywords || []).forEach(function (k) { out.push('<span class="cp-ck' + (k.ok ? "" : " no") + '">' + esc(k.k) + (k.ok ? "" : " 없음") + "</span>"); });
    out.push('<span class="cp-ck">사진 ' + (c.photos || 0) + "장</span>");
    return '<div class="cp-checks" style="flex-basis:100%">' + out.join("") + "</div>";
  }
  function visit(b, today) {
    var isToday = b.day === today, who = b.nick ? b.nick + " (" + b.blog + ")" : b.blog;
    return '<div class="cp-visit" data-b="' + esc(b.id) + '">' + (isToday && b.status === "booked" ? '<span class="c" aria-label="확인 번호">' + esc(b.code) + "</span>" : "") +
      '<div class="w"><b>' + esc((isToday ? "오늘" : C.mdText(b.day)) + " " + b.slot) + '</b> <span class="cp-st' + (b.status === "noshow" ? " rejected" : " live") + '">' + (BT[b.status] || "") + '</span><div class="cp-meta"><a href="https://blog.naver.com/' + esc(b.blog) + '" target="_blank" rel="noopener">' + esc(who) + "</a></div></div>" +
      (b.status === "booked" ? '<button type="button" class="cp-btn sm dark" data-act="visited">방문 확인</button><button type="button" class="cp-btn sm" data-act="noshow">노쇼</button>' : "") +
      (b.status === "noshow" ? '<button type="button" class="cp-btn sm" data-act="visited">방문으로 고침</button>' : "") +
      (b.reviewUrl ? '<a class="cp-btn sm" href="' + esc(b.reviewUrl) + '" target="_blank" rel="noopener">리뷰 보기</a>' : "") + checks(b.check) + "</div>";
  }
  function card(s, today) {
    var link = location.origin + location.pathname.replace(/[^/]*$/, "") + "camp.html?s=" + encodeURIComponent(s.id);
    return '<article class="cp-item cp-store" data-id="' + esc(s.id) + '" data-link="' + esc(link) + '">' +
      '<div class="cp-head2"><div><h3>' + esc(s.name) + '</h3><div class="cp-meta">' + esc(s.cat + " · " + s.addr) + '</div></div><span class="cp-st ' + esc(s.status) + '">' + (ST[s.status] || "") + "</span></div>" +
      (s.note ? note(s.note, s.status === "rejected") : "") +
      '<div class="cp-facts"><div class="cp-fact"><span>제공</span><b>' + esc(C.won(s.price)) + '</b></div><div class="cp-fact"><span>당일 방문</span><b>' + esc(C.dayText(s.days) + " " + C.hourText(s.from, s.to)) + '</b></div><div class="cp-fact"><span>하루</span><b>' + s.teams + "팀 · " + (s.minBuddy ? "이웃 " + Number(s.minBuddy).toLocaleString("ko-KR") + "명+" : "누구나") + "</b></div></div>" +
      '<div class="cp-offer">' + esc(s.offer) + "</div>" +
      (s.status === "live" || s.status === "paused" ? '<div class="cp-row">' + (s.status === "live" ? '<button type="button" class="cp-btn sm" data-act="pause">잠시 쉬기</button><a class="cp-btn sm" href="' + esc(link) + '">지도에서 보기</a><button type="button" class="cp-btn sm" data-act="copy">모집 링크 복사</button>' : '<button type="button" class="cp-btn sm dark" data-act="resume">다시 받기</button>') + "</div>" : "") +
      '<div class="cp-msg"></div>' +
      (s.bookings && s.bookings.length ? '<div><div class="cp-meta" style="padding-bottom:8px">최근 30일 방문 ' + s.bookings.length + "건</div>" + s.bookings.map(function (b) { return visit(b, today); }).join("") + "</div>" : (s.status === "live" ? '<div class="cp-meta">아직 방문 없음</div>' : "")) +
      "</article>";
  }
  function paintMine(j) {
    var has = j && j.stores && j.stores.length;
    $("mine").hidden = !has; $("navMine").hidden = !has;
    if (has) $("stores").innerHTML = j.stores.map(function (s) { return card(s, j.today); }).join("");
  }
  var SAMPLE_MINE = function () {
    var today = C.kstDay(), s = C.SAMPLE[0];
    return { ok: true, today: today, stores: [Object.assign({}, s, { name: s.name + " (예시)", status: "live", note: "", bookings: [
      { id: "d1", day: today, slot: "15:00", code: "4827", status: "booked", blog: "myblog123", nick: "예시 블로거", reviewUrl: "", check: null },
      { id: "d2", day: C.kstDay(Date.now() - 2 * 86400000), slot: "18:30", code: "1093", status: "reviewed", blog: "myblog456", nick: "", reviewUrl: "https://blog.naver.com/myblog456/223000000000", check: { ad: true, adLate: false, keywords: [{ k: "건대 파스타", ok: true }], photos: 18 } }
    ] })] };
  };
  function loadMine(scroll) {
    if (!live) { paintMine(SAMPLE_MINE()); return; }
    if (!loggedIn()) return;
    C.api("/camp/owner").then(function (j) {
      if (!j || !j.ok) return;
      paintMine(j);
      if (scroll && j.stores.length) $("mine").scrollIntoView({ block: "start" });
    });
  }
  $("stores").addEventListener("click", function (e) {
    var t = e.target.closest("button[data-act]");
    if (!t || busy) return;
    var act = t.getAttribute("data-act"), store = t.closest(".cp-store"), row = t.closest(".cp-visit"), box = store.querySelector(".cp-msg");
    if (act === "copy") {
      var link = store.getAttribute("data-link");
      var done = function () { t.textContent = "복사했어요"; setTimeout(function () { t.textContent = "모집 링크 복사"; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { box.innerHTML = note(link); }); else box.innerHTML = note(link);
      return;
    }
    if (!live) { box.innerHTML = note("미리보기에서는 바꾸지 않아요"); return; }
    busy = true;
    C.post("/camp/owner", row ? { booking: row.getAttribute("data-b"), act: act } : { id: store.getAttribute("data-id"), act: act }).then(function (j) {
      busy = false;
      if (j && j.ok) loadMine(false); else box.innerHTML = note((j && j.error) || "바꾸지 못했어요.", true);
    });
  });
  loadMine(false);
})();
