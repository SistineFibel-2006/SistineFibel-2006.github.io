/* ==========================================================================
   SISTINE=Blog — Gruber Darker × Sistine's .emacs Runtime
   Zero dependencies • Vanilla JS • Emacs Evil + Smex + 3D Projection + ACM C++
   ========================================================================== */
(function () {
  'use strict';

  const SITE_ROOT = (document.documentElement.dataset.siteRoot || '.').replace(/\/+$/, '');
  const PAGE_KIND = document.documentElement.dataset.pageKind || 'list';

  const STATE = {
    posts: [],
    labelColors: {},
    activeLine: 0,
    activeTag: 'All',
    activeDate: '',
    searchQuery: '',
    sortBy: 'newest',
    showAllOnHome: false,
    linumMode: localStorage.getItem('sistine_linum_mode') || 'relative',
    crtMode: localStorage.getItem('sistine_crt_mode') === '1',
    sidebarCollapsed: localStorage.getItem('sistine_sidebar_collapsed') === '1',
    ivyOpen: false,
    ivyItems: [],
    ivyIndex: 0,
    lastGTime: 0,
    formula: {
      model: 'tesseract',
      wire: true,
      dots: true,
      auto: true,
      yaw: 0.55,
      pitch: 0.32,
      dz: 2.75,
      speed: 0.65,
      dragging: false,
      lastX: 0,
      lastY: 0,
      modalOpen: false
    }
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatInlineTitle(rawTitle) {
    const safe = escapeHtml(rawTitle || '');
    return safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }

  function resolvePostHref(postUrl) {
    if (!postUrl) return SITE_ROOT + '/index.html';
    if (/^https?:\/\//i.test(postUrl)) return postUrl;
    return SITE_ROOT + '/' + postUrl.replace(/^\/+/, '');
  }

  function echoMessage(htmlMsg, keychord) {
    const echoEl = document.getElementById('minibufferEcho');
    const keyEl = document.getElementById('minibufferKey');
    if (echoEl) echoEl.innerHTML = htmlMsg;
    if (keyEl) keyEl.textContent = keychord || '';
  }

  function setEvilState(tagText, isCmd) {
    const el = document.getElementById('evilStateBadge');
    if (!el) return;
    el.textContent = tagText;
    el.classList.toggle('state-cmd', Boolean(isCmd));
  }

  function classifyTopicBadge(post) {
    if (post.top) return { text: 'PIN', cls: 'kw-pin' };
    const labels = post.labels || [];
    const title = (post.postTitle || '').toUpperCase();
    if (labels.includes('动态规划') || title.includes('DP')) return { text: 'DP', cls: 'kw-dp' };
    if (labels.includes('数据结构') || title.includes('线段树') || title.includes('SEGT')) return { text: 'DS', cls: 'kw-ds' };
    if (labels.includes('GAME') || title.includes('GAME')) return { text: 'GAME', cls: 'kw-game' };
    if (labels.includes('Ocaml') || title.includes('OCAML')) return { text: 'ML', cls: 'kw-fp' };
    return { text: 'SOL', cls: 'kw-note' };
  }

  function estimateReadMin(words) {
    const w = Number(words) || 600;
    return Math.max(1, Math.round(w / 420));
  }

  function formatWordShort(words) {
    const w = Number(words) || 0;
    if (!w) return '';
    return w >= 1000 ? (w / 1000).toFixed(1) + 'k' : String(w);
  }

  /* ------------------------------------------------------------------------
     Client-Side ACM C++ / OCaml Fallback Highlighter (matches render_markdown.py)
     ------------------------------------------------------------------------ */
  const CPP_KW = new Set([
    'auto','break','case','const','continue','default','do','else','enum','extern',
    'for','goto','if','register','return','sizeof','static','struct','switch','typedef',
    'union','volatile','while','alignas','alignof','and','asm','catch','class','concept',
    'const_cast','consteval','constexpr','constinit','decltype','delete','dynamic_cast',
    'explicit','false','friend','inline','mutable','namespace','new','noexcept','not',
    'nullptr','operator','or','private','protected','public','reinterpret_cast','requires',
    'static_assert','static_cast','template','this','thread_local','throw','true','try',
    'typeid','typename','using','virtual','wchar_t','xor','rep','rrep','each','elif'
  ]);

  const CPP_TY = new Set([
    'char','int','long','short','void','bool','float','double','signed','unsigned',
    'int8_t','uint8_t','int16_t','uint16_t','int32_t','uint32_t','int64_t','uint64_t',
    '__int128','size_t','ptrdiff_t','ll','ull','ld','i32','i64','u32','u64','i128','u128',
    'Int','uint','pii','pll','pdd','tuplis','vi','vl','vvi','vvl','V','vv','vvv','vc','vvc',
    'mint','mm','modint','modint998244353','modint1000000007','string','vector','pair',
    'tuple','array','set','multiset','map','multimap','unordered_set','unordered_map',
    'queue','priority_queue','pq','deque','stack','bitset','span','function','optional'
  ]);

  const CPP_CST = new Set([
    'INF','LINF','MINF','DINF','MOD','MODD','PI','NULL','EOF','INT_MAX','INT_MIN','LLONG_MAX','LLONG_MIN'
  ]);

  function highlightCppClient(rawCode) {
    const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(^[ \t]*#[ \t]*include[ \t]*(?:<[^>\n]+>|"[^"\n]+"))|(^[ \t]*#[ \t]*[a-zA-Z_]\w*)|("(?:\\.|[^"\\\n])*")|(\b(?:0[xXbB][0-9a-fA-F']+|(?:\d[\d']*(?:\.[\d']+)?|\.\d[\d']*)(?:[eEpP][+-]?\d[\d']*)?)[uUlLfF]*\b)|('(?:\\.|[^'\\\n]){1,4}')|(\b[a-zA-Z_]\w*(?=::))|(\b[a-zA-Z_]\w*\b)/gm;
    let out = '';
    let last = 0;
    let prevWord = '';
    let m;
    while ((m = re.exec(rawCode)) !== null) {
      if (m.index > last) {
        const gap = rawCode.slice(last, m.index);
        out += escapeHtml(gap);
        if (gap.trim()) prevWord = '';
      }
      const tok = m[0];
      if (m[1]) {
        out += '<span class="gd-cmt">' + escapeHtml(tok) + '</span>';
        prevWord = '';
      } else if (m[2]) {
        const im = tok.match(/^([ \t]*#[ \t]*include[ \t]*)(.*)$/);
        out += im
          ? '<span class="gd-pp">' + escapeHtml(im[1]) + '</span><span class="gd-str">' + escapeHtml(im[2]) + '</span>'
          : '<span class="gd-pp">' + escapeHtml(tok) + '</span>';
        prevWord = '';
      } else if (m[3]) {
        out += '<span class="gd-pp">' + escapeHtml(tok) + '</span>';
        prevWord = tok.trim();
      } else if (m[4] || m[6]) {
        out += '<span class="gd-str">' + escapeHtml(tok) + '</span>';
        prevWord = '';
      } else if (m[5]) {
        out += escapeHtml(tok);
        prevWord = '';
      } else if (m[7]) {
        out += '<span class="gd-ty">' + escapeHtml(tok) + '</span>';
        prevWord = '';
      } else if (m[8]) {
        const after = rawCode.slice(re.lastIndex);
        if (['struct', 'class', 'enum', 'namespace', 'typename'].includes(prevWord)) {
          out += '<span class="gd-ty">' + escapeHtml(tok) + '</span>';
        } else if (prevWord === '#define') {
          out += '<span class="gd-fn">' + escapeHtml(tok) + '</span>';
        } else if (CPP_KW.has(tok)) {
          out += '<span class="gd-kw">' + escapeHtml(tok) + '</span>';
        } else if (CPP_TY.has(tok)) {
          out += '<span class="gd-ty">' + escapeHtml(tok) + '</span>';
        } else if (CPP_CST.has(tok)) {
          out += '<span class="gd-cst">' + escapeHtml(tok) + '</span>';
        } else if ((CPP_TY.has(prevWord) || ['auto', 'inline', 'constexpr', 'static'].includes(prevWord)) && /^[ \t]*\(/.test(after)) {
          out += '<span class="gd-fn">' + escapeHtml(tok) + '</span>';
        } else {
          out += escapeHtml(tok);
        }
        prevWord = tok;
      }
      last = re.lastIndex;
    }
    if (last < rawCode.length) out += escapeHtml(rawCode.slice(last));
    return out;
  }

  /* ------------------------------------------------------------------------
     Theme, CRT, Sidebar & Line Number Modes
     ------------------------------------------------------------------------ */
  function applyFrameModes() {
    document.body.classList.toggle('crt-mode', STATE.crtMode);
    document.body.classList.toggle('sidebar-collapsed', STATE.sidebarCollapsed);
    document.body.classList.toggle('linum-off', STATE.linumMode === 'off');
    updatePostRelativeLinums();
  }

  window.sistineToggleTheme = function () {
    const cur = document.documentElement.getAttribute('data-color-mode') || 'dark';
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-color-mode', next);
    localStorage.setItem('meek_theme', next);
    const label = next === 'dark' ? 'monokai' : 'monokai-paper-light';
    const btn = document.getElementById('themeLabelSpan');
    if (btn) btn.textContent = next === 'dark' ? 'Monokai' : 'Paper';
    echoMessage('Loaded custom theme <span class="echo-hi">' + label + '</span>');
    const iframe = document.querySelector('.utterances-frame');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage(
        { type: 'set-theme', theme: next === 'dark' ? 'github-dark' : 'github-light' },
        'https://utteranc.es'
      );
    }
  };

  window.sistineToggleSidebar = function () {
    STATE.sidebarCollapsed = !STATE.sidebarCollapsed;
    localStorage.setItem('sistine_sidebar_collapsed', STATE.sidebarCollapsed ? '1' : '0');
    applyFrameModes();
    echoMessage(
      STATE.sidebarCollapsed
        ? 'delete-other-windows (<span class="echo-hi">C-x 1</span>) — Zen buffer active'
        : 'split-window-right (<span class="echo-hi">C-x 3</span>) — Sidebar restored'
    );
  };

  window.sistineCloseMobileSidebar = function () {
    document.body.classList.remove('mobile-sidebar-open');
  };

  window.sistineToggleMobileSidebar = function () {
    const isOpen = document.body.classList.toggle('mobile-sidebar-open');
    if (isOpen && STATE.formula && typeof STATE.formula.resize === 'function') {
      setTimeout(() => STATE.formula.resize(), 40);
    }
  };

  window.sistineToggleLinum = function () {
    const order = ['relative', 'absolute', 'off'];
    STATE.linumMode = order[(order.indexOf(STATE.linumMode) + 1) % order.length];
    localStorage.setItem('sistine_linum_mode', STATE.linumMode);
    applyFrameModes();
    echoMessage("display-line-numbers-type set to <span class=\"echo-hi\">'" + STATE.linumMode + '</span>');
  };

  window.sistineToggleCRT = function () {
    STATE.crtMode = !STATE.crtMode;
    localStorage.setItem('sistine_crt_mode', STATE.crtMode ? '1' : '0');
    applyFrameModes();
    echoMessage(
      'CRT scanline filter ' +
        (STATE.crtMode ? '<span class="echo-ok">enabled</span>' : 'disabled')
    );
  };

  window.sistineRandomPost = function () {
    if (!STATE.posts.length) return;
    const pick = STATE.posts[Math.floor(Math.random() * STATE.posts.length)];
    echoMessage('Jumping to random buffer: <span class="echo-hi">' + escapeHtml(pick.postTitle) + '</span>');
    window.location.href = resolvePostHref(pick.postUrl);
  };

  /* ------------------------------------------------------------------------
     Emacs Relative Line Numbers Engine
     ------------------------------------------------------------------------ */
  function updatePostRelativeLinums() {
    const rows = Array.from(document.querySelectorAll('.post-buffer-row')).filter(
      (r) => r.style.display !== 'none'
    );
    if (!rows.length) return;
    if (STATE.activeLine >= rows.length) STATE.activeLine = rows.length - 1;
    if (STATE.activeLine < 0) STATE.activeLine = 0;

    rows.forEach((row, idx) => {
      const isCurrent = idx === STATE.activeLine;
      row.classList.toggle('active-line', isCurrent);
      const cell = row.querySelector('.linum-cell');
      if (!cell) return;
      if (STATE.linumMode === 'off') {
        cell.textContent = '';
      } else if (STATE.linumMode === 'absolute') {
        cell.textContent = String(idx + 1);
      } else {
        cell.textContent = isCurrent ? String(idx + 1) : String(Math.abs(idx - STATE.activeLine));
      }
    });

    const mlPos = document.getElementById('mlLineCol');
    if (mlPos && PAGE_KIND !== 'post') {
      mlPos.textContent = '(L' + (STATE.activeLine + 1) + ', C0)';
    }
  }

  function bindRowHoverLinums(container) {
    if (!container) return;
    const rows = Array.from(container.querySelectorAll('.post-buffer-row'));
    rows.forEach((row) => {
      row.addEventListener('mouseenter', () => {
        const visible = Array.from(container.querySelectorAll('.post-buffer-row')).filter(
          (r) => r.style.display !== 'none'
        );
        const idx = visible.indexOf(row);
        if (idx !== -1) {
          STATE.activeLine = idx;
          updatePostRelativeLinums();
        }
        const title = row.getAttribute('data-raw-title') || '';
        const tags = row.getAttribute('data-tags') || '';
        echoMessage(
          'Buffer -> <span class="echo-ok">' +
            escapeHtml(title) +
            '</span>' +
            (tags ? ' <span class="echo-hi">:' + escapeHtml(tags.split(',').join(':')) + ':</span>' : '')
        );
      });
    });
  }

  /* ------------------------------------------------------------------------
     Load blogMeta.json / postList.json & Hydrate Sidebar + Dashboard + Views
     ------------------------------------------------------------------------ */
  async function loadBlogMetadata() {
    let meta = null;
    try {
      const res = await fetch(SITE_ROOT + '/blogMeta.json');
      if (res.ok) meta = await res.json();
    } catch (_) {}

    if (!meta) {
      try {
        const res2 = await fetch(SITE_ROOT + '/postList.json');
        if (res2.ok) {
          const raw = await res2.json();
          const posts = [];
          Object.keys(raw).forEach((k) => {
            if (k === 'labelColorDict') return;
            posts.push(Object.assign({ id: k, wordCount: 0, top: 0 }, raw[k]));
          });
          meta = { posts, labelColorDict: raw.labelColorDict || {} };
        }
      } catch (_) {}
    }

    if (!meta || !Array.isArray(meta.posts)) return;
    STATE.posts = meta.posts;
    STATE.labelColors = meta.labelColorDict || {};

    renderSidebarDiredTags();
    renderStatsAndHeatmap();
    enhanceExistingPostRows();

    if (PAGE_KIND === 'tag') {
      initDedicatedTagPage();
    } else if (PAGE_KIND === 'post') {
      enhancePostArticleMeta();
    }
  }

  function renderSidebarDiredTags() {
    const box = document.getElementById('diredTagList');
    if (!box) return;
    const counts = { All: STATE.posts.length };
    STATE.posts.forEach((p) => {
      (p.labels || []).forEach((lb) => {
        counts[lb] = (counts[lb] || 0) + 1;
      });
    });

    const sorted = Object.keys(counts).sort((a, b) => {
      if (a === 'All') return -1;
      if (b === 'All') return 1;
      return counts[b] - counts[a];
    });

    box.innerHTML = sorted
      .map((tag) => {
        const active = STATE.activeTag === tag ? ' active' : '';
        const labelDisp = tag === 'All' ? '*all-posts*' : tag + '/';
        return (
          '<button type="button" class="dired-tag-item' +
          active +
          '" data-tag="' +
          escapeHtml(tag) +
          '">' +
          '<span class="dired-perms">drwxr-xr-x</span>' +
          '<span class="dired-tag-name">' +
          escapeHtml(labelDisp) +
          '</span>' +
          '<span class="dired-tag-count">' +
          counts[tag] +
          '</span>' +
          '</button>'
        );
      })
      .join('');

    box.querySelectorAll('.dired-tag-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.getAttribute('data-tag') || 'All';
        if (PAGE_KIND === 'post') {
          window.location.href =
            chosen === 'All'
              ? SITE_ROOT + '/index.html'
              : SITE_ROOT + '/tag.html#' + encodeURIComponent(chosen);
          return;
        }
        STATE.activeTag = chosen;
        STATE.activeDate = '';
        STATE.showAllOnHome = true;
        renderSidebarDiredTags();
        renderFilteredPostBuffer();
        window.sistineCloseMobileSidebar();
        if (window.innerWidth <= 900) {
          const tb = document.querySelector('.buffer-toolbar');
          if (tb) tb.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        echoMessage('dired filter -> <span class="echo-hi">' + escapeHtml(chosen) + '</span>');
      });
    });
  }

  function renderStatsAndHeatmap() {
    const totalPostsEl = document.getElementById('statTotalPosts');
    const totalWordsEl = document.getElementById('statTotalWords');
    const topTagEl = document.getElementById('statTopTag');

    const totalWords = STATE.posts.reduce((acc, p) => acc + (Number(p.wordCount) || 0), 0);
    const tagCounts = {};
    STATE.posts.forEach((p) => {
      (p.labels || []).forEach((lb) => {
        tagCounts[lb] = (tagCounts[lb] || 0) + 1;
      });
    });
    const topTagEntry = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0];

    if (totalPostsEl) {
      totalPostsEl.innerHTML = STATE.posts.length + '<span class="stat-unit">buffers</span>';
    }
    if (totalWordsEl) {
      totalWordsEl.innerHTML =
        (totalWords >= 1000 ? (totalWords / 1000).toFixed(1) + 'k' : String(totalWords)) +
        '<span class="stat-unit">chars</span>';
    }
    if (topTagEl && topTagEntry) {
      topTagEl.innerHTML =
        escapeHtml(topTagEntry[0]) + '<span class="stat-unit">×' + topTagEntry[1] + '</span>';
    }

    const grid = document.getElementById('heatmapGrid');
    if (!grid) return;

    const byDate = {};
    let maxTime = Date.now();
    STATE.posts.forEach((p) => {
      const d = p.createdDate;
      if (!d) return;
      if (!byDate[d]) byDate[d] = [];
      byDate[d].push(p);
      const t = Date.parse(d + 'T00:00:00Z');
      if (!Number.isNaN(t) && t > maxTime) maxTime = t;
    });

    const endDate = new Date(maxTime);
    const endDay = endDate.getUTCDay();
    const alignedEnd = new Date(
      Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate() + (6 - endDay))
    );
    const totalDays = 52 * 7;
    const cells = [];

    for (let i = totalDays - 1; i >= 0; i--) {
      const cur = new Date(alignedEnd.getTime() - i * 86400000);
      const iso = cur.toISOString().slice(0, 10);
      const list = byDate[iso] || [];
      const count = list.length;
      const words = list.reduce((s, p) => s + (Number(p.wordCount) || 800), 0);
      let level = 0;
      if (count === 1 && words < 1500) level = 2;
      else if (count === 1 && words < 3000) level = 3;
      else if (count === 1) level = 4;
      else if (count >= 2) level = 5;

      cells.push(
        '<button type="button" class="heat-cell" data-level="' +
          level +
          '" data-date="' +
          iso +
          '" data-count="' +
          count +
          '" aria-label="' +
          iso +
          ': ' +
          count +
          ' posts"></button>'
      );
    }
    grid.innerHTML = cells.join('');

    const statusSpan = document.getElementById('heatmapHoverInfo');
    grid.querySelectorAll('.heat-cell').forEach((cell) => {
      cell.addEventListener('mouseenter', () => {
        const d = cell.getAttribute('data-date');
        const list = byDate[d] || [];
        const msg = list.length
          ? '[' + d + '] ' + list.length + ' post(s): ' + list.map((x) => x.postTitle).join(' | ')
          : '[' + d + '] 0 submissions';
        if (statusSpan) statusSpan.textContent = msg;
        echoMessage('<span class="echo-hi">' + escapeHtml(msg) + '</span>');
      });
      cell.addEventListener('click', () => {
        const d = cell.getAttribute('data-date');
        const list = byDate[d] || [];
        if (!list.length) {
          echoMessage('No posts recorded on ' + d);
          return;
        }
        if (list.length === 1) {
          window.location.href = resolvePostHref(list[0].postUrl);
          return;
        }
        STATE.activeDate = d;
        STATE.showAllOnHome = true;
        renderFilteredPostBuffer();
      });
    });
  }

  /* ------------------------------------------------------------------------
     Post Buffer Rendering & Instant Filtering (*posts.org* & tag.html)
     ------------------------------------------------------------------------ */
  function buildPostRowHTML(post, idx) {
    const badge = classifyTopicBadge(post);
    const wordsText = post.wordCount
      ? formatWordShort(post.wordCount) + ' · ' + estimateReadMin(post.wordCount) + 'm'
      : '';
    const tags = post.labels || [];
    const orgTags = tags.length ? ':' + tags.map(escapeHtml).join(':') + ':' : '';
    return (
      '<a class="post-buffer-row" href="' +
      escapeHtml(resolvePostHref(post.postUrl)) +
      '" data-raw-title="' +
      escapeHtml(post.postTitle) +
      '" data-tags="' +
      escapeHtml(tags.join(',')) +
      '">' +
      '<span class="linum-cell">' +
      (idx + 1) +
      '</span>' +
      '<div class="post-row-main">' +
      '<div class="post-row-left">' +
      '<span class="org-todo-kw ' +
      badge.cls +
      '">' +
      badge.text +
      '</span>' +
      '<span class="post-row-title">' +
      formatInlineTitle(post.postTitle) +
      '</span>' +
      '</div>' +
      '<div class="post-row-right">' +
      (orgTags ? '<span class="org-tag-group">' + orgTags + '</span>' : '') +
      (wordsText ? '<span class="post-word-meta">' + escapeHtml(wordsText) + '</span>' : '') +
      '<span class="org-timestamp">&lt;' +
      escapeHtml(post.createdDate || '') +
      '&gt;</span>' +
      '</div>' +
      '</div>' +
      '</a>'
    );
  }

  function enhanceExistingPostRows() {
    const container = document.getElementById('postBufferList');
    if (!container) return;
    const byUrl = {};
    STATE.posts.forEach((p) => {
      byUrl[p.postUrl] = p;
    });
    container.querySelectorAll('.post-buffer-row').forEach((row) => {
      const rawTitle = row.getAttribute('data-raw-title');
      const titleEl = row.querySelector('.post-row-title');
      if (rawTitle && titleEl) {
        titleEl.innerHTML = formatInlineTitle(rawTitle);
      }
      const relUrl = row.getAttribute('data-post-url') || '';
      const matched = byUrl[relUrl];
      if (matched) {
        const badgeEl = row.querySelector('.org-todo-kw');
        if (badgeEl) {
          const b = classifyTopicBadge(matched);
          badgeEl.className = 'org-todo-kw ' + b.cls;
          badgeEl.textContent = b.text;
        }
        const wordEl = row.querySelector('.post-word-meta');
        if (wordEl && matched.wordCount) {
          wordEl.textContent =
            formatWordShort(matched.wordCount) + ' · ' + estimateReadMin(matched.wordCount) + 'm';
        }
      }
    });
    bindRowHoverLinums(container);
    updatePostRelativeLinums();

    const showAllBtn = document.getElementById('btnShowAllPosts');
    if (showAllBtn && STATE.posts.length) {
      showAllBtn.textContent = 'All (' + STATE.posts.length + ')';
    }
  }

  function renderFilteredPostBuffer() {
    const container = document.getElementById('postBufferList');
    if (!container || !STATE.posts.length) return;

    const q = STATE.searchQuery.trim().toLowerCase();
    let list = STATE.posts.filter((p) => {
      if (STATE.activeTag !== 'All' && !(p.labels || []).includes(STATE.activeTag)) return false;
      if (STATE.activeDate && p.createdDate !== STATE.activeDate) return false;
      if (!q) return true;
      const hay = (p.postTitle + ' ' + (p.labels || []).join(' ') + ' ' + (p.createdDate || '')).toLowerCase();
      return q.split(/\s+/).every((tok) => hay.includes(tok));
    });

    if (STATE.sortBy === 'words') {
      list = list.slice().sort((a, b) => (Number(b.wordCount) || 0) - (Number(a.wordCount) || 0));
    } else if (STATE.sortBy === 'title') {
      list = list.slice().sort((a, b) => (a.postTitle || '').localeCompare(b.postTitle || '', 'zh-CN'));
    } else {
      list = list
        .slice()
        .sort((a, b) => (b.top || 0) - (a.top || 0) || (b.createdAt || 0) - (a.createdAt || 0));
    }

    if (!list.length) {
      container.innerHTML =
        '<div class="empty-buffer-msg">;; Search failed: no matching buffers for "' +
        escapeHtml(STATE.searchQuery || STATE.activeTag) +
        '" — press [Reset] to clear filter.</div>';
    } else {
      container.innerHTML = list.map((p, idx) => buildPostRowHTML(p, idx)).join('');
    }

    const pagination = document.getElementById('ssrPagination');
    if (pagination) {
      pagination.style.display =
        STATE.showAllOnHome || q || STATE.activeTag !== 'All' || STATE.activeDate ? 'none' : '';
    }

    const filterStatus = document.getElementById('activeFilterBadge');
    if (filterStatus) {
      const parts = [];
      if (STATE.activeTag !== 'All') parts.push('tag:' + STATE.activeTag);
      if (STATE.activeDate) parts.push('date:' + STATE.activeDate);
      if (q) parts.push('query:"' + STATE.searchQuery.trim() + '"');
      filterStatus.textContent = parts.length
        ? '[' + list.length + '/' + STATE.posts.length + ' • ' + parts.join(' ') + ']'
        : '[' + list.length + ' buffers]';
    }

    STATE.activeLine = 0;
    bindRowHoverLinums(container);
    updatePostRelativeLinums();
  }

  function initListToolbarControls() {
    const searchInput = document.getElementById('isearchInput');
    const clearBtn = document.getElementById('isearchClear');
    const showAllBtn = document.getElementById('btnShowAllPosts');
    const sortBtn = document.getElementById('btnCycleSort');

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        STATE.searchQuery = searchInput.value;
        STATE.showAllOnHome = true;
        renderFilteredPostBuffer();
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        STATE.searchQuery = '';
        STATE.activeTag = 'All';
        STATE.activeDate = '';
        if (searchInput) searchInput.value = '';
        renderSidebarDiredTags();
        renderFilteredPostBuffer();
        echoMessage('Mark deactivated; buffer filter cleared');
      });
    }
    if (showAllBtn) {
      showAllBtn.addEventListener('click', () => {
        STATE.showAllOnHome = true;
        showAllBtn.classList.add('active');
        renderFilteredPostBuffer();
        echoMessage('Loaded all ' + STATE.posts.length + ' buffers into *posts.org*');
      });
    }
    if (sortBtn) {
      sortBtn.addEventListener('click', () => {
        const modes = ['newest', 'words', 'title'];
        const labels = { newest: 'Sort: Date', words: 'Sort: Length', title: 'Sort: Name' };
        STATE.sortBy = modes[(modes.indexOf(STATE.sortBy) + 1) % modes.length];
        STATE.showAllOnHome = true;
        sortBtn.textContent = labels[STATE.sortBy];
        renderFilteredPostBuffer();
        echoMessage('Buffer sorted by <span class="echo-hi">' + STATE.sortBy + '</span>');
      });
    }
  }

  function initDedicatedTagPage() {
    const chipWrap = document.getElementById('tagChipCloud');
    const counts = { All: STATE.posts.length };
    STATE.posts.forEach((p) => {
      (p.labels || []).forEach((lb) => {
        counts[lb] = (counts[lb] || 0) + 1;
      });
    });

    const hashTag = decodeURIComponent((window.location.hash || '').replace(/^#/, ''));
    if (hashTag) {
      if (counts[hashTag] !== undefined) STATE.activeTag = hashTag;
      else {
        STATE.searchQuery = hashTag;
        const inp = document.getElementById('isearchInput');
        if (inp) inp.value = hashTag;
      }
    }

    function drawChips() {
      if (!chipWrap) return;
      const sorted = Object.keys(counts).sort((a, b) => {
        if (a === 'All') return -1;
        if (b === 'All') return 1;
        return counts[b] - counts[a];
      });
      chipWrap.innerHTML = sorted
        .map((lb) => {
          const act = STATE.activeTag === lb ? ' active' : '';
          return (
            '<button type="button" class="tag-chip-btn' +
            act +
            '" data-chip="' +
            escapeHtml(lb) +
            '">:' +
            escapeHtml(lb) +
            ': (' +
            counts[lb] +
            ')</button>'
          );
        })
        .join('');
      chipWrap.querySelectorAll('.tag-chip-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const lb = btn.getAttribute('data-chip') || 'All';
          STATE.activeTag = lb;
          window.location.hash = lb === 'All' ? '' : '#' + encodeURIComponent(lb);
          drawChips();
          renderSidebarDiredTags();
          renderFilteredPostBuffer();
        });
      });
    }

    drawChips();
    renderSidebarDiredTags();
    renderFilteredPostBuffer();
  }

  /* ------------------------------------------------------------------------
     3D Perspective Projection Wireframe Engine (x' = x/z, y' = y/z)
     ------------------------------------------------------------------------ */
  function build3DMeshes() {
    const tVerts = [];
    const tEdges = [];
    for (let i = 0; i < 8; i++) {
      const sx = i & 1 ? 1 : -1;
      const sy = i & 2 ? 1 : -1;
      const sz = i & 4 ? 1 : -1;
      tVerts.push({ x: sx * 0.72, y: sy * 0.72, z: sz * 0.72 });
      tVerts.push({ x: sx * 0.34, y: sy * 0.34, z: sz * 0.34 });
      tEdges.push([i * 2, i * 2 + 1, 1]);
    }
    for (let i = 0; i < 8; i++) {
      for (let b = 0; b < 3; b++) {
        const j = i ^ (1 << b);
        if (i < j) {
          tEdges.push([i * 2, j * 2, 0]);
          tEdges.push([i * 2 + 1, j * 2 + 1, 1]);
        }
      }
    }

    const sVerts = [];
    const sEdges = [];
    const levels = [
      [{ x: 0, y: 0.78, z: 0 }],
      [
        { x: -0.45, y: 0.26, z: -0.22 },
        { x: 0.45, y: 0.26, z: 0.22 }
      ],
      [
        { x: -0.68, y: -0.24, z: -0.42 },
        { x: -0.22, y: -0.24, z: 0.14 },
        { x: 0.22, y: -0.24, z: -0.14 },
        { x: 0.68, y: -0.24, z: 0.42 }
      ],
      [
        { x: -0.78, y: -0.72, z: -0.56 },
        { x: -0.56, y: -0.72, z: -0.2 },
        { x: -0.32, y: -0.72, z: 0.28 },
        { x: -0.1, y: -0.72, z: 0.02 },
        { x: 0.1, y: -0.72, z: -0.02 },
        { x: 0.32, y: -0.72, z: -0.28 },
        { x: 0.56, y: -0.72, z: 0.2 },
        { x: 0.78, y: -0.72, z: 0.56 }
      ]
    ];
    const offsets = [];
    levels.forEach((lv) => {
      offsets.push(sVerts.length);
      lv.forEach((v) => sVerts.push(v));
    });
    for (let l = 0; l < levels.length - 1; l++) {
      for (let k = 0; k < levels[l].length; k++) {
        const pIdx = offsets[l] + k;
        const c1 = offsets[l + 1] + k * 2;
        const c2 = offsets[l + 1] + k * 2 + 1;
        sEdges.push([pIdx, c1, l === 0 ? 1 : 0]);
        sEdges.push([pIdx, c2, l === 0 ? 1 : 0]);
      }
    }
    for (let k = 0; k < 7; k++) {
      sEdges.push([offsets[3] + k, offsets[3] + k + 1, 0]);
    }

    const dVerts = [];
    const dEdges = [];
    const N = 3;
    for (let x = 0; x < N; x++) {
      for (let y = 0; y < N; y++) {
        for (let z = 0; z < N; z++) {
          dVerts.push({
            x: (x - 1) * 0.58,
            y: (y - 1) * 0.58,
            z: (z - 1) * 0.58
          });
        }
      }
    }
    const idx3 = (x, y, z) => x * 9 + y * 3 + z;
    const optPath = new Set(['0,0,0-1,0,0', '1,0,0-1,1,0', '1,1,0-1,1,1', '1,1,1-2,1,1', '2,1,1-2,2,1', '2,2,1-2,2,2']);
    for (let x = 0; x < N; x++) {
      for (let y = 0; y < N; y++) {
        for (let z = 0; z < N; z++) {
          const a = idx3(x, y, z);
          if (x + 1 < N) {
            const key = x + ',' + y + ',' + z + '-' + (x + 1) + ',' + y + ',' + z;
            dEdges.push([a, idx3(x + 1, y, z), optPath.has(key) ? 1 : 0]);
          }
          if (y + 1 < N) {
            const key = x + ',' + y + ',' + z + '-' + x + ',' + (y + 1) + ',' + z;
            dEdges.push([a, idx3(x, y + 1, z), optPath.has(key) ? 1 : 0]);
          }
          if (z + 1 < N) {
            const key = x + ',' + y + ',' + z + '-' + x + ',' + y + ',' + (z + 1);
            dEdges.push([a, idx3(x, y, z + 1), optPath.has(key) ? 1 : 0]);
          }
        }
      }
    }

    const rVerts = [];
    const rEdges = [];
    const U = 14;
    const V = 8;
    const R = 0.62;
    const r = 0.26;
    for (let i = 0; i < U; i++) {
      const u = (i / U) * Math.PI * 2;
      for (let j = 0; j < V; j++) {
        const v = (j / V) * Math.PI * 2;
        rVerts.push({
          x: (R + r * Math.cos(v)) * Math.cos(u),
          y: r * Math.sin(v),
          z: (R + r * Math.cos(v)) * Math.sin(u)
        });
        const cur = i * V + j;
        const nextU = ((i + 1) % U) * V + j;
        const nextV = i * V + ((j + 1) % V);
        rEdges.push([cur, nextU, j % 4 === 0 ? 1 : 0]);
        rEdges.push([cur, nextV, 0]);
      }
    }

    return {
      tesseract: { name: 'tesseract', verts: tVerts, edges: tEdges },
      segtree: { name: 'seg-tree', verts: sVerts, edges: sEdges },
      dpdag: { name: 'dp-dag', verts: dVerts, edges: dEdges },
      torus: { name: 'torus', verts: rVerts, edges: rEdges }
    };
  }

  function initFormula3D() {
    const smallCanvas = document.getElementById('formulaCanvas');
    const modalCanvas = document.getElementById('formulaModalCanvas');
    if (!smallCanvas && !modalCanvas) return;

    const MESHES = build3DMeshes();

    function attachDrag(canvas) {
      if (!canvas) return;
      const start = (x, y) => {
        STATE.formula.dragging = true;
        STATE.formula.lastX = x;
        STATE.formula.lastY = y;
      };
      const move = (x, y) => {
        if (!STATE.formula.dragging) return;
        const dx = x - STATE.formula.lastX;
        const dy = y - STATE.formula.lastY;
        STATE.formula.lastX = x;
        STATE.formula.lastY = y;
        STATE.formula.yaw += dx * 0.012;
        STATE.formula.pitch = Math.max(-1.45, Math.min(1.45, STATE.formula.pitch + dy * 0.012));
      };
      const stop = () => {
        STATE.formula.dragging = false;
      };

      canvas.addEventListener('mousedown', (e) => start(e.clientX, e.clientY));
      window.addEventListener('mousemove', (e) => move(e.clientX, e.clientY));
      window.addEventListener('mouseup', stop);

      canvas.addEventListener(
        'touchstart',
        (e) => {
          if (e.touches.length === 1) start(e.touches[0].clientX, e.touches[0].clientY);
        },
        { passive: true }
      );
      canvas.addEventListener(
        'touchmove',
        (e) => {
          if (e.touches.length === 1) move(e.touches[0].clientX, e.touches[0].clientY);
        },
        { passive: true }
      );
      canvas.addEventListener('touchend', stop);
    }

    attachDrag(smallCanvas);
    attachDrag(modalCanvas);

    function drawOnCanvas(canvas) {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext('2d');
      const isLight = document.documentElement.getAttribute('data-color-mode') === 'light';

      ctx.fillStyle = isLight ? '#ebe8de' : '#1e1f1c';
      ctx.fillRect(0, 0, w, h);

      const mesh = MESHES[STATE.formula.model] || MESHES.tesseract;
      const cy = Math.cos(STATE.formula.yaw);
      const sy = Math.sin(STATE.formula.yaw);
      const cp = Math.cos(STATE.formula.pitch);
      const sp = Math.sin(STATE.formula.pitch);
      const aspect = h / w;
      const scale = 1.32;

      const projected = mesh.verts.map((v) => {
        const x1 = v.x * cy - v.z * sy;
        const z1 = v.x * sy + v.z * cy;
        const y2 = v.y * cp - z1 * sp;
        const z2 = v.y * sp + z1 * cp + STATE.formula.dz;
        const invZ = 1 / Math.max(0.25, z2);
        const px = x1 * invZ * scale * aspect;
        const py = y2 * invZ * scale;
        return {
          sx: (px + 1) * 0.5 * w,
          sy: (1 - (py + 1) * 0.5) * h,
          z: z2
        };
      });

      if (STATE.formula.wire) {
        ctx.lineWidth = Math.max(1, 1.25 * dpr);
        mesh.edges.forEach((e) => {
          const a = projected[e[0]];
          const b = projected[e[1]];
          const hi = e[2] === 1;
          ctx.strokeStyle = hi
            ? isLight
              ? '#007799'
              : '#66d9ef'
            : isLight
            ? '#0d8562'
            : '#5fe1a8';
          ctx.globalAlpha = hi ? 0.94 : 0.78;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
      }

      if (STATE.formula.dots) {
        const dotSize = Math.max(2.5, 3.4 * dpr);
        projected.forEach((p) => {
          ctx.fillStyle = isLight ? '#8f6800' : '#e6db74';
          ctx.fillRect(p.sx - dotSize * 0.5, p.sy - dotSize * 0.5, dotSize, dotSize);
        });
      }
    }

    let lastTs = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (STATE.formula.auto && !STATE.formula.dragging) {
        STATE.formula.yaw += dt * STATE.formula.speed;
      }
      drawOnCanvas(smallCanvas);
      if (STATE.formula.modalOpen) drawOnCanvas(modalCanvas);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);

    document.querySelectorAll('[data-formula-model]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.getAttribute('data-formula-model');
        STATE.formula.model = m;
        document.querySelectorAll('[data-formula-model]').forEach((b) => {
          b.classList.toggle('active', b.getAttribute('data-formula-model') === m);
        });
        const label = document.getElementById('formulaMeshName');
        if (label) label.textContent = MESHES[m] ? MESHES[m].name : m;
        echoMessage("formula.c: loaded mesh <span class=\"echo-hi\">'" + escapeHtml(m) + '</span>');
      });
    });

    const btnAuto = document.getElementById('btnFormulaAuto');
    if (btnAuto) {
      btnAuto.addEventListener('click', () => {
        STATE.formula.auto = !STATE.formula.auto;
        btnAuto.classList.toggle('active', STATE.formula.auto);
      });
    }
    const btnWire = document.getElementById('btnFormulaWire');
    if (btnWire) {
      btnWire.addEventListener('click', () => {
        STATE.formula.wire = !STATE.formula.wire;
        btnWire.classList.toggle('active', STATE.formula.wire);
      });
    }

    const dzSlider = document.getElementById('formulaDzRange');
    if (dzSlider) {
      dzSlider.addEventListener('input', () => {
        STATE.formula.dz = parseFloat(dzSlider.value) || 2.75;
      });
    }
    const speedSlider = document.getElementById('formulaSpeedRange');
    if (speedSlider) {
      speedSlider.addEventListener('input', () => {
        STATE.formula.speed = parseFloat(speedSlider.value) || 0.65;
      });
    }
  }

  /* ------------------------------------------------------------------------
     Competitive Programming OJ Verdict Button
     ------------------------------------------------------------------------ */
  const JUDGE_EVENTS = [
    { pill: 'AC', cls: 'verdict-ac', msg: 'Accepted (4ms, 3.2MB) — 样例全过直接一发入魂！' },
    { pill: 'AC', cls: 'verdict-ac', msg: 'Accepted (18ms) — 换根 DP 状态转移零瑕疵！' },
    { pill: 'WA', cls: 'verdict-wa', msg: 'Wrong Answer on test 2 — 十年 OI 一场空，不开 long long 见祖宗。' },
    { pill: 'WA', cls: 'verdict-wa', msg: 'Wrong Answer on test 59 — 模数 998244353 写成了 1000000007！' },
    { pill: 'TLE', cls: 'verdict-tle', msg: 'Time Limit Exceeded — 凸数列没用 min-plus 卷积，O(N²) 超时。' },
    { pill: 'EMACS', cls: 'verdict-emacs', msg: 'M-x compile: g++ -O2 -std=c++20 -Wall sol.cpp — Compilation finished.' },
    { pill: 'OCAML', cls: 'verdict-emacs', msg: 'utop # let solve = List.fold_left monoid_op e xs — val solve : int = 42' },
    { pill: 'AC', cls: 'verdict-ac', msg: 'Accepted (1ms) — 幺半群满足结合律，懒标记下传稳稳通过！' },
    { pill: 'RE', cls: 'verdict-re', msg: 'Runtime Error (SIGSEGV) — 线段树数组只开了 2*N 没开 4*N！' },
    { pill: 'TLE', cls: 'verdict-tle', msg: 'TLE on pretest 12 — std::endl 忘改成 "\\n"，喜提罚时 +20。' },
    { pill: 'EMACS', cls: 'verdict-emacs', msg: 'gruber-darker-theme loaded • Fira Code Retina • relative line numbers ON.' },
    { pill: 'AC', cls: 'verdict-ac', msg: 'AtCoder Rating +48 — 状态火热，继续上分！' }
  ];

  function initJudgeButton() {
    const btn = document.getElementById('judgeSubmitBtn');
    const countEl = document.getElementById('judgeCounterBadge');
    const lineEl = document.getElementById('judgeVerdictLine');
    if (!btn || !countEl || !lineEl) return;

    let clicks = parseInt(localStorage.getItem('sistine_judge_clicks') || '0', 10) || 0;
    countEl.textContent = '#' + clicks;

    window.sistineJudgeClick = function () {
      clicks += 1;
      localStorage.setItem('sistine_judge_clicks', String(clicks));
      countEl.textContent = '#' + clicks;

      let ev;
      if (clicks === 1) {
        ev = { pill: 'AC', cls: 'verdict-ac', msg: 'First submission Accepted (0ms)!' };
      } else if (clicks === 42) {
        ev = { pill: '42', cls: 'verdict-tle', msg: 'Milestone #42 — 宇宙、生命与动态规划的终极答案！' };
      } else if (clicks % 25 === 0) {
        ev = { pill: 'AK!', cls: 'verdict-ac', msg: 'Milestone #' + clicks + ' — 全场穿题 AK！Rating 暴涨！' };
      } else {
        ev = JUDGE_EVENTS[Math.floor(Math.random() * JUDGE_EVENTS.length)];
      }

      lineEl.innerHTML =
        '<span class="verdict-pill ' + ev.cls + '">[' + escapeHtml(ev.pill) + ']</span>' + escapeHtml(ev.msg);
      echoMessage(
        'Submission #' +
          clicks +
          ' -> <span class="echo-hi">[' +
          escapeHtml(ev.pill) +
          ']</span> ' +
          escapeHtml(ev.msg)
      );
    };

    btn.addEventListener('click', window.sistineJudgeClick);
  }

  /* ------------------------------------------------------------------------
     Article Reading Enhancements (post.html): Imenu TOC, ACM C++ Code Buffers
     ------------------------------------------------------------------------ */
  function detectCodeMode(node, pre) {
    const attrMode = node.getAttribute && node.getAttribute('data-emacs-mode');
    if (attrMode) return attrMode;
    const s = ((node.className || '') + ' ' + (pre.className || '')).toLowerCase();
    if (s.includes('c++') || s.includes('cpp') || s.includes('-c')) return 'acm-c++-mode • C++';
    if (s.includes('ocaml') || s.includes('ml')) return 'tuareg-mode • OCaml';
    if (s.includes('python') || s.includes('py')) return 'python-mode • Python';
    if (s.includes('haskell')) return 'haskell-mode • Haskell';
    if (s.includes('typst')) return 'typst-ts-mode • Typst';
    if (s.includes('rust')) return 'rust-mode • Rust';
    if (s.includes('sh') || s.includes('bash')) return 'sh-mode • Shell';
    return 'fundamental-mode • Text';
  }

  function initPostArticleFeatures() {
    if (PAGE_KIND !== 'post') return;

    const titleEl = document.getElementById('articleMainTitle');
    if (titleEl) {
      const raw = titleEl.getAttribute('data-raw-title') || titleEl.textContent;
      titleEl.innerHTML = formatInlineTitle(raw);
    }

    const body = document.getElementById('postBody');
    if (!body) return;

    const rawPreBlocks = Array.from(body.querySelectorAll('div.highlight, pre.notranslate'));
    const handledPres = new Set();

    rawPreBlocks.forEach((node) => {
      const pre = node.tagName === 'PRE' ? node : node.querySelector('pre');
      if (!pre || handledPres.has(pre)) return;
      handledPres.add(pre);

      const wrapperTarget = node.classList.contains('highlight') ? node : pre;
      const modeName = detectCodeMode(wrapperTarget, pre);
      const rawText = pre.innerText.replace(/\n$/, '');
      const lineCount = Math.max(1, rawText.split('\n').length);

      // If a code block came from legacy un-tokenized HTML (e.g. .pl-* spans), re-highlight cleanly with ACM C++ lexer
      if (pre.getAttribute('data-pre-highlighted') !== '1' && modeName.includes('C++')) {
        pre.innerHTML = highlightCppClient(rawText);
        pre.setAttribute('data-pre-highlighted', '1');
      }

      const frame = document.createElement('div');
      frame.className = 'code-buffer-frame';

      const bar = document.createElement('div');
      bar.className = 'code-buffer-bar';
      bar.innerHTML =
        '<span class="code-mode-label">' +
        escapeHtml(modeName) +
        ' <span style="color:var(--gd-quartz);font-weight:400;">(' +
        lineCount +
        'L)</span></span>' +
        '<div class="code-bar-actions">' +
        '<button type="button" class="code-copy-btn">M-w Copy</button>' +
        '</div>';

      const scrollArea = document.createElement('div');
      scrollArea.className = 'code-scroll-area';

      const gutter = document.createElement('div');
      gutter.className = 'code-linum-gutter';
      const spans = [];
      for (let i = 1; i <= lineCount; i++) {
        spans.push('<span data-line="' + i + '">' + i + '</span>');
      }
      gutter.innerHTML = spans.join('');

      wrapperTarget.parentNode.insertBefore(frame, wrapperTarget);
      frame.appendChild(bar);
      frame.appendChild(scrollArea);
      scrollArea.appendChild(gutter);
      scrollArea.appendChild(pre);
      if (wrapperTarget !== pre && wrapperTarget.parentNode) {
        wrapperTarget.parentNode.removeChild(wrapperTarget);
      }

      pre.addEventListener('mousemove', (e) => {
        if (STATE.linumMode !== 'relative') return;
        const rect = pre.getBoundingClientRect();
        const lineH = 13.5 * 1.6;
        const curLine = Math.min(
          lineCount,
          Math.max(1, Math.floor((e.clientY - rect.top - 12) / lineH) + 1)
        );
        Array.from(gutter.children).forEach((sp, idx) => {
          const ln = idx + 1;
          sp.classList.toggle('active', ln === curLine);
          sp.textContent = ln === curLine ? String(ln) : String(Math.abs(ln - curLine));
        });
      });

      pre.addEventListener('mouseleave', () => {
        Array.from(gutter.children).forEach((sp, idx) => {
          sp.classList.remove('active');
          sp.textContent = String(idx + 1);
        });
      });

      const copyBtn = bar.querySelector('.code-copy-btn');
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(rawText).then(() => {
          copyBtn.textContent = 'Copied!';
          copyBtn.classList.add('copied');
          echoMessage('Saved ' + lineCount + ' lines to kill-ring (<span class="echo-ok">M-w</span>)');
          setTimeout(() => {
            copyBtn.textContent = 'M-w Copy';
            copyBtn.classList.remove('copied');
          }, 1800);
        });
      });
    });

    const headings = Array.from(body.querySelectorAll('h1, h2, h3, h4'));
    const imenuList = document.getElementById('imenuList');
    const imenuSidebar = document.getElementById('imenuSidebar');
    const mobileImenuBtn = document.getElementById('mobileImenuBtn');

    if (headings.length && imenuList) {
      imenuList.innerHTML = headings
        .map((h, idx) => {
          if (!h.id) {
            h.id = 'sec-' + idx + '-' + h.textContent.trim().replace(/\s+/g, '-').slice(0, 32);
          }
          const depth = Math.min(4, Math.max(1, parseInt(h.tagName.slice(1), 10) || 2));
          return (
            '<a class="imenu-link imenu-depth-' +
            depth +
            '" href="#' +
            escapeHtml(h.id) +
            '" data-target-id="' +
            escapeHtml(h.id) +
            '">' +
            escapeHtml(h.textContent.trim()) +
            '</a>'
          );
        })
        .join('');

      if (mobileImenuBtn && imenuSidebar) {
        mobileImenuBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          imenuSidebar.classList.toggle('mobile-open');
        });
        document.addEventListener('click', (e) => {
          if (
            imenuSidebar.classList.contains('mobile-open') &&
            !imenuSidebar.contains(e.target) &&
            e.target !== mobileImenuBtn
          ) {
            imenuSidebar.classList.remove('mobile-open');
          }
        });
      }
    } else if (imenuList) {
      imenuList.innerHTML = '<span style="color:var(--gd-dim);font-size:11.5px;">;; (No headings)</span>';
    }

    const progressBar = document.getElementById('readingProgressBar');
    function onScrollSpy() {
      const docEl = document.documentElement;
      const scrollTop = window.scrollY || docEl.scrollTop;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, Math.round((scrollTop / maxScroll) * 100)));
      if (progressBar) progressBar.style.width = pct + '%';

      const mlPct = document.getElementById('mlScrollPct');
      if (mlPct) mlPct.textContent = pct === 0 ? 'Top' : pct >= 99 ? 'Bot' : pct + '%';

      const mlPos = document.getElementById('mlLineCol');
      if (mlPos && PAGE_KIND === 'post') {
        const approxLine = Math.max(1, Math.round(scrollTop / 26) + 1);
        mlPos.textContent = '(L' + approxLine + ', C0)';
      }

      if (headings.length && imenuList) {
        let activeId = headings[0].id;
        for (const h of headings) {
          if (h.getBoundingClientRect().top <= 110) activeId = h.id;
        }
        imenuList.querySelectorAll('.imenu-link').forEach((lk) => {
          lk.classList.toggle('active', lk.getAttribute('data-target-id') === activeId);
        });
      }
    }
    window.addEventListener('scroll', onScrollSpy, { passive: true });
    onScrollSpy();
  }

  function enhancePostArticleMeta() {
    const rawTitleEl = document.getElementById('articleMainTitle');
    const curTitle = rawTitleEl ? rawTitleEl.getAttribute('data-raw-title') : '';
    const idx = STATE.posts.findIndex((p) => p.postTitle === curTitle);
    if (idx === -1) return;

    const cur = STATE.posts[idx];
    const dateEl = document.getElementById('propCreatedDate');
    const wordsEl = document.getElementById('propWordCount');
    const tagsEl = document.getElementById('propTagLinks');

    if (dateEl && cur.createdDate) dateEl.textContent = '<' + cur.createdDate + '>';
    if (wordsEl && cur.wordCount) {
      wordsEl.textContent = cur.wordCount + ' 字 (~' + estimateReadMin(cur.wordCount) + ' min)';
    }
    if (tagsEl && (cur.labels || []).length) {
      tagsEl.innerHTML =
        cur.labels
          .map(
            (lb) =>
              '<a class="org-tag" href="' +
              SITE_ROOT +
              '/tag.html#' +
              encodeURIComponent(lb) +
              '">:' +
              escapeHtml(lb) +
              '</a>'
          )
          .join('') + ':';
    }

    const navWrap = document.getElementById('postPrevNextNav');
    if (!navWrap) return;
    const newer = idx > 0 ? STATE.posts[idx - 1] : null;
    const older = idx + 1 < STATE.posts.length ? STATE.posts[idx + 1] : null;
    STATE.newerPost = newer;
    STATE.olderPost = older;

    navWrap.innerHTML =
      (older
        ? '<a class="prev-next-card" href="' +
          escapeHtml(resolvePostHref(older.postUrl)) +
          '"><span class="pn-dir">← Older Buffer [</span><span class="pn-title">' +
          formatInlineTitle(older.postTitle) +
          '</span></a>'
        : '<div class="prev-next-card" style="opacity:0.45"><span class="pn-dir">← Older Buffer</span><span class="pn-title">Beginning of archive</span></div>') +
      (newer
        ? '<a class="prev-next-card align-right" href="' +
          escapeHtml(resolvePostHref(newer.postUrl)) +
          '"><span class="pn-dir">] Newer Buffer →</span><span class="pn-title">' +
          formatInlineTitle(newer.postTitle) +
          '</span></a>'
        : '<div class="prev-next-card align-right" style="opacity:0.45"><span class="pn-dir">Newer Buffer →</span><span class="pn-title">Latest buffer</span></div>');
  }

  /* ------------------------------------------------------------------------
     Multi-OJ (AtCoder / Codeforces / Yukicoder) & GitHub Tracing (*oj-trace*)
     ------------------------------------------------------------------------ */
  function drawSparkline(canvas, history, strokeColor) {
    if (!canvas || !Array.isArray(history) || history.length < 2) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(120, Math.round((rect.width || 136) * dpr));
    const h = Math.max(36, Math.round((rect.height || 44) * dpr));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const vals = history.map((p) => Number(p.rating) || 0);
    const mn = Math.min(...vals);
    const mx = Math.max(...vals);
    const span = Math.max(1, mx - mn);
    const padX = 5 * dpr;
    const padY = 6 * dpr;

    const coords = vals.map((v, i) => ({
      x: padX + (i / (vals.length - 1)) * (w - padX * 2),
      y: h - padY - ((v - mn) / span) * (h - padY * 2)
    }));

    ctx.beginPath();
    coords.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.lineTo(coords[coords.length - 1].x, h);
    ctx.lineTo(coords[0].x, h);
    ctx.closePath();
    ctx.fillStyle = strokeColor;
    ctx.globalAlpha = 0.14;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.beginPath();
    coords.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.6 * dpr;
    ctx.stroke();

    const last = coords[coords.length - 1];
    ctx.fillStyle = '#e6db74';
    ctx.beginPath();
    ctx.arc(last.x, last.y, 2.6 * dpr, 0, Math.PI * 2);
    ctx.fill();
  }

  function bindInteractiveModalCurve(canvasId, hoverId, history, strokeColor) {
    const canvas = document.getElementById(canvasId);
    const hoverEl = document.getElementById(hoverId);
    if (!canvas || !Array.isArray(history) || history.length < 2) return;

    function render(highlightIdx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, Math.round((rect.width || 440) * dpr));
      const h = Math.max(110, Math.round((rect.height || 150) * dpr));
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      const isLight = document.documentElement.getAttribute('data-color-mode') === 'light';

      ctx.fillStyle = isLight ? '#faf8f2' : '#272822';
      ctx.fillRect(0, 0, w, h);

      const vals = history.map((p) => Number(p.rating) || 0);
      const mn = Math.floor(Math.min(...vals, 400) / 200) * 200;
      const mx = Math.ceil((Math.max(...vals) + 120) / 200) * 200;
      const span = Math.max(200, mx - mn);
      const padL = 36 * dpr;
      const padR = 12 * dpr;
      const padY = 14 * dpr;

      ctx.font = Math.round(10 * dpr) + 'px "Fira Code", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let g = mn; g <= mx; g += 400) {
        const gy = h - padY - ((g - mn) / span) * (h - padY * 2);
        ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, gy);
        ctx.lineTo(w - padR, gy);
        ctx.stroke();
        ctx.fillStyle = '#75715e';
        ctx.fillText(String(g), padL - 5 * dpr, gy);
      }

      const coords = vals.map((v, i) => ({
        x: padL + (i / (vals.length - 1)) * (w - padL - padR),
        y: h - padY - ((v - mn) / span) * (h - padY * 2)
      }));

      ctx.beginPath();
      coords.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.9 * dpr;
      ctx.stroke();

      coords.forEach((pt, i) => {
        const isHi = i === highlightIdx || (highlightIdx === -1 && i === coords.length - 1);
        ctx.fillStyle = isHi ? '#e6db74' : strokeColor;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, (isHi ? 3.8 : 2.2) * dpr, 0, Math.PI * 2);
        ctx.fill();

        if (i === highlightIdx) {
          ctx.strokeStyle = 'rgba(230,219,116,0.45)';
          ctx.lineWidth = 1 * dpr;
          ctx.beginPath();
          ctx.moveTo(pt.x, padY * 0.5);
          ctx.lineTo(pt.x, h - padY * 0.5);
          ctx.stroke();
        }
      });
    }

    render(-1);
    canvas._redrawCurve = () => render(-1);

    function inspectAtClientX(clientX) {
      const rect = canvas.getBoundingClientRect();
      const relX = Math.max(0, Math.min(1, (clientX - rect.left - 36) / Math.max(1, rect.width - 48)));
      const idx = Math.min(history.length - 1, Math.max(0, Math.round(relX * (history.length - 1))));
      render(idx);
      const item = history[idx];
      if (hoverEl && item) {
        const diff = (item.rating || 0) - (item.old || 0);
        const sign = diff >= 0 ? '+' + diff : String(diff);
        hoverEl.textContent =
          '[' +
          (item.date || '') +
          '] ' +
          (item.contest || '') +
          ': ' +
          item.rating +
          ' (' +
          sign +
          ')' +
          (item.perf ? ' • Perf ' + item.perf : '') +
          (item.place ? ' • #' + item.place : '');
      }
    }

    canvas.onmousemove = (e) => inspectAtClientX(e.clientX);
    canvas.onmouseleave = () => render(-1);
    canvas.ontouchstart = (e) => {
      if (e.touches && e.touches[0]) inspectAtClientX(e.touches[0].clientX);
    };
    canvas.ontouchmove = (e) => {
      if (e.touches && e.touches[0]) inspectAtClientX(e.touches[0].clientX);
    };
  }

  function buildSegmentedBarHTML(buckets, palette) {
    const entries = Object.entries(buckets || {});
    const sum = Math.max(1, entries.reduce((s, kv) => s + (Number(kv[1]) || 0), 0));
    const pieces = entries
      .map((kv, i) => {
        const pct = ((Number(kv[1]) || 0) / sum) * 100;
        if (pct <= 0) return '';
        const col = palette[i % palette.length];
        return '<span class="oj-seg-piece" style="width:' + pct.toFixed(1) + '%;background:' + col + ';"></span>';
      })
      .join('');
    const legend = entries
      .map((kv, i) => {
        const col = palette[i % palette.length];
        return (
          '<span class="oj-legend-item"><span class="oj-legend-dot" style="background:' +
          col +
          ';"></span>' +
          escapeHtml(kv[0]) +
          ' <strong>' +
          kv[1] +
          '</strong></span>'
        );
      })
      .join('');
    return '<div class="oj-seg-track">' + pieces + '</div><div class="oj-legend-row">' + legend + '</div>';
  }

  function buildFeedHTML(items, limit) {
    const slice = (items || []).slice(0, limit || 2);
    if (!slice.length) return '<div class="oj-sub-meta">;; No recent entries</div>';
    return slice
      .map(
        (it) =>
          '<a class="oj-feed-item" href="' +
          escapeHtml(it.url) +
          '" target="_blank" rel="noopener">' +
          '<span class="oj-feed-left">' +
          '<span class="oj-feed-pill">' +
          escapeHtml(it.badge || it.sha || 'AC') +
          '</span>' +
          '<span class="oj-feed-title">' +
          escapeHtml(it.repo ? it.repo + ': ' + it.msg : it.title) +
          '</span>' +
          '</span>' +
          '<span class="oj-feed-date">' +
          escapeHtml(it.date || '') +
          '</span>' +
          '</a>'
      )
      .join('');
  }

  function renderOjDashboard(data) {
    if (!data) return;
    STATE.ojData = data;

    const at = data.atcoder || {};
    const cf = data.codeforces || {};
    const yk = data.yukicoder || {};
    const gh = data.github || {};

    const totalAC =
      (Number(at.solved) || 0) +
      (Number(cf.solved) || 0) +
      (Number(yk.totalSolvedAll || yk.solved) || 0);

    const totalEl = document.getElementById('ojTotalAcCount');
    if (totalEl) totalEl.textContent = totalAC + ' AC';

    const breakEl = document.getElementById('ojBreakdownSpan');
    if (breakEl) {
      breakEl.textContent =
        ';; AT ' +
        (at.solved || 0) +
        ' + CF ' +
        (cf.solved || 0) +
        ' + Yuki ' +
        (yk.totalSolvedAll || yk.solved || 0) +
        ' • GH ' +
        (gh.publicRepos || 0) +
        ' repos';
    }

    const updEl = document.getElementById('ojUpdatedAtSpan');
    if (updEl && data.updatedAt) updEl.textContent = data.updatedAt;

    const modalSum = document.getElementById('ojModalSummaryText');
    if (modalSum) {
      modalSum.textContent =
        ' — Total ' +
        totalAC +
        ' ACs • AT ' +
        (at.rating || '--') +
        ' | CF ' +
        (cf.rating || '--') +
        ' | Yuki Lv.' +
        (yk.level || '--');
    }

    const grid = document.getElementById('ojMatrixGrid');
    if (grid) {
      const atTier = at.tier || {};
      const cfTier = cf.tier || {};
      const atDelta = Number(at.delta) || 0;
      const cfDelta = Number(cf.delta) || 0;
      const palette = ['#5fe1a8', '#a6e22e', '#e6db74', '#f92672'];

      const ghLangBar = (gh.languages || [])
        .map(
          (l) =>
            '<span class="oj-seg-piece" style="width:' +
            Math.max(4, l.pct) +
            '%;background:' +
            escapeHtml(l.color) +
            ';"></span>'
        )
        .join('');
      const ghLangLegend = (gh.languages || [])
        .slice(0, 4)
        .map(
          (l) =>
            '<span class="oj-legend-item"><span class="oj-legend-dot" style="background:' +
            escapeHtml(l.color) +
            ';"></span>' +
            escapeHtml(l.name) +
            ' <strong>' +
            l.pct +
            '%</strong></span>'
        )
        .join('');
      const ghReposHTML = (gh.activeRepos || [])
        .slice(0, 3)
        .map(
          (r) =>
            '<a class="gh-repo-chip" href="' +
            escapeHtml(r.url) +
            '" target="_blank" rel="noopener"><span>' +
            escapeHtml(r.name) +
            '</span><span style="color:var(--gd-dim);">' +
            escapeHtml((r.updated || '').slice(5)) +
            '</span></a>'
        )
        .join('');

      grid.innerHTML =
        // 1. AtCoder Card
        '<div class="oj-card">' +
        '<div class="oj-card-head">' +
        '<div style="display:flex;align-items:center;gap:7px;min-width:0;">' +
        '<span class="oj-platform-tag">ATCODER</span>' +
        '<a class="oj-handle-link" style="color:' +
        escapeHtml(atTier.color || '#4299ff') +
        ';" href="' +
        escapeHtml(at.url || 'https://atcoder.jp/users/SistineFibel') +
        '" target="_blank" rel="noopener">' +
        escapeHtml(at.handle || 'SistineFibel') +
        '</a>' +
        '</div>' +
        '<span class="oj-solved-badge"><strong>' +
        (at.solved || 0) +
        '</strong> AC</span>' +
        '</div>' +
        '<div class="oj-core-row">' +
        '<div class="oj-rating-block">' +
        '<div class="oj-rating-main">' +
        '<span class="oj-rating-num" style="color:' +
        escapeHtml(atTier.color || '#4299ff') +
        ';">' +
        (at.rating || '--') +
        '</span>' +
        '<span class="oj-delta ' +
        (atDelta >= 0 ? 'pos' : 'neg') +
        '">' +
        (atDelta >= 0 ? '+' + atDelta : atDelta) +
        '</span>' +
        '</div>' +
        '<div class="oj-sub-meta">Max ' +
        (at.maxRating || '--') +
        ' • ' +
        escapeHtml(atTier.rank || '') +
        (at.lastPerf ? ' • Perf ' + at.lastPerf : '') +
        '</div>' +
        '</div>' +
        '<canvas class="oj-spark-canvas" id="sparkAtCanvas"></canvas>' +
        '</div>' +
        '<div class="oj-bar-section">' +
        '<div class="oj-bar-labels"><span>' +
        escapeHtml(atTier.rank || 'Blue') +
        ' (' +
        (atTier.floor || 1600) +
        ')</span><span>&rarr; ' +
        escapeHtml(atTier.nextRank || 'Yellow') +
        ' ' +
        (atTier.nextRating || 2000) +
        ' (-' +
        (atTier.toNext || 0) +
        ')</span></div>' +
        '<div class="oj-progress-track"><span class="oj-progress-fill" style="width:' +
        (atTier.progressPct || 0) +
        '%;background:' +
        escapeHtml(atTier.color || '#4299ff') +
        ';"></span></div>' +
        '</div>' +
        '<div class="oj-bar-section">' +
        buildSegmentedBarHTML(at.buckets, palette) +
        '</div>' +
        '<div class="oj-feed-list">' +
        buildFeedHTML(at.recentACs, 2) +
        '</div>' +
        '</div>' +
        // 2. Codeforces Card
        '<div class="oj-card">' +
        '<div class="oj-card-head">' +
        '<div style="display:flex;align-items:center;gap:7px;min-width:0;">' +
        '<span class="oj-platform-tag">CODEFORCES</span>' +
        '<a class="oj-handle-link" style="color:' +
        escapeHtml(cfTier.color || '#66d9ef') +
        ';" href="' +
        escapeHtml(cf.url || 'https://codeforces.com/profile/Sistine_Fibel') +
        '" target="_blank" rel="noopener">' +
        escapeHtml(cf.handle || 'Sistine_Fibel') +
        '</a>' +
        '</div>' +
        '<span class="oj-solved-badge"><strong>' +
        (cf.solved || 0) +
        '</strong> AC</span>' +
        '</div>' +
        '<div class="oj-core-row">' +
        '<div class="oj-rating-block">' +
        '<div class="oj-rating-main">' +
        '<span class="oj-rating-num" style="color:' +
        escapeHtml(cfTier.color || '#66d9ef') +
        ';">' +
        (cf.rating || '--') +
        '</span>' +
        '<span class="oj-delta ' +
        (cfDelta >= 0 ? 'pos' : 'neg') +
        '">' +
        (cfDelta >= 0 ? '+' + cfDelta : cfDelta) +
        '</span>' +
        '</div>' +
        '<div class="oj-sub-meta">Max ' +
        (cf.maxRating || '--') +
        ' • ' +
        escapeHtml(cfTier.rank || '') +
        ' • ' +
        (cf.ratedCount || 0) +
        ' contests</div>' +
        '</div>' +
        '<canvas class="oj-spark-canvas" id="sparkCfCanvas"></canvas>' +
        '</div>' +
        '<div class="oj-bar-section">' +
        '<div class="oj-bar-labels"><span>' +
        escapeHtml(cfTier.rank || 'Specialist') +
        ' (' +
        (cfTier.floor || 1400) +
        ')</span><span>&rarr; ' +
        escapeHtml(cfTier.nextRank || 'Expert') +
        ' ' +
        (cfTier.nextRating || 1600) +
        ' (-' +
        (cfTier.toNext || 0) +
        ')</span></div>' +
        '<div class="oj-progress-track"><span class="oj-progress-fill" style="width:' +
        (cfTier.progressPct || 0) +
        '%;background:' +
        escapeHtml(cfTier.color || '#66d9ef') +
        ';"></span></div>' +
        '</div>' +
        '<div class="oj-bar-section">' +
        buildSegmentedBarHTML(cf.buckets, palette) +
        '</div>' +
        '<div class="oj-feed-list">' +
        buildFeedHTML(cf.recentACs, 2) +
        '</div>' +
        '</div>' +
        // 3. Yukicoder Card
        '<div class="oj-card">' +
        '<div class="oj-card-head">' +
        '<div style="display:flex;align-items:center;gap:7px;min-width:0;">' +
        '<span class="oj-platform-tag">YUKICODER</span>' +
        '<a class="oj-handle-link" style="color:#e6db74;" href="' +
        escapeHtml(yk.url || 'https://yukicoder.me/users/23690') +
        '" target="_blank" rel="noopener">' +
        escapeHtml(yk.handle || '#23690') +
        '</a>' +
        '</div>' +
        '<span class="oj-solved-badge"><strong>' +
        (yk.solved || 0) +
        '</strong> (+' +
        Math.max(0, (yk.totalSolvedAll || 0) - (yk.solved || 0)) +
        ') AC</span>' +
        '</div>' +
        '<div class="oj-core-row">' +
        '<div class="oj-rating-block">' +
        '<div class="oj-rating-main">' +
        '<span class="oj-rating-num" style="color:#e6db74;">Lv.' +
        (yk.level || '--') +
        '</span>' +
        '<span class="oj-delta pos">#' +
        (yk.rank || '--') +
        '</span>' +
        '</div>' +
        '<div class="oj-sub-meta">Score ' +
        Number(yk.score || 0).toLocaleString() +
        ' pt • ID #23690</div>' +
        '</div>' +
        '<canvas class="oj-spark-canvas" id="sparkYkCanvas"></canvas>' +
        '</div>' +
        '<div class="oj-bar-section">' +
        '<div class="oj-bar-labels"><span>Level ' +
        Math.floor(yk.level || 2) +
        '</span><span>&rarr; Level ' +
        (yk.nextLevel || 3) +
        ' (' +
        (yk.levelProgressPct || 0) +
        '%)</span></div>' +
        '<div class="oj-progress-track"><span class="oj-progress-fill" style="width:' +
        Math.max(6, yk.levelProgressPct || 0) +
        '%;background:#e6db74;"></span></div>' +
        '</div>' +
        '<div class="oj-bar-section">' +
        buildSegmentedBarHTML(yk.buckets, palette) +
        '</div>' +
        '<div class="oj-feed-list">' +
        buildFeedHTML(yk.recentACs, 2) +
        '</div>' +
        '</div>' +
        // 4. GitHub Card
        '<div class="oj-card">' +
        '<div class="oj-card-head">' +
        '<div style="display:flex;align-items:center;gap:7px;min-width:0;">' +
        '<span class="oj-platform-tag">GITHUB</span>' +
        '<a class="oj-handle-link" style="color:#a6e22e;" href="' +
        escapeHtml(gh.url || 'https://github.com/SistineFibel-2006') +
        '" target="_blank" rel="noopener">@' +
        escapeHtml(gh.handle || 'SistineFibel-2006') +
        '</a>' +
        '</div>' +
        '<span class="oj-solved-badge"><strong>' +
        (gh.publicRepos || 0) +
        '</strong> repos • &#9733;' +
        (gh.totalStars || 0) +
        '</span>' +
        '</div>' +
        '<div class="oj-bar-section">' +
        '<div class="oj-bar-labels"><span>Source Language Stack</span><span>' +
        (gh.followers || 0) +
        ' followers</span></div>' +
        '<div class="oj-seg-track">' +
        ghLangBar +
        '</div>' +
        '<div class="oj-legend-row">' +
        ghLangLegend +
        '</div>' +
        '</div>' +
        '<div class="gh-repo-chips">' +
        ghReposHTML +
        '</div>' +
        '<div class="oj-feed-list">' +
        buildFeedHTML(gh.recentCommits, 2) +
        '</div>' +
        '</div>';

      requestAnimationFrame(() => {
        drawSparkline(document.getElementById('sparkAtCanvas'), at.history, atTier.color || '#4299ff');
        drawSparkline(document.getElementById('sparkCfCanvas'), cf.history, cfTier.color || '#66d9ef');
        drawSparkline(document.getElementById('sparkYkCanvas'), yk.history, '#e6db74');
      });
    }

    // Populate Expanded Modal Lists & Curves
    const modalLists = document.getElementById('ojModalListsGrid');
    if (modalLists) {
      modalLists.innerHTML =
        '<div class="oj-chart-box"><div class="oj-chart-head"><span style="color:#4299ff;font-weight:700;">AtCoder Recent ACs (' +
        (at.solved || 0) +
        ' total)</span><a href="' +
        escapeHtml(at.url || '#') +
        '" target="_blank" rel="noopener">profile &nearr;</a></div><div class="oj-feed-list" style="border-top:none;padding-top:0;">' +
        buildFeedHTML(at.recentACs, 6) +
        '</div></div>' +
        '<div class="oj-chart-box"><div class="oj-chart-head"><span style="color:#66d9ef;font-weight:700;">Codeforces Recent ACs (' +
        (cf.solved || 0) +
        ' total)</span><a href="' +
        escapeHtml(cf.url || '#') +
        '" target="_blank" rel="noopener">profile &nearr;</a></div><div class="oj-feed-list" style="border-top:none;padding-top:0;">' +
        buildFeedHTML(cf.recentACs, 6) +
        '</div></div>' +
        '<div class="oj-chart-box"><div class="oj-chart-head"><span style="color:#e6db74;font-weight:700;">Yukicoder Recent ACs (' +
        (yk.totalSolvedAll || 0) +
        ' total)</span><a href="' +
        escapeHtml(yk.url || '#') +
        '" target="_blank" rel="noopener">profile &nearr;</a></div><div class="oj-feed-list" style="border-top:none;padding-top:0;">' +
        buildFeedHTML(yk.recentACs, 6) +
        '</div></div>' +
        '<div class="oj-chart-box"><div class="oj-chart-head"><span style="color:#a6e22e;font-weight:700;">GitHub Recent Commits (@' +
        escapeHtml(gh.handle || 'SistineFibel-2006') +
        ')</span><a href="' +
        escapeHtml(gh.url || '#') +
        '" target="_blank" rel="noopener">github &nearr;</a></div><div class="oj-feed-list" style="border-top:none;padding-top:0;">' +
        buildFeedHTML(gh.recentCommits, 6) +
        '</div></div>';
    }

    bindInteractiveModalCurve('ojModalAtCanvas', 'ojAtChartHover', at.history, (at.tier && at.tier.color) || '#4299ff');
    bindInteractiveModalCurve('ojModalCfCanvas', 'ojCfChartHover', cf.history, (cf.tier && cf.tier.color) || '#66d9ef');
  }

  async function initOjTracing() {
    try {
      const res = await fetch(SITE_ROOT + '/ojStats.json');
      if (res.ok) {
        const data = await res.json();
        renderOjDashboard(data);
      }
    } catch (_) {}
  }

  window.sistineRefreshOJLive = async function () {
    echoMessage('oj-trace: querying live Codeforces / Yukicoder / Kenkoooo APIs...');
    const base = STATE.ojData ? JSON.parse(JSON.stringify(STATE.ojData)) : {};
    let updated = 0;

    try {
      const cfRes = await fetch('https://codeforces.com/api/user.info?handles=Sistine_Fibel');
      if (cfRes.ok) {
        const cj = await cfRes.json();
        if (cj.status === 'OK' && cj.result && cj.result[0] && base.codeforces) {
          base.codeforces.rating = cj.result[0].rating || base.codeforces.rating;
          base.codeforces.maxRating = cj.result[0].maxRating || base.codeforces.maxRating;
          updated++;
        }
      }
    } catch (_) {}

    try {
      const ykRes = await fetch('https://yukicoder.me/api/v1/user/id/23690');
      if (ykRes.ok) {
        const yj = await ykRes.json();
        if (yj && base.yukicoder) {
          base.yukicoder.solved = yj.Solved || base.yukicoder.solved;
          base.yukicoder.score = yj.Score || base.yukicoder.score;
          base.yukicoder.level = yj.LevelFloat || yj.Level || base.yukicoder.level;
          base.yukicoder.rank = yj.Rank || base.yukicoder.rank;
          updated++;
        }
      }
    } catch (_) {}

    try {
      const atRes = await fetch('https://kenkoooo.com/atcoder/atcoder-api/v3/user/ac_rank?user=SistineFibel');
      if (atRes.ok) {
        const aj = await atRes.json();
        if (aj && typeof aj.count === 'number' && base.atcoder) {
          base.atcoder.solved = aj.count;
          updated++;
        }
      }
    } catch (_) {}

    if (updated > 0) {
      base.updatedAt = 'live synced just now';
      renderOjDashboard(base);
      if (STATE.dailyPool) renderDailyProblems();
      echoMessage('oj-trace: synced <span class="echo-ok">' + updated + '</span> live OJ endpoint(s)');
    } else {
      echoMessage('oj-trace: using cached snapshot (upstream CORS/network offline)');
    }
  };

  /* ------------------------------------------------------------------------
     Daily 9 Problems (*daily-9.el* — Yukicoder / Codeforces / AtCoder @ 1500, 1900, 2400)
     Deterministic 00:00 Local Midnight Auto-Refresh
     ------------------------------------------------------------------------ */
  STATE.dailyPool = null;
  STATE.dailyDayOffset = 0;
  STATE.dailyTodayKey = '';
  STATE.dailyDoneMap = (function () {
    try {
      return JSON.parse(localStorage.getItem('sistine_daily_done_v1') || '{}') || {};
    } catch (_) {
      return {};
    }
  })();

  function getLocalDayInfo(offsetDays) {
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (offsetDays || 0));
    const y = target.getFullYear();
    const m = target.getMonth();
    const d = target.getDate();
    const dateKey =
      String(y) + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    const daySerial = Math.floor(Date.UTC(y, m, d) / 86400000);
    return { dateKey, daySerial };
  }

  function hashSeed32(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pickDailyProblem(list, daySerial, saltStr) {
    if (!Array.isArray(list) || !list.length) return null;
    const n = list.length;
    const epoch = Math.floor(daySerial / n);
    const slot = ((daySerial % n) + n) % n;
    const rng = mulberry32(hashSeed32(saltStr + ':epoch:' + epoch));
    const idxArr = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = idxArr[i];
      idxArr[i] = idxArr[j];
      idxArr[j] = tmp;
    }
    return list[idxArr[slot]];
  }

  function getAutoAcUrlSet() {
    const urls = new Set();
    const oj = STATE.ojData;
    if (!oj) return urls;
    ['atcoder', 'codeforces', 'yukicoder'].forEach((k) => {
      const rec = oj[k] && oj[k].recentACs;
      if (Array.isArray(rec)) {
        rec.forEach((it) => {
          if (it && it.url) urls.add(it.url);
        });
      }
    });
    return urls;
  }

  function getCurrentDailySelection() {
    const info = getLocalDayInfo(STATE.dailyDayOffset);
    const pools = (STATE.dailyPool && STATE.dailyPool.pools) || {};
    const platforms = [
      {
        key: 'yukicoder',
        label: 'YUKICODER',
        color: '#e6db74',
        hostUrl: 'https://yukicoder.me/users/23690',
        hostLabel: 'yukicoder.me'
      },
      {
        key: 'codeforces',
        label: 'CODEFORCES',
        color: '#66d9ef',
        hostUrl: 'https://codeforces.com/profile/Sistine_Fibel',
        hostLabel: 'codeforces.com'
      },
      {
        key: 'atcoder',
        label: 'ATCODER',
        color: '#4299ff',
        hostUrl: 'https://atcoder.jp/users/SistineFibel',
        hostLabel: 'atcoder.jp'
      }
    ];
    const tiers = [1500, 1900, 2400];
    const cols = platforms.map((pl) => {
      const pPool = pools[pl.key] || {};
      const items = tiers.map((tier) => {
        const chosen = pickDailyProblem(
          pPool[String(tier)] || [],
          info.daySerial,
          'sistine-daily:' + pl.key + ':' + tier
        );
        return { tier, prob: chosen };
      });
      return { platform: pl, items };
    });
    return { info, cols };
  }

  function renderDailyProblems() {
    if (!STATE.dailyPool) return;
    const { info, cols } = getCurrentDailySelection();
    const acUrls = getAutoAcUrlSet();
    const dayChecks = STATE.dailyDoneMap[info.dateKey] || {};

    let doneCount = 0;
    let totalCount = 0;

    const colsHtml = cols
      .map(({ platform, items }) => {
        const rowsHtml = items
          .map(({ tier, prob }) => {
            if (!prob) {
              return (
                '<div class="daily-item"><span class="daily-tier-pill daily-tier-' +
                tier +
                '">' +
                tier +
                '</span><span class="oj-sub-meta">pool empty</span></div>'
              );
            }
            totalCount++;
            const isDone = Boolean(dayChecks[prob.id] || acUrls.has(prob.url));
            if (isDone) doneCount++;
            const pillText =
              platform.key === 'yukicoder'
                ? String(prob.badge || tier).replace(/^~/, '')
                : String(prob.badge || tier);
            return (
              '<div class="daily-item' +
              (isDone ? ' is-done' : '') +
              '">' +
              '<button type="button" class="daily-check-btn" data-daily-id="' +
              escapeHtml(prob.id) +
              '" data-daily-date="' +
              escapeHtml(info.dateKey) +
              '" title="Mark solved / toggle check">' +
              (isDone ? '[✓]' : '[ ]') +
              '</button>' +
              '<span class="daily-tier-pill daily-tier-' +
              tier +
              '" title="clist target ' +
              tier +
              '">' +
              escapeHtml(pillText) +
              '</span>' +
              '<a class="daily-prob-link" href="' +
              escapeHtml(prob.url) +
              '" target="_blank" rel="noopener" title="' +
              escapeHtml(prob.code + ' — ' + prob.title) +
              '">' +
              '<span class="daily-prob-code">' +
              escapeHtml(prob.code) +
              '</span>' +
              '<span class="daily-prob-title">' +
              escapeHtml(prob.title) +
              '</span>' +
              '</a>' +
              '</div>'
            );
          })
          .join('');

        return (
          '<div class="daily-col">' +
          '<div class="daily-col-head">' +
          '<span class="daily-col-name" style="color:' +
          platform.color +
          ';"><span class="daily-col-dot" style="background:' +
          platform.color +
          ';"></span>' +
          platform.label +
          '</span>' +
          '<a class="daily-col-sub" href="' +
          platform.hostUrl +
          '" target="_blank" rel="noopener">' +
          platform.hostLabel +
          ' &nearr;</a>' +
          '</div>' +
          rowsHtml +
          '</div>'
        );
      })
      .join('');

    ['dailyMatrixGrid', 'dailyModalGrid'].forEach((gid) => {
      const el = document.getElementById(gid);
      if (!el) return;
      el.innerHTML = colsHtml;
      el.querySelectorAll('.daily-check-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = btn.getAttribute('data-daily-id');
          const dKey = btn.getAttribute('data-daily-date');
          if (!pid || !dKey) return;
          if (!STATE.dailyDoneMap[dKey]) STATE.dailyDoneMap[dKey] = {};
          STATE.dailyDoneMap[dKey][pid] = !STATE.dailyDoneMap[dKey][pid];
          try {
            localStorage.setItem('sistine_daily_done_v1', JSON.stringify(STATE.dailyDoneMap));
          } catch (_) {}
          renderDailyProblems();
        });
      });
    });

    const dateLbl = document.getElementById('dailyDateLabel');
    if (dateLbl) {
      dateLbl.textContent = info.dateKey + (STATE.dailyDayOffset === 0 ? '' : ' (history)');
    }
    const doneLbl = document.getElementById('dailyDoneCount');
    if (doneLbl) {
      doneLbl.textContent = doneCount + '/' + (totalCount || 9) + ' done';
    }
    const modalSub = document.getElementById('dailyModalSummarySub');
    if (modalSub) {
      modalSub.textContent =
        ' — ' + info.dateKey + ' • ' + doneCount + '/9 done • clist 1500 / 1900 / 2400';
    }
    ['btnDailyToday', 'btnDailyModalToday'].forEach((bid) => {
      const b = document.getElementById(bid);
      if (b) b.style.display = STATE.dailyDayOffset === 0 ? 'none' : 'inline-flex';
    });
  }

  window.sistineShiftDailyDay = function (delta) {
    if (delta === 0) {
      STATE.dailyDayOffset = 0;
    } else {
      STATE.dailyDayOffset = Math.min(0, STATE.dailyDayOffset + delta);
    }
    renderDailyProblems();
    const { info } = getCurrentDailySelection();
    echoMessage(
      '*daily-9.el*: switched to <span class="echo-hi">' + escapeHtml(info.dateKey) + '</span>'
    );
  };

  window.sistineCopyDailyMarkdown = function () {
    if (!STATE.dailyPool) return;
    const { info, cols } = getCurrentDailySelection();
    const lines = ['# 每日 ' + info.dateKey.replace(/-/g, '') + ' (1500 / 1900 / 2400)', ''];
    cols.forEach(({ platform, items }) => {
      lines.push('## ' + platform.label);
      items.forEach(({ tier, prob }) => {
        if (prob) {
          lines.push('- [' + tier + '] [' + prob.code + ' — ' + prob.title + '](' + prob.url + ')');
        }
      });
      lines.push('');
    });
    const md = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(md).then(() => {
        echoMessage('*daily-9.el*: copied <span class="echo-ok">' + info.dateKey + '</span> Markdown template!');
      });
    }
  };

  function startDailyMidnightTicker() {
    STATE.dailyTodayKey = getLocalDayInfo(0).dateKey;
    const tick = () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
      const diffSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));
      const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
      const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
      const ss = String(diffSec % 60).padStart(2, '0');
      const cdEl = document.getElementById('dailyCountdownSpan');
      if (cdEl) cdEl.textContent = '00:00 in ' + hh + ':' + mm + ':' + ss;

      const curKey = getLocalDayInfo(0).dateKey;
      if (curKey !== STATE.dailyTodayKey) {
        STATE.dailyTodayKey = curKey;
        if (STATE.dailyDayOffset === 0 && STATE.dailyPool) {
          renderDailyProblems();
          echoMessage('*daily-9.el*: <span class="echo-ok">00:00 reached</span> — refreshed daily 9 problems!');
        }
      }
    };
    tick();
    setInterval(tick, 1000);
  }

  async function initDailyProblems() {
    startDailyMidnightTicker();
    try {
      const res = await fetch(SITE_ROOT + '/dailyPool.json');
      if (res.ok) {
        STATE.dailyPool = await res.json();
        renderDailyProblems();
      }
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     ivy-posframe / smex M-x Command Palette & Modals
     ------------------------------------------------------------------------ */
  function getCommandCatalog() {
    const cmds = [
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'daily-problems — 打开每日 9 题 (Yukicoder / CF / AtCoder @ 1500, 1900, 2400) (d)',
        anno: '*daily-9.el*',
        run: () => window.sistineOpenModal('dailyModal')
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'copy-daily-markdown — 复制今日 9 题 Markdown 题解模板',
        anno: 'Clipboard',
        run: () => window.sistineCopyDailyMarkdown()
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'oj-trace — 打开 AtCoder / Codeforces / Yukicoder / GitHub 追踪面板 (t)',
        anno: '*oj-trace.el*',
        run: () => window.sistineOpenModal('ojTraceModal')
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'oj-sync-live — 实时拉取最新 OJ 解题与 Rating 数据',
        anno: 'API',
        run: () => window.sistineRefreshOJLive()
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'random-problem — 随机抽取一篇题解 / 博客 (r)',
        anno: 'Interactive',
        run: () => window.sistineRandomPost()
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'formula-playground — 打开 3D 透视投影 (x\'=x/z) 交互渲染器',
        anno: '*formula.c*',
        run: () => window.sistineOpenModal('formulaModal')
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'view-dotfiles-emacs — 查看 .emacs 配置缓冲区',
        anno: '~/.emacs',
        run: () => window.sistineOpenModal('emacsConfigModal')
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'judge-submit — 触发 OJ 评测机彩蛋按钮 (AC / WA / TLE)',
        anno: 'verdict',
        run: () => {
          if (window.sistineJudgeClick) window.sistineJudgeClick();
        }
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'toggle-relative-lines — 切换相对行号 / 绝对行号 / 隐藏',
        anno: "linum: '" + STATE.linumMode,
        run: () => window.sistineToggleLinum()
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'toggle-sidebar — 切换单窗口专注模式 (C-x 1)',
        anno: 'window',
        run: () => window.sistineToggleSidebar()
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'toggle-crt-scanlines — 切换复古 CRT 扫描线滤镜',
        anno: STATE.crtMode ? 'ON' : 'OFF',
        run: () => window.sistineToggleCRT()
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'load-theme — 切换 Monokai / Paper 亮暗主题',
        anno: 'deftheme',
        run: () => window.sistineToggleTheme()
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'find-file: *SISTINE=Blog* — 返回首页缓冲区',
        anno: 'index.html',
        run: () => {
          window.location.href = SITE_ROOT + '/index.html';
        }
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'dired: *tags* — 打开全部标签搜索页',
        anno: 'tag.html',
        run: () => {
          window.location.href = SITE_ROOT + '/tag.html';
        }
      },
      {
        kind: 'M-x',
        kindCls: 'kind-cmd',
        title: 'describe-bindings — 查看 Evil / Emacs 快捷键说明 (?)',
        anno: 'Help',
        run: () => window.sistineOpenModal('helpModal')
      }
    ];

    const postItems = STATE.posts.map((p) => ({
      kind: 'POST',
      kindCls: 'kind-post',
      title: p.postTitle,
      anno: (p.labels || []).join(', ') + ' • ' + (p.createdDate || ''),
      searchStr: p.postTitle + ' ' + (p.labels || []).join(' ') + ' ' + (p.createdDate || ''),
      run: () => {
        window.location.href = resolvePostHref(p.postUrl);
      }
    }));

    return cmds.concat(postItems);
  }

  function highlightOrderless(text, query) {
    let safe = escapeHtml(text);
    const tokens = query
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 4);
    tokens.forEach((tok) => {
      const escapedTok = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      safe = safe.replace(new RegExp('(' + escapedTok + ')', 'ig'), '<mark>$1</mark>');
    });
    return safe;
  }

  function renderIvyResults(query) {
    const listEl = document.getElementById('ivyResults');
    const countEl = document.getElementById('ivyCount');
    if (!listEl) return;

    const all = getCommandCatalog();
    const q = (query || '').trim().toLowerCase();
    const filtered = !q
      ? all
      : all.filter((item) => {
          const hay = ((item.searchStr || item.title) + ' ' + (item.anno || '')).toLowerCase();
          return q.split(/\s+/).every((tok) => hay.includes(tok));
        });

    STATE.ivyItems = filtered.slice(0, 40);
    if (STATE.ivyIndex >= STATE.ivyItems.length) STATE.ivyIndex = 0;
    if (countEl) countEl.textContent = filtered.length + '/' + all.length;

    if (!STATE.ivyItems.length) {
      listEl.innerHTML =
        '<div style="padding:16px;color:var(--gd-brown);">[No match] — try another keyword</div>';
      return;
    }

    listEl.innerHTML = STATE.ivyItems
      .map((item, i) => {
        const sel = i === STATE.ivyIndex ? ' selected' : '';
        return (
          '<div class="ivy-item' +
          sel +
          '" data-ivy-idx="' +
          i +
          '">' +
          '<div class="ivy-item-left">' +
          '<span class="ivy-kind ' +
          item.kindCls +
          '">' +
          escapeHtml(item.kind) +
          '</span>' +
          '<span class="ivy-label">' +
          highlightOrderless(item.title, query) +
          '</span>' +
          '</div>' +
          '<span class="ivy-annotation">' +
          escapeHtml(item.anno || '') +
          '</span>' +
          '</div>'
        );
      })
      .join('');

    listEl.querySelectorAll('.ivy-item').forEach((el) => {
      el.addEventListener('mouseenter', () => {
        STATE.ivyIndex = parseInt(el.getAttribute('data-ivy-idx'), 10) || 0;
        listEl.querySelectorAll('.ivy-item').forEach((n, k) => {
          n.classList.toggle('selected', k === STATE.ivyIndex);
        });
      });
      el.addEventListener('click', () => {
        const idx = parseInt(el.getAttribute('data-ivy-idx'), 10) || 0;
        const chosen = STATE.ivyItems[idx];
        window.sistineCloseModals();
        if (chosen && chosen.run) chosen.run();
      });
    });

    const activeDom = listEl.querySelector('.ivy-item.selected');
    if (activeDom) activeDom.scrollIntoView({ block: 'nearest' });
  }

  window.sistineOpenIvy = function (prefill) {
    window.sistineCloseModals();
    const modal = document.getElementById('ivyBackdrop');
    const input = document.getElementById('ivyInput');
    if (!modal || !input) return;
    STATE.ivyOpen = true;
    STATE.ivyIndex = 0;
    modal.classList.add('open');
    setEvilState('M-X', true);
    input.value = prefill || '';
    renderIvyResults(input.value);
    setTimeout(() => input.focus(), 10);
  };

  window.sistineOpenModal = function (modalId) {
    window.sistineCloseModals();
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.add('open');
    if (modalId === 'formulaModal') STATE.formula.modalOpen = true;
    if (modalId === 'ojTraceModal') {
      requestAnimationFrame(() => {
        const c1 = document.getElementById('ojModalAtCanvas');
        const c2 = document.getElementById('ojModalCfCanvas');
        if (c1 && c1._redrawCurve) c1._redrawCurve();
        if (c2 && c2._redrawCurve) c2._redrawCurve();
      });
    }
    if (modalId === 'dailyModal' && STATE.dailyPool) {
      renderDailyProblems();
    }
    setEvilState('VIEW', true);
  };

  window.sistineCloseModals = function () {
    STATE.ivyOpen = false;
    STATE.formula.modalOpen = false;
    window.sistineCloseMobileSidebar();
    document.querySelectorAll('.posframe-backdrop.open').forEach((el) => {
      el.classList.remove('open');
    });
    setEvilState('NORMAL', false);
  };

  function initModalsAndKeyboard() {
    const ivyInput = document.getElementById('ivyInput');
    if (ivyInput) {
      ivyInput.addEventListener('input', () => {
        STATE.ivyIndex = 0;
        renderIvyResults(ivyInput.value);
      });
      ivyInput.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) {
          e.preventDefault();
          if (STATE.ivyItems.length) {
            STATE.ivyIndex = (STATE.ivyIndex + 1) % STATE.ivyItems.length;
            renderIvyResults(ivyInput.value);
          }
        } else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) {
          e.preventDefault();
          if (STATE.ivyItems.length) {
            STATE.ivyIndex = (STATE.ivyIndex - 1 + STATE.ivyItems.length) % STATE.ivyItems.length;
            renderIvyResults(ivyInput.value);
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const chosen = STATE.ivyItems[STATE.ivyIndex];
          window.sistineCloseModals();
          if (chosen && chosen.run) chosen.run();
        } else if (e.key === 'Escape' || (e.ctrlKey && e.key === 'g')) {
          e.preventDefault();
          window.sistineCloseModals();
          echoMessage('Quit (<span class="echo-hi">C-g</span>)');
        }
      });
    }

    document.querySelectorAll('.posframe-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) window.sistineCloseModals();
      });
    });

    window.addEventListener('keydown', (e) => {
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.altKey && e.key.toLowerCase() === 'x')) {
        e.preventDefault();
        if (STATE.ivyOpen) window.sistineCloseModals();
        else window.sistineOpenIvy('');
        return;
      }

      if (e.key === 'Escape') {
        const anyOpen = document.querySelector('.posframe-backdrop.open');
        if (anyOpen) {
          e.preventDefault();
          window.sistineCloseModals();
          echoMessage('Quit');
          return;
        }
        if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
          document.activeElement.blur();
        }
        echoMessage('(No changes need to be saved) — <span class="echo-ok">evil-normal-state</span>', '<escape>');
        return;
      }

      if (document.querySelector('.posframe-backdrop.open')) return;
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (document.activeElement && document.activeElement.isContentEditable)) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === ':' || e.key === '/') {
        e.preventDefault();
        window.sistineOpenIvy('');
      } else if (e.key === '?') {
        e.preventDefault();
        window.sistineOpenModal('helpModal');
      } else if (e.key === 't') {
        e.preventDefault();
        window.sistineOpenModal('ojTraceModal');
      } else if (e.key === 'd') {
        e.preventDefault();
        window.sistineOpenModal('dailyModal');
      } else if (e.key === 'r') {
        e.preventDefault();
        window.sistineRandomPost();
      } else if (e.key === 'z') {
        e.preventDefault();
        window.sistineToggleSidebar();
      } else if (e.key === 'j') {
        if (PAGE_KIND === 'post') {
          window.scrollBy({ top: 110, behavior: 'smooth' });
        } else {
          const rows = Array.from(document.querySelectorAll('.post-buffer-row')).filter(
            (r) => r.style.display !== 'none'
          );
          if (rows.length) {
            STATE.activeLine = Math.min(rows.length - 1, STATE.activeLine + 1);
            updatePostRelativeLinums();
            rows[STATE.activeLine].scrollIntoView({ block: 'nearest' });
          }
        }
      } else if (e.key === 'k') {
        if (PAGE_KIND === 'post') {
          window.scrollBy({ top: -110, behavior: 'smooth' });
        } else {
          const rows = Array.from(document.querySelectorAll('.post-buffer-row')).filter(
            (r) => r.style.display !== 'none'
          );
          if (rows.length) {
            STATE.activeLine = Math.max(0, STATE.activeLine - 1);
            updatePostRelativeLinums();
            rows[STATE.activeLine].scrollIntoView({ block: 'nearest' });
          }
        }
      } else if (e.key === 'Enter' || e.key === 'o') {
        if (PAGE_KIND !== 'post') {
          const rows = Array.from(document.querySelectorAll('.post-buffer-row')).filter(
            (r) => r.style.display !== 'none'
          );
          const cur = rows[STATE.activeLine];
          if (cur && cur.href) window.location.href = cur.href;
        }
      } else if (e.key === 'G') {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
        echoMessage('End of buffer', 'G');
      } else if (e.key === 'g') {
        const now = Date.now();
        if (now - STATE.lastGTime < 450) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          STATE.activeLine = 0;
          updatePostRelativeLinums();
          echoMessage('Beginning of buffer', 'gg');
          STATE.lastGTime = 0;
        } else {
          STATE.lastGTime = now;
          echoMessage('g-', 'g');
        }
      } else if (e.key === '[' && PAGE_KIND === 'post' && STATE.olderPost) {
        window.location.href = resolvePostHref(STATE.olderPost.postUrl);
      } else if (e.key === ']' && PAGE_KIND === 'post' && STATE.newerPost) {
        window.location.href = resolvePostHref(STATE.newerPost.postUrl);
      }
    });
  }

  function initModelineClock() {
    const el = document.getElementById('mlClock');
    if (!el) return;
    const update = () => {
      const d = new Date();
      el.textContent =
        String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    };
    update();
    setInterval(update, 15000);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const curTheme = document.documentElement.getAttribute('data-color-mode') || 'dark';
    const themeLbl = document.getElementById('themeLabelSpan');
    if (themeLbl) themeLbl.textContent = curTheme === 'light' ? 'Paper' : 'Monokai';

    applyFrameModes();
    initFormula3D();
    initJudgeButton();
    initListToolbarControls();
    initPostArticleFeatures();
    initModalsAndKeyboard();
    initModelineClock();
    loadBlogMetadata();
    initOjTracing();
    initDailyProblems();
  });
})();
