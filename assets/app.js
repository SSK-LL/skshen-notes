/* ==========================================================
   SKSHEN · 自动化技术笔记 —— 站点脚本
   页面通过 <body data-page="home|notes|post|about"> 区分
   ========================================================== */
(function () {
  "use strict";

  var SITE = {
    name: "SKSHEN",
    title: "自动化技术笔记",
    domain: "skssk.abrdns.com",
    since: 2026
  };

  var page = document.body.getAttribute("data-page");
  var POSTS = (window.POSTS || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  var DOMAINS = window.DOMAINS || [];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function domainOf(id) { return DOMAINS.find(function (d) { return d.id === id; }); }
  function qs(name) { return new URLSearchParams(location.search).get(name); }

  /* ---------- 顶栏 & 页脚 ---------- */
  function renderChrome() {
    var links = [
      ["index.html", "首页", "home"],
      ["notes.html", "笔记", "notes"],
      ["about.html", "关于", "about"]
    ];
    var nav = links.map(function (l) {
      var on = l[2] === page || (page === "post" && l[2] === "notes");
      return '<a href="' + l[0] + '"' + (on ? ' class="active"' : "") + ">" + l[1] + "</a>";
    }).join("");
    var header = document.createElement("header");
    header.className = "topbar";
    header.innerHTML =
      '<div class="wrap">' +
      '<a class="brand" href="index.html"><span class="lamp"></span>' + SITE.name +
      ' <span class="tag">// ' + SITE.title + "</span></a>" +
      '<nav class="nav">' + nav + "</nav></div>";
    document.body.insertBefore(header, document.body.firstChild);

    var year = new Date().getFullYear();
    var footer = document.createElement("footer");
    footer.className = "footer";
    footer.innerHTML =
      '<div class="wrap"><span>© ' + (year > SITE.since ? SITE.since + "–" : "") + year + " " + SITE.name +
      " · 记录上位机与自动化现场的技术积累</span>" +
      '<span class="mono">' + SITE.domain + " · STATUS: RUN</span></div>";
    document.body.appendChild(footer);
  }

  /* ---------- 列表项 ---------- */
  function postItem(p) {
    var d = domainOf(p.domain);
    var tags = (d ? '<span class="tag-chip">' + esc(d.code) + " · " + esc(d.name) + "</span>" : "") +
      (p.tags || []).map(function (t) { return '<span class="tag-chip">#' + esc(t) + "</span>"; }).join("");
    return '<a class="post-item" href="post.html?p=' + encodeURIComponent(p.slug) + '">' +
      '<div class="date">' + esc(p.date) + "</div>" +
      "<div><h3>" + esc(p.title) + "</h3><p>" + esc(p.summary) + '</p><div class="tags">' + tags + "</div></div></a>";
  }

  /* ---------- 首页 ---------- */
  function renderHome() {
    var tagSet = {};
    POSTS.forEach(function (p) { (p.tags || []).forEach(function (t) { tagSet[t] = 1; }); });
    $("#stat-posts").textContent = String(POSTS.length).padStart(3, "0");
    $("#stat-domains").textContent = String(DOMAINS.length).padStart(2, "0");
    $("#stat-tags").textContent = String(Object.keys(tagSet).length).padStart(2, "0");
    $("#stat-updated").textContent = POSTS.length ? POSTS[0].date : "--";

    $("#domains").innerHTML = DOMAINS.map(function (d, i) {
      var n = POSTS.filter(function (p) { return p.domain === d.id; }).length;
      return '<a class="domain" href="notes.html?d=' + d.id + '">' +
        '<span class="count">' + n + " 篇</span>" +
        '<div class="code">' + d.code + "-0" + (i + 1) + "</div>" +
        "<h3>" + esc(d.name) + "</h3><p>" + esc(d.desc) + "</p></a>";
    }).join("");

    var latest = POSTS.slice(0, 5);
    $("#latest").innerHTML = latest.length ? latest.map(postItem).join("") : '<div class="empty">还没有文章</div>';
  }

  /* ---------- 笔记列表页 ---------- */
  function renderNotes() {
    var state = { d: qs("d") || "", tag: qs("tag") || "", q: "" };
    var filterBox = $("#domain-filter");
    var btns = [{ id: "", name: "全部" }].concat(DOMAINS);
    filterBox.innerHTML = btns.map(function (d) {
      return '<button data-d="' + d.id + '">' + esc(d.name) + "</button>";
    }).join("");

    function apply() {
      Array.prototype.forEach.call(filterBox.children, function (b) {
        b.classList.toggle("on", b.getAttribute("data-d") === state.d);
      });
      var q = state.q.trim().toLowerCase();
      var list = POSTS.filter(function (p) {
        if (state.d && p.domain !== state.d) return false;
        if (state.tag && (p.tags || []).indexOf(state.tag) < 0) return false;
        if (q) {
          var hay = (p.title + " " + p.summary + " " + (p.tags || []).join(" ")).toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      });
      $("#count").textContent = "共 " + list.length + " 篇" + (state.tag ? " · 标签 #" + state.tag : "");
      $("#list").innerHTML = list.length ? list.map(postItem).join("") : '<div class="empty">没有匹配的笔记</div>';
    }

    filterBox.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      state.d = b.getAttribute("data-d");
      state.tag = "";
      history.replaceState(null, "", state.d ? "?d=" + state.d : location.pathname);
      apply();
    });
    $("#search").addEventListener("input", function (e) { state.q = e.target.value; apply(); });
    apply();
  }

  /* ---------- 文章页 ---------- */
  function slugify(text, used) {
    var base = text.trim().toLowerCase().replace(/[^\w一-龥]+/g, "-").replace(/^-|-$/g, "") || "sec";
    var id = base, i = 2;
    while (used[id]) id = base + "-" + i++;
    used[id] = 1;
    return id;
  }

  function renderPost() {
    var slug = qs("p");
    var idx = POSTS.findIndex(function (p) { return p.slug === slug; });
    var meta = POSTS[idx];
    var body = $("#post-body");
    if (!meta) {
      $("#post-title").textContent = "文章不存在";
      body.innerHTML = '<p>没有找到这篇笔记，<a href="notes.html">返回笔记列表</a>。</p>';
      return;
    }
    document.title = meta.title + " · " + SITE.name;
    var d = domainOf(meta.domain);
    $("#post-eyebrow").textContent = d ? d.code + " / " + d.name : "NOTE";
    $("#post-title").textContent = meta.title;
    $("#post-meta").innerHTML = "<span>" + esc(meta.date) + "</span>" +
      (meta.tags || []).map(function (t) {
        return '<a class="tag-chip" href="notes.html?tag=' + encodeURIComponent(t) + '">#' + esc(t) + "</a>";
      }).join("");

    // 上一篇 / 下一篇（按时间：新 → 旧）
    var newer = POSTS[idx - 1], older = POSTS[idx + 1];
    $("#post-nav").innerHTML =
      (older ? '<a href="post.html?p=' + older.slug + '"><div class="dir">← 上一篇</div>' + esc(older.title) + "</a>" : "<span></span>") +
      (newer ? '<a class="next" href="post.html?p=' + newer.slug + '"><div class="dir">下一篇 →</div>' + esc(newer.title) + "</a>" : "<span></span>");

    fetch("posts/" + encodeURIComponent(slug) + ".md", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (md) {
        md = md.replace(/^---[\s\S]*?---\s*/, ""); // 去掉可选的 front-matter
        body.innerHTML = window.marked.parse(md);
        enhance(body);
      })
      .catch(function () {
        body.innerHTML = '<div class="notice">文章内容加载失败。若你是直接双击打开的 HTML 文件，浏览器会禁止读取本地 Markdown。' +
          "请运行目录里的 <code>本地预览.bat</code>，或部署到服务器后访问。</div>";
      });
  }

  function enhance(body) {
    // 代码高亮 + 复制按钮
    body.querySelectorAll("pre code").forEach(function (el) {
      if (window.hljs) window.hljs.highlightElement(el);
      var btn = document.createElement("button");
      btn.className = "copy"; btn.textContent = "复制";
      btn.onclick = function () {
        navigator.clipboard.writeText(el.innerText).then(function () {
          btn.textContent = "已复制"; setTimeout(function () { btn.textContent = "复制"; }, 1500);
        });
      };
      el.parentNode.appendChild(btn);
    });
    // 外链新窗口
    body.querySelectorAll("a[href^='http']").forEach(function (a) { a.target = "_blank"; a.rel = "noopener"; });
    // 目录
    var used = {}, heads = body.querySelectorAll("h2, h3"), toc = $("#toc");
    if (!heads.length) { toc.style.display = "none"; return; }
    var html = '<div class="title">CONTENTS</div>';
    heads.forEach(function (h) {
      h.id = slugify(h.textContent, used);
      html += '<a class="' + h.tagName.toLowerCase() + '" href="#' + h.id + '">' + esc(h.textContent) + "</a>";
    });
    toc.innerHTML = html;
    var links = toc.querySelectorAll("a");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            links.forEach(function (l) { l.classList.toggle("on", l.getAttribute("href") === "#" + en.target.id); });
          }
        });
      }, { rootMargin: "-80px 0px -70% 0px" });
      heads.forEach(function (h) { io.observe(h); });
    }
  }

  renderChrome();
  if (page === "home") renderHome();
  if (page === "notes") renderNotes();
  if (page === "post") renderPost();
})();
