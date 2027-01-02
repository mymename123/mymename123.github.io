// 블로사 연말결산: 1년 글 목록 → 숫자 모으기(collect) → 카드 그림(1080x1920). 화면에 보이는 그림 = 저장되는 그림
(function (G) {
  // 그림에 찍히는 주소. 도메인을 사면 여기 한 줄만 바꾸면 됨
  var SITE = "mymename123.github.io";
  var W = 1080, H = 1920, L = 84, R = W - 84;
  var INK = "#0e1a2b", MINT = "#2bd48a", PAPER = "#f4f5ee", ORANGE = "#ff6a3d", LILAC = "#c9bcff", DEEP = "#0a5c40";
  var BIG = '"Black Han Sans","IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  var TXT = '"IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  var WD = ["일", "월", "화", "수", "목", "금", "토"];
  var DAY = 86400000, KST = 9 * 3600000;
  var SPON = /(협찬|체험단|제공\s*받|원고료|서포터즈|광고|소정의|지원받)/;
  var fmt = function (n) { return Number(n || 0).toLocaleString("ko-KR"); };
  var kd = function (ms) { return new Date(ms + KST); };
  var cleanCat = function (c) { return String(c || "").replace(/^[\s:\-_.·|\[]+|[\s:\-_.·|\]]+$/g, "") || "기타"; };
  var hourKo = function (h) { return h === 0 ? "밤 12시" : h < 5 ? "새벽 " + h + "시" : h < 12 ? "오전 " + h + "시" : h === 12 ? "낮 12시" : h < 18 ? "오후 " + (h - 12) + "시" : h < 21 ? "저녁 " + (h - 12) + "시" : "밤 " + (h - 12) + "시"; };
  function top(o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); }
  function maxI(a) { var m = Math.max.apply(null, a); return m > 0 ? a.indexOf(m) : -1; }

  // j = { year, blog:{id,title,nick}, complete, posts:[{no,t,d,x,c,l,m,o}] }  (t 제목, d 시각, x 시각이 정확한지, c 카테고리, l 공감, m 댓글, o 내돈내산, s 본문에 협찬 문구)
  function collect(j) {
    var y = j.year, from = Date.UTC(y, 0, 1) - KST, to = Date.UTC(y + 1, 0, 1) - KST;
    var ps = (j.posts || []).filter(function (p) { return p.d >= from && p.d < to; }).sort(function (a, b) { return a.d - b.d; });
    var s = { year: y, blog: j.blog || {}, complete: j.complete !== false, posts: ps.length, days: {}, months: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], wd: [0, 0, 0, 0, 0, 0, 0], hours: [], likes: 0, comments: 0, own: 0, spon: 0, len: Math.round((to - from) / DAY) };
    for (var i = 0; i < 24; i++) s.hours.push(0);
    var cats = {}, timed = 0;
    ps.forEach(function (p) {
      var d = kd(p.d), k = Math.floor((p.d - from) / DAY);
      s.days[k] = (s.days[k] || 0) + 1; s.months[d.getUTCMonth()]++; s.wd[d.getUTCDay()]++;
      if (p.x) { s.hours[d.getUTCHours()]++; timed++; }
      s.likes += p.l || 0; s.comments += p.m || 0;
      var own = !!p.o || /내돈내산/.test(p.t || "");
      if (own) s.own++; else if (p.s || SPON.test((p.t || "") + " " + (p.c || ""))) s.spon++;
      if (p.c) cats[cleanCat(p.c)] = (cats[cleanCat(p.c)] || 0) + 1;
    });
    s.activeDays = Object.keys(s.days).length;
    s.cats = top(cats);
    s.bestMonth = maxI(s.months); s.bestWd = maxI(s.wd);
    s.bestHour = timed >= Math.max(5, ps.length * 0.5) ? maxI(s.hours) : -1;
    s.timed = timed;
    var run = 0, best = 0;
    for (i = 0; i < s.len; i++) { run = s.days[i] ? run + 1 : 0; if (run > best) best = run; }
    s.streak = best;
    s.best = ps.filter(function (p) { return (p.l || 0) + (p.m || 0) > 0; }).sort(function (a, b) { return (b.l || 0) + (b.m || 0) * 2 - (a.l || 0) - (a.m || 0) * 2; }).slice(0, 3);
    s.type = typeOf(s);
    return s;
  }
  // 기준을 가장 크게 넘긴 것 하나 (넘긴 정도로 비교, 하나도 없으면 기록형)
  function typeOf(s) {
    var n = s.posts || 1, sh = function (a, b) { var t = 0; for (var i = a; i <= b; i++) t += s.hours[i]; return t / (s.timed || 1); };
    var ok = s.timed >= 20, wk = (s.wd[0] + s.wd[6]) / n, act = s.months.filter(Boolean).length;
    var c = [
      [ok ? sh(0, 4) / 0.3 : 0, "새벽 부엉이형", "moon", "남들 잘 때 글이 올라와요"],
      [ok ? sh(5, 9) / 0.4 : 0, "얼리버드형", "sun", "아침부터 글이 올라와요"],
      [s.streak / 14, "불꽃 연속형", "flame", s.streak + "일을 하루도 안 쉬었어요"],
      [n >= 20 && act >= 4 ? Math.max.apply(null, s.months) / n / 0.3 : 0, "몰아치기형", "bolt", (s.bestMonth + 1) + "월에 다 쏟아부었어요"],
      [n >= 20 ? wk / 0.5 : 0, "주말 집중형", "cal", "글 절반이 주말에 나왔어요"],
      [n >= 10 ? s.comments / n / 25 : 0, "수다쟁이형", "chat", "글 하나에 댓글 " + Math.round(s.comments / n) + "개씩"],
      [n >= 10 && s.own / n / 0.3 || 0, "내돈내산형", "bag", "직접 산 것만 " + s.own + "번 썼어요"],
      [s.places ? s.places.count / 60 : 0, "동네 탐험가형", "pin", s.places ? fmt(s.places.count) + "곳을 돌아다녔어요" : ""],
      [act === 12 && n >= 36 ? 1.01 : 0, "꾸준한 거북이형", "pen", "열두 달 다 글을 썼어요"]
    ].sort(function (a, b) { return b[0] - a[0]; })[0];
    if (c[0] < 1) c = [1, "차곡차곡 기록형", "pen", "내 속도로 " + fmt(s.posts) + "개를 남겼어요"];
    return { name: c[1], icon: c[2], why: c[3] };
  }
  // 글 속 지도 결과([{d, p:[{id,name,addr}], pn}]) → 그 해 다녀온 곳. 같은 곳은 여러 글에 넣어도 1곳
  var SIDO = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "경기", "강원", "제주", "충북", "충남", "전북", "전남", "경북", "경남"];
  var LONG = { "충청북": "충북", "충청남": "충남", "전라북": "전북", "전라남": "전남", "경상북": "경북", "경상남": "경남" };
  function placesOf(posts, year, complete) {
    var from = Date.UTC(year, 0, 1) - KST, to = Date.UTC(year + 1, 0, 1) - KST, m = {}, byName = {}, reg = {};
    posts.forEach(function (p) {
      if (!(p.d >= from && p.d < to)) return;
      (p.p || []).concat(p.pn ? [{ name: p.pn }] : []).forEach(function (q) { var k = byName[q.name] || (q.id ? "#" + q.id : "@" + q.name); byName[q.name] = k; if (!m[k] || !m[k].addr) m[k] = { addr: q.addr || "" }; });
    });
    Object.keys(m).forEach(function (k) {
      var w = m[k].addr.trim().split(/\s+/), a = LONG[w[0].slice(0, 3)] || SIDO.filter(function (z) { return w[0].indexOf(z) === 0; })[0];
      if (a) { a = a !== "세종" && /[시군구]$/.test(w[1] || "") ? a + " " + w[1] : a; reg[a] = (reg[a] || 0) + 1; }
    });
    return { count: Object.keys(m).length, complete: complete, regions: top(reg).map(function (g) { return { name: g[0], count: g[1] }; }) };
  }
  var ICON = {
    moon: "M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z", sun: "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5",
    flame: "M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.3 3 2.5 3 0-3-1-5.5 0-8z", bolt: "M13 2 5 13.5h6L10 22l8-11.5h-6L13 2z",
    cal: "M4 6h16v14H4zM4 10.5h16M8 3.5V7M16 3.5V7", chat: "M4 5h16v11H9l-5 4V5z", bag: "M5 8h14l1 12H4L5 8zM8.5 8V6.5a3.5 3.5 0 0 1 7 0V8",
    pin: "M12 21.5S5 15 5 9.8a7 7 0 0 1 14 0C19 15 12 21.5 12 21.5zM12 7.3a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z", pen: "M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"
  };

  // ---- 그리기 도구 ----
  function T(x, s, px, y, size, o) {
    o = o || {}; var f = o.big ? BIG : TXT, w = o.big ? 400 : o.w || 700, m = o.max || R - L;
    do { x.font = w + " " + size + "px " + f; size -= 2; } while (x.measureText(s).width > m && size > (o.min || 24));
    x.fillStyle = o.c || INK; x.textAlign = o.a || "left"; x.textBaseline = "alphabetic";
    if (x.measureText(s).width > m) { while (s.length > 1 && x.measureText(s + "…").width > m) s = s.slice(0, -1); s += "…"; }
    x.fillText(s, px, y); return x.measureText(s).width;
  }
  // 긴 제목: 낱말에서 끊되 낱말이 길면 글자에서 끊음, 넘치면 …
  function wrap(x, s, px, y, size, lh, lines, max, c, w) {
    x.font = (w || 700) + " " + size + "px " + TXT; x.fillStyle = c; x.textAlign = "left"; x.textBaseline = "alphabetic";
    var out = [], cur = "";
    String(s).trim().split(/(\s+)/).forEach(function (k) {
      if (x.measureText(cur + k).width <= max) { cur += k; return; }
      if (cur.trim()) { out.push(cur.trim()); cur = ""; }
      Array.from(k.trim()).forEach(function (ch) { if (x.measureText(cur + ch).width > max) { out.push(cur); cur = ""; } cur += ch; });
    });
    if (cur.trim()) out.push(cur.trim());
    if (out.length > lines) { out = out.slice(0, lines); var t = out[lines - 1]; while (x.measureText(t + "…").width > max) t = t.slice(0, -1); out[lines - 1] = t + "…"; }
    out.forEach(function (t, i) { x.fillText(t, px, y + i * lh); });
    return y + out.length * lh;
  }
  function box(x, a, b, w, h, r, c) { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); }
  function icon(x, k, cx, cy, size, c, lw) { var s = size / 24; x.save(); x.translate(cx - size / 2, cy - size / 2); x.scale(s, s); x.strokeStyle = c; x.lineWidth = lw || 1.6; x.lineCap = x.lineJoin = "round"; x.stroke(new Path2D(ICON[k] || ICON.pen)); x.restore(); }
  function bg(x, c) { x.fillStyle = c; x.fillRect(0, 0, W, x.canvas.height); }
  // 아래 이름표. 인스타 스토리는 위아래가 가려져서 250~1650 사이에만 내용을 둠
  function foot(x, s, c, y) {
    y = y || 1640;
    x.strokeStyle = c; x.lineWidth = 7; x.beginPath(); x.arc(L + 15, y - 11, 13, 0, 7); x.stroke();
    T(x, "블로사", L + 42, y, 32, { c: c });
    T(x, SITE, R, y, 28, { c: c, w: 500, a: "right" });
  }
  var note = function (s) { return s.complete ? "" : " (최근 글 " + fmt(s.posts) + "개 기준)"; };

  // ---- 카드 ----
  function cover(x, s) {
    bg(x, INK);
    var y = String(s.year);
    x.save(); x.font = "400 760px " + BIG; x.textAlign = "center"; x.fillStyle = MINT;
    var k = (W + 40) / x.measureText(y.slice(0, 2)).width;
    [y.slice(0, 2), y.slice(2)].forEach(function (t, i) { x.save(); x.translate(W / 2, 830 + i * 610); x.scale(k, 1); x.fillStyle = i ? PAPER : MINT; x.fillText(t, 0, 0); x.restore(); });
    x.restore();
    T(x, s.blog.title || s.blog.nick || s.blog.id || "", L, 200, 52, { c: PAPER });
    T(x, "블로그 연말결산", L, 1560, 76, { big: 1, c: PAPER });
    foot(x, s, PAPER);
  }
  function posts(x, s) {
    bg(x, PAPER);
    T(x, s.year + "년에 쓴 글", L, 310, 44);
    var w = T(x, fmt(s.posts), L - 6, 590, 330, { big: 1, max: 760 }); T(x, "개", L + w + 14, 590, 110, { big: 1 });
    T(x, s.activeDays === s.len ? "하루도 안 빠졌어요" : s.len + "일 중 " + s.activeDays + "일 글을 올렸어요" + note(s), L, 690, 44, { w: 500 });
    // 1년 달력: 한 줄 = 한 달, 점 하나 = 하루
    var x0 = 176, cw = (R - x0) / 31, y0 = 800, rh = 62, k = 0;
    for (var m = 0; m < 12; m++) {
      var n = new Date(Date.UTC(s.year, m + 1, 0)).getUTCDate(), y = y0 + m * rh;
      T(x, m + 1 + "월", L, y + 10, 28, { w: 500 });
      for (var d = 0; d < n; d++, k++) { var c = s.days[k] || 0; x.fillStyle = c ? "#0c8f5c" : "#d9dccf"; x.beginPath(); x.arc(x0 + cw * (d + 0.5), y, c ? Math.min(13, 9.5 + c * 1.2) : 5, 0, 7); x.fill(); }
    }
    foot(x, s, INK);
  }
  function month(x, s) {
    bg(x, ORANGE);
    var b = s.bestMonth, mx = s.months[b];
    T(x, "제일 불태운 달", L, 310, 44);
    var w = T(x, String(b + 1), L - 10, 830, 640, { big: 1, max: 720 }); T(x, "월", L + w + 10, 830, 200, { big: 1 });
    T(x, "글 " + fmt(mx) + "개" + (s.posts > mx ? ", 1년 치의 " + Math.round(mx / s.posts * 100) + "%" : ""), L, 950, 54);
    var bw = (R - L) / 12, base = 1500, hh = 420;
    s.months.forEach(function (v, i) {
      var h = v ? Math.max(14, v / mx * hh) : 6, on = i === b;
      box(x, L + i * bw + 6, base - h, bw - 12, h, 8, on ? INK : "#ffb79c");
      T(x, String(i + 1), L + (i + 0.5) * bw, base + 46, 30, { a: "center", w: on ? 700 : 500 });
      if (on) T(x, String(v), L + (i + 0.5) * bw, base - h - 18, 38, { a: "center" });
    });
    foot(x, s, INK);
  }
  function when(x, s) {
    bg(x, INK);
    var hr = s.bestHour >= 0;
    T(x, "글이 제일 많이 올라온 때", L, 310, 44, { c: PAPER });
    T(x, WD[s.bestWd] + "요일" + (hr ? " " + hourKo(s.bestHour) : ""), L - 4, 460, 140, { big: 1, c: MINT });
    var cx = W / 2, cy = 960;
    if (hr) { // 24시간 시계
      var mx = Math.max.apply(null, s.hours);
      s.hours.forEach(function (v, i) {
        var a = (i / 24) * Math.PI * 2 - Math.PI / 2, r0 = 196, r1 = r0 + 14 + v / mx * 200;
        x.strokeStyle = i === s.bestHour ? MINT : v ? "#5b7188" : "#26374c"; x.lineWidth = 34; x.lineCap = "round";
        x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.stroke();
      });
      [["0시", 0, -1], ["6시", 1, 0], ["12시", 0, 1], ["18시", -1, 0]].forEach(function (t) { T(x, t[0], cx + t[1] * 122, cy + t[2] * 126 + 11, 32, { c: PAPER, a: "center", w: 500 }); });
    }
    var bw = (R - L) / 7, mw = Math.max.apply(null, s.wd), top0 = hr ? 1420 : 700, hh = hr ? 110 : 700;
    s.wd.forEach(function (v, i) {
      var h = Math.max(8, v / mw * hh), on = i === s.bestWd, px = L + (i + 0.5) * bw;
      box(x, px - 44, top0 + hh - h, 88, h, 8, on ? MINT : "#3a4d63");
      T(x, WD[i], px, top0 + hh + 48, 34, { a: "center", c: on ? MINT : PAPER });
    });
    foot(x, s, PAPER, 1690);
  }
  function react(x, s) {
    bg(x, MINT);
    T(x, s.year + "년 글이 받은 공감과 댓글", L, 310, 44);
    T(x, fmt(s.likes + s.comments), L - 6, 540, 270, { big: 1 });
    T(x, "공감 " + fmt(s.likes) + "개, 댓글 " + fmt(s.comments) + "개" + note(s), L, 640, 44, { w: 500 });
    T(x, "반응 제일 좋았던 글", L, 800, 44);
    var y = 840, hh = 226;
    s.best.forEach(function (p, i) {
      box(x, L, y, R - L, hh - 20, 24, i ? "#7ce6b6" : INK);
      T(x, String(i + 1), L + 66, y + 140, 110, { big: 1, c: i ? INK : MINT, a: "center" });
      wrap(x, p.t, L + 146, y + 66, 38, 48, 2, R - L - 190, i ? INK : PAPER);
      T(x, "공감 " + fmt(p.l) + "  댓글 " + fmt(p.m), L + 146, y + 174, 30, { c: i ? INK : MINT, w: 500 });
      y += hh;
    });
    foot(x, s, INK);
  }
  function place(x, s) {
    bg(x, DEEP);
    var P = s.places, rg = P.regions.slice(0, 5), mx = rg.length ? rg[0].count : 1;
    T(x, s.year + "년에 다녀온 곳", L, 310, 44, { c: PAPER });
    var w = T(x, fmt(P.count), L - 6, 600, 330, { big: 1, c: PAPER, max: 760 }); T(x, "곳", L + w + 14, 600, 110, { big: 1, c: PAPER });
    T(x, "글에 넣은 지도로 셌어요" + (P.complete ? "" : " (최근 글 기준)"), L, 700, 44, { c: "#bfe6d3", w: 500 });
    if (rg.length) T(x, "자주 간 동네", L, 860, 44, { c: PAPER });
    rg.forEach(function (g, i) {
      var y = 900 + i * 126;
      box(x, L, y, Math.max(24, (R - L) * g.count / mx), 104, 16, i ? "#17805b" : MINT);
      T(x, g.name, L + 30, y + 70, 48, { c: i ? PAPER : INK, max: 600 });
      T(x, g.count + "곳", R - 30, y + 68, 42, { c: i ? PAPER : INK, a: "right" });
    });
    foot(x, s, PAPER);
  }
  // 협찬 수: 직접 적은 값 > 3건 이상 찾은 값. 그림으로만 표시한 협찬은 못 세서 1~2건이면 틀린 숫자일 때가 많음
  function sponN(s) { return s.sponMe != null ? s.sponMe : s.spon >= 3 ? s.spon : 0; }
  function receipt(x, s) {
    bg(x, LILAC);
    T(x, s.year + " 리뷰 영수증", L, 310, 76, { big: 1 });
    var a = 130, w = W - 260, y = 390, h = 1130;
    x.fillStyle = "#fff"; x.beginPath(); x.moveTo(a, y); x.lineTo(a + w, y);
    var n = 20, st = w / n; x.lineTo(a + w, y + h);
    for (var i = 0; i < n; i++) { x.lineTo(a + w - (i + 0.5) * st, y + h + 26); x.lineTo(a + w - (i + 1) * st, y + h); }
    x.closePath(); x.fill();
    var l = a + 56, r = a + w - 56, row = function (k, v, yy, sz) { T(x, v, r, yy, sz, { a: "right" }); T(x, k, l, yy, sz, { w: 500, max: w - 330 }); };
    var dash = function (yy) { x.setLineDash([14, 12]); x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.moveTo(l, yy); x.lineTo(r, yy); x.stroke(); x.setLineDash([]); };
    wrap(x, s.blog.title || s.blog.id || "", l, y + 100, 48, 56, 1, w - 112, INK);
    T(x, s.year + ".01.01 ~ " + s.year + ".12.31", l, y + 158, 34, { w: 500 });
    dash(y + 210);
    var sp = sponN(s), rows = [["내돈내산", fmt(s.own) + "건"], ["그 밖의 글", (sp && s.sponMe == null ? "약 " : "") + fmt(Math.max(0, s.posts - sp - s.own)) + "건"]];
    if (sp) rows.unshift(["협찬, 체험단", (s.sponMe == null ? "약 " : "") + fmt(sp) + "건"]);
    rows.forEach(function (v, i) { row(v[0], v[1], y + (sp ? 300 : 330) + i * (sp ? 90 : 110), 48); });
    dash(y + 540);
    T(x, "합계", l, y + 680, 60); T(x, fmt(s.posts) + "건", r, y + 690, 130, { a: "right", big: 1, max: 560 });
    dash(y + 760);
    var cat = s.cats[0]; if (cat) row("단골 카테고리", cat[0].length > 9 ? cat[0].slice(0, 9) + "…" : cat[0], y + 846, 40);
    var seed = 7, bx = l; while (bx < r - 14) { seed = (seed * 137 + 11) % 97; var bw = 4 + seed % 5 * 3; x.fillStyle = INK; x.fillRect(bx, y + 910, bw, 130); bx += bw + 5 + seed % 3 * 4; }
    if (sp && s.sponMe == null) T(x, "협찬은 글에 적힌 문구로 센 대략값", W / 2, y + 1090, 28, { a: "center", w: 500 });
    foot(x, s, INK);
  }
  // 마지막 장 (h=1350 이면 블로그 글에 넣기 좋은 4:5)
  function last(x, s) {
    var h = x.canvas.height, tall = h > 1500, o = tall ? 0 : -190;
    bg(x, INK);
    T(x, s.year + " 블로그 연말결산", L, 300 + o, 44, { c: PAPER });
    T(x, s.blog.title || s.blog.id || "", L, 364 + o, 38, { c: "#9fb0c3", w: 500 });
    var ty = tall ? 420 : 200, th = tall ? 600 : 480;
    box(x, L, ty, R - L, th, 40, MINT);
    icon(x, s.type.icon, R - (tall ? 190 : 160), ty + (tall ? 190 : 130), tall ? 260 : 190, INK, 1.5);
    T(x, "나는", L + 56, ty + 110, 48);
    T(x, s.type.name, L + 50, ty + th - 140, 140, { big: 1, max: R - L - 100 });
    T(x, s.type.why, L + 56, ty + th - 62, 42, { w: 500, max: R - L - 112 });
    var c = [[fmt(s.posts) + "개", "쓴 글"], [s.bestMonth + 1 + "월", "불태운 달"], [WD[s.bestWd] + "요일", "많이 올린 날"], [s.streak + "일", "최장 연속"], [fmt(s.likes), "공감"], [fmt(s.comments), "댓글"]];
    if (s.places && s.places.count) c[2] = [fmt(s.places.count) + "곳", "다녀온 곳"];
    var y0 = ty + th + 30, cw = (R - L - 40) / 3, ch = tall ? 232 : 206;
    c.forEach(function (v, i) { var a = L + i % 3 * (cw + 20), b = y0 + Math.floor(i / 3) * (ch + 20); box(x, a, b, cw, ch, 28, "#1b2b41"); T(x, v[0], a + 30, b + ch / 2 + 14, 78, { big: 1, c: PAPER, max: cw - 60 }); T(x, v[1], a + 30, b + ch - 34, 32, { c: "#9fb0c3", w: 500 }); });
    foot(x, s, PAPER, tall ? 1640 : 1282);
  }

  function cards(s) {
    var a = [["cover", cover], ["posts", posts], ["month", month], ["when", when]];
    if (s.best.length) a.push(["react", react]);
    if (s.places && s.places.count) a.push(["place", place]);
    if (sponN(s) + s.own > 0) a.push(["receipt", receipt]);
    a.push(["type", last]);
    return a.map(function (c) { return { key: c[0], draw: c[1] }; });
  }
  // 구글 한글 글꼴은 쓰는 글자만 나눠 받으므로, 그릴 글자를 미리 불러 둠
  function warm(s) {
    if (!document.fonts) return Promise.resolve();
    var t = JSON.stringify([s.blog, s.best, s.cats.slice(0, 1), s.type, s.places]) + "문구적힌년에쓴글개1치일중을렸어요하루도안빠졌월제불태운달의이많라온때요토금목수화저녁밤새벽오전후낮시받은공감과댓반응좋았던다녀곳에넣지로셌자주간동네리뷰영증협찬체험단내돈산그밖합계건골카테고대략값나는장연속블로그말결랩최근기준";
    return Promise.race([Promise.all(['400 90px "Black Han Sans"', '500 40px "IBM Plex Sans KR"', '700 40px "IBM Plex Sans KR"'].map(function (f) { return document.fonts.load(f, t); })), new Promise(function (ok) { setTimeout(ok, 6000); })]).catch(function () {});
  }
  function draw(card, s, h) { var c = document.createElement("canvas"); c.width = W; c.height = h || H; card.draw(c.getContext("2d"), s); return c; }
  function blob(c) { return new Promise(function (ok) { c.toBlob(ok, "image/png"); }); }
  // ---- 넘겨 보기: 옆으로 밀기, ← →, 점 누르기 ----
  var CSS = ".wv{max-width:430px;margin:0 auto;color:inherit}.wv *{box-sizing:border-box}.wv .bar{display:flex;gap:4px;margin:0 0 10px}.wv .bar button{flex:1;height:28px;padding:12px 0;border:0;background:none;cursor:pointer}.wv .bar i{display:block;height:4px;border-radius:4px;background:currentColor;opacity:.22}.wv .bar .on i{opacity:1}" +
    ".wv .st{position:relative}.wv .tr{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;border-radius:20px;scrollbar-width:none}.wv .tr::-webkit-scrollbar{display:none}.wv .tr img{flex:0 0 100%;width:100%;min-width:0;aspect-ratio:9/16;scroll-snap-align:start;scroll-snap-stop:always;display:block}" +
    ".wv .nv{position:absolute;top:50%;width:44px;height:44px;margin-top:-22px;border:0;border-radius:50%;background:rgba(14,26,43,.55);color:#fff;font:700 22px/44px sans-serif;cursor:pointer;padding:0}.wv .nv[hidden]{display:none}.wv .pv{left:10px}.wv .nx{right:10px}@media(pointer:coarse){.wv .nv{display:none}}" +
    ".wv .bt{display:flex;gap:8px;margin-top:14px}.wv .bt button{flex:1;min-height:48px;border-radius:12px;border:1px solid currentColor;background:none;color:inherit;font:inherit;font-size:15px;font-weight:700;cursor:pointer}.wv .bt .p{background:#2bd48a;border-color:#2bd48a;color:#0e1a2b}.wv .tp{min-height:22px;margin:8px 0 0;font-size:14px;text-align:center}.wv button:focus-visible{outline:3px solid #2bd48a;outline-offset:2px}";
  var LABEL = { cover: "표지", posts: "쓴 글", month: "불태운 달", when: "많이 올린 때", react: "공감과 댓글", place: "다녀온 곳", receipt: "리뷰 영수증", type: "블로거 유형" };
  // opt.save(files): 저장 동작을 바꿀 때만 씀. files = [{name, blob}]
  async function view(el, s, opt) {
    opt = opt || {};
    if (!document.getElementById("wvcss")) { var st = document.createElement("style"); st.id = "wvcss"; st.textContent = CSS; document.head.appendChild(st); }
    await warm(s);
    var cs = cards(s), files = [], id = s.blog.id || "blog";
    for (var i = 0; i < cs.length; i++) files.push({ name: "wrapped-" + s.year + "-" + id + "-" + (i + 1) + ".png", blob: await blob(draw(cs[i], s)) });
    var post = { name: "wrapped-" + s.year + "-" + id + "-blog.png", blob: await blob(draw(cs[cs.length - 1], s, 1350)) };
    el.innerHTML = '<div class="wv"><div class="bar"></div><div class="st"><div class="tr" tabindex="0" aria-label="연말결산 카드"></div><button class="nv pv" type="button" aria-label="앞 장">&lsaquo;</button><button class="nv nx" type="button" aria-label="다음 장">&rsaquo;</button></div>' +
      '<div class="bt"><button type="button" class="p" data-a="one">이 장 저장</button><button type="button" data-a="all">모두 저장</button><button type="button" data-a="post">블로그용 1장</button></div><p class="tp" role="status"></p></div>';
    var q = function (k) { return el.querySelector(k); }, tr = q(".tr"), bar = q(".bar"), tip = q(".tp"), at = 0;
    if (el._urls) el._urls.forEach(function (u) { URL.revokeObjectURL(u); });
    el._urls = files.map(function (f, i) {
      var im = new Image(), u = URL.createObjectURL(f.blob); im.src = u; im.alt = LABEL[cs[i].key]; tr.appendChild(im);
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", LABEL[cs[i].key]); b.innerHTML = "<i></i>"; b.onclick = function () { go(i); }; bar.appendChild(b);
      return u;
    });
    var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function mark() { at = Math.max(0, Math.min(files.length - 1, Math.round(tr.scrollLeft / (tr.clientWidth || 1)))); Array.from(bar.children).forEach(function (b, i) { b.className = i <= at ? "on" : ""; }); q(".pv").hidden = at === 0; q(".nx").hidden = at === files.length - 1; }
    function go(i) { tr.scrollTo({ left: Math.max(0, Math.min(files.length - 1, i)) * tr.clientWidth, behavior: calm ? "auto" : "smooth" }); }
    tr.addEventListener("scroll", mark, { passive: true });
    q(".pv").onclick = function () { go(at - 1); }; q(".nx").onclick = function () { go(at + 1); };
    el.onkeydown = function (e) { if (e.key === "ArrowRight") { e.preventDefault(); go(at + 1); } else if (e.key === "ArrowLeft") { e.preventDefault(); go(at - 1); } };
    el.querySelectorAll(".bt button").forEach(function (b) {
      b.onclick = async function () {
        var a = b.dataset.a, list = a === "one" ? [files[at]] : a === "all" ? files : [post];
        try { var m = await (opt.save || save)(list); tip.textContent = m || ""; } catch (e) { tip.textContent = e && e.name === "AbortError" ? "" : "저장이 안 되면 사진을 길게 눌러 주세요"; }
      };
    });
    mark();
    return { go: go, at: function () { return at; }, files: files, post: post };
  }
  // 폰: 공유 창(사진첩 저장, 인스타 바로 가기) / PC: 내려받기
  async function save(list) {
    var fs = list.map(function (f) { return new File([f.blob], f.name, { type: "image/png" }); });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: fs })) { await navigator.share({ files: fs }); return ""; }
    for (var i = 0; i < list.length; i++) {
      var a = document.createElement("a"), u = URL.createObjectURL(list[i].blob); a.href = u; a.download = list[i].name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(URL.revokeObjectURL, 20000, u);
      if (i < list.length - 1) await new Promise(function (ok) { setTimeout(ok, 350); });
    }
    return list.length > 1 ? list.length + "장 저장했어요" : "저장했어요 · 안 보이면 사진 길게 누르기";
  }
  G.Wrapped = { view: view, placesOf: placesOf, SITE: SITE, collect: collect, typeOf: typeOf, cards: cards, draw: draw, blob: blob, warm: warm };
})(window);
