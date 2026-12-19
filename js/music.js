// Music page: song library, playlist, compact player, and the comment / song-request form.
// Songs come from data/songs.json (built from the music/ folder by tools/build_songs.py).
// Form and comment settings live in data/music.json.
(function () {
  var script = document.currentScript || document.querySelector('script[src$="js/music.js"]');
  var root = script.src.replace(/js\/music\.js.*$/, '');
  var $ = function (id) { return document.getElementById(id); };
  var audio = $('mu-audio');

  var P = {
    play: '<path d="M7 4.5v15l12-7.5z"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>'
  };
  function svg(name) { return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + P[name] + '</svg>'; }
  function el(tag, props) {
    var n = document.createElement(tag), k;
    props = props || {};
    for (k in props) {
      if (k === 'html') n.innerHTML = props[k];
      else if (k === 'text') n.textContent = props[k];
      else if (k.indexOf('on') === 0) n.addEventListener(k.slice(2), props[k]);
      else if (props[k] !== false && props[k] != null) n.setAttribute(k, props[k]);
    }
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) n.append(arguments[i]);
    return n;
  }
  function fmt(t) { if (!isFinite(t)) return '0:00'; return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var songs = [], byId = {};
  var playlist = store.get('music.playlist', []);
  var idx = -1, folder = 'All', query = '', shuffle = false, repeat = 'off';
  var selected = {};
  var cfg = {};

  /* ---------- library ---------- */
  function shown() {
    var q = query.trim().toLowerCase();
    return songs.filter(function (s) {
      return (folder === 'All' || s.folder === folder) && (!q || (s.title + ' ' + s.artist).toLowerCase().indexOf(q) >= 0);
    });
  }
  function renderChips() {
    var box = $('mu-chips'); box.replaceChildren();
    var seen = ['All'];
    songs.forEach(function (s) { if (seen.indexOf(s.folder) < 0) seen.push(s.folder); });
    if (seen.length < 3) return;                       // a single folder needs no filter
    seen.forEach(function (f) {
      box.append(el('button', { type: 'button', 'aria-pressed': String(f === folder), text: f,
        onclick: function () { folder = f; renderChips(); renderLibrary(); } }));
    });
  }
  function renderLibrary() {
    var list = shown(), ul = $('mu-songs'); ul.replaceChildren();
    $('mu-lib-count').textContent = list.length + ' of ' + songs.length + ' songs';
    if (!list.length) ul.append(el('li', { class: 'mu-empty', text: songs.length ? 'No songs match your search.' : 'No songs yet.' }));
    list.forEach(function (s) {
      var cb = el('input', { type: 'checkbox', 'aria-label': 'Select ' + s.title,
        onchange: function (e) { if (e.target.checked) selected[s.id] = 1; else delete selected[s.id]; updateAdd(); } });
      cb.checked = !!selected[s.id];
      ul.append(el('li', { class: playlist[idx] === s.id ? 'is-now' : '' },
        cb,
        el('button', { class: 'mu-meta', type: 'button', title: 'Play now', onclick: function () { playSong(s.id); } },
          el('b', { text: s.title }), el('span', { text: s.artist || 'Unknown artist' })),
        el('span', { class: 'mu-tag', text: s.folder }),
        el('button', { class: 'mu-ib', type: 'button', title: 'Play now', 'aria-label': 'Play ' + s.title, html: svg('play'), onclick: function () { playSong(s.id); } }),
        el('button', { class: 'mu-ib', type: 'button', title: 'Add to playlist', 'aria-label': 'Add ' + s.title + ' to playlist', html: svg('plus'), onclick: function () { addToPlaylist([s.id]); } })
      ));
    });
    updateAdd();
  }
  function updateAdd() {
    var n = Object.keys(selected).length, b = $('mu-addsel');
    b.disabled = !n; b.textContent = n ? 'Add selected (' + n + ')' : 'Add selected';
  }
  $('mu-q').addEventListener('input', function (e) { query = e.target.value; renderLibrary(); });
  $('mu-selall').addEventListener('click', function () { shown().forEach(function (s) { selected[s.id] = 1; }); renderLibrary(); });
  $('mu-addsel').addEventListener('click', function () { addToPlaylist(Object.keys(selected)); selected = {}; renderLibrary(); });

  /* ---------- playlist ---------- */
  function save() { store.set('music.playlist', playlist); }
  function addToPlaylist(ids) {
    ids.forEach(function (id) { if (byId[id] && playlist.indexOf(id) < 0) playlist.push(id); });
    save(); renderPlaylist();
  }
  function renderPlaylist() {
    var ul = $('mu-playlist'); ul.replaceChildren();
    $('mu-pl-count').textContent = playlist.length + (playlist.length === 1 ? ' song' : ' songs');
    if (!playlist.length) ul.append(el('li', { class: 'mu-empty', text: 'Your playlist is empty. Tick songs in the library and choose Add selected, or use the + button.' }));
    playlist.forEach(function (id, i) {
      var s = byId[id];
      ul.append(el('li', { class: i === idx ? 'is-now' : '' },
        el('button', { class: 'mu-meta', type: 'button', onclick: function () { playAt(i); } },
          el('b', { text: s.title }), el('span', { text: s.artist || 'Unknown artist' })),
        el('button', { class: 'mu-ib', type: 'button', 'aria-label': 'Move up', html: svg('up'), onclick: function () { move(i, -1); } }),
        el('button', { class: 'mu-ib', type: 'button', 'aria-label': 'Move down', html: svg('down'), onclick: function () { move(i, 1); } }),
        el('button', { class: 'mu-ib', type: 'button', 'aria-label': 'Remove ' + s.title, html: svg('close'), onclick: function () { removeAt(i); } })
      ));
    });
  }
  function move(i, d) {
    var j = i + d; if (j < 0 || j >= playlist.length) return;
    var t = playlist[i]; playlist[i] = playlist[j]; playlist[j] = t;
    if (idx === i) idx = j; else if (idx === j) idx = i;
    save(); renderPlaylist();
  }
  function removeAt(i) {
    playlist.splice(i, 1);
    if (i < idx) idx--;
    else if (i === idx) { audio.pause(); audio.removeAttribute('src'); idx = -1; showNow(); }
    save(); renderPlaylist(); renderLibrary();
  }
  $('mu-clear').addEventListener('click', function () {
    playlist = []; idx = -1; audio.pause(); audio.removeAttribute('src');
    save(); showNow(); renderPlaylist(); renderLibrary();
  });

  /* ---------- playback ---------- */
  function playSong(id) { addToPlaylist([id]); playAt(playlist.indexOf(id)); }
  function playAt(i) {
    if (i < 0 || i >= playlist.length) return;
    idx = i;
    var s = byId[playlist[i]];
    audio.src = root + encodeURI(s.file);
    var p = audio.play(); if (p && p.catch) p.catch(function () {});
    showNow(); renderPlaylist(); renderLibrary();
  }
  function next(auto) {
    if (!playlist.length) return;
    var i;
    if (shuffle && playlist.length > 1) { do { i = Math.floor(Math.random() * playlist.length); } while (i === idx); }
    else {
      i = idx + 1;
      if (i >= playlist.length) {
        if (repeat === 'all' || !auto) i = 0;
        else { audio.pause(); audio.currentTime = 0; return; }
      }
    }
    playAt(i);
  }
  function prev() {
    if (!playlist.length) return;
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    playAt(idx <= 0 ? playlist.length - 1 : idx - 1);
  }
  function toggle() {
    if (idx < 0) { if (playlist.length) playAt(0); return; }
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); } else audio.pause();
  }
  function showNow() {
    var s = idx >= 0 ? byId[playlist[idx]] : null;
    $('mu-np-t').textContent = s ? s.title : 'Nothing playing';
    $('mu-np-a').textContent = s ? (s.artist || 'Unknown artist') : 'Add songs to start';
    if (!s) { $('mu-cur').textContent = '0:00'; $('mu-dur').textContent = '0:00'; $('mu-seek').value = 0; }
    if (s && 'mediaSession' in navigator && window.MediaMetadata)
      navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist || '', album: s.folder });
  }
  function setPlayIcon(playing) {
    var b = $('mu-play');
    b.querySelector('svg').innerHTML = playing ? P.pause : P.play;
    b.setAttribute('aria-label', playing ? 'Pause' : 'Play'); b.title = playing ? 'Pause' : 'Play';
    $('mu-player').classList.toggle('is-playing', playing);
  }
  $('mu-play').addEventListener('click', toggle);
  $('mu-next').addEventListener('click', function () { next(false); });
  $('mu-prev').addEventListener('click', prev);
  $('mu-shuf').addEventListener('click', function (e) {
    shuffle = !shuffle; e.currentTarget.setAttribute('aria-pressed', String(shuffle));
  });
  $('mu-rep').addEventListener('click', function (e) {
    repeat = { off: 'all', all: 'one', one: 'off' }[repeat];
    var b = e.currentTarget;
    b.dataset.mode = repeat; b.setAttribute('aria-pressed', String(repeat !== 'off'));
    b.setAttribute('aria-label', 'Repeat: ' + repeat); b.title = 'Repeat: ' + repeat;
  });
  audio.addEventListener('play', function () { setPlayIcon(true); });
  audio.addEventListener('pause', function () { setPlayIcon(false); });
  audio.addEventListener('ended', function () { if (repeat === 'one') { audio.currentTime = 0; audio.play(); } else next(true); });
  audio.addEventListener('timeupdate', function () {
    $('mu-cur').textContent = fmt(audio.currentTime);
    if (audio.duration) $('mu-seek').value = Math.round(audio.currentTime / audio.duration * 1000);
  });
  audio.addEventListener('loadedmetadata', function () { $('mu-dur').textContent = fmt(audio.duration); });
  audio.addEventListener('error', function () {
    if (audio.getAttribute('src')) $('mu-np-a').textContent = 'Could not load this file. Check its path in data/songs.json.';
  });
  $('mu-seek').addEventListener('input', function (e) { if (audio.duration) audio.currentTime = e.target.value / 1000 * audio.duration; });
  $('mu-vol').addEventListener('input', function (e) { audio.volume = +e.target.value; store.set('music.vol', +e.target.value); });
  (function () { var v = store.get('music.vol', 0.8); audio.volume = v; $('mu-vol').value = v; })();
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', toggle);
    navigator.mediaSession.setActionHandler('pause', toggle);
    navigator.mediaSession.setActionHandler('previoustrack', prev);
    navigator.mediaSession.setActionHandler('nexttrack', function () { next(false); });
  }
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); toggle(); }
  });

  /* ---------- load ---------- */
  function getJSON(path) {
    return fetch(root + path, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  getJSON('data/songs.json').then(function (raw) {
    songs = raw.map(function (s) {
      var parts = s.file.split('/');
      return { id: s.file, file: s.file, title: s.title || parts[parts.length - 1].replace(/\.[^.]+$/, ''),
        artist: s.artist || '', folder: s.folder || (parts.length > 2 ? parts[1] : 'Songs') };
    });
    songs.forEach(function (s) { byId[s.id] = s; });
    playlist = playlist.filter(function (id) { return byId[id]; });
    renderChips(); renderLibrary(); renderPlaylist(); showNow();
  }).catch(function () {
    $('mu-songs').replaceChildren(el('li', { class: 'mu-empty', text: 'Could not load data/songs.json. Run python tools/build_songs.py, and open the site through a local web server rather than as a file.' }));
    renderPlaylist();
  });

  /* ---------- comments and song requests ---------- */
  var status = $('mu-status');
  function say(msg, cls) { status.className = cls || ''; status.textContent = msg; }
  $('mu-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, d = {};
    new FormData(f).forEach(function (v, k) { d[k] = v; });
    if (d._gotcha) return;
    if (!String(d.name).trim() || !String(d.message).trim()) { say('Please enter your name and a message.', 'err'); return; }
    if (cfg.formEndpoint) {
      say('Sending…');
      fetch(cfg.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(d) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); say('Thank you. Your ' + d.type.toLowerCase() + ' was sent.', 'ok'); f.reset(); })
        .catch(function () { say('Could not send just now. Please try again in a moment.', 'err'); });
    } else if (cfg.fallbackEmail) {
      var body = 'From: ' + d.name + (d.email ? ' <' + d.email + '>' : '') + '\n\n' + d.message;
      location.href = 'mailto:' + cfg.fallbackEmail + '?subject=' + encodeURIComponent('Music page: ' + d.type) + '&body=' + encodeURIComponent(body);
      say('Your email app should open with the message ready to send.');
    } else say('Sending is not set up yet.', 'err');
  });
  getJSON('data/music.json').then(function (c) {
    cfg = c || {};
    var g = cfg.giscus;
    if (g && g.repo && g.repoId && g.category && g.categoryId) {
      var s = document.createElement('script');
      s.src = 'https://giscus.app/client.js'; s.async = true; s.crossOrigin = 'anonymous';
      var a = { repo: g.repo, 'repo-id': g.repoId, category: g.category, 'category-id': g.categoryId,
        mapping: 'specific', term: 'Music page', 'reactions-enabled': '1', 'input-position': 'top',
        theme: document.documentElement.dataset.theme === 'bright' ? 'light' : 'dark', lang: 'en' };
      Object.keys(a).forEach(function (k) { s.setAttribute('data-' + k, a[k]); });
      $('mu-giscus').append(s);
    }
  }).catch(function () {});
})();
