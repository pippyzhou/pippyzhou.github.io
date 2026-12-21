// 点击带 data-copy 的元素：复制文本并弹出 toast 提示
(function () {
  function showToast(msg) {
    // 连续点击时先移除上一个 toast，保证每次点击都重新弹出
    var old = document.querySelector('.toast');
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    // 触发进入动画
    requestAnimationFrame(function () {
      t.classList.add('toast--show');
    });
    setTimeout(function () {
      t.classList.remove('toast--show');
      setTimeout(function () {
        if (t.parentNode) t.parentNode.removeChild(t);
      }, 300);
    }, 1800);
  }

  function copyText(text) {
    // 优先使用异步剪贴板 API（需 HTTPS / localhost）
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return fallbackCopy(text); }
      );
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  // 读取 body 上由 BaseLayout 注入的 i18n 文案（带中文默认值回退）
  function guardText(key, fallback) {
    var b = document.body;
    var v = b && b.getAttribute('data-' + key);
    return v != null && v !== '' ? v : fallback;
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-copy]');
    if (!el) return;
    e.preventDefault();
    var text = el.getAttribute('data-copy');
    var toast = el.getAttribute('data-toast') || guardText('toast-copied', '已复制');
    copyText(text).then(function (ok) {
      showToast(ok ? toast : guardText('toast-copy-failed', '复制失败，请手动复制：') + text);
    });
  });

  // 点击导航栏右上角「语言切换」：跳转到当前页面的另一语言版本
  // 规则：中文在根路径 /xxx，英文在 /en/xxx。互相切换即加/去 /en 前缀。
  document.addEventListener('click', function (e) {
    var langBtn = e.target.closest('.lang-switch');
    if (!langBtn) return;
    e.preventDefault();
    var path = window.location.pathname;
    var target;
    if (path === '/en' || path === '/en/') {
      target = '/';
    } else if (path.indexOf('/en/') === 0) {
      target = path.slice(3); // 去掉 '/en' 前缀
    } else {
      target = '/en' + (path === '/' ? '/' : path);
    }
    window.location.href = target + window.location.hash;
  });

  // 关于我页面暂未开放：点击 about 导航弹"开发中" toast，不跳转
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href === '/about' || href === '/en/about') {
      e.preventDefault();
      showToast(guardText('toast-todo', '正在井然有序地开发中...'));
    }
  });

  // 点击 data-href 容器：整卡跳转（忽略按钮/链接自身交互）
  document.addEventListener('click', function (e) {
    var card = e.target.closest('[data-href]');
    if (!card) return;
    if (e.target.closest('a, button, [data-copy]')) return;
    var href = card.getAttribute('data-href');
    if (href) window.location.href = href;
  });

  // 键盘可访问性：聚焦卡片后按回车/空格跳转
  document.addEventListener('keydown', function (e) {
    var card = e.target.closest('[data-href]');
    if (!card) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    var href = card.getAttribute('data-href');
    if (href) window.location.href = href;
  });

  // project-ai 页样式调参：从 localStorage 注入运行时覆盖样式
  function applyProjectAiRuntimeStyles() {
    if (!document.body || !document.body.classList.contains('project-ai-page')) return;
    var cssText = localStorage.getItem('project-ai-runtime-css');
    var styleId = 'project-ai-runtime-style';
    var oldStyle = document.getElementById(styleId);
    if (oldStyle && oldStyle.parentNode) oldStyle.parentNode.removeChild(oldStyle);
    if (!cssText) return;

    var styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = cssText;
    document.head.appendChild(styleEl);
  }

  // 导航栏：下滑时显示底部分割线，回到顶部时隐藏
  function initHeaderScroll(signal) {
    function onScroll() {
      var header = document.querySelector('.site-header');
      if (header) header.classList.toggle('is-scrolled', window.pageYOffset > 0);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true, signal: signal });
  }

  // ============================================================
  // 导航栏自适应：nav-list 放不下时，整体收成汉堡菜单（全站通用，零 HTML 改动）
  // 汉堡结构由此处运行时克隆 nav-list 链接生成，复用 components.css 的 .nav-menu 下拉样式。
  // ============================================================
  function initNavAutoCollapse(signal) {
    var header = document.querySelector('.site-header');
    if (!header) return;
    var navbar = header.querySelector('.navbar');
    var navList = header.querySelector('.nav-list');
    if (!navbar || !navList) return;
    var langSwitch = navbar.querySelector('.lang-switch');

    // 注入汉堡菜单（若尚未注入）
    var auto = navbar.querySelector('.nav-menu--auto');
    if (!auto) {
      auto = document.createElement('div');
      auto.className = 'nav-menu nav-menu--auto';
      auto.setAttribute('tabindex', '0');
      auto.setAttribute('role', 'button');
      auto.setAttribute('aria-haspopup', 'true');
      auto.setAttribute('aria-label', '打开菜单');

      var icon = document.createElement('span');
      icon.className = 'nav-menu__icon';
      icon.setAttribute('role', 'img');
      icon.setAttribute('aria-label', '菜单');
      auto.appendChild(icon);

      var home = document.createElement('span');
      home.className = 'nav-menu__home';
      home.setAttribute('role', 'img');
      home.setAttribute('aria-label', 'Polly');
      auto.appendChild(home);

      var dropdown = document.createElement('ul');
      dropdown.className = 'nav-menu__dropdown';
      Array.prototype.forEach.call(navList.querySelectorAll('a'), function (a) {
        var li = document.createElement('li');
        var na = document.createElement('a');
        na.setAttribute('href', a.getAttribute('href') || '#');
        na.textContent = (a.textContent || '').trim() || a.getAttribute('aria-label') || '';
        li.appendChild(na);
        dropdown.appendChild(li);
      });
      auto.appendChild(dropdown);

      // 插到 nav-list 之后（收起时占据其原位置，位于导航栏左侧）
      if (navList.nextSibling) navbar.insertBefore(auto, navList.nextSibling);
      else navbar.appendChild(auto);
    }

    var GAP = 24;     // nav-list 与 lang-switch 之间的间距余量
    var SAFETY = 24;  // 安全余量，避免刚好顶满就不收

    function update() {
      // 先解除折叠，测得 nav-list 完整内容宽度（同步 reflow，不会闪烁）
      header.classList.remove('is-nav-collapsed');
      var needed = navList.scrollWidth;
      var langW = langSwitch ? langSwitch.getBoundingClientRect().width : 0;
      var avail = navbar.clientWidth;
      var fits = (needed + langW + GAP + SAFETY) <= avail;
      if (!fits) header.classList.add('is-nav-collapsed');
    }

    update();
    window.addEventListener('resize', update, { passive: true, signal: signal });
    window.addEventListener('load', update, { signal: signal });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(update);
    }
  }

  // project-ai：右侧悬浮目录（TOC）——收集标题动态生成 + 平滑滚动 + 滚动高亮
  function initCaseToc(signal) {
    if (!document.body || !document.body.classList.contains('project-ai-page')) return;
    // 幂等：先移除旧目录，避免 View Transition / 重复初始化时叠加
    var oldToc = document.querySelector('.case-toc');
    if (oldToc && oldToc.parentNode) oldToc.parentNode.removeChild(oldToc);
    var main = document.querySelector('main');
    if (!main) return;

    // 一级 = h2.case-section__title；二级 = h3.case-subtitle（保持文档顺序）
    var heads = main.querySelectorAll('h2.case-section__title, h3.case-subtitle');
    if (!heads.length) return;

    var toc = document.createElement('nav');
    toc.className = 'case-toc';
    var tocTitle = guardText('toc-title', '目录');
    toc.setAttribute('aria-label', tocTitle);

    var titleEl = document.createElement('div');
    titleEl.className = 'case-toc__title';
    titleEl.textContent = tocTitle;
    toc.appendChild(titleEl);

    var items = [];
    Array.prototype.forEach.call(heads, function (h, i) {
      if (!h.id) h.id = 'toc-sec-' + i;
      var isSub = h.classList.contains('case-subtitle');

      var a = document.createElement('a');
      a.className = 'case-toc__item' + (isSub ? ' case-toc__item--sub' : '');
      a.href = '#' + h.id;

      var track = document.createElement('span');
      track.className = 'case-toc__track';
      track.setAttribute('aria-hidden', 'true');

      var bar = document.createElement('span');
      bar.className = 'case-toc__bar';
      bar.setAttribute('aria-hidden', 'true');

      var text = document.createElement('span');
      text.className = 'case-toc__text';
      text.textContent = h.textContent.trim();

      a.appendChild(track);
      a.appendChild(bar);
      a.appendChild(text);
      toc.appendChild(a);
      items.push({ link: a, target: h });
    });

    document.body.appendChild(toc);

    // 检测标题是否折行为两行：折行项指示器上下留白更大（6px），单行保持 4px
    items.forEach(function (it) {
      var textEl = it.link.querySelector('.case-toc__text');
      if (!textEl) return;
      var lh = parseFloat(window.getComputedStyle(textEl).lineHeight) || 25;
      var lines = Math.round(textEl.getBoundingClientRect().height / lh);
      if (lines > 1) it.link.classList.add('is-wrapped');
    });

    // 点击平滑滚动（预留 header 高度约 120px）
    toc.addEventListener('click', function (e) {
      var a = e.target.closest('.case-toc__item');
      if (!a) return;
      e.preventDefault();
      var el = document.getElementById(a.getAttribute('href').slice(1));
      if (!el) return;
      var top = el.getBoundingClientRect().top + window.pageYOffset - 120;
      window.scrollTo({ top: top < 0 ? 0 : top, behavior: 'smooth' });
      if (history.replaceState) history.replaceState(null, '', a.getAttribute('href'));
    });

    // 滚动高亮：判定线取导航栏下方约 280px（标题进入屏幕上半部分即高亮，不等其滑出）
    var tocHeader = document.querySelector('.site-header');
    function onScroll() {
      var headerH = tocHeader ? tocHeader.getBoundingClientRect().height : 108;
      var line = headerH + 280;
      var current = items[0];
      for (var i = 0; i < items.length; i++) {
        if (items[i].target.getBoundingClientRect().top - line <= 0) current = items[i];
        else break;
      }
      items.forEach(function (it) {
        it.link.classList.toggle('is-active', it === current);
      });
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true, signal: signal });
    window.addEventListener('resize', onScroll, { passive: true, signal: signal });
  }

  // ============================================================
  // 首页头像逐帧动画：页面加载时从第 1 帧播到第 11 帧后停止（只播一次）。
  // 帧序列优先使用 public/assets/avatar/1.avif ~ 11.avif（单帧约 30KB），
  // 不支持 AVIF 的浏览器通过 <picture> 回退到 PNG。
  // ============================================================
  var avatarTimer = null;
  var avatarToken = 0;
  function initHeroAvatar() {
    if (avatarTimer) { clearInterval(avatarTimer); avatarTimer = null; }
    var token = ++avatarToken;

    var frames = Array.prototype.slice.call(document.querySelectorAll('.hero__avatar-frame'));
    if (frames.length < 2) return;
    var frameImgs = frames.map(function (frame) {
      return frame.tagName === 'IMG' ? frame : frame.querySelector('img');
    });
    if (frameImgs.some(function (img) { return !img; })) return;
    var wrap = document.querySelector('.hero__avatar-frames');

    var reducedMotion = false;
    try {
      reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {}

    var FRAME_MS = 40; // 每帧停留时长（第 1 帧到第 11 帧共 10 步 × 40ms ≈ 0.4s 播完）

    function decodeImg(img) {
      return img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    }
    function whenReady(img) {
      if (img.complete) return decodeImg(img);
      return new Promise(function (resolve) {
        var done = function () { resolve(); };
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      }).then(function () { return decodeImg(img); });
    }
    function markReady() {
      if (wrap) wrap.classList.add('is-ready');
    }

    // 首帧解码完成后移除低清占位；用户偏好减少动效时仅保留首帧静态展示
    whenReady(frameImgs[0]).then(function () {
      if (token === avatarToken) markReady();
    });
    if (reducedMotion) return;

    // 所有帧解码完成后才开始播放
    Promise.all(frameImgs.map(whenReady)).then(function () {
      if (token !== avatarToken) return; // 期间已重跑，丢弃本次
      markReady();
      var idx = 0;
      avatarTimer = setInterval(function () {
        idx += 1;
        if (idx >= frames.length) {
          // 播到最后一帧，停止（第 11 帧与第 1 帧姿态一致，正好回到静止状态）
          clearInterval(avatarTimer);
          avatarTimer = null;
          return;
        }
        for (var j = 0; j < frames.length; j++) {
          frames[j].classList.toggle('is-active', j === idx);
        }
      }, FRAME_MS);
    });
  }

  // 导航栏选中态装饰：向选中 Tab 注入 Star + Snowflake，触发飞出动画（样式见 components.css）
  // 【旧版 · 已停用，保留备用】改为「短下划线」指示器（纯 CSS ::after，无需 JS 注入）。
  // (function initNavSpark() {
  //   var active = document.querySelector('.nav-link.is-active');
  //   if (!active || active.querySelector('.nav-spark')) return;
  //
  //   var star = document.createElement('span');
  //   star.className = 'nav-spark nav-spark--star';
  //   star.setAttribute('aria-hidden', 'true');
  //
  //   var snow = document.createElement('span');
  //   snow.className = 'nav-spark nav-spark--snow';
  //   snow.setAttribute('aria-hidden', 'true');
  //   snow.appendChild(document.createElement('i'));
  //
  //   active.appendChild(star);
  //   active.appendChild(snow);
  // })();

  // ============================================================
  // 通行码门禁：校验交给 Cloudflare Worker
  // - 通行码格式：Polly + 当月/上个月 4 位数字，例如 Polly1778
  // - 通过后由 Worker 下发 30 天 HttpOnly Cookie，免重复输入
  // 注意：页面内容本身仍在静态 HTML 中，这里可防路人随手点开。
  // ============================================================
  function initPageGuard() {
    var body = document.body;
    if (!body || !body.hasAttribute('data-protected')) return;
    // 幂等：View Transition 下重复触发时避免重复请求 / 重复遮罩
    if (body.querySelector('.pass-guard') || body.getAttribute('data-pass-guard-checking')) return;
    body.setAttribute('data-pass-guard-checking', '1');

    fetch('/api/passcode/status', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : { granted: false }; })
      .then(function (data) {
        if (data.granted) unlock();
        else lockAndPrompt();
      })
      .catch(function () { lockAndPrompt(); });

    function unlock() {
      body.classList.add('is-unlocked');
      body.classList.remove('pass-guard-open');
      var old = body.querySelector('.pass-guard');
      if (old && old.parentNode) old.parentNode.removeChild(old);
    }

    function lockAndPrompt() {
      // 幂等：若已有弹窗先移除，保证页面上只存在一个遮罩层
      var oldOverlay = body.querySelector('.pass-guard');
      if (oldOverlay && oldOverlay.parentNode) oldOverlay.parentNode.removeChild(oldOverlay);

      var txtDialog = guardText('guard-dialog-aria', '请输入访问通行码');
      var txtTitle = guardText('guard-title', '哎呀！需要通行码');
      var txtPlaceholder = guardText('guard-placeholder', '请输入通行码');
      var txtInputAria = guardText('guard-input-aria', '通行码');
      var txtSubmit = guardText('guard-submit', '通行');

      var overlay = document.createElement('div');
      overlay.className = 'pass-guard';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', txtDialog);
      overlay.innerHTML =
        '<div class="pass-guard__card">' +
          '<form class="pass-guard__form">' +
            '<div class="pass-guard__head">' +
              '<img class="pass-guard__img" src="/assets/pass.png" alt="" aria-hidden="true" />' +
              '<h2 class="pass-guard__title"></h2>' +
            '</div>' +
            '<input class="pass-guard__input" type="text" inputmode="text" autocomplete="off" spellcheck="false" />' +
            '<button class="pass-guard__btn" type="submit"></button>' +
          '</form>' +
        '</div>';
      body.classList.add('pass-guard-open');
      body.appendChild(overlay);

      // 文案以属性/textContent 赋值，避免特殊字符破坏 HTML 结构
      overlay.querySelector('.pass-guard__title').textContent = txtTitle;
      var inputEl = overlay.querySelector('.pass-guard__input');
      inputEl.setAttribute('placeholder', txtPlaceholder);
      inputEl.setAttribute('aria-label', txtInputAria);
      overlay.querySelector('.pass-guard__btn').textContent = txtSubmit;

      var card = overlay.querySelector('.pass-guard__card');
      var input = overlay.querySelector('.pass-guard__input');
      var form = overlay.querySelector('.pass-guard__form');
      var btn = overlay.querySelector('.pass-guard__btn');

      setTimeout(function () { input.focus(); }, 60);

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var value = input.value.trim();
        if (!value) {
          showError();
          return;
        }

        btn.disabled = true;
        fetch('/api/passcode/verify', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: value })
        })
          .then(function (res) { return res.ok ? res.json() : { ok: false }; })
          .then(function (data) {
            btn.disabled = false;
            if (data.ok) {
              unlock();
              if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
            } else {
              showError();
            }
          })
          .catch(function () {
            btn.disabled = false;
            showError();
          });
      });

      input.addEventListener('input', function () {
        input.classList.remove('is-error');
      });

      function showError() {
        input.classList.add('is-error');
        input.value = '';
        input.focus();
        card.classList.remove('is-shake');
        void card.offsetWidth; // 重置动画
        card.classList.add('is-shake');
      }
    }
  }

  // ============================================================
  // 页面初始化：首次加载 + 每次 View Transition（astro:page-load）后都重跑，
  // 确保门禁遮罩 / TOC / 导航自适应等依赖 DOM 的逻辑在新页面重新生效。
  // 用 AbortController 在每次重跑前清理上一次注册的 window 级监听，避免累积。
  // ============================================================
  var pageAc = null;
  function initPage() {
    if (pageAc) pageAc.abort();
    pageAc = new AbortController();
    var signal = pageAc.signal;
    applyProjectAiRuntimeStyles();
    initHeaderScroll(signal);
    initNavAutoCollapse(signal);
    initCaseToc(signal);
    initHeroAvatar();
    initPageGuard();
  }

  initPage();
  document.addEventListener('astro:page-load', initPage);
})();
const D="data-astro-transition-persist";function fe(e){for(const t of document.scripts)for(const n of e.scripts)if(!n.hasAttribute("data-astro-rerun")&&(!t.src&&t.textContent===n.textContent||t.src&&t.type===n.type&&t.src===n.src)){n.dataset.astroExec="";break}}function me(e){const t=document.documentElement,n=[...t.attributes].filter(({name:r})=>(t.removeAttribute(r),r.startsWith("data-astro-")));[...e.documentElement.attributes,...n].forEach(({name:r,value:s})=>t.setAttribute(r,s))}function he(e){for(const t of Array.from(document.head.children)){const n=ge(t,e);n?n.remove():t.remove()}document.head.append(...e.head.children)}function pe(e,t){t.replaceWith(e);for(const n of t.querySelectorAll(`[${D}]`)){const r=n.getAttribute(D),s=e.querySelector(`[${D}="${r}"]`);s&&(s.replaceWith(n),s.localName==="astro-island"&&be(n)&&!ye(n,s)&&(n.setAttribute("ssr",""),n.setAttribute("props",s.getAttribute("props"))))}}const ve=()=>{const e=document.activeElement;if(e?.closest(`[${D}]`)){if(e instanceof HTMLInputElement||e instanceof HTMLTextAreaElement){const t=e.selectionStart,n=e.selectionEnd;return()=>Y({activeElement:e,start:t,end:n})}return()=>Y({activeElement:e})}else return()=>Y({activeElement:null})},Y=({activeElement:e,start:t,end:n})=>{e&&(e.focus(),(e instanceof HTMLInputElement||e instanceof HTMLTextAreaElement)&&(typeof t=="number"&&(e.selectionStart=t),typeof n=="number"&&(e.selectionEnd=n)))},ge=(e,t)=>{const n=e.getAttribute(D),r=n&&t.head.querySelector(`[${D}="${n}"]`);if(r)return r;if(e.matches("link[rel=stylesheet]")){const s=e.getAttribute("href");return t.head.querySelector(`link[rel=stylesheet][href="${s}"]`)}return null},be=e=>{const t=e.dataset.astroTransitionPersistProps;return t==null||t==="false"},ye=(e,t)=>e.getAttribute("props")===t.getAttribute("props"),we=e=>{fe(e),me(e),he(e);const t=ve();pe(e.body,document.body),t()},Ee="astro:before-preparation",Ae="astro:after-preparation",Te="astro:before-swap",Se="astro:after-swap",Le=e=>document.dispatchEvent(new Event(e));class ne extends Event{from;to;direction;navigationType;sourceElement;info;newDocument;signal;constructor(t,n,r,s,u,E,d,m,w,g){super(t,n),this.from=r,this.to=s,this.direction=u,this.navigationType=E,this.sourceElement=d,this.info=m,this.newDocument=w,this.signal=g,Object.defineProperties(this,{from:{enumerable:!0},to:{enumerable:!0,writable:!0},direction:{enumerable:!0,writable:!0},navigationType:{enumerable:!0},sourceElement:{enumerable:!0},info:{enumerable:!0},newDocument:{enumerable:!0,writable:!0},signal:{enumerable:!0}})}}class _e extends ne{formData;loader;constructor(t,n,r,s,u,E,d,m,w,g){super(Ee,{cancelable:!0},t,n,r,s,u,E,d,m),this.formData=w,this.loader=g.bind(this,this),Object.defineProperties(this,{formData:{enumerable:!0},loader:{enumerable:!0,writable:!0}})}}class xe extends ne{direction;viewTransition;swap;constructor(t,n){super(Te,void 0,t.from,t.to,t.direction,t.navigationType,t.sourceElement,t.info,t.newDocument,t.signal),this.direction=t.direction,this.viewTransition=n,this.swap=()=>we(this.newDocument),Object.defineProperties(this,{direction:{enumerable:!0},viewTransition:{enumerable:!0},swap:{enumerable:!0,writable:!0}})}}async function ke(e,t,n,r,s,u,E,d,m){const w=new _e(e,t,n,r,s,u,window.document,E,d,m);return document.dispatchEvent(w)&&(await w.loader(),w.defaultPrevented||(Le(Ae),w.navigationType!=="traverse"&&W({scrollX,scrollY}))),w}function Ce(e,t){const n=new xe(e,t);return document.dispatchEvent(n),n.swap(),n}const Re=history.pushState.bind(history),M=history.replaceState.bind(history),W=e=>{history.state&&(history.scrollRestoration="manual",M({...history.state,...e},""))},U=!!document.startViewTransition,j=()=>!!document.querySelector('[name="astro-view-transitions-enabled"]'),re=(e,t)=>e.pathname===t.pathname&&e.search===t.search;let x,N,F;const ae=e=>document.dispatchEvent(new Event(e)),oe=()=>ae("astro:page-load"),Ne=()=>{let e=document.createElement("div");e.setAttribute("aria-live","assertive"),e.setAttribute("aria-atomic","true"),e.className="astro-route-announcer",document.body.append(e),setTimeout(()=>{let t=document.title||document.querySelector("h1")?.textContent||location.pathname;e.textContent=t},60)},K="data-astro-transition-persist",G="data-astro-transition",X="data-astro-transition-fallback";let z,I=0;history.state?(I=history.state.index,scrollTo({left:history.state.scrollX,top:history.state.scrollY})):j()&&(M({index:I,scrollX,scrollY},""),history.scrollRestoration="manual");async function Pe(e,t){try{const n=await fetch(e,t),s=(n.headers.get("content-type")??"").split(";",1)[0].trim();return s!=="text/html"&&s!=="application/xhtml+xml"?null:{html:await n.text(),redirected:n.redirected?n.url:void 0,mediaType:s}}catch{return null}}function ie(){const e=document.querySelector('[name="astro-view-transitions-fallback"]');return e?e.getAttribute("content"):"animate"}function De(){let e=Promise.resolve();for(const t of document.getElementsByTagName("script")){if(t.dataset.astroExec==="")continue;const n=t.getAttribute("type");if(n&&n!=="module"&&n!=="text/javascript")continue;const r=document.createElement("script");r.innerHTML=t.innerHTML;for(const s of t.attributes){if(s.name==="src"){const u=new Promise(E=>{r.onload=r.onerror=E});e=e.then(()=>u)}r.setAttribute(s.name,s.value)}r.dataset.astroExec="",t.replaceWith(r)}return e}const se=(e,t,n,r,s)=>{const u=re(t,e),E=document.title;document.title=r;let d=!1;if(e.href!==location.href&&!s)if(n.history==="replace"){const m=history.state;M({...n.state,index:m.index,scrollX:m.scrollX,scrollY:m.scrollY},"",e.href)}else Re({...n.state,index:++I,scrollX:0,scrollY:0},"",e.href);if(document.title=E,F=e,u||(scrollTo({left:0,top:0,behavior:"instant"}),d=!0),s)scrollTo(s.scrollX,s.scrollY);else{if(e.hash){history.scrollRestoration="auto";const m=history.state;location.href=e.href,history.state||(M(m,""),u&&window.dispatchEvent(new PopStateEvent("popstate")))}else d||scrollTo({left:0,top:0,behavior:"instant"});history.scrollRestoration="manual"}};function Ie(e){const t=[];for(const n of e.querySelectorAll("head link[rel=stylesheet]"))if(!document.querySelector(`[${K}="${n.getAttribute(K)}"], link[rel=stylesheet][href="${n.getAttribute("href")}"]`)){const r=document.createElement("link");r.setAttribute("rel","preload"),r.setAttribute("as","style"),r.setAttribute("href",n.getAttribute("href")),t.push(new Promise(s=>{["load","error"].forEach(u=>r.addEventListener(u,s)),document.head.append(r)}))}return t}async function J(e,t,n,r,s){async function u(m){function w(_){const a=_.effect;return!a||!(a instanceof KeyframeEffect)||!a.target?!1:window.getComputedStyle(a.target,a.pseudoElement).animationIterationCount==="infinite"}const g=document.getAnimations();document.documentElement.setAttribute(X,m);const S=document.getAnimations().filter(_=>!g.includes(_)&&!w(_));return Promise.allSettled(S.map(_=>_.finished))}if(s==="animate"&&!n.transitionSkipped&&!e.signal.aborted)try{await u("old")}catch{}const E=document.title,d=Ce(e,n.viewTransition);se(d.to,d.from,t,E,r),ae(Se),s==="animate"&&(!n.transitionSkipped&&!d.signal.aborted?u("new").finally(()=>n.viewTransitionFinished()):n.viewTransitionFinished())}function qe(){return x?.controller.abort(),x={controller:new AbortController}}async function ce(e,t,n,r,s){const u=qe();if(!j()||location.origin!==n.origin){u===x&&(x=void 0),location.href=n.href;return}const E=s?"traverse":r.history==="replace"?"replace":"push";if(E!=="traverse"&&W({scrollX,scrollY}),re(t,n)&&(e!=="back"&&n.hash||e==="back"&&t.hash)){se(n,t,r,document.title,s),u===x&&(x=void 0);return}const d=await ke(t,n,e,E,r.sourceElement,r.info,u.controller.signal,r.formData,m);if(d.defaultPrevented||d.signal.aborted){u===x&&(x=void 0),d.signal.aborted||(location.href=n.href);return}async function m(c){const S=c.to.href,_={signal:c.signal};if(c.formData){_.method="POST";const o=c.sourceElement instanceof HTMLFormElement?c.sourceElement:c.sourceElement instanceof HTMLElement&&"form"in c.sourceElement?c.sourceElement.form:c.sourceElement?.closest("form");_.body=o?.attributes.getNamedItem("enctype")?.value==="application/x-www-form-urlencoded"?new URLSearchParams(c.formData):c.formData}const a=await Pe(S,_);if(a===null){c.preventDefault();return}if(a.redirected){const o=new URL(a.redirected);if(o.origin!==c.to.origin){c.preventDefault();return}c.to=o}if(z??=new DOMParser,c.newDocument=z.parseFromString(a.html,a.mediaType),c.newDocument.querySelectorAll("noscript").forEach(o=>o.remove()),!c.newDocument.querySelector('[name="astro-view-transitions-enabled"]')&&!c.formData){c.preventDefault();return}const i=Ie(c.newDocument);i.length&&!c.signal.aborted&&await Promise.all(i)}async function w(){if(N&&N.viewTransition){try{N.viewTransition.skipTransition()}catch{}try{await N.viewTransition.updateCallbackDone}catch{}}return N={transitionSkipped:!1}}const g=await w();if(d.signal.aborted){u===x&&(x=void 0);return}if(document.documentElement.setAttribute(G,d.direction),U)g.viewTransition=document.startViewTransition(async()=>await J(d,r,g,s));else{const c=(async()=>{await Promise.resolve(),await J(d,r,g,s,ie())})();g.viewTransition={updateCallbackDone:c,ready:c,finished:new Promise(S=>g.viewTransitionFinished=S),skipTransition:()=>{g.transitionSkipped=!0,document.documentElement.removeAttribute(X)}}}g.viewTransition?.updateCallbackDone.finally(async()=>{await De(),oe(),Ne()}),g.viewTransition?.finished.finally(()=>{g.viewTransition=void 0,g===N&&(N=void 0),u===x&&(x=void 0),document.documentElement.removeAttribute(G),document.documentElement.removeAttribute(X)});try{await g.viewTransition?.updateCallbackDone}catch(c){const S=c;console.log("[astro]",S.name,S.message,S.stack)}}async function Q(e,t){await ce("forward",F,new URL(e,location.href),t??{})}function He(e){if(!j()&&e.state){location.reload();return}if(e.state===null)return;const t=history.state,n=t.index,r=n>I?"forward":"back";I=n,ce(r,F,new URL(location.href),{},t)}const Z=()=>{history.state&&(scrollX!==history.state.scrollX||scrollY!==history.state.scrollY)&&W({scrollX,scrollY})};{if(U||ie()!=="none")if(F=new URL(location.href),addEventListener("popstate",He),addEventListener("load",oe),"onscrollend"in window)addEventListener("scrollend",Z);else{let e,t,n,r;const s=()=>{if(r!==history.state?.index){clearInterval(e),e=void 0;return}if(t===scrollY&&n===scrollX){clearInterval(e),e=void 0,Z();return}else t=scrollY,n=scrollX};addEventListener("scroll",()=>{e===void 0&&(r=history.state?.index,t=scrollY,n=scrollX,e=window.setInterval(s,50))},{passive:!0})}for(const e of document.getElementsByTagName("script"))e.dataset.astroExec=""}const le=new Set,O=new WeakSet;let $,ue,ee=!1;function Me(e){ee||(ee=!0,$??=e?.prefetchAll,ue??=e?.defaultStrategy??"hover",Oe(),Fe(),Be(),Xe())}function Oe(){for(const e of["touchstart","mousedown"])document.body.addEventListener(e,t=>{q(t.target,"tap")&&B(t.target.href,{ignoreSlowConnection:!0})},{passive:!0})}function Fe(){let e;document.body.addEventListener("focusin",r=>{q(r.target,"hover")&&t(r)},{passive:!0}),document.body.addEventListener("focusout",n,{passive:!0}),V(()=>{for(const r of document.getElementsByTagName("a"))O.has(r)||q(r,"hover")&&(O.add(r),r.addEventListener("mouseenter",t,{passive:!0}),r.addEventListener("mouseleave",n,{passive:!0}))});function t(r){const s=r.target.href;e&&clearTimeout(e),e=setTimeout(()=>{B(s)},80)}function n(){e&&(clearTimeout(e),e=0)}}function Be(){let e;V(()=>{for(const t of document.getElementsByTagName("a"))O.has(t)||q(t,"viewport")&&(O.add(t),e??=Ye(),e.observe(t))})}function Ye(){const e=new WeakMap;return new IntersectionObserver((t,n)=>{for(const r of t){const s=r.target,u=e.get(s);r.isIntersecting?(u&&clearTimeout(u),e.set(s,setTimeout(()=>{n.unobserve(s),e.delete(s),B(s.href)},300))):u&&(clearTimeout(u),e.delete(s))}})}function Xe(){V(()=>{for(const e of document.getElementsByTagName("a"))q(e,"load")&&B(e.href)})}function B(e,t){e=e.replace(/#.*/,"");const n=t?.ignoreSlowConnection??!1;if($e(e,n))if(le.add(e),document.createElement("link").relList?.supports?.("prefetch")&&t?.with!=="fetch"){const r=document.createElement("link");r.rel="prefetch",r.setAttribute("href",e),document.head.append(r)}else fetch(e,{priority:"low"})}function $e(e,t){if(!navigator.onLine||!t&&de())return!1;try{const n=new URL(e,location.href);return location.origin===n.origin&&(location.pathname!==n.pathname||location.search!==n.search)&&!le.has(e)}catch{}return!1}function q(e,t){if(e?.tagName!=="A")return!1;const n=e.dataset.astroPrefetch;return n==="false"?!1:t==="tap"&&(n!=null||$)&&de()?!0:n==null&&$||n===""?t===ue:n===t}function de(){if("connection"in navigator){const e=navigator.connection;return e.saveData||/2g/.test(e.effectiveType)}return!1}function V(e){e();let t=!1;document.addEventListener("astro:page-load",()=>{if(!t){t=!0;return}e()})}function We(){const e=document.querySelector('[name="astro-view-transitions-fallback"]');return e?e.getAttribute("content"):"animate"}function te(e){return e.dataset.astroReload!==void 0}(U||We()!=="none")&&(document.addEventListener("click",e=>{let t=e.target;if(e.composed&&(t=e.composedPath()[0]),t instanceof Element&&(t=t.closest("a, area")),!(t instanceof HTMLAnchorElement)&&!(t instanceof SVGAElement)&&!(t instanceof HTMLAreaElement))return;const n=t instanceof HTMLElement?t.target:t.target.baseVal,r=t instanceof HTMLElement?t.href:t.href.baseVal,s=new URL(r,location.href).origin;te(t)||t.hasAttribute("download")||!t.href||n&&n!=="_self"||s!==location.origin||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.defaultPrevented||(e.preventDefault(),Q(r,{history:t.dataset.astroHistory==="replace"?"replace":"auto",sourceElement:t}))}),document.addEventListener("submit",e=>{let t=e.target;if(t.tagName!=="FORM"||e.defaultPrevented||te(t))return;const n=t,r=e.submitter,s=new FormData(n,r),u=typeof n.action=="string"?n.action:n.getAttribute("action"),E=typeof n.method=="string"?n.method:n.getAttribute("method");let d=r?.getAttribute("formaction")??u??location.pathname;const m=r?.getAttribute("formmethod")??E??"get";if(m==="dialog"||location.origin!==new URL(d,location.href).origin)return;const w={sourceElement:r??n};if(m==="get"){const g=new URLSearchParams(s),c=new URL(d);c.search=g.toString(),d=c.toString()}else w.formData=s;e.preventDefault(),Q(d,w)}),Me({prefetchAll:!0}));
