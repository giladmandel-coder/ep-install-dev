// install-test wrapper (docs/install-test-plan.md): shows the DEV player in an iframe and offers to
// install this page as an app. Pure functions first (tested in Node without a browser), glue last.
// Source: the private exercise-player repo, web/install-test. Published by tools/publish_install_test.py.
'use strict';

var HIDE_KEY = 'installTest.barHidden';

/* ===================== pure ===================== */

/** iPhone / iPad, including iPadOS asking for the desktop site (a "Macintosh" with a touch screen). */
function isIos(ua, maxTouchPoints) {
  ua = String(ua || '');
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  return /Macintosh/.test(ua) && Number(maxTouchPoints) > 1;
}

/** Opened from the home screen (installed), not in a normal browser tab. */
function isStandalone(win) {
  var mm = win && typeof win.matchMedia === 'function' ? win.matchMedia.bind(win) : null;
  if (mm && (mm('(display-mode: standalone)').matches || mm('(display-mode: fullscreen)').matches)) return true;
  return Boolean(win && win.navigator && win.navigator.standalone === true);
}

/** What the top bar shows: 'none' | 'install' (Chrome offered it) | 'ios' (manual steps) | 'info'. */
function barMode(s) {
  if (s.standalone || s.hidden) return 'none';
  if (s.canPrompt) return 'install';
  if (s.ios) return 'ios';
  return 'info';
}

/* ===================== browser glue ===================== */

function main(win) {
  var doc = win.document;
  var $ = function (id) { return doc.getElementById(id); };
  var deferred = null;
  var hidden = false;
  try { hidden = win.sessionStorage.getItem(HIDE_KEY) === '1'; } catch (e) { /* storage blocked */ }

  function render() {
    var mode = barMode({ standalone: isStandalone(win), hidden: hidden,
      ios: isIos(win.navigator.userAgent, win.navigator.maxTouchPoints), canPrompt: Boolean(deferred) });
    $('installBar').hidden = mode === 'none';
    $('installBtn').hidden = mode !== 'install';
    $('iosHint').hidden = mode !== 'ios';
    $('infoHint').hidden = mode !== 'info';
  }

  win.addEventListener('beforeinstallprompt', function (ev) {
    ev.preventDefault();   // keep it for our button instead of Chrome's mini-infobar
    deferred = ev;
    render();
  });
  win.addEventListener('appinstalled', function () { deferred = null; hidden = true; render(); });
  $('installBtn').addEventListener('click', function () {
    if (!deferred) return;
    var ev = deferred;
    deferred = null;
    ev.prompt();
    if (ev.userChoice && ev.userChoice.then) ev.userChoice.then(render, render); else render();
  });
  $('hideBar').addEventListener('click', function () {
    hidden = true;
    try { win.sessionStorage.setItem(HIDE_KEY, '1'); } catch (e) { /* storage blocked */ }
    render();
  });

  if ('serviceWorker' in win.navigator) {
    win.navigator.serviceWorker.register('sw.js').catch(function () { /* no offline page: the app still works */ });
  }
  render();
}

if (typeof window !== 'undefined' && window.document) main(window);
