// Alleen in de webversie. Op een iPhone of iPad hoort DOWNRISE op het beginscherm: dan opent hij op het hele scherm en blijven je gegevens staan.
// Safari en het beginscherm bewaren hun gegevens los van elkaar. Daarom staat deze uitleg vóór het aanmaken van een account, en start de app er pas na.
(function () {
  var nl = /^nl/i.test(navigator.language || 'nl'), T = function (a, b) { return nl ? a : b; }, ua = navigator.userAgent;
  var ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), alone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  // Openen in een andere app (Instagram, TikTok, Facebook) laat je niets op het beginscherm zetten.
  var inApp = ios && (/FBAN|FBAV|Instagram|TikTok|BytedanceWebview|Snapchat|Line\//i.test(ua) || !/Safari\//.test(ua));
  function app() { ['js/ui/introstart.js', 'js/app.js'].forEach(function (f) { var s = document.createElement('script'); s.type = 'module'; s.src = f; document.body.appendChild(s); }); }
  if ('serviceWorker' in navigator) addEventListener('load', function () { navigator.serviceWorker.register('sw.js').then(function (r) { var at = Date.now(); document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - at > 36e5) { at = Date.now(); r.update().catch(function () { /* geen internet */ }); } }); }).catch(function () { /* dan zonder: de app werkt, maar laadt steeds opnieuw */ }); });
  var later = false; try { later = sessionStorage.getItem('downrise-safari') === '1'; } catch (e) { /* */ }
  // Staat er een nieuwe versie klaar, dan wisselen we die nu, vóór de app begint. Zo lopen oud en nieuw nooit door elkaar. Lukt het niet binnen drie tellen, dan start de app gewoon.
  function start() {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return app();
    var gone = false, once = function (f) { return function () { if (!gone) { gone = true; f(); } }; }, go = once(app); setTimeout(go, 3000);
    navigator.serviceWorker.getRegistration().then(function (r) { if (!r || !r.waiting) return go(); navigator.serviceWorker.addEventListener('controllerchange', once(function () { location.reload(); })); r.waiting.postMessage('nu'); }, go);
  }
  if (!ios || alone || later) return start();
  var share = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 6.500 12 2.500l4 4M7 10H5.500v11h13V10H17"/></svg>', plus = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.500" y="3.500" width="17" height="17" rx="4.500"/><path d="M12 8v8M8 12h8"/></svg>', icon = '<img src="icons/icon-180.png" alt="">', compass = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.500"/><path d="m15.500 8.500-2 5-5 2 2-5z"/></svg>';
  var steps = inApp ? [[compass, T('Open deze pagina in Safari', 'Open this page in Safari'), T('Tik op de puntjes of op het kompas en kies Open in Safari', 'Tap the dots or the compass and choose Open in Safari')]] : [
    [share, T('Tik op de deelknop', 'Tap the share button'), T('Onderin of bovenin Safari. Zie je hem niet? Tik dan eerst op de drie puntjes', "At the bottom or top of Safari. Can't see it? Tap the three dots first")],
    [plus, T('Kies Zet op beginscherm', 'Choose Add to Home Screen'), T('Scrol een stukje naar beneden in het lijstje', 'Scroll down the list a little')],
    [icon, T('Tik op Voeg toe en open DOWNRISE', 'Tap Add and open DOWNRISE'), T('Vanaf nu open je hem met het groene icoon', 'From now on you open it with the green icon')]];
  var d = document.createElement('main'); d.className = 'inst'; d.lang = nl ? 'nl' : 'en';
  d.innerHTML = '<div class="ih"><img src="icons/icon-180.png" alt="" width="84" height="84"><h1>' + (inApp ? T('Nog één stap', 'One more step') : T('Zet DOWNRISE op je beginscherm', 'Put DOWNRISE on your Home Screen')) + '</h1><p>' + (inApp ? T('Hier kan ik de app niet op je telefoon zetten.', "I can't put the app on your phone from here.") : T('Dan opent hij als een gewone app, op het hele scherm.', 'Then it opens like a normal app, full screen.')) + '</p></div><ol>' + steps.map(function (s) { return '<li><span>' + s[0] + '</span><div><b>' + s[1] + '</b><small>' + s[2] + '</small></div></li>'; }).join('') + '</ol><button type="button">' + T('Toch hier verdergaan', 'Continue here anyway') + '</button><p class="is">' + T('Maak je account pas in de app op je beginscherm. Wat je hier doet, staat daar niet.', 'Create your account in the app on your Home Screen. What you do here is not there.') + '</p>';
  document.body.appendChild(d); d.querySelector('button').onclick = function () { try { sessionStorage.setItem('downrise-safari', '1'); } catch (e) { /* */ } d.remove(); app(); };
})();
