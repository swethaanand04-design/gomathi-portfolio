/* Article Studio: add and edit Gomathi Writes articles without touching code.
   Saves straight into the site folder (Chrome or Edge) or downloads the files (any browser). */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  var HEAD_DEFAULT = '/*\n  GOMATHI WRITES: LIST OF ARTICLES\n  This file is written by the Article Studio (admin/index.html). You can also edit it by hand.\n  One entry per article:\n    title    = article title\n    slug     = file name in blog/posts/ without .html (articles written on this site)\n    url      = full web address (articles published elsewhere, such as the EduLend blog)\n    source   = where it is published, for example "EduLend blog" (optional)\n    date     = YYYY-MM-DD\n    category = short topic such as SEO, Email, Meta Ads\n    summary  = one or two sentences\n    readTime = for example "5 min read" (optional)\n*/\n';

  var S = { dir: null, posts: clone(window.POSTS || []), header: HEAD_DEFAULT, editKey: null, mode: 'write', html: '', slugTouched: false };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function keyOf(p) { return p.slug || p.url; }

  /* ---------- small helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function slugify(t) { return String(t).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, ''); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function pretty(d) { var dt = new Date(d + 'T00:00:00'); return isNaN(dt) ? d : dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function textOf(html) { var d = document.createElement('div'); d.innerHTML = html; return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  function readTimeOf(html) { var w = textOf(html).split(' ').filter(Boolean).length; return Math.max(1, Math.round(w / 200)) + ' min read'; }
  function say(kind, html) { $('#msg').innerHTML = html ? '<div class="m ' + kind + '">' + html + '</div>' : ''; }

  /* ---------- cleaning pasted text so the site keeps its own design ---------- */
  var KEEP = { P: 1, H2: 1, H3: 1, UL: 1, OL: 1, LI: 1, STRONG: 1, EM: 1, A: 1, BLOCKQUOTE: 1, BR: 1, IMG: 1 };
  var RENAME = { B: 'STRONG', I: 'EM', H1: 'H2', H4: 'H3', H5: 'H3', H6: 'H3' };
  var INLINE = { '#text': 1, STRONG: 1, EM: 1, A: 1, BR: 1, IMG: 1 };
  var DROP = { SCRIPT: 1, STYLE: 1, META: 1, LINK: 1, TITLE: 1, HEAD: 1, NOSCRIPT: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, FORM: 1 };
  function safeUrl(u, img) { u = (u || '').trim(); if (!u) return ''; if (/^(https?:|mailto:|#|\/|\.\/|\.\.\/)/i.test(u)) return u; if (img && /^data:image\//i.test(u)) return u; return /^[a-z][a-z0-9+.-]*:/i.test(u) ? '' : u; }
  function walk(src, dst) {
    Array.prototype.forEach.call(src.childNodes, function (n) {
      if (n.nodeType === 3) { dst.appendChild(document.createTextNode(n.nodeValue)); return; }
      if (n.nodeType !== 1) return;
      var t = n.tagName.toUpperCase();
      if (DROP[t]) return;
      var st = (n.getAttribute('style') || '').toLowerCase();
      if (t === 'B' && /font-weight:\s*(normal|400)/.test(st)) t = 'SPAN';   /* Google Docs wrapper */
      if (t === 'SPAN') { if (/font-weight:\s*(bold|[6-9]00)/.test(st)) t = 'STRONG'; else if (/font-style:\s*italic/.test(st)) t = 'EM'; }
      t = RENAME[t] || t;
      if (!KEEP[t]) { walk(n, dst); return; }                                /* unwrap unknown tags, keep their text */
      var el = document.createElement(t.toLowerCase());
      if (t === 'A') {
        var h = safeUrl(n.getAttribute('href'));
        if (!h) { walk(n, dst); return; }
        el.setAttribute('href', h);
        if (/^https?:/i.test(h)) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener'); }
      }
      if (t === 'IMG') {
        var s = safeUrl(n.getAttribute('src'), true); if (!s) return;
        el.setAttribute('src', s); el.setAttribute('alt', n.getAttribute('alt') || '');
        dst.appendChild(el); return;
      }
      walk(n, el);
      dst.appendChild(el);
    });
  }
  function clean(html) {
    var doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
    var tmp = document.createElement('div'); walk(doc.body, tmp);
    var out = document.createElement('div'), run = null;
    Array.prototype.slice.call(tmp.childNodes).forEach(function (n) {              /* wrap loose text in paragraphs */
      var name = n.nodeType === 3 ? '#text' : n.tagName;
      if (INLINE[name]) { if (!run) { run = document.createElement('p'); out.appendChild(run); } run.appendChild(n); }
      else { run = null; out.appendChild(n); }
    });
    Array.prototype.slice.call(out.querySelectorAll('p,li,h2,h3,blockquote,strong,em')).forEach(function (el) {
      if (!el.textContent.trim() && !el.querySelector('img')) el.parentNode.removeChild(el);
    });
    Array.prototype.slice.call(out.querySelectorAll('ul,ol')).forEach(function (el) { if (!el.querySelector('li')) el.parentNode.removeChild(el); });
    return out.innerHTML.replace(/\u00a0/g, ' ').replace(/<br>\s*<\/p>/g, '</p>').replace(/(<\/(?:p|h2|h3|ul|ol|li|blockquote)>)(?=\s*<)/g, '$1\n').replace(/<(ul|ol)>/g, '<$1>\n').trim();
  }
  function rawBody(v) { var m = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(v); return (m ? m[1] : v).trim(); }

  /* ---------- building the files ---------- */
  function postsJs(list, header) {
    var order = ['title', 'slug', 'date', 'category', 'summary', 'readTime', 'url', 'source'];
    var sorted = list.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var items = sorted.map(function (p) {
      var o = {}; order.forEach(function (k) { if (p[k]) o[k] = p[k]; });
      return '  ' + JSON.stringify(o);
    });
    return (header || HEAD_DEFAULT) + 'window.POSTS = [' + (items.length ? '\n' + items.join(',\n') + '\n' : '') + '];\n';
  }
  var NAV = '<a class="skip" href="#main">Skip to content</a>\n<header class="site"><div class="wrap">\n<a class="logo" href="../../index.html#top">Gomathi<b>.</b></a>\n<button class="menu-btn" type="button" aria-expanded="false" aria-controls="mainnav">Menu</button>\n<nav id="mainnav" aria-label="Main"><a href="../../index.html#top">Home</a><a href="../../index.html#about">About</a><a href="../../index.html#portfolio">Portfolio</a><a href="../../index.html#services">Services</a><a href="../../index.html#experience">Experience</a><a href="../index.html" aria-current="page">Gomathi Writes</a><a class="btn" href="../../index.html#work-with-me">Work With Me</a></nav>\n</div></header>';
  var FOOT = '<footer class="contact" id="contact"><div class="wrap" style="padding-top:64px;padding-bottom:40px">\n<p class="fine tagline" style="margin:0 0 28px;border:0;padding:0">Say it simply. Say it kindly. Let it reach the right person.</p>\n<dl class="links">\n<div><dt>Email</dt><dd><a href="mailto:swethaanand04@gmail.com">swethaanand04@gmail.com</a></dd></div>\n<div><dt>Phone</dt><dd><a href="tel:+919500146387">+91 95001 46387</a></dd></div>\n<div><dt>LinkedIn</dt><dd><a href="https://www.linkedin.com/in/gomathi-anandhan-a681ba1a0/" target="_blank" rel="noopener">gomathi-anandhan</a></dd></div>\n<div><dt>Location</dt><dd>Chennai, India</dd></div>\n</dl>\n</div></footer>';
  function articleHtml(p, body) {
    var ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.summary, datePublished: p.date, author: { '@type': 'Person', name: 'Gomathi' } }).replace(/</g, '\\u003c');
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<title>' + esc(p.title) + ' | Gomathi Writes</title>\n<meta name="description" content="' + esc(p.summary) + '">\n<meta name="theme-color" content="#12202F">\n<meta property="og:type" content="article">\n<meta property="og:title" content="' + esc(p.title) + '">\n<meta property="og:description" content="' + esc(p.summary) + '">\n<link rel="icon" href="../../favicon.svg" type="image/svg+xml">\n<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet">\n<link rel="stylesheet" href="../../css/style.css">\n<script type="application/ld+json">' + ld + '</script>\n</head>\n<body>\n' + NAV + '\n\n<main id="main">\n<article class="art">\n<a class="back" href="../index.html">Back to Gomathi Writes</a>\n<h1>' + esc(p.title) + '</h1>\n<p class="meta"><b>' + esc(p.category) + '</b> · <time datetime="' + esc(p.date) + '">' + esc(pretty(p.date)) + '</time>' + (p.readTime ? ' · ' + esc(p.readTime) : '') + '</p>\n\n<!--ARTICLE-START-->\n' + body + '\n<!--ARTICLE-END-->\n\n<div class="cta-end">\n<h2>Need content like this?</h2>\n<p>I write articles, website content, emails and ad copy for brands.</p>\n<a class="btn main" href="../../index.html#work-with-me">Work with me</a>\n</div>\n</article>\n</main>\n\n' + FOOT + '\n\n<script src="../../js/site.js"></script>\n</body>\n</html>\n';
  }
  function extractBody(html) { var m = /<!--ARTICLE-START-->([\s\S]*?)<!--ARTICLE-END-->/.exec(html); return m ? m[1].trim() : null; }

  /* ---------- site folder (Chrome and Edge) ---------- */
  async function dirFor(path, create) {
    var parts = path.split('/'), d = S.dir;
    for (var i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i], { create: !!create });
    return { d: d, name: parts[parts.length - 1] };
  }
  async function readText(path) { var x = await dirFor(path, false); var fh = await x.d.getFileHandle(x.name); return (await fh.getFile()).text(); }
  async function writeText(path, text) { var x = await dirFor(path, true); var fh = await x.d.getFileHandle(x.name, { create: true }); var w = await fh.createWritable(); await w.write(text); await w.close(); }
  function parsePosts(text) { var w = {}; (new Function('window', text))(w); return Array.isArray(w.POSTS) ? w.POSTS : []; }
  async function reloadFromFolder() {
    var text = await readText('blog/posts.js');
    S.posts = clone(parsePosts(text));
    var i = text.indexOf('window.POSTS'); S.header = i > 0 ? text.slice(0, i) : HEAD_DEFAULT;
  }
  function folderUI() {
    var ok = !!S.dir, can = !!window.showDirectoryPicker;
    $('#folderState').textContent = ok ? 'Folder connected' : 'Folder not connected';
    $('#folderState').className = 'st' + (ok ? ' on' : '');
    $('#folderNote').textContent = ok ? 'Saving writes straight into your site folder. Upload the folder to Netlify to publish.'
      : can ? 'Connect your portfolio-site folder and Save will update it for you. Without it, Save downloads the files.'
            : 'This browser cannot save into a folder (use Chrome or Edge for that). Save will download the files instead.';
    $('#connect').classList.toggle('hide', !can || ok);
  }
  async function connect() {
    var h; try { h = await window.showDirectoryPicker({ mode: 'readwrite' }); } catch (e) { return; }
    try { await h.getFileHandle('index.html'); await h.getDirectoryHandle('blog'); }
    catch (e) { say('err', 'That is not the portfolio-site folder. Choose the folder that contains <code>index.html</code> and the <code>blog</code> folder.'); return; }
    S.dir = h;
    try { await reloadFromFolder(); } catch (e) { S.posts = []; }
    folderUI(); renderList(); say('ok', 'Folder connected. Your ' + S.posts.length + ' existing article(s) are listed on the left.');
  }

  /* ---------- downloads ---------- */
  function nativeDownload(name, text, type) {
    var a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
  }
  function download(name, text) { (window.__studioDownload || nativeDownload)(name, text); }

  /* ---------- form ---------- */
  var F = { title: $('#title'), slug: $('#slug'), url: $('#url'), source: $('#source'), category: $('#category'), date: $('#date'), readTime: $('#readTime'), summary: $('#summary') };
  var editor = $('#editor'), code = $('#code');
  function kind() { return ($('input[name="ptype"]:checked') || {}).value || 'write'; }
  function setKind(k) {
    $$('input[name="ptype"]').forEach(function (r) { r.checked = r.value === k; });
    $$('.only-write').forEach(function (e) { e.classList.toggle('hide', k !== 'write'); });
    $$('.only-link').forEach(function (e) { e.classList.toggle('hide', k !== 'link'); });
  }
  function currentHtml() { return S.mode === 'write' ? clean(editor.innerHTML) : S.mode === 'code' ? rawBody(code.value) : S.html; }
  function panes(m) {
    $('#paneWrite').classList.toggle('hide', m !== 'write'); $('#paneCode').classList.toggle('hide', m !== 'code'); $('#panePreview').classList.toggle('hide', m !== 'preview');
    $$('.tabs2 button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-m') === m); });
  }
  function setMode(m) {
    var h = currentHtml(); S.html = h; S.mode = m;
    if (m === 'write') editor.innerHTML = clean(h);
    if (m === 'code') code.value = h;
    if (m === 'preview') {
      var p = readForm();
      $('#previewBox').innerHTML = '<article class="art"><h1>' + esc(p.title || 'Untitled article') + '</h1><p class="meta"><b>' + esc(p.category) + '</b> · ' + esc(pretty(p.date)) + '</p>' + (h || '<p>Nothing written yet.</p>') + '</article>';
    }
    panes(m);
  }
  function readForm() {
    var p = { title: F.title.value.trim(), date: F.date.value, category: F.category.value.trim(), summary: F.summary.value.trim() };
    if (kind() === 'link') { p.url = F.url.value.trim(); if (F.source.value.trim()) p.source = F.source.value.trim(); }
    else { p.slug = slugify(F.slug.value) || slugify(F.title.value); if (F.readTime.value.trim()) p.readTime = F.readTime.value.trim(); }
    return p;
  }
  function fillForm(p, body) {
    setKind(p.url ? 'link' : 'write');
    F.title.value = p.title || ''; F.slug.value = p.slug || ''; F.url.value = p.url || ''; F.source.value = p.source || '';
    F.category.value = p.category || ''; F.date.value = p.date || today(); F.readTime.value = p.readTime || ''; F.summary.value = p.summary || '';
    S.slugTouched = !!p.slug; S.html = body || ''; S.mode = 'write'; editor.innerHTML = clean(S.html); code.value = S.html; setMode('write');
    counter();
  }
  function counter() { var n = F.summary.value.length; $('#sumCount').textContent = n ? n + ' of 220 characters' : 'One or two sentences shown on the article card. Up to 220 characters.'; }
  function newArticle() { S.editKey = null; $('#edTitle').textContent = 'New article'; fillForm({ date: today() }, ''); say('', ''); }

  function validate(p, body) {
    if (!p.title) return 'Add a title.';
    if (!p.category) return 'Add a topic, for example SEO or Email.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || '')) return 'Choose a date.';
    if (!p.summary) return 'Add a short summary for the article card.';
    if (p.url !== undefined) { if (!/^https?:\/\/\S+$/i.test(p.url)) return 'Enter the full web address, starting with https://'; }
    else {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug || '')) return 'The file name can use small letters, numbers and hyphens only.';
      if (!textOf(body) && !/<img/i.test(body)) return 'Write the article text first.';
    }
    var clash = S.posts.some(function (x) { return keyOf(x) === keyOf(p) && keyOf(x) !== S.editKey; });
    if (clash) return 'An article with this ' + (p.url ? 'web address' : 'file name') + ' already exists. Choose a different one, or edit the existing article.';
    return '';
  }

  async function save() {
    var p = readForm(), body = p.url !== undefined ? '' : currentHtml();
    var err = validate(p, body); if (err) { say('err', err); return; }
    if (p.url === undefined && !p.readTime) { p.readTime = readTimeOf(body); F.readTime.value = p.readTime; }
    var next = S.posts.filter(function (x) { return keyOf(x) !== S.editKey; }); next.push(p);
    var files = [];
    try {
      if (S.dir) {
        await writeText('blog/posts.js', postsJs(next, S.header));
        if (body) await writeText('blog/posts/' + p.slug + '.html', articleHtml(p, body));
      } else {
        if (body) { download(p.slug + '.html', articleHtml(p, body)); files.push('<code>' + esc(p.slug) + '.html</code> into <code>blog/posts/</code>'); }
        download('posts.js', postsJs(next, S.header)); files.push('<code>posts.js</code> into <code>blog/</code> (replace the old one)');
      }
    } catch (e) { say('err', 'Could not save: ' + esc(e.message || e)); return; }
    S.posts = next; S.editKey = keyOf(p); $('#edTitle').textContent = 'Editing: ' + p.title;
    try { localStorage.removeItem('gw_studio_draft'); } catch (e) {}
    renderList();
    say('ok', S.dir ? 'Saved into your site folder. Upload the folder to Netlify to publish it.'
      : 'Two files were downloaded. Put ' + files.join(' and ') + ', then upload the site folder to Netlify to publish.');
  }
  function removePost(key) {
    var p = S.posts.filter(function (x) { return keyOf(x) === key; })[0]; if (!p) return;
    if (!window.confirm('Remove "' + p.title + '" from the Gomathi Writes list? The article file itself is not deleted.')) return;
    S.posts = S.posts.filter(function (x) { return keyOf(x) !== key; });
    if (S.editKey === key) newArticle();
    renderList();
    var js = postsJs(S.posts, S.header);
    if (S.dir) writeText('blog/posts.js', js).then(function () { say('ok', 'Removed from the list. Upload the folder to publish the change.'); }, function (e) { say('err', 'Could not save: ' + esc(e.message || e)); });
    else { download('posts.js', js); say('ok', 'Removed. The updated <code>posts.js</code> was downloaded. Replace the old one in the <code>blog</code> folder, then upload the site.'); }
  }
  async function editPost(key) {
    var p = S.posts.filter(function (x) { return keyOf(x) === key; })[0]; if (!p) return;
    var body = '', note = '';
    if (!p.url) {
      var html = null;
      try { html = S.dir ? await readText('blog/posts/' + p.slug + '.html') : await fetch('../blog/posts/' + p.slug + '.html').then(function (r) { if (!r.ok) throw 0; return r.text(); }); } catch (e) {}
      body = html ? extractBody(html) : null;
      if (body === null) { body = ''; note = 'The article text could not be loaded' + (S.dir ? '.' : ' here. Connect your site folder to load and edit existing articles.') + ' You can still change the details and write the text again.'; }
    }
    S.editKey = key; $('#edTitle').textContent = 'Editing: ' + p.title; fillForm(p, body);
    if (body && clean(body).replace(/\s+/g, '') !== body.replace(/\s+/g, '')) { S.mode = 'code'; S.html = body; code.value = body; panes('code'); note = 'This article uses custom HTML, so it opened in HTML code view to keep it exactly as it is.'; }
    say(note ? 'info' : '', note); try { window.scrollTo(0, 0); } catch (e) {}
  }
  function renderList() {
    var sorted = S.posts.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    $('#list').innerHTML = sorted.length ? sorted.map(function (p) {
      return '<li><b>' + esc(p.title) + '</b><small>' + esc(pretty(p.date)) + ' · ' + esc(p.category || '') + (p.url ? ' · link' : '') + '</small><button type="button" data-a="edit" data-k="' + esc(keyOf(p)) + '">Edit</button><button type="button" data-a="rm" data-k="' + esc(keyOf(p)) + '">Remove</button></li>';
    }).join('') : '<li class="none">No articles yet. Your first one will appear here.</li>';
    var cats = []; S.posts.forEach(function (p) { if (p.category && cats.indexOf(p.category) < 0) cats.push(p.category); });
    $('#cats').innerHTML = cats.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('');
  }

  /* ---------- editor toolbar ---------- */
  function exec(c, v) { editor.focus(); if (document.execCommand) document.execCommand(c, false, v); }
  async function pickImage() {
    if (S.dir) {
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = async function () {
        var f = inp.files[0]; if (!f) return;
        var ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, ''), name = slugify(f.name.replace(/\.[^.]+$/, '')) + '.' + ext;
        try {
          var x = await dirFor('images/blog/' + name, true), fh = await x.d.getFileHandle(x.name, { create: true }), w = await fh.createWritable();
          await w.write(f); await w.close();
          var alt = window.prompt('Describe the image in a few words (for accessibility):', '') || '';
          exec('insertHTML', '<img src="../../images/blog/' + esc(name) + '" alt="' + esc(alt) + '">');
        } catch (e) { say('err', 'Could not add the image: ' + esc(e.message || e)); }
      };
      inp.click(); return;
    }
    var u = window.prompt('Paste the web address of the image (https://...). To use a file from your computer, connect the site folder first:', 'https://');
    if (!u || u === 'https://') return;
    var a = window.prompt('Describe the image in a few words (for accessibility):', '') || '';
    exec('insertHTML', '<img src="' + esc(u) + '" alt="' + esc(a) + '">');
  }
  function tool(c) {
    if (c === 'h2' || c === 'h3' || c === 'p' || c === 'quote') exec('formatBlock', '<' + (c === 'quote' ? 'blockquote' : c) + '>');
    else if (c === 'bold' || c === 'italic') exec(c);
    else if (c === 'ul') exec('insertUnorderedList'); else if (c === 'ol') exec('insertOrderedList');
    else if (c === 'link') { var u = window.prompt('Web address for the link:', 'https://'); if (u && u !== 'https://') exec('createLink', u); }
    else if (c === 'unlink') exec('unlink'); else if (c === 'clear') exec('removeFormat');
    else if (c === 'image') pickImage();
  }

  /* ---------- draft autosave ---------- */
  var draftTimer;
  function saveDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(function () {
      try { var p = readForm(), h = kind() === 'write' ? currentHtml() : ''; if (p.title || h) localStorage.setItem('gw_studio_draft', JSON.stringify({ k: kind(), f: { title: F.title.value, slug: F.slug.value, url: F.url.value, source: F.source.value, category: F.category.value, date: F.date.value, readTime: F.readTime.value, summary: F.summary.value }, h: h, e: S.editKey })); } catch (e) {}
    }, 700);
  }

  /* ---------- wire up ---------- */
  $('#connect').addEventListener('click', connect);
  $('#newBtn').addEventListener('click', newArticle);
  $('#save').addEventListener('click', save);
  $('#dlPosts').addEventListener('click', function () { download('posts.js', postsJs(S.posts, S.header)); say('ok', 'Downloaded <code>posts.js</code>. Replace the old one in the <code>blog</code> folder.'); });
  $('#list').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; (b.getAttribute('data-a') === 'rm' ? removePost : editPost)(b.getAttribute('data-k')); });
  $$('input[name="ptype"]').forEach(function (r) { r.addEventListener('change', function () { setKind(kind()); }); });
  $$('.tabs2 button').forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-m')); }); });
  $('#tools').addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
  $('#tools').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) tool(b.getAttribute('data-c')); });
  F.title.addEventListener('input', function () { if (!S.slugTouched && kind() === 'write' && S.editKey === null) F.slug.value = slugify(F.title.value); });
  F.slug.addEventListener('input', function () { S.slugTouched = true; });
  F.summary.addEventListener('input', counter);
  [F.title, F.slug, F.url, F.source, F.category, F.date, F.readTime, F.summary, editor, code].forEach(function (el) { el.addEventListener('input', saveDraft); });
  editor.addEventListener('paste', function (e) {
    var cd = e.clipboardData; if (!cd) return; e.preventDefault();
    var h = cd.getData('text/html'), t = cd.getData('text/plain');
    var out = h ? clean(h) : t.split(/\n\s*\n/).map(function (x) { return x.trim() ? '<p>' + esc(x.trim()).replace(/\n/g, '<br>') + '</p>' : ''; }).join('');
    var one = /^<p>((?:(?!<\/?p>)[\s\S])*)<\/p>$/.exec(out.trim()); if (one) out = one[1];   /* a single paragraph pastes inline */
    if (document.execCommand) document.execCommand('insertHTML', false, out); else editor.insertAdjacentHTML('beforeend', out);
  });
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}

  try {
    var d = JSON.parse(localStorage.getItem('gw_studio_draft') || 'null');
    if (d && (d.f.title || d.h)) {
      $('#draftBar').style.display = 'block';
      $('#restore').addEventListener('click', function () { S.editKey = d.e || null; fillForm(Object.assign({}, d.f), d.h); setKind(d.k); S.slugTouched = true; $('#draftBar').style.display = 'none'; });
      $('#discard').addEventListener('click', function () { try { localStorage.removeItem('gw_studio_draft'); } catch (e) {} $('#draftBar').style.display = 'none'; });
    }
  } catch (e) {}

  folderUI(); renderList(); newArticle();
  window.__studio = { clean: clean, slugify: slugify, postsJs: postsJs, articleHtml: articleHtml, extractBody: extractBody, parsePosts: parsePosts, state: S };
})();
