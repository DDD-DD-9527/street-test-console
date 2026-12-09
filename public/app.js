/* ============================================================
   AI 测试平台 · 共享壳层脚本
   用法：页面 <body data-page="cases" data-crumb='[{"label":"街区体验"}]'>
   自动读取旧 .topbar 的 h1/.sub 作为页面标题，注入左侧一级导航 + 顶栏面包屑，
   并把页面原有内容整体收进 .shell-main（不改动页面自身 DOM 结构与脚本）。
   ============================================================ */
(function () {
  const ICONS = {
    overview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    cases: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h16M4 12h16M4 17.5h10"/><circle cx="18.5" cy="17.5" r="1.6"/></svg>',
    runs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M10.2 8.8l5 3.2-5 3.2V8.8z"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11M20 17h-1"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const NAV = [
    { group: '执行' },
    { k: 'overview', label: '概览', href: '/', icon: ICONS.overview },
    { k: 'cases', label: '用例库', href: '/cases.html', icon: ICONS.cases, cnt: 'cases' },
    { k: 'runs', label: '运行记录', href: '/runs.html', icon: ICONS.runs, cnt: 'pending' },
    { group: '配置' },
    { k: 'settings', label: '模块与目录', href: '/settings.html', icon: ICONS.settings },
    { k: 'newrun', label: '新建运行', href: '/new-run.html', icon: ICONS.plus }
  ];

  function activeKey() {
    const p = location.pathname.replace(/\/+$/, '') || '/';
    if (p === '/' || p === '/index.html') return 'overview';
    if (p === '/cases.html') return 'cases';
    if (p === '/runs.html') return 'runs';
    if (p === '/run.html') return 'runs';
    if (p === '/new-run.html') return 'newrun';
    if (p === '/settings.html') return 'settings';
    return document.body.dataset.page || '';
  }

  let crumbs = [];
  function renderCrumbs() {
    const el = document.querySelector('.shell-top .crumbs');
    if (!el) return;
    const list = crumbs.length ? crumbs : [{ label: document.body.dataset.title || document.title, href: null }];
    el.innerHTML = list.map((c, i) => {
      const last = i === list.length - 1;
      const body = last || !c.href ? '<span class="cur">' + esc(c.label) + '</span>' : '<a href="' + esc(c.href) + '">' + esc(c.label) + '</a>';
      return body + (last ? '' : '<span class="sep">/</span>');
    }).join('');
  }

  function mount() {
    const legacy = document.querySelector('.topbar');
    const title = (legacy && legacy.querySelector('h1') ? legacy.querySelector('h1').textContent : '').trim() || document.title;
    const sub = (legacy && legacy.querySelector('.sub') ? legacy.querySelector('.sub').textContent : '').trim();
    document.body.dataset.title = title;

    // 1) 左侧导航
    const rail = document.createElement('aside');
    rail.className = 'rail';
    rail.innerHTML =
      '<a class="brand" href="/"><span class="logo">T</span><span class="brand-txt"><b>AI 测试平台</b><span>执行 · 证据 · 归因</span></span></a>' +
      NAV.map(n => {
        if (n.group) return '<div class="grouplabel">' + n.group + '</div>';
        const on = n.k === activeKey() ? ' on' : '';
        const cntInit = n.cnt === 'cases' && window.__caseCount != null ? window.__caseCount : '';
        return '<a class="ri' + on + '" href="' + n.href + '" title="' + esc(n.label) + '">' + n.icon +
          '<span class="txt">' + esc(n.label) + '</span>' +
          (n.cnt ? '<span class="cnt" data-cnt="' + n.cnt + '">' + cntInit + '</span>' : '') + '</a>';
      }).join('') +
      '<div class="rail-foot"><div class="live"><span class="dot" id="liveDot"></span><span>本地服务 18090</span></div></div>';

    // 2) 顶栏
    const top = document.createElement('header');
    top.className = 'shell-top';
    top.innerHTML =
      '<button class="rail-toggle" id="railToggle" title="收起 / 展开导航">' + ICONS.menu + '</button>' +
      '<nav class="crumbs"></nav>' +
      '<span class="grow"></span>' +
      '<button class="searchbtn" id="searchBtn" title="全局搜索（Ctrl/⌘ + K）">' + ICONS.search +
      '<span class="lbl">搜索用例 / 运行</span><kbd>⌘K</kbd></button>' +
      '<div class="top-actions"><a class="btn primary" href="/new-run.html">+ 新建运行</a></div>';

    const first = document.body.firstChild;
    document.body.insertBefore(rail, first);
    document.body.insertBefore(top, rail.nextSibling);

    // 3) 原内容收进 .shell-main
    const main = document.createElement('div');
    main.className = 'shell-main';
    const keep = [rail, top];
    Array.from(document.body.childNodes).forEach(n => {
      if (keep.indexOf(n) >= 0) return;
      if (n.nodeName === 'SCRIPT' || n.nodeName === 'LINK') return; // 保持脚本/样式原位
      main.appendChild(n);
    });
    document.body.appendChild(main);
    document.body.classList.add('shell');

    // 4) 面包屑
    const raw = document.body.dataset.crumb;
    let extra = [];
    try { extra = raw ? JSON.parse(raw) : []; } catch (e) { extra = []; }
    crumbs = [{ label: '首页', href: '/' }].concat(document.body.dataset.nohome ? [] : []).concat(extra.length ? extra : [{ label: title, desc: sub }]);
    if (extra.length) crumbs = [{ label: '首页', href: '/' }].concat(extra);
    renderCrumbs();

    // 5) 收起状态
    try { if (localStorage.getItem('shell.rail') === 'min') document.body.classList.add('rail-min'); } catch (e) {}
    top.querySelector('#railToggle').addEventListener('click', () => {
      const min = document.body.classList.toggle('rail-min');
      try { localStorage.setItem('shell.rail', min ? 'min' : '') } catch (e) {}
    });

    // 6) 页内标题（可选）：把旧 h1/sub 渲染成页面标题区
    if (legacy && legacy.parentNode === main) legacy.remove();

    // 7) 全局搜索
    top.querySelector('#searchBtn').addEventListener('click', openPalette);
    document.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
    });

    // 8) 导航角标 + 服务状态（best effort）
    fetch('/api/cases').then(r => r.json()).then(d => {
      const el = rail.querySelector('[data-cnt="cases"]');
      if (el) el.textContent = (d.cases || []).length;
    }).catch(() => {});
    fetch('/api/runs').then(r => r.json()).then(d => {
      const el = rail.querySelector('[data-cnt="pending"]');
      const pending = (d.runs || []).filter(r => r.status === 'pending' || r.status === 'running').length;
      if (el) el.textContent = pending ? pending : '';
      const dot = document.getElementById('liveDot');
      if (dot && !pending) dot.classList.add('off');
    }).catch(() => {
      const dot = document.getElementById('liveDot');
      if (dot) dot.classList.add('off');
    });
  }

  /* ---------------- 全局搜索面板 ---------------- */
  let paletteEl = null, pIndex = -1, pItems = [], pTimer = null;

  function ensurePalette() {
    if (paletteEl) return paletteEl;
    const mask = document.createElement('div');
    mask.className = 'palette-mask';
    mask.innerHTML =
      '<div class="palette"><input id="pInput" placeholder="搜索用例标题、场景、标签，或运行记录…" autocomplete="off">' +
      '<div class="pres" id="pRes"></div>' +
      '<div class="pfoot"><span>↑↓ 选择</span><span>Enter 打开</span><span>Esc 关闭</span></div></div>';
    document.body.appendChild(mask);
    mask.addEventListener('click', e => { if (e.target === mask) closePalette(); });
    const input = mask.querySelector('#pInput');
    input.addEventListener('input', () => { clearTimeout(pTimer); pTimer = setTimeout(() => runSearch(input.value.trim()), 120); });
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape') return closePalette();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!pItems.length) return;
        pIndex = (pIndex + (e.key === 'ArrowDown' ? 1 : -1) + pItems.length) % pItems.length;
        paintPalette();
      }
      if (e.key === 'Enter') {
        const it = pItems[pIndex] || pItems[0];
        if (it) { closePalette(); location.href = it.href; }
      }
    });
    paletteEl = mask;
    return mask;
  }

  function openPalette() {
    const mask = ensurePalette();
    mask.classList.add('show');
    const input = mask.querySelector('#pInput');
    input.value = '';
    runSearch('');
    setTimeout(() => input.focus(), 20);
  }
  function closePalette() { if (paletteEl) paletteEl.classList.remove('show'); }

  async function runSearch(q) {
    const res = document.getElementById('pRes');
    if (!res) return;
    let cases = [], runs = [], tax = { modules: [] };
    try {
      const [c, t, r] = await Promise.all([
        fetch('/api/cases').then(x => x.json()),
        fetch('/api/taxonomy').then(x => x.json()),
        fetch('/api/runs').then(x => x.json())
      ]);
      cases = c.cases || []; tax = t || { modules: [] }; runs = r.runs || [];
    } catch (e) { /* 服务未启动时降级 */ }

    const subName = id => {
      for (const m of (tax.modules || [])) for (const s of (m.subs || [])) if (s.id === id) return m.name + ' / ' + s.name;
      return '未分类';
    };
    const ql = q.toLowerCase();
    const hit = (s) => !ql || String(s || '').toLowerCase().includes(ql);
    const score = (s) => { const v = String(s || '').toLowerCase(); return v.startsWith(ql) ? 0 : v.indexOf(ql) >= 0 ? 1 : 2; };

    const caseHits = cases
      .filter(c => !ql || [c.title, c.scenario, (c.tags || []).join(' '), subName(c.subId)].join(' ').toLowerCase().includes(ql))
      .sort((a, b) => score(a.title) - score(b.title)).slice(0, 7)
      .map(c => ({ href: '/cases.html?sub=' + encodeURIComponent(c.subId || '') + '&case=' + encodeURIComponent(c.id), label: c.title, sub: subName(c.subId), kind: '用例' }));
    const runHits = runs
      .filter(r => !ql || [r.suite, r.id, r.env, r.status, r.verdict].join(' ').toLowerCase().includes(ql))
      .slice(0, 5)
      .map(r => ({ href: '/run.html?id=' + encodeURIComponent(r.id), label: r.suite || r.id, sub: (r.startTime || '').slice(0, 16) + ' · ' + (r.status === 'pending' ? '待执行' : (r.verdict || '已完成')), kind: '运行' }));

    pItems = caseHits.concat(runHits);
    pIndex = pItems.length ? 0 : -1;
    paintPalette();
  }

  function paintPalette() {
    const res = document.getElementById('pRes');
    if (!res) return;
    if (!pItems.length) { res.innerHTML = '<div class="pempty">没有匹配的用例或运行记录</div>'; return; }
    let html = '', lastKind = '';
    pItems.forEach((it, i) => {
      if (it.kind !== lastKind) { html += '<div class="pgroup">' + esc(it.kind) + '</div>'; lastKind = it.kind; }
      html += '<a href="' + esc(it.href) + '" class="' + (i === pIndex ? 'on' : '') + '" data-i="' + i + '">' +
        '<span>' + esc(it.label) + '</span><span class="p-sub">' + esc(it.sub || '') + '</span></a>';
    });
    res.innerHTML = html;
    const on = res.querySelector('a.on');
    if (on) on.scrollIntoView({ block: 'nearest' });
  }

  /* ---------------- 对外 API ---------------- */
  window.App = {
    esc,
    setCrumbs(list) { crumbs = list || []; renderCrumbs(); },
    openSearch: openPalette,
    /** 解析 query 参数 */
    qs() { return new URLSearchParams(location.search); },
    /** 更新 query（不刷新），用于筛选态可分享 */
    setQs(patch) {
      const u = new URL(location.href);
      Object.keys(patch).forEach(k => { if (patch[k] === null || patch[k] === '') u.searchParams.delete(k); else u.searchParams.set(k, patch[k]); });
      history.replaceState(null, '', u);
    }
  };

  // 原页面内的内联脚本假定 DOM 结构不变（如按 id="title" 取标题）。
  // 因此壳层必须在窗口 load（内联脚本已跑完）之后才重排 DOM，避免把内容搬进
  // .shell-main 后破坏这些引用。旧顶栏通过 visibility 预先隐藏，防止闪烁。
  function bootstrap() {
    const legacy = document.querySelector('.topbar');
    if (legacy) legacy.style.visibility = 'hidden';
    const run = function () {
      if (legacy) { legacy.style.visibility = ''; }
      mount();
    };
    mount.visibleOldBar = legacy;
    if (document.readyState === 'complete') setTimeout(run, 0);
    else window.addEventListener('load', () => setTimeout(run, 0));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap);
  else bootstrap();
})();
