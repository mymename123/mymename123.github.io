// 블로랩 공통: 서버 묻기(시간 제한 + 한국어 오류)와 블로그 아이디 뽑기
// BLNet.json(주소, 옵션, 기다릴ms) → 결과 JSON. 실패하면 한국어 문구의 Error
// BLNet.pickBlog(글) → 블로그 아이디(소문자) 또는 naver.me 짧은 주소, 못 찾으면 ""
(function () {
  "use strict";
  // blog.naver.com/<여기> 자리에 오지만 블로그 아이디가 아닌 것들
  var NOT_ID = /^(PostView|PostList|PostRead|BlogHome|NBlogTop|MyBlog|prologue|section|profile|search|hashtag|tag|SympathyHistoryList|CommentList|guestbook|market|clip|ThisMonthDirectory|BlogTagList)$/; // 대소문자 구분: 아이디는 소문자라 'myblog' 같은 아이디가 페이지 이름(MyBlog)으로 걸리지 않게
  function pickBlog(text) {
    var t = String(text || "").trim(), m;
    if (!t) return "";
    // 1) 주소 안에 blogId=아이디 가 있으면 그게 정답 (PostView.naver?blogId=, prologue/PrologueList.naver?blogId= 등)
    if (/naver\.com/i.test(t)) {
      m = t.match(/[?&]blogId=([A-Za-z0-9_-]{3,30})(?![A-Za-z0-9_-])/i);
      if (m) return m[1].toLowerCase();
    }
    // 2) blog.naver.com/아이디(/글번호) — 뒤에 .naver/.nhn 이 붙은 건 페이지 이름이라 뺌
    var re = /blog\.naver\.com\/([A-Za-z0-9_-]{3,30})(?![A-Za-z0-9_-])(?!\.(?:naver|nhn)\b)/gi;
    while ((m = re.exec(t))) { if (!NOT_ID.test(m[1])) return m[1].toLowerCase(); }
    // 3) 네이버 앱 짧은 주소 (서버가 풀어 줌)
    m = t.match(/(?:https?:\/\/)?naver\.me\/([A-Za-z0-9]+)/);
    if (m) return "https://naver.me/" + m[1];
    // 4) 아이디만
    if (/^@?[A-Za-z0-9_-]{3,30}$/.test(t)) return t.replace(/^@/, "").toLowerCase();
    // 5) 네이버 메일 주소로 넣은 경우: 앞부분이 아이디
    m = t.match(/^([A-Za-z0-9_-]{3,30})@naver\.com$/i);
    if (m) return m[1].toLowerCase();
    return "";
  }
  var MSG = {
    net: "인터넷 연결이 끊겼거나 서버에 닿지 못했어요. 연결을 확인하고 다시 해 주세요.",
    slow: "서버 응답이 너무 늦어요. 잠시 뒤 다시 해 주세요.",
    busy: "서버가 잠시 바빠요. 1~2분 뒤 다시 해 주세요.",
    bad: "서버 답을 읽지 못했어요. 잠시 뒤 다시 해 주세요."
  };
  // 서버가 준 오류 문구가 영어(개발용 문구)면 한국어 기본 문구로 바꿈
  function ko(s, fb) { s = String(s || ""); return s && /[가-힣]/.test(s) ? s : fb || MSG.bad; }
  async function json(url, opt, ms) {
    opt = Object.assign({}, opt || {});
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null, timer = 0, late = false;
    if (ctl) { opt.signal = ctl.signal; timer = setTimeout(function () { late = true; ctl.abort(); }, ms || 45000); }
    var res, j = null;
    try { res = await fetch(url, opt); }
    catch (e) { clearTimeout(timer); throw new Error(late ? MSG.slow : navigator.onLine === false ? "인터넷이 꺼져 있어요. 연결한 뒤 다시 해 주세요." : MSG.net); }
    try { j = await res.json(); } catch (e) { j = null; }
    finally { clearTimeout(timer); }
    if (late && !j) throw new Error(MSG.slow);
    if (j && typeof j === "object") Object.defineProperty(j, "_st", { value: res.status }); // 서버 응답 번호 (화면엔 안 씀)
    if (!j) throw new Error(res.status === 429 ? "오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 해 주세요." : res.status >= 500 ? MSG.busy : MSG.bad);
    return j;
  }
  window.BLNet = { json: json, pickBlog: pickBlog, ko: ko, MSG: MSG };
})();
