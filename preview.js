/* In-page release previews: no visitor leaves the site. */
(function(){
  var CSS = ''
  + '#pvbar{position:fixed;left:50%;transform:translateX(-50%) translateY(140%);bottom:18px;z-index:9999;'
  + 'width:min(520px,94vw);display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:16px;'
  + 'background:rgba(18,15,22,.96);border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 40px rgba(0,0,0,.55);'
  + 'backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:transform .28s ease,opacity .28s ease;opacity:0}'
  + '#pvbar.on{transform:translateX(-50%) translateY(0);opacity:1}'
  + '#pvbar .pv-art{width:48px;height:48px;border-radius:10px;object-fit:cover;flex:0 0 auto;background:#221d28}'
  + '#pvbar .pv-meta{min-width:0;flex:1 1 auto}'
  + '#pvbar .pv-t{font-size:14px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  + '#pvbar .pv-s{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#b9aec6;margin-top:2px}'
  + '#pvbar button{border:0;background:rgba(255,255,255,.1);color:#fff;width:36px;height:36px;border-radius:50%;'
  + 'display:grid;place-items:center;cursor:pointer;font-size:13px;flex:0 0 auto}'
  + '#pvbar button:hover{background:var(--accent,#ff7a1a);color:#120f16}'
  + '#pvbar .pv-x{background:transparent;font-size:15px}'
  + '#pvbar .pv-prog{position:absolute;left:12px;right:12px;bottom:4px;height:2px;border-radius:2px;background:rgba(255,255,255,.16);overflow:hidden}'
  + '#pvbar .pv-prog i{display:block;height:100%;width:0;background:var(--accent,#ff7a1a);transition:width .2s linear}'
  + '#pvbar .pv-frame{position:absolute;left:0;right:0;bottom:0;height:0;overflow:hidden}'
  + '#pvbar .pv-frame iframe{width:100%;height:80px;border:0;display:block}'
  + 'a.pv-playing{outline:2px solid var(--accent,#ff7a1a);outline-offset:3px;border-radius:14px}'
  + '@media(max-width:420px){#pvbar{bottom:10px;padding:8px 10px;gap:9px}#pvbar .pv-art{width:40px;height:40px}#pvbar .pv-t{font-size:13px}}';

  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  var bar = document.createElement('div');
  bar.id = 'pvbar';
  bar.innerHTML = '<img class="pv-art" alt=""><div class="pv-meta"><div class="pv-t"></div><div class="pv-s"></div></div>'
    + '<button class="pv-play" type="button" aria-label="Play/Pause">&#9654;</button>'
    + '<button class="pv-x" type="button" aria-label="Close">&#10005;</button>'
    + '<div class="pv-prog"><i></i></div><div class="pv-frame"></div>';
  document.addEventListener('DOMContentLoaded', function(){ document.body.appendChild(bar); });
  if (document.readyState !== 'loading' && !document.getElementById('pvbar')) document.body.appendChild(bar);

  var art = bar.querySelector('.pv-art'), tEl = bar.querySelector('.pv-t'), sEl = bar.querySelector('.pv-s'),
      playBtn = bar.querySelector('.pv-play'), prog = bar.querySelector('.pv-prog i'),
      frame = bar.querySelector('.pv-frame'), audio = new Audio(), current = null, cache = {};

  var TXT = {
    preview: {en:'30-second preview', ar:'معاينة ٣٠ ثانية'},
    loading: {en:'Loading preview', ar:'جاري تحميل المعاينة'},
    none: {en:'No preview for this one', ar:'مفيش معاينة للنغمة دي'},
    blocked: {en:'Preview could not load', ar:'المعاينة ما اشتغلتش'}
  };
  function lang(){ return (document.documentElement.getAttribute('lang') || 'ar').toLowerCase().indexOf('en') === 0 ? 'en' : 'ar'; }
  function t(k){ return TXT[k][lang()]; }

  function show(a, title, sub, cover){
    if (current && current !== a) current.classList.remove('pv-playing');
    current = a; if (a) a.classList.add('pv-playing');
    tEl.textContent = title || '';
    sEl.textContent = sub || '';
    if (cover) art.src = cover; else if (a) { var im = a.querySelector('img'); if (im) art.src = im.src; }
    bar.classList.add('on');
  }
  function labelOf(a){
    var el = a.querySelector('.rel-t, .tt, .v, .title');
    var s = el ? el.textContent.trim() : a.textContent.trim();
    return s.split('\n')[0].slice(0, 60);
  }
  function stop(){
    try { audio.pause(); } catch(e){}
    frame.innerHTML = ''; frame.style.height = '0';
    prog.style.width = '0';
  }

  function playApple(id, a){
    stop();
    var title = labelOf(a);
    show(a, title, t('loading'));
    function lookup(){
      return fetch('https://itunes.apple.com/lookup?id=' + id + '&entity=song&country=eg', {cache:'no-store'})
        .then(function(r){ if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function(d){
          var tr = (d.results || []).filter(function(x){ return x.wrapperType === 'track' && x.previewUrl; })[0];
          if (!tr) throw new Error('none');
          cache[id] = tr; return tr;
        });
    }
    var p = cache[id] ? Promise.resolve(cache[id]) : lookup().catch(function(){
      return new Promise(function(res){ setTimeout(res, 800); }).then(lookup);
    });
    p.then(function(tr){
      audio.src = tr.previewUrl;
      art.src = (tr.artworkUrl100 || '').replace('100x100', '200x200');
      tEl.textContent = tr.trackName || title;
      sEl.textContent = t('preview');
      playBtn.innerHTML = '&#10074;&#10074;';
      var pr = audio.play();
      if (pr && pr.catch) pr.catch(function(err){
        playBtn.innerHTML = '&#9654;';
        if (err && err.name === 'NotAllowedError') { sEl.textContent = t('preview'); }
        else { sEl.textContent = t('blocked'); }
      });
    }).catch(function(){
      sEl.textContent = t('none');
    });
  }

  function playSpotify(id, a){
    stop();
    show(a, labelOf(a), t('preview'));
    frame.style.height = '80px';
    frame.innerHTML = '<iframe src="https://open.spotify.com/embed/track/' + id + '?utm_source=generator&theme=0" '
      + 'width="100%" height="80" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" '
      + 'loading="eager" title="Spotify preview"></iframe>';
    bar.style.paddingBottom = '10px';
  }

  audio.addEventListener('timeupdate', function(){
    if (audio.duration) prog.style.width = Math.min(100, (audio.currentTime / audio.duration) * 100) + '%';
  });
  audio.addEventListener('ended', function(){ playBtn.innerHTML = '&#9654;'; prog.style.width = '0'; });

  playBtn.addEventListener('click', function(){
    if (frame.innerHTML) return;
    if (audio.paused) { audio.play(); playBtn.innerHTML = '&#10074;&#10074;'; }
    else { audio.pause(); playBtn.innerHTML = '&#9654;'; }
  });
  bar.querySelector('.pv-x').addEventListener('click', function(){
    stop(); bar.classList.remove('on');
    if (current) { current.classList.remove('pv-playing'); current = null; }
  });

  /* Warm the previews so a tap plays straight away, even on iOS. */
  function warm(){
    var ids = [], seen = {};
    var links = document.querySelectorAll('a[href*="music.apple.com/"]');
    for (var i = 0; i < links.length; i++) {
      if (links[i].closest('[data-release-catalogue]')) continue;
      var m = (links[i].getAttribute('href') || '').match(/music\.apple\.com\/[a-z]{2}\/album\/[^\/]*\/(\d+)/i);
      if (m && !seen[m[1]]) { seen[m[1]] = 1; ids.push(m[1]); }
    }
    var n = 0;
    (function next(){
      if (n >= ids.length) return;
      var id = ids[n++];
      if (cache[id]) { next(); return; }
      fetch('https://itunes.apple.com/lookup?id=' + id + '&entity=song&country=eg')
        .then(function(r){ return r.json(); })
        .then(function(d){
          var tr = (d.results || []).filter(function(x){ return x.wrapperType === 'track' && x.previewUrl; })[0];
          if (tr) cache[id] = tr;
        })
        .catch(function(){})
        .then(function(){ setTimeout(next, 250); });
    })();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(warm, 600); });
  else setTimeout(warm, 600);

  document.addEventListener('click', function(e){
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || a.closest('[data-release-catalogue]')) return;
    var href = a.getAttribute('href') || '';
    var mApple = href.match(/music\.apple\.com\/[a-z]{2}\/album\/[^\/]*\/(\d+)/i);
    var mSpot  = href.match(/open\.spotify\.com\/track\/([A-Za-z0-9]+)/i);
    if (mApple) { e.preventDefault(); playApple(mApple[1], a); }
    else if (mSpot) { e.preventDefault(); playSpotify(mSpot[1], a); }
  }, true);
})();
