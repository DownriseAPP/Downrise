// Eerste script van de pagina: start de intro zodra het kan, nog vóór de rest van de app binnen is.
import { intro } from './intro.js';
import { setLang } from '../i18n.js';
try { setLang(localStorage.getItem('repup-lang') || (navigator.language || 'nl').slice(0, 2)); } catch { /* geen opslag: Nederlands */ }
intro();
// Komt de app er na twintig seconden nog niet, dan staat er een knop in plaats van een balkje dat eeuwig loopt.
setTimeout(() => { const w = document.querySelector('.splash[data-wait]'); if (!w) return; const b = document.createElement('button'); b.className = 'btn p'; b.textContent = /^nl/.test(navigator.language) ? 'Opnieuw laden' : 'Reload'; b.onclick = () => location.reload(); w.querySelector('.load')?.replaceWith(b); }, 20000);
