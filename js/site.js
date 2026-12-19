/* Gomathi portfolio: menu, blog lists, service shortcuts and enquiry form */
(function () {
  'use strict';
  var EMAIL = 'swethaanand04@gmail.com';

  /* ---------- mobile menu ---------- */
  var site = document.querySelector('.site');
  var menuBtn = document.querySelector('.menu-btn');
  function setMenu(open) {
    if (!site || !menuBtn) return;
    site.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.textContent = open ? 'Close' : 'Menu';
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () { setMenu(!site.classList.contains('open')); });
    document.querySelectorAll('.site nav a').forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  }

  /* ---------- blog posts ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pretty(d) {
    var dt = new Date(d + 'T00:00:00');
    if (isNaN(dt)) return esc(d);
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  var posts = (window.POSTS || []).filter(function (p) { return p && p.title && (p.slug || /^https?:\/\//i.test(p.url || '')); })
    .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });

  function card(p, base) {
    var ext = !!(p.url && /^https?:\/\//i.test(p.url));
    var href = ext ? p.url : base + p.slug + '.html';
    var when = pretty(p.date) + (ext ? (p.source ? ' · on ' + esc(p.source) : '') : (p.readTime ? ' · ' + esc(p.readTime) : ''));
    return '<a class="post-card" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' +
      (p.category ? '<small>' + esc(p.category) + '</small>' : '') +
      '<h3>' + esc(p.title) + '</h3>' +
      (p.summary ? '<p>' + esc(p.summary) + '</p>' : '') +
      '<time datetime="' + esc(p.date) + '">' + when + '</time></a>';
  }
  function renderPosts(el, category) {
    var base = el.getAttribute('data-base') || '';
    var limit = parseInt(el.getAttribute('data-limit'), 10) || 0;
    var list = posts.filter(function (p) { return !category || category === 'All' || p.category === category; });
    if (limit) list = list.slice(0, limit);
    if (!list.length) {
      el.innerHTML = '<p class="empty">' + (posts.length
        ? 'No articles in this topic yet.'
        : 'New articles are on the way. Meanwhile, you can read my long-form writing on the <a href="https://edulend.in/blog" target="_blank" rel="noopener">EduLend blog</a>.') + '</p>';
      return;
    }
    el.innerHTML = list.map(function (p) { return card(p, base); }).join('');
  }
  document.querySelectorAll('[data-posts]').forEach(function (el) { renderPosts(el, 'All'); });

  /* category filter on the blog page */
  var catBox = document.getElementById('cats');
  var postList = document.getElementById('postList');
  if (catBox && postList) {
    var cats = ['All'];
    posts.forEach(function (p) { if (p.category && cats.indexOf(p.category) < 0) cats.push(p.category); });
    if (cats.length > 2) {
      catBox.innerHTML = cats.map(function (c, i) {
        return '<button type="button" aria-pressed="' + (i === 0) + '" data-c="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('');
      catBox.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        catBox.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        renderPosts(postList, b.getAttribute('data-c'));
      });
    }
  }

  /* ---------- service shortcuts fill the enquiry form ---------- */
  var select = document.getElementById('f-service');
  document.querySelectorAll('[data-svc]').forEach(function (a) {
    a.addEventListener('click', function () { if (select) select.value = a.getAttribute('data-svc'); });
  });

  /* ---------- enquiry form ---------- */
  var form = document.getElementById('enquiry');
  var status = document.getElementById('formStatus');
  function say(kind, html) { status.innerHTML = '<div class="msg ' + kind + '">' + html + '</div>'; }
  function mailtoFallback() {
    var f = form.elements;
    var body = 'Name: ' + f.name.value + '\nEmail: ' + f.email.value + '\nPhone: ' + f.phone.value +
      '\nCompany: ' + f.company.value + '\nService: ' + f.service.value + '\nTimeline: ' + f.timeline.value +
      '\n\n' + f.message.value;
    return 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Freelance enquiry: ' + f.service.value) +
      '&body=' + encodeURIComponent(body);
  }
  if (form && status) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      if (form.elements['bot-field'] && form.elements['bot-field'].value) return; /* spam trap */
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = 'Sending...'; status.innerHTML = '';
      var data = new URLSearchParams(new FormData(form)).toString();
      fetch(form.getAttribute('action') || '/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: data
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        form.reset();
        say('ok', 'Thank you. Your enquiry has been sent and I will reply by email.');
      }).catch(function () {
        say('err', 'The enquiry could not be sent from this page. Please <a href="' + mailtoFallback() +
          '">send it by email instead</a>, or write to ' + EMAIL + '.');
      }).then(function () { btn.disabled = false; btn.textContent = 'Send enquiry'; });
    });
  }
})();
