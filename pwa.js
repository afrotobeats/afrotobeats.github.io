/* AFROTO Beats - installs the service worker and handles updates safely.
   A new version never takes over mid-visit: the visitor gets a small bar and
   taps it when they want to update. */
(function () {
  'use strict';

  if (!('serviceWorker' in navigator)) return;

  var isArabic = function () {
    return (document.documentElement.getAttribute('lang') || 'en').indexOf('ar') === 0;
  };

  /* iOS standalone: keep content clear of the home indicator */
  try {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
      var st = document.createElement('style');
      st.textContent = 'body{padding-bottom:env(safe-area-inset-bottom)}';
      document.head.appendChild(st);
    }
  } catch (e) {}

  var bar = null;

  function showUpdateBar(onTap) {
    if (bar) return;
    bar = document.createElement('div');
    bar.setAttribute('role', 'status');
    bar.style.cssText = [
      'position:fixed', 'left:12px', 'right:12px',
      'bottom:calc(12px + env(safe-area-inset-bottom))',
      'z-index:2147483000', 'display:flex', 'align-items:center',
      'justify-content:space-between', 'gap:10px',
      'padding:12px 14px', 'border-radius:14px',
      'background:rgba(20,16,23,.97)', 'border:1px solid #5a4a68',
      'color:#f4eff7', 'font:600 14px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif',
      'box-shadow:0 10px 30px rgba(0,0,0,.55)'
    ].join(';');
    var label = document.createElement('span');
    label.textContent = isArabic() ? 'فيه نسخة جديدة من الموقع' : 'A new version is ready';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = isArabic() ? 'حدّث' : 'Update';
    btn.style.cssText = [
      'flex:0 0 auto', 'min-height:40px', 'padding:8px 16px', 'border-radius:999px',
      'border:0', 'background:#ff8a2b', 'color:#150f0a', 'font:800 14px/1 inherit',
      'font-family:inherit', 'cursor:pointer'
    ].join(';');
    btn.addEventListener('click', function () {
      btn.disabled = true;
      btn.textContent = isArabic() ? '...' : '...';
      onTap();
    });
    bar.appendChild(label);
    bar.appendChild(btn);
    document.body.appendChild(bar);
  }

  function hideUpdateBar() {
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    bar = null;
  }

  var reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).then(function (reg) {
      function offer(worker) {
        if (!worker) return;
        if (!navigator.serviceWorker.controller) return;
        showUpdateBar(function () {
          worker.postMessage('SKIP_WAITING');
          setTimeout(function () {
            if (!reloading) {
              reloading = true;
              window.location.reload();
            }
          }, 2500);
        });
      }

      if (reg.waiting) offer(reg.waiting);

      reg.addEventListener('updatefound', function () {
        var installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', function () {
          if (installing.state === 'installed') offer(reg.waiting || installing);
        });
      });

      var lastCheck = Date.now();
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState !== 'visible') return;
        if (Date.now() - lastCheck < 60 * 60 * 1000) return;
        lastCheck = Date.now();
        reg.update().catch(function () {});
      });
    }).catch(function () {});

    navigator.serviceWorker.ready.then(function () {
      if (navigator.serviceWorker.controller) hideUpdateBar();
    }).catch(function () {});
  });
})();
