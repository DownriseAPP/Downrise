// Donkerstand. In een donkere kamer ziet het AI-model je slecht, en dat komt vooral door de ruis in het beeld. Alleen lichter maken helpt daarom niet.
// Eerst verkleinen (buren middelen samen, dus de ruis valt weg) en dan pas lichter maken helpt wel. Het model kijkt toch op 256 bij 256.
// Werkt op het scherm en in de worker. Er wordt niets bewaard: het volgende beeld gaat eroverheen.
export const NIGHT = { on: 46, off: 62, aim: 96, most: 8, side: 400 };
// Hoeveel keer lichter? 0 = niets doen. was: stond hij al aan? Dan blijft hij aan tot het echt lichter is, zodat hij niet heen en weer springt.
export const gainOf = (lum, was = 0) => (!Number.isFinite(lum) || lum >= (was ? NIGHT.off : NIGHT.on) ? 0 : Math.round(Math.min(NIGHT.most, Math.max(1.5, NIGHT.aim / Math.max(4, lum))) * 4) / 4);
export function lighten(cv, src, sw, sh, gain) {
  const k = Math.min(1, NIGHT.side / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const x = cv.getContext('2d', { alpha: false }); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h);
  x.globalCompositeOperation = 'lighter'; for (let g = 1; g < gain - 0.01;) { const a = Math.min(1, gain / g - 1); x.globalAlpha = a; x.drawImage(cv, 0, 0); g *= 1 + a; } // het beeld bij zichzelf optellen: elke keer hooguit twee keer zo licht
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; return cv;
}
