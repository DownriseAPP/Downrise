// De push-upteller. Krijgt per beeld de 33 lichaamspunten en beslist of er een geldige herhaling is gemaakt.
// Geen DOM, geen netwerk: hetzelfde bestand draait in de app en in de tests.
//
// Toestandsmachine:
//   search ──(gestrekt in push-uphouding)──▶ ready ──(zakt)──▶ down ──(diep genoeg)──▶ bottom ──(omhoog)──▶ up ──(gestrekt)──▶ ready = 1 herhaling
//   Zag de camera je pas toen je al begon? Dan telt die eerste push-up alsnog (EARLY).
//   Zakt iemand halverwege weer, dan is het een onvolledige poging. Is iemand te lang niet te zien, dan terug naar search.

// up/down: ellebooghoek voor gestrekt en diep genoeg. upMin: hoever 'gestrekt' mag zakken als jouw armen er door de camerahoek minder recht uitzien.
// travel: hoever je schouders zakken ten opzichte van je handen (1 = gestrekt). Dat blijft ook van voren betrouwbaar, waar de elleboog minder gebogen lijkt; flex is de ruimte die de hoek dan krijgt.
// Eén maat voor iedereen: ellebogen rond 90 graden en daarna helemaal strekken. Er is bewust geen soepele of strenge stand.
const LIMITS = { up: 148, upMin: 136, down: 102, travel: 0.68, flex: 28 };
const WEIGHTS = { depth: 0.3, lock: 0.2, posture: 0.2, control: 0.15, stability: 0.15 };
// Een echte push-up doe je op je tenen, met je hele lichaam. In duizenden beelden van echte push-ups zat de heup nooit onder 130 graden en de knie nooit op de vloer.
// hip: scherper dan dit is op handen en knieën. bent: zo ver gebogen is je knie op je tenen nooit. leg en floor: iets gebogen én op de hoogte van je handen. share: hoeveel de heup minstens meezakt met de schouders (echt: 0,36 of meer).
const BODY = { hip: 124, bent: 135, leg: 150, floor: 0.1, share: 0.22 };
// Ellebogen op 90 graden: dan staan je schouders op zeven tiende van de hoogte die ze gestrekt hadden.
// Sinds 7.1 is dat van voren en schuin ook een eis, naast je ellebogen. Daarvoor telde daar een push-up al vanaf ongeveer halverwege. Op alle echte opnames kost dit geen enkele push-up: 97 van de 100 zakten daar tot 0,62 of lager.
const SUNK = 0.7;
// Heb je net zelf twee push-ups gedaan, dan weten we hoe die er vanaf deze plek uitzien. Komen je heupen daarna beneden veel minder onder je schouders uit (fold, in schouderbreedtes) én klapt je romp verder voorover (tip), dan doe je iets anders, zoals buigen op je knieën.
// Dit vergelijkt alleen binnen dezelfde training. Met een andere plek van de telefoon zijn de getallen anders, dus een vaste grens of een voorbeeld van gisteren zou echte push-ups afkeuren.
// hip: alleen als je heupen beneden ook echt hoger blijven dan bij een push-up hoort. Zonder die eis werden echte push-ups afgekeurd als je na een paar herhalingen net iets anders ging liggen
// (in een echte training 8 van de 68, waarvan 5 achter elkaar). Bij die echte push-ups kwam dit verschil nooit boven 0,02; op je knieën is het meestal 0,25 of meer.
const OTHER = { fold: 0.2, tip: 0.15, hip: 0.1, after: 2 };
// Het grote model (sinds 5.1) ziet je heupen veel beter. Beneden staan ze op je knieën nog hoog terwijl je schouders al laag zijn (hip), en ze zakken nauwelijks mee (share).
// Zo ingesteld dat van alle gemeten echte push-ups, van poppen én van echte mensen, er geen één wordt afgekeurd; de hoogste van ruim vierhonderd zat op 0,21.
const BIG = { top: 0.8, share: 0.8, max: 0.28 };
// Knielen herkennen aan je hele houding tegelijk (7.0), recht van voren en met het grote model. w: hoe zwaar elke maat uit shape() telt, k: de basis. Geleerd van push-ups en knielen van 3D-personen, en daarna gecontroleerd op echte push-ups van mensen, die niet meededen met leren:
// die komen nooit boven 0,9. at: hierboven is het knielen. Deed je net zelf push-ups, dan valt een sprong van jump ook op, als het minstens least is.
const KNEEL = { w: [-0.805, 2.768, 2.045, 0.714, -3.168, 0.653, -2.131, -1.868, 0.157, -3.132, 3.467, -3.657, 0.009, -1.76, 1.074, -2.987, 2.119, 0.663], k: -2.253, at: 2.7, jump: 3.5, least: 1.8 };
// Hetzelfde voor het lichte model (7.0.2), dat dieper gelegen punten anders leest. Daarvoor telde bij het lichte model alleen hoe ver je romp klapt en hoe hoog je heupen blijven, en dat keurde echte push-ups af als je moe werd: dan zak je dieper en komen je heupen later mee.
// In een echte training van 39 gebeurde dat zeven keer. Die opname deed niet mee met leren, en komt nu nooit boven 1,3. Echte push-ups uit filmpjes komen tot 2,1, en knielen is vaker herkend dan eerst.
const KNEEL_LIGHT = { ...KNEEL, w: [-1.363, 1.853, -1.405, 0.309, -2.172, -2.713, 0.408, 1.717, 0.044, -2.053, 0.738, -9.762, 1.478, -0.274, 0.058, -1.643, 2.644, -0.022], k: 2.276 };
const SURE = 0.4, MIN_REP = 450, LOST = 900, RESET = 1800, BLIND = 500, READY = 110;
// Zitten, liggen of je klaarleggen: je armen zijn dan veel verder gebogen dan bij je push-ups en veren een beetje. In echte trainingen stonden ze op 30 tot 60 graden, terwijl dezelfde persoon bij zijn push-ups rond de 105 zat.
// deep: zo krap is je elleboog dan, zolang we jouw push-ups nog niet kennen. own: zoveel krapper dan jouw eigen diepste punt. open: zo ver kwamen je armen hooguit omhoog.
const LOOSE = { deep: 62, own: 28, open: 0.8 };
// Je eerste push-up. Soms ziet de camera je pas als je al gestrekt klaarligt of net begint te zakken, en dan was hij te laat om hem nog 'klaar' te noemen. Die push-up is wel echt.
// from: zo gestrekt moest hij je minstens nog gezien hebben. Zag hij je helemaal gestrekt, dan telt hij meteen. Zag hij je net iets later, dan pas als je volgende push-up laat zien dat jij zo beweegt (near: hooguit zoveel graden verschil in diepte).
// Wanneer telt hij? Pas als je boven bent. Of een push-up goed is, staat vast zodra je armen ver genoeg gestrekt zijn, maar dan duw je nog. Daarom wacht het tellen tot je er echt bent:
// bijna zo gestrekt als jij kunt (near: zoveel graden onder je hoogste stand, hooguit max), of je komt niet verder omhoog (hold: zoveel milliseconden geen hoger punt), of je zakt alweer (drop: zoveel graden).
// Dit verandert dus nooit óf een push-up telt, alleen het moment.
const TOP = { near: 5, own: 4, max: 170, hold: 170, drop: 2.5, step: 1 };
// Tenen of knieën? Een eigen klein model (ground.js) kijkt als je boven bent onder je lichaam door. Eén beeld kan zich vergissen, dus we nemen alle oordelen rond dezelfde push-up samen.
// near: vanaf zo gestrekt kijken we. high: en je schouders minstens op dit deel van hun hoogste stand. gap: hooguit elke zoveel ms. min: zoveel oordelen zijn er minstens nodig. at: gemiddeld hierboven zijn het knieën. calm: ligt het ook over de laatste run oordelen (minstens least) hierboven, dan is dit al genoeg, want dan zie je het bij elke push-up opnieuw. cap: één uitschieter telt nooit zwaarder dan dit. from: zoveel ms voor je begon te zakken telt nog mee. back: anders de laatste zoveel oordelen, hooguit zo oud. sure: zoveel oordelen op rij boven deze waarde, dan zeggen we meteen dat je op je knieën zit.
// Tot 7.2.0 lag de grens op 0,9 en 0,5, met een model dat alleen gewone kleren kende. Bij iemand met een wijde broek keurde hij zo een hele reeks af. Bij twijfel tellen we altijd mee.
// toes: ligt het rond deze push-up hieronder, dan zijn het vrijwel zeker tenen en keurt een gok over je houding hem niet meer af. Van opzij of schuin moet het nog een punt lager liggen. Bij 96 nagebootste nepsetjes kwam dat bij één setje voor, bij echte in vier van de vijf.
// 7.3: het model leerde bij met wijde broeken, lange shorts en grote truien (docs/GRONDMODEL.md). Van 62 echte setjes kwam er geen boven 1,6, van de 40 die er later bij kwamen eentje op 2 tot 2,4 (wijde broek). Daar liggen at en calm boven: liever een neppe erdoor dan een echte reeks afgekeurd.
// wait: was er rond je push-up nog geen oordeel, op een trage telefoon of bij je allereerste, dan wachten we boven nog zoveel ms op een paar keer kijken voor hij telt. Zak je alweer, dan telt hij gewoon.
// rest: sta je zoveel ms stil met gestrekte armen, dan is dat vanaf nu de hoogte waarop we kijken.
const GROUND = { near: 14, high: 0.86, gap: 130, min: 2, at: 2.5, cap: 4, from: 700, back: [6, 4000], sure: [4, 2.5], calm: 2.2, run: 20, least: 12, toes: -1.3, pause: 3000, rest: 400, wait: 450 };
// Ga je halverwege van je tenen naar je knieën? Dan verandert het oordeel ineens, ook als het op zichzelf nog twijfelachtig is. We vergelijken met je eigen getelde push-ups van net daarvoor.
// after: vanaf zoveel eigen push-ups. more: zoveel hoger moet het liggen. least: en minstens dit. looks: op zoveel beelden gebaseerd. pause: na zo'n lange pauze beginnen we opnieuw, want dan kan de telefoon anders staan.
// Bij nagebootste mensen die op hun tenen bleven, sprong het nooit meer dan 1,5 omhoog.
const SHIFT = { after: 3, more: 2.5, least: 0.4, looks: 3, pause: 20000 };
// Korter dan dur én korter dan low echt laag geweest: een fout van het model. In 1.196 echte push-ups was iedereen bij zo'n snelle herhaling minstens 330 ms laag.
const FLASH = { dur: 560, low: 230 };
// Een sprong in één beeld: hoe lang hij moet blijven staan om hem te geloven (ms), hoe gelijk de beelden dan moeten zijn (graden), hoe snel een elleboog echt kan buigen (graden per ms), en vanaf hoeveel ms tussen twee beelden we dit doen.
// fast, move: bewegen je armen en schouders samen op of neer, dan mag het sneller: zoveel graden en zoveel lichaamsmaten per ms. side: zoveel opzij mag daar hooguit bij zitten, tegen op en neer.
// In opnames van rustige push-ups van anderhalve tel haalde een elleboog 0,39 graden per ms en gingen schouders 0,0025. In driekwart tel is dat het dubbele. Tot 7.4.1 gooide hij bij 6 tot 10 beelden per seconde dan juist het laagste punt weg, en zei hij dat je niet diep genoeg ging.
// Alleen bij het grote model. Het lichte verspringt zelf vaker: daar kostte het bij gewone push-ups 2 van de 300, en leverde het bijna niets op.
const JUMP = { ms: 110, same: 24, speed: 0.4, slow: 100, fast: 0.6, move: 0.0045, side: 0.5 };
// Heel dichtbij en recht van voren denkt het model boven vaak dat je rechtop zit (0,9 of meer), terwijl het je beneden gewoon in push-uphouding ziet. Wie net nog zo lag en zijn handen niet verplaatst, zit niet ineens rechtop.
// max: zo steil mag het dan lijken. ms: zo kort geleden zagen we je echte houding nog. hand: zoveel mogen je handen in beeld verschuiven, in schouderbreedtes.
const CLOSE = { max: 1.05, ms: 2500, hand: 0.5, reach: 0.5 };
// Zegt de hoogte van je schouders dat je armen minstens gap graden (light bij het lichte model) verder gebogen zijn dan het model ziet, dan geloven we het midden. Nooit verder dan least: daarna is je elleboog zelf duidelijk genoeg.
// Bij 3D-mensen telden er zo 32 van de 134 gemiste echte push-ups alsnog mee, en op de vier echte opnames ging er geen verloren.
const ARMS = { gap: 25, light: 32, least: 110 };
// Staan of hurken en je armen buigen in de lucht: het model ziet dan soms toch een push-up. vis: zo zeker zien we je enkels. low: zoveel schouderbreedtes liggen ze onder je handen.
// Bij ruim 1.100 echte push-ups van voren en schuin kwam dat nooit voor.
const STAND = { vis: 0.5, low: 0.2 };
// Lig je te dicht op je telefoon, dan valt je heup buiten beeld en telt hij push-ups niet. Dichtbij mag, zolang het goed gaat. We zeggen er pas iets over als je houding in de laatste paar seconden vaker níet te zien was dan wel (at, over ongeveer ms).
// In een echte training op 31 december kostte dat vier push-ups, en de app zei niets. In de drie andere metingen lag iemand ook dichtbij, en daar ging het goed.
const TIGHT = { ms: 1600, at: 0.5, hold: 1500 };
// Even op de vloer liggen, onderin je push-up. Je armen gaan dan opzij en lijken gestrekt, terwijl je schouders laag blijven (high: onder dit deel van hun hoogte). Dat is geen mislukte push-up: duw je je daarna helemaal op, dan telt hij gewoon.
// Lig je langer dan max, dan ben je aan het rusten. Dan beginnen we opnieuw, zonder kruis.
const FLOOR = { high: 0.5, min: 700, max: 6000 };
const EARLY = { from: 124, near: 24, body: 0.2, wait: 7000 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], (a[2] || 0) - (b[2] || 0)];
const len = (v) => Math.hypot(v[0], v[1], v[2] || 0);
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ((a[2] || 0) + (b[2] || 0)) / 2];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
function angle(a, b, c) {
  const u = sub(a, b), w = sub(c, b), m = len(u) * len(w); if (!m) return 180;
  return Math.acos(clamp((u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / m, -1, 1)) * 57.29578;
}

// One Euro-filter: rustig bij stilstand, snel bij beweging.
export function euro(minCut = 2.2, beta = 0.04) {
  let x = null, dx = 0, t0 = 0; const k = (cut, dt) => 1 / (1 + 1 / (6.2832 * cut * dt));
  return (v, t) => {
    if (x === null || t - t0 > 1000) { x = v; dx = 0; t0 = t; return v; }
    const dt = Math.max(0.004, (t - t0) / 1000); t0 = t;
    dx += k(1.5, dt) * ((v - x) / dt - dx); x += k(minCut + beta * Math.abs(dx), dt) * (v - x); return x;
  };
}

// Zet ruwe punten om naar wat we nodig hebben: ellebooghoek, houding, ruglijn en of alles goed in beeld is.
export function readPose(lm, world, aspect = 1) {
  if (!lm || !world) return { seen: false, why: 'nobody', conf: 0 };
  const vis = (i) => lm[i][3] ?? lm[i].visibility ?? 1;
  const W = (i) => Array.isArray(world[i]) ? world[i] : [world[i].x, world[i].y, world[i].z];
  const I = (i) => Array.isArray(lm[i]) ? [lm[i][0] * aspect, lm[i][1], 0] : [lm[i].x * aspect, lm[i].y, 0];
  // Hoever een punt buiten beeld valt. Het model schat zulke punten door; een klein stukje is nog bruikbaar.
  const out = (i) => { const p = I(i); return Math.max(0, -p[0], p[0] - aspect, -p[1], p[1] - 1); };
  const trust = (i) => vis(i) * (1 - clamp((out(i) - 0.03) / 0.15) * 0.8);

  const A = [[11, 13, 15], [12, 14, 16]], arms = A.map((j) => ({ v: Math.min(...j.map(trust)), a3: angle(...j.map(W)), a2: angle(...j.map(I)) }));
  for (const a of arms) a.a = (a.a3 + a.a2) / 2;
  const best = Math.max(arms[0].v, arms[1].v), w = arms.map((a) => (a.v < best * 0.6 ? 0.05 : a.v)), ws = w[0] + w[1] || 1, mix = (x) => (x[0] * w[0] + x[1] * w[1]) / ws;
  const sh = mid(W(11), W(12)), hip = mid(W(23), W(24)), torso = len(sub(sh, hip)) || 1;
  const reach = A.map(([s, e, h]) => (W(h)[1] - W(s)[1]) / (len(sub(W(s), W(e))) + len(sub(W(e), W(h))) || 1));

  const right = vis(26) > vis(25), kneeV = right ? Math.min(vis(24), vis(26)) : Math.min(vis(23), vis(25)), K = right ? [12, 24, 26] : [11, 23, 25];
  const line = kneeV > 0.5 ? angle(...K.map(W)) : null, a = W(K[0]), b = W(K[1]), c = W(K[2]);
  const ank = K[2] + 2, leg = line != null && vis(ank) > 0.6 ? angle(W(K[1]), W(K[2]), W(ank)) : null;
  const f = clamp((b[0] - a[0]) / ((c[0] - a[0]) || 1e-6)), sag = b[1] - (a[1] + (c[1] - a[1]) * (Number.isFinite(f) ? f : 0.5)); // + = heup hangt door, - = heup te hoog

  const s2 = mid(I(11), I(12)), h2 = mid(I(23), I(24)), wide = Math.abs(I(11)[0] - I(12)[0]), long = Math.hypot(...sub(s2, h2));
  const xs = [11, 12, 13, 14, 15, 16, 23, 24].map(I), size = Math.max(...xs.map((p) => p[0])) - Math.min(...xs.map((p) => p[0])) + Math.max(...xs.map((p) => p[1])) - Math.min(...xs.map((p) => p[1]));
  const cut = [11, 12, 15, 16, 23, 24].filter((i) => out(i) > 0.05).length, feet = Math.max(vis(27), vis(28)) > 0.7 && wide < long && Math.min(out(27), out(28)) < 0.05;
  const ratio = wide / (Math.abs(s2[0] - h2[0]) + 1e-6), hands = mid(I(15), I(16)), kneeUp = (hands[1] - I(K[2])[1]) / Math.max(0.05, Math.hypot(I(K[0])[0] - I(K[1])[0], I(K[0])[1] - I(K[1])[1]));
  // Op je knieën? Alleen te zeggen als je benen echt in beeld zijn. Recht van voren zitten ze achter je en gokt het model.
  const R = sub(mid(W(15), W(16)), sh), T = sub(hip, sh), lean = Math.acos(clamp((R[0] * T[0] + R[1] * T[1] + R[2] * T[2]) / (len(R) * len(T) || 1), -1, 1)) * 57.3;
  const upright = (hip[1] - sh[1]) / torso, high = hands[1] - s2[1], hipHigh = (hands[1] - h2[1]) / Math.max(0.02, high);
  // Vallen je handen onder uit beeld? Dan leunt de telefoon te ver achterover of ligt hij te dichtbij. Dat zeggen we, want daar kun je wat aan doen.
  const near = ratio > 1.6 && wide > 0.37 * Math.min(1, aspect), fix = Math.min(I(15)[1], I(16)[1]) > 0.97 ? (Math.min(I(0)[1], s2[1]) > 0.3 && !near ? 'tilt' : 'back') : near ? 'back' : '';
  const kneel = ratio <= 2.1 && kneeV > 0.65 && (line < BODY.hip || (leg != null && (leg < BODY.bent || (leg < BODY.leg && kneeUp < BODY.floor))));
  return {
    conf: best, hips: Math.max(vis(23), vis(24)), why: cut >= 3 ? 'close' : size < 0.22 ? 'far' : best <= 0.45 ? 'dark' : '',
    seen: best > 0.45 && Math.max(vis(23), vis(24)) > 0.3, held: best > 0.3 && Math.max(vis(23), vis(24)) > 0.2,
    elbow: mix(arms.map((x) => x.a)), reach: mix(reach), uneven: Math.min(arms[0].v, arms[1].v) > 0.55 ? Math.abs(arms[0].a3 - arms[1].a3) : null,
    // Ligt de telefoon voor je op de grond, dan is niet te zien of je heupen recht zijn. Dan zeggen we er ook niets over.
    upright, line: ratio > 1.6 && upright > 0.1 ? null : line, sag: sag / torso, tilt: ratio > 1.2 ? Math.atan2(I(11)[1] - I(12)[1], Math.abs(I(11)[0] - I(12)[0]) + 1e-6) * 57.3 : null,
    fold: (h2[1] - s2[1]) / Math.max(0.02, Math.hypot(I(11)[0] - I(12)[0], I(11)[1] - I(12)[1])), kneel, hands, hipAt: h2, wide, tall: [0, 11, 13, 23, 25, 27].map((i) => hands[1] - (i ? mid(I(i), I(i + 1))[1] : I(0)[1])), lean, high, hipHigh, feet: feet ? mid(I(27), I(28)) : null, body: s2,
    size2d: Math.max(0.05, long, ...A.map(([s, e, k]) => len(sub(I(s), I(e))) + len(sub(I(e), I(k))))),
    // Sta je, dan zie je je voeten duidelijk ver onder je handen. In een push-up liggen ze van voren en schuin gezien op dezelfde vloer, verder weg, en bijna altijd achter je lijf.
    stand: ratio > 0.45 && Math.min(vis(27), vis(28)) > STAND.vis && mid(I(27), I(28))[1] - hands[1] > STAND.low * Math.max(0.02, Math.hypot(I(11)[0] - I(12)[0], I(11)[1] - I(12)[1])),
    ratio, near, fix, front: ratio > 1, view: ratio > 1.6 ? 'front' : ratio > 0.45 ? 'diag' : 'side',
  };
}
// Push-uphouding: de romp ligt en de handen steunen onder de schouders. Kijkt de camera schuin van boven of recht van voren, dan lijkt de heup hoger.
// Midden in een push-up mag je romp iets steiler staan. Met lange armen en doorgezakte heupen telde het strekken anders niet mee.
// Ligt je telefoon voor je op de grond, dan kijkt hij tegen je op en lijkt je romp veel steiler: gemeten met het echte model 0,55 tot 0,77. Je armen staan dan wel los van je romp en je handen lager dan je heupen.
// Wie staat of zit heeft daar 0,96 of meer; een push-up op je knieën 0,8 of meer.
const steep = (q) => (q > 1.6 ? 0.9 : q > 0.45 ? 0.71 : 0), low = (p, busy) => p.lean > 28 && (busy || p.hipHigh > 0.1);
export const isPlank = (p, busy = false) => p.upright < Math.max(busy ? 0.75 : 0.62, low(p, busy) ? steep(p.ratio) : 0) && p.upright > (p.view === 'side' ? -0.6 : -1.05) && p.reach > (busy ? -0.2 : 0.12);

const scoreOf = (q) => { let s = 0, n = 0; for (const [k, w] of Object.entries(WEIGHTS)) if (q[k] != null) { s += q[k] * w; n += w; } return Math.round((s / n) * 100); };
const digits = (q) => +['depth', 'lock', 'posture', 'control', 'stability'].map((k) => (q[k] == null ? 0 : Math.max(1, Math.round(q[k] * 9)))).join('');

export class RepCounter {
  // big: komt het beeld van het grote model? Dat ziet je heupen anders dan het lichte, dus daar horen andere grenzen bij.
  constructor({ calib = null, big = false } = {}) { this.base = LIMITS; this.calib = calib; this.big = big; this.reset(); }

  reset() {
    this.reps = []; this.last = null; this.valid = 0; this.partial = 0; this.phase = 'search'; this.cur = null; this.top = null;
    this.fA = euro(); this.fR = euro(2.2, 4); this.fL = euro(0.9, 0.02);
    this.lastSeen = null; this.lastMove = null; this.moveA = null; this.lastCount = -1e9;
    this.cue = { id: 'search', at: 0 }; this.elbow = null; this.plankAt = null; this.still = null;
    this.ext = 0; this.neutral = null; this.lines = []; this.seenMs = 0; this.frames = 0; this.prevT = null; this.raw = null; this.skip = 0; this.trust = 0; this.fps = 0; this.kneel = 0; this.look = []; this.likes = []; this.mins = []; this.loose = []; this.setN = this.tries = 0; this.tops = []; this.due = this.crest = null; this.pre = this.held = null; this.views = { side: 0, diag: 0, front: 0 }; this.looks = []; this.tall = 0; this.since = null; this.ended = -1e9; this.tight = 0; this.true = null; this.own = [];
    this.setLimits();
  }

  // Grenzen voor deze persoon en camerahoek. Kalibratie en wat we zien verschuiven ze, maar nooit verder dan een vast bereik.
  setLimits(view) {
    const b = this.base, c = this.calib?.[view || this.view] || null, ext = Math.max(this.ext, c?.up || 0); this.useCal = !!c;
    this.lim = { up: ext ? clamp(ext - 9, b.upMin, b.up) : b.up, down: b.down + (c && c.travel <= 0.66 ? clamp(c.down + 8 - b.down, 0, 12) : 0), travel: b.travel, flex: b.flex };
    if (c?.line) this.neutral = c.line;
  }

  // Na een pauze of rust: eerst weer netjes de beginhouding zoeken. Wat de teller over jou weet, blijft.
  restart(t) { this.settle(t); this.tall = 0; this.since = null; this.phase = 'search'; this.cur = this.still = this.plankAt = this.lastSeen = this.raw = null; this.lastMove = t; this.setN = this.tries = 0; this.loose = []; this.pre = this.held = null; }

  say(id, t, hold = 0) { if (id !== this.cue.id || hold) this.cue = { id, at: t, until: t + hold }; }
  hint(id, t, hold) { if (t > (this.cue.until || 0)) this.say(id, t, hold); }

  // Moet het volgende beeld ook laten zien waar je op steunt? Alleen boven, want beneden zit je borst ervoor. Geeft terug hoe hoog je schouders dan minstens boven je handen moeten zijn, of 0 voor nee.
  wantsLook(t) { return ['search', 'ready', 'up'].includes(this.phase) && this.tall > 0.05 && t - (this.looks.at(-1)?.[0] ?? -1e9) >= GROUND.gap ? this.tall * GROUND.high : 0; }
  // Het oordeel over deze push-up: het gemiddelde van alle keren dat we boven keken, net ervoor en erna. null: te weinig gezien.
  // Ging het zo snel dat er rond deze ene push-up te weinig beelden waren, dan tellen de laatste paar oordelen van vlak ervoor mee. Alleen oordelen van tijdens deze reeks: ervoor, of in een pauze, zat je misschien even op je knieën.
  support(from, t, now = false) { let l = this.looks.filter((x) => x[0] >= from - GROUND.from && x[0] <= t); if (l.length < GROUND.min) { if (now || this.since == null) return null; l = this.looks.slice(-GROUND.back[0]).filter((x) => x[0] >= Math.max(from - GROUND.back[1], this.since - GROUND.from)); if (l.length < GROUND.min + 1) return null; } return l.reduce((a, x) => a + clamp(x[1], -GROUND.cap, GROUND.cap), 0) / l.length; }

  // Lag je net nog op je tenen, en nu ineens niet meer?
  shifted(c, t, support) { const o = this.own.slice().sort((a, b) => a - b); return o.length >= SHIFT.after && support > SHIFT.least && support - o[o.length >> 1] > SHIFT.more && this.looks.filter((x) => x[0] >= c.t0 - GROUND.from && x[0] <= t).length >= SHIFT.looks; }
  steady() { const l = this.looks.slice(-GROUND.run); return l.length < GROUND.least ? -9 : l.reduce((a, x) => a + clamp(x[1], -GROUND.cap, GROUND.cap), 0) / l.length; }

  // Een echte snelle beweging: je armen buigen terwijl je schouders zakken, of andersom, en je gaat op en neer, niet opzij.
  flows(p) { const r = this.raw; return this.big && (p.elbow - r.a) * (p.high - r.h) > 0 && Math.abs(p.body[0] - r.b[0]) < Math.abs(p.body[1] - r.b[1]) * JUMP.side; }

  // Geeft terug wat er in dit beeld gebeurde: {rep} bij een afgeronde poging, plus de actuele stand. also: een eerste push-up van net ervoor die nu pas zeker is.
  // ground: het oordeel van ground.js bij dit beeld, als daar om gevraagd is.
  update(lm, world, t, aspect = 1, ground = null) {
    const p = readPose(lm, world, aspect), out = { rep: null, pose: p }, dt = this.prevT == null ? 0 : t - this.prevT, busy = ['down', 'bottom', 'up'].includes(this.phase);
    this.frames++; this.prevT = t; this.lastMove ??= t; if (dt > 0 && dt < 1000) this.fps += 0.1 * (1000 / dt - this.fps);
    // Zodra je bezig bent mag de herkenning even iets minder zijn; beginnen vraagt om een duidelijk beeld.
    const dicht = p.near && p.ratio > 1.6 && this.phase !== 'search' && this.true && t - this.true.t < CLOSE.ms, see = busy || dicht ? p.held : p.seen; if (see) this.seenMs += Math.min(500, dt);
    this.trust += Math.min(1, dt / 700) * ((see ? clamp((p.conf - 0.25) / 0.6) : 0) - this.trust);

    let plank = see && isPlank(p, busy);
    if (plank) this.true = { t, hands: p.hands }; else if (see && dicht && p.upright < CLOSE.max && p.upright > 0 && p.reach > CLOSE.reach && Math.hypot(p.hands[0] - this.true.hands[0], p.hands[1] - this.true.hands[1]) < CLOSE.hand * p.wide) plank = p.guess = true;
    // Een punt dat in één beeld verspringt is een fout van het model, geen beweging. Na drie beelden geloven we het wel, of eerder: blijft het er bijna een tiende seconde staan, dan was het echt. Op een trage telefoon zit er zoveel tijd tussen twee beelden dat je arm echt zo ver kan zijn.
    const far = (r, a, b) => Math.abs(p.elbow - r.a) > a || Math.hypot(p.body[0] - r.b[0], p.body[1] - r.b[1]) > r.s * b, stays = plank && dt > JUMP.slow && this.skip && t - this.jump.t >= JUMP.ms && !far(this.jump, JUMP.same, 0.25);
    if (plank && this.raw && dt < 200 && !stays && far(this.raw, ...(this.flows(p) ? [Math.max(50, dt * JUMP.fast), Math.max(0.45, dt * JUMP.move)] : [Math.max(50, dt * JUMP.speed), 0.45])) && this.skip < 3) { if (!this.skip++ || far(this.jump, JUMP.same, 0.25)) this.jump = { t, a: p.elbow, b: p.body, s: p.size2d }; if (this.cur) this.cur.hs.push([t, p.high]); if (this.due) this.landed(null, t, out); return this.finish(out, t); }
    this.skip = 0;
    this.tight = this.phase === 'search' ? 0 : this.tight + Math.min(1, dt / TIGHT.ms) * ((p.near && (!plank || p.guess) ? 1 : 0) - this.tight); if (this.tight > TIGHT.at) { this.hint('back', t, TIGHT.hold); this.tight = 0; }
    out.plank = plank; out.why = plank ? '' : !lm ? 'away' : !see ? p.why || 'dark' : p.fix || 'pose';
    if (!plank) {
      const gone = t - (this.lastSeen ?? -1e9); if (busy && this.cur) this.cur.blind = Math.max(this.cur.blind, gone);
      if (gone > LOST) { this.hint(!see ? (p.why === 'close' ? 'back' : p.why === 'far' ? 'closer' : 'lost') : p.fix || 'position', t); out.lost = true; this.raw = null; }
      if (this.due) this.landed(null, t, out);
      if (gone > LOST) this.pre = null; if (gone > RESET) { this.tall = 0; this.cur = this.held = null; this.phase = 'search'; }
      return this.finish(out, t);
    }
    if (this.plankAt == null || t - (this.lastSeen ?? -1e9) > LOST) { this.plankAt = t; this.still = null; }
    if (busy && this.cur && this.lastSeen != null) this.cur.blind = Math.max(this.cur.blind, t - this.lastSeen);
    this.lastSeen = t; this.raw = { a: p.elbow, b: p.body, s: p.size2d, h: p.high };
    // Telt dit oordeel over tenen of knieën? Alleen als je in dít beeld echt boven bent. Zak je alweer, dan zit je borst voor je benen.
    this.tall = Math.max(p.high, (this.tall || 0) * (1 - Math.min(1, dt / 20000))); if (ground != null) this.sees = true; if (ground != null && p.elbow >= this.lim.up - GROUND.near && p.high >= this.tall * GROUND.high) { this.looks.push([t, ground]); if (this.looks.length > 60) this.looks.shift(); }
    this.views[p.view]++; const view = Object.keys(this.views).sort((a, b) => this.views[b] - this.views[a])[0]; if (view !== this.view) { this.view = view; this.setLimits(view); }

    const a = this.elbow = this.fA(this.bend(p), t), reach = this.reach = this.fR(p.reach, t);
    this.line = p.line != null ? this.fL(p.line, t) : null; this.kneel += Math.min(1, dt / 250) * ((p.kneel ? 1 : 0) - this.kneel);
    if (this.moveA == null || Math.abs(a - this.moveA) > 14) { this.moveA = a; this.lastMove = t; }
    // Sta je even stil met gestrekte armen, dan is dit nu jouw hoogte. Ook als je daarnet hoger stond, op je tenen bijvoorbeeld.
    if (this.still && Math.abs(a - this.still.a) <= 5 && t - this.still.t > GROUND.rest && a >= this.lim.up && reach > 0.86) this.tall = p.high;
    // Hoe recht zijn deze armen als ze stil en verticaal staan? Dat is 'gestrekt' voor deze persoon en camerahoek.
    if (!this.still || Math.abs(a - this.still.a) > 5) this.still = { a, t }; else if (t - this.still.t > 220 && a >= this.base.upMin && reach > 0.86 && a > this.ext + 0.5) { this.ext = a; this.setLimits(view); }
    const { up, down, travel, flex } = this.lim;

    // De teller telt zodra je ver genoeg gestrekt bent. Strek je daarna nog verder door, dan gaat je score voor armstrekking alsnog omhoog.
    if (this.last) { const r = this.last, late = t - r.t > 600; if (this.phase === 'ready' && !late) { const k = this.lockOf(a); if (k > r.q.lock + 0.02) { r.q.lock = k; r.max = Math.round(a); r.score = scoreOf(r.q); r.parts = digits(r.q); if (!this.due) out.better = r; } } else { if (r.q.lock < 0.3) this.hint('extend', t, 1100); this.last = null; } }

    if (this.phase === 'search') {
      const straight = a >= up - 4 || (this.still && t - this.still.t > 350 && a >= this.base.upMin && reach > 0.86);
      out.why = this.kneel > 0.5 ? 'knees' : straight ? '' : p.fix || 'arms';
      if (this.kneel > 0.5) this.hint('knees', t, 900);
      else if (straight && t - this.plankAt >= READY) { this.phase = 'ready'; this.top = { t, a, reach, hands: this.anchor(p) }; this.ext = Math.max(this.ext, Math.min(a, 175)); this.setLimits(view); this.say('go', t, 900); }
      else if (!straight) this.hint(p.fix || 'position', t);
      // Gestrekt gezien en meteen gaan zakken: volg die push-up alvast. Wordt het niets, dan zoeken we gewoon verder en hoor je er niets over.
      if (this.phase === 'search' && this.kneel <= 0.5) {
        if (!this.pre || a >= this.pre.a - 4) this.pre = { t, a: Math.max(a, (this.pre?.a ?? 0) - 0.4), reach: Math.max(reach, (this.pre?.reach ?? 0) * 0.985), hands: this.anchor(p) };
        else if (a < this.pre.a - 20) { if (this.pre.a >= EARLY.from && t - this.pre.t < 1500) { this.phase = 'down'; this.cur = this.fresh(this.pre, a, reach, t, p); this.cur.early = this.pre.a >= up - 4 ? 1 : 2; } this.pre = null; }
      } else this.pre = null;
    } else if (this.phase === 'ready') {
      if (a >= this.top.a - 4) { this.top = { t, a: Math.max(a, this.top.a - 0.4), reach: Math.max(reach, this.top.reach * 0.985), hands: this.anchor(p) }; if (this.line != null && this.line > 150 && !this.useCal) { this.lines.push(this.line); if (this.lines.length > 40) this.lines.shift(); this.neutral = this.lines.slice().sort((x, y) => x - y)[this.lines.length >> 1]; } }
      else if (a < this.top.a - 20 && a < up) { this.phase = 'down'; this.cur = this.fresh(this.top, a, reach, t, p); }
    }
    if (this.cur) this.track(p, a, reach, t, up, down, travel, flex);
    if (this.due) this.landed(a, t, out);
    // Hoe gestrekt kwam je boven? Onthouden we per push-up, zodat de teller weet waar boven bij jou is.
    if (this.crest != null && !this.due) { if (a > this.crest) this.crest = a; else if (a < this.crest - 15) { this.tops.push(this.crest); this.crest = null; if (this.tops.length > 7) this.tops.shift(); } }
    // Lig je klaar op je knieën, dan hoor je dat al vóór je eerste push-up.
    const now = this.phase === 'ready' || this.phase === 'search' ? this.looks.slice(-GROUND.sure[0]) : [];
    if (now.length === GROUND.sure[0] && t - now[0][0] < 2500 && now.every((x) => x[1] > GROUND.sure[1])) this.hint('knees', t, 1500);
    else if (this.phase !== 'search' && this.kneel > 0.6) this.hint('knees', t, 1200);
    else if (this.phase !== 'search' && this.line != null) {
      const off = (this.neutral ?? 172) - this.line; if (off > 20 || this.line < 146) this.hint(p.sag >= 0 ? 'back_straight' : 'hips', t, 1200);
    }
    return this.finish(out, t);
  }

  // Van voren ziet het model je ellebogen soms bijna gestrekt terwijl je laag ligt, vooral met je ellebogen wijd. Je schouders liegen dan niet: zakken ze naar je handen, dan moeten je armen wel gebogen zijn.
  // We rekenen uit hoe ver ze dan minstens gebogen zijn, met de voorzichtigste van twee metingen. Zit het model daar ver boven, dan nemen we het midden.
  bend(p) {
    const top = this.phase === 'ready' ? this.top : this.cur; if (!top || this.phase === 'search' || p.ratio <= 1.6 || p.guess) return p.elbow; const high = -top.hands.sh, reach = this.cur ? top.reach0 : top.reach, a0 = this.cur ? top.a0 : top.a;
    if (high <= 0.05 || !(reach > 0.5)) return p.elbow; const q = clamp(Math.max(p.high / high, p.reach / reach)), a = 2 * Math.asin(q * Math.sin((a0 / 2) * Math.PI / 180)) * 57.3; return a < p.elbow - (this.big ? ARMS.gap : ARMS.light) ? Math.max((p.elbow + a) / 2, Math.min(p.elbow, ARMS.least)) : p.elbow;
  }

  // Handen ten opzichte van de voeten: beweegt alleen de camera, dan verandert dat niet.
  anchor(p) { return { rel: p.feet ? sub(p.hands, p.feet) : null, abs: p.hands, sh: p.body[1] - p.hands[1], hp: p.hipAt[1] - p.hands[1], up: p.guess ? 0.5 : p.upright, hh: p.guess ? 0.3 : p.hipHigh, g: !!p.guess }; }
  fresh(top, a, reach, t, p) { return { t0: top.t, a0: top.a, reach0: top.reach, hands: top.hands, min: a, max: a, minReach: reach, tMin: t, tLow: null, lines: [], sags: [], uneven: [], tilt: [], n: 0, conf: 0, front: 0, slide: 0, move: 0, hx: [], hy: [], rise: reach, hs: [], knee: 0, stand: 0, drop: [], up: [], slant: 0, near: 0, sunk: 1, high0: -top.hands.sh, size: p.size2d, tiny: p.size2d, blind: 0, turns: 0, dir: -1, ext: a, hit: false, hTop: 0, vague: top.hands.g }; }

  track(p, a, reach, t, up, down, travel, flex) {
    const c = this.cur; let rep = null;
    if (a < c.min) { c.min = a; c.max = a; c.tMin = t; c.rise = reach; c.hTop = p.high; } c.hTop = Math.max(c.hTop, p.high); if (a > c.max) { c.max = a; c.rise = reach; } if (reach < c.minReach) c.minReach = reach;
    c.n++; c.conf += p.conf; c.front += p.front ? 1 : 0; c.size = Math.max(c.size, p.size2d); c.tiny = Math.min(c.tiny, p.size2d);
    if (this.line != null) { c.lines.push(this.line); c.sags.push(p.sag); } if (p.uneven != null) c.uneven.push(p.uneven); if (p.tilt != null) c.tilt.push(p.tilt);
    const h = this.anchor(p), d = h.rel && c.hands.rel ? sub(h.rel, c.hands.rel) : sub(h.abs, c.hands.abs); c.move += 0.25 * (Math.hypot(d[0], d[1]) / c.size - c.move); c.slide = Math.max(c.slide, c.move); if (h.rel) { c.hx.push(h.rel[0]); c.hy.push(h.rel[1]); } if (p.kneel) c.knee++; if (p.stand) c.stand++; c.hs.push([t, p.high]); if (p.guess) c.vague = true; else { c.drop.push([h.sh, h.hp]); c.up.push([p.high, p.upright, p.hipHigh, p.ratio, p.fold, p.lean, p.wide, p.tall]); } if (p.ratio > 0.45) c.slant++; if (p.fix) c.near++;
    // Van voren of schuin leest het model je ellebogen minder goed. Hoeveel je schouders in beeld naar je handen zakken, klopt dan nog wel.
    if (c.high0 > 0.03) c.sunk = Math.min(c.sunk, p.high / c.high0);
    // Haperen: van richting wisselen midden in de beweging.
    if (c.dir < 0 ? a > c.ext + 7 : a < c.ext - 7) { c.turns++; c.dir = -c.dir; c.ext = a; } else c.ext = c.dir < 0 ? Math.min(c.ext, a) : Math.max(c.ext, a);

    const ratio = c.minReach / (c.reach0 || 1);
    // Diep genoeg: door de ellebooghoek, door hoever het lichaam zakte, of doordat beide er net tegenaan zitten.
    const bent = c.min <= down + (c.front > c.n / 2 ? 8 : 0) || (ratio <= travel && c.min <= down + flex) || Math.max(0, c.min - down) / flex + Math.max(0, ratio - travel) / 0.15 <= 0.68, seenLow = c.slant > c.n / 2 && c.hands.up > 0.2, low = (bent && !(seenLow && c.high0 > 0.05 && c.sunk > SUNK)) || (seenLow && c.sunk <= SUNK && c.min <= down + flex + (this.big && c.sunk <= 0.6 ? 14 : 6)); c.weak = !bent;
    if (low && !c.hit) { c.hit = true; c.tLow = t; this.phase = 'bottom'; this.say('push', t); }
    if (this.phase !== 'down' ? a > c.min + 12 : a > c.min + 18) this.phase = 'up';
    // Van voren verspringen je ellebogen in beeld weleens. Dan telt pas dat je klaar bent als je schouders ook echt weer omhoog zijn.
    const back = c.slant <= c.n / 2 || c.hands.up <= 0.2 || p.high >= c.high0 * 0.72;
    // Het grote model leest gestrekte ellebogen van voren soms een paar graden te krom. Zijn je schouders en armen weer precies zo hoog en lang als bij het begin, dan ben je gestrekt.
    const same = this.big && c.slant > c.n / 2 && a >= up - 12 && a > c.min + 40 && reach > c.reach0 * 0.93 && c.high0 > 0.05 && p.high >= c.high0 * 0.93;
    // Je zakt pas echt weer als ook je schouders in beeld weer omlaag komen. Verspringt alleen je elleboog, dan ben je nog gewoon op weg naar boven.
    const slanted = c.slant > c.n / 2, fell = !slanted || c.high0 <= 0.05 || p.high < c.hTop - 0.1 * c.high0;
    if ((a >= up || same) && reach > c.reach0 * 0.78 && back) rep = this.close(t, low ? null : 'depth', a);
    else if (c.hit && t - c.tLow > FLOOR.min && this.onFloor(c, p, reach, slanted) && (c.floor || t - c.tLow > FLOOR.max || (c.max - c.min > 28 && c.max - a > 22))) {
      // Pas als je armen wél strekken en je schouders laag blijven, lig je. Vanaf dan mogen je handen los, en zegt hoe je ligt niets over je push-up.
      if (t - c.tLow > FLOOR.max) { this.phase = 'search'; this.cur = this.pre = null; } else { c.floor = true; if (c.max - a > 22) { c.max = a; c.rise = reach; } c.hands = { ...c.hands, rel: h.rel, abs: h.abs }; c.move = c.slide = 0; c.hx = []; c.hy = []; c.drop.pop(); c.up.pop(); }
    } else if (c.max - c.min > 28 && c.max - a > 22 && c.rise - c.minReach > 0.15 * c.reach0 && fell) {
      // Ging omhoog maar zakte weer voordat de armen gestrekt waren. Van voren leest het model je ellebogen soms een paar graden te krom: waren je schouders en armen wel weer zo goed als boven, dan was hij af.
      const near = slanted && low && c.high0 > 0.05 && c.max >= up - 7 && c.hTop >= c.high0 * 0.9 && c.rise > c.reach0 * 0.92;
      rep = this.close(t, near ? null : low ? 'lockout' : 'depth', c.max);
      this.phase = 'down'; this.cur = this.fresh({ t, a: c.a0, reach: c.reach0, hands: c.hands }, a, reach, t, p);
    } else if (!c.hit && a > c.min + 12 && t - c.tMin > 150) this.say('lower', t);
    else if (c.hit && a < c.max - 1 && a > down + 15 && t - c.tMin > 700) this.say('extend', t);
    return rep;
  }

  // Hoeveel ms waren je schouders laag? Eén of twee losse beelden waarin ze naar de vloer schieten en meteen weer boven zijn, kan een mens niet.
  lowFor(c) { const l = c.hs; if (l.length < 2) return 1e9; const h = l.map((x) => x[1]), low = Math.min(...h), g = low + (Math.max(c.high0, h.at(-1)) - low) * 0.6, q = l.filter((x) => x[1] < g); return q.at(-1)[0] - q[0][0] + (l.at(-1)[0] - l[0][0]) / (l.length - 1); }
  // Lig je onderin plat op de vloer? Van voren en schuin zie je dat aan je schouders in beeld, van opzij aan hoe ver je lichaam boven je handen zit.
  onFloor(c, p, reach, slanted) { return slanted ? c.high0 > 0.05 && c.hands.up > 0.2 && p.high < c.high0 * FLOOR.high && c.hTop < c.high0 * FLOOR.high : reach < c.reach0 * FLOOR.high && c.rise < c.reach0 * FLOOR.high; }

  close(t, reason, endA) {
    const c = this.cur, dur = t - c.t0; this.phase = 'ready'; this.top = { t, a: endA, reach: c.reach0, hands: c.hands }; this.cur = null;
    if (c.a0 - c.min < 24) return null;                                    // alleen wiebelen
    if (c.t0 - this.ended > SHIFT.pause) this.own = [];
    if (this.since == null || c.t0 - this.ended > GROUND.pause) this.since = c.t0; this.ended = t; // hier begon deze reeks
    if (!this.looks.some((x) => x[0] >= c.t0 - GROUND.from)) this.tall = Math.max(c.high0, c.hTop); // geen enkel beeld was hoog genoeg: je ligt nu lager dan net. Kijk voortaan vanaf deze hoogte
    const ratio = c.minReach / (c.reach0 || 1); c.slide = this.slideOf(c);
    if (reason === 'depth' && c.blind > BLIND) reason = 'unseen';          // het laagste punt was niet te zien: niet tellen, maar ook niet als fout rekenen
    if (!reason && c.conf / c.n < SURE) reason = 'unseen';                 // te onzeker gezien: liever niet tellen. In honderden echte push-ups was de zekerheid nooit lager dan 0,43
    if (!reason && ratio > 0.83 && !(c.slant > c.n / 2 && c.sunk <= SUNK)) reason = 'depth';                         // armen bogen, maar het lichaam zakte niet
    if (!reason && (dur < MIN_REP || t - this.lastCount < MIN_REP || (dur < FLASH.dur && this.lowFor(c) < FLASH.low))) reason = 'fast';
    if (!reason && c.slide > 0.6) reason = c.tiny < c.size * 0.45 ? 'unseen' : 'moved'; // handen stonden niet stil op de vloer. Kromp je hele lichaam in beeld tot minder dan de helft, dan was het model je kwijt en ligt het niet aan jou
    // Eerst wat er met je hele lichaam gebeurt: op je knieën, of alleen je hoofd en schouders omlaag, is nooit een push-up. Hoe diep of gestrekt je armen ook waren.
    // Van voren leiden we dat af uit hoe je romp en heupen staan. Dat blijft een gok: zagen we bij deze push-up zelf dat je op je tenen steunt, dan gaat dat voor. En lag je tussendoor op de vloer, of zo dichtbij dat we moesten gissen, dan zegt je houding niets.
    const under = this.support(c.t0, t, true) ?? this.support(c.t0, t) ?? 0, toes = under <= (this.facing(c) ? GROUND.toes : GROUND.toes - 1), bow = !c.floor && !c.vague && (!reason || reason === 'fast') && this.bowing(c);
    const steepUp = c.knee <= c.n * 0.5 && !toes && !c.floor && !c.vague && this.propped(c); if (steepUp || (c.knee > c.n * 0.5 && !toes)) reason = 'knees'; else if (bow && !toes) reason = 'body';
    if (!reason && !c.floor && !c.vague && this.knelt(c) && !toes) reason = 'body';
    const support = this.support(c.t0, t); if (support != null && (support > GROUND.at || (support > GROUND.calm && this.steady() > GROUND.calm) || this.shifted(c, t, support)) && (!reason || reason === 'fast' || reason === 'body')) reason = 'knees';
    if (this.settling(c, reason, endA) || c.stand > c.n * 0.5) reason = 'start';
    this.tries++; const q = this.quality(c, t, endA, ratio, dur), score = scoreOf(q);
    // Hoeveel scheelde het? Bij diepte en strekken in procenten, bij te snel de duur in honderdsten van een seconde.
    const pct = (x) => Math.round(clamp(x, 0, 0.99) * 100), how = reason === 'depth' ? pct(Math.max((this.lim.up - c.min) / (this.lim.up - this.lim.down), c.min <= this.lim.down + this.lim.flex ? (1 - ratio) / (1 - this.lim.travel) : 0)) : reason === 'lockout' ? pct((endA - c.min) / (this.lim.up - c.min)) : reason === 'fast' ? Math.round(dur / 10) : 0;
    if (c.early && reason) { this.tries--; this.phase = 'search'; this.pre = null; return null; }
    const rep = { ...(c.early && { vroeg: c.early }), how, t: Math.round(t), dur: Math.round(dur), min: Math.round(c.min), max: Math.round(endA), line: q.line, conf: +(c.conf / Math.max(1, c.n)).toFixed(2), ok: !reason, reason, score: reason ? 0 : score, q, parts: digits(q), view: this.view };
    if (c.why) rep.why = c.why; if (support != null) rep.steun = +support.toFixed(1); rep.reach = ratio;
    if (c.early === 2) { this.held = rep; return null; } // nog niet zeker: wacht op de volgende
    if (this.held) { const h = this.held; this.held = null; if (rep.ok && t - h.t < EARLY.wait && Math.abs(h.min - rep.min) <= EARLY.near && Math.abs(h.reach - rep.reach) <= EARLY.body && h.dur < rep.dur * 2.5 && h.dur > rep.dur * 0.4) { this.reps.push(h); this.setN++; this.also = h; } }
    this.reps.push(rep); let cue;
    if (rep.ok) {
      if (support != null) { this.own.push(support); if (this.own.length > 11) this.own.shift(); }
      this.setN++; this.mins.push(c.min); if (this.mins.length > 11) this.mins.shift(); this.lastCount = t; if (c.like != null) { this.likes.push(c.like); if (this.likes.length > 11) this.likes.shift(); } if (c.look) { this.look.push(c.look); if (this.look.length > 11) this.look.shift(); }
      // De belangrijkste verbetering eerst. Pas zonder verbeterpunt volgt een compliment.
      const weak = q.posture != null && q.posture < 0.45 ? (q.sag >= 0 ? 'back_straight' : 'hips') : q.stability < 0.45 ? 'steady' : q.control < 0.35 ? 'slower2' : q.depth < 0.4 ? 'deeper' : null; this.last = rep;
      cue = [weak || (score >= 88 ? 'perfect' : score >= 72 ? 'good' : 'counted'), 1100];
    } else { if (reason !== 'unseen' && reason !== 'start') this.partial++; cue = [{ start: reason === 'start' && this.mins.length > 2 ? 'position' : 'extend', depth: 'lower', lockout: 'extend', fast: 'slower', moved: 'hands', unseen: 'lost', knees: steepUp ? 'toes' : 'knees', body: 'whole' }[reason], 1500]; }
    this.due = { rep, also: this.also, cue, peak: endA, at: t, from: c.t0 }; this.also = null; return rep;
  }

  // Er staat een push-up klaar om te tellen. Ben je boven, dan nu. a is null als je even niet te zien bent.
  landed(a, t, out) {
    const d = this.due; if (a != null && a > d.peak) { if (a > d.peak + TOP.step) d.at = t; d.peak = a; }
    const own = this.tops.length > 2 ? this.tops.slice().sort((x, y) => x - y)[this.tops.length >> 1] - TOP.own : 180, goal = Math.max(this.lim.up, Math.min(this.ext - TOP.near, own, TOP.max));
    if (!(a != null && (a >= goal || a < d.peak - TOP.drop)) && t - d.at < TOP.hold) return;
    if (d.rep.ok && d.rep.steun == null && this.sees && a != null && a >= d.peak - TOP.drop && t - d.at < GROUND.wait) { const s = this.support(d.from, t, true); if (s == null) return; this.late(d, s); }
    out.rep = this.settle(t); if (d.also) out.also = d.also;
  }
  // Het oordeel over tenen of knieën kwam pas toen je al boven was.
  late(d, s) {
    const r = d.rep; r.steun = +s.toFixed(1); if (s <= GROUND.at) { this.own.push(s); if (this.own.length > 11) this.own.shift(); return; }
    r.ok = false; r.reason = 'knees'; r.score = 0; this.partial++; this.setN--; this.mins.pop(); this.last = null; d.cue = ['knees', 1500];
  }
  // Telt wat er klaarstaat meteen. Ook voor als de training stopt of pauzeert terwijl je net boven komt.
  settle(t = this.prevT) {
    const d = this.due; if (!d) return null; this.due = null; if (d.also) this.valid++; if (d.rep.ok) { this.valid++; this.crest = d.peak; }
    this.say(d.cue[0], t, d.cue[1]); return d.rep;
  }

  // Nog aan het klaarleggen, of even aan het uitrusten op de vloer? Dan veren je armen, en daarna duw je jezelf omhoog. Dat zijn geen mislukte push-ups, en dat omhoog komen is er ook geen.
  // Het moet echt anders zijn dan jouw push-ups: veel krapper gebogen, en al minstens twee keer achter elkaar niet omhoog gekomen. Een push-up die je niet afmaakt blijft gewoon 'armen niet gestrekt'.
  settling(c, reason, endA) {
    const mid = (l) => l.slice().sort((x, y) => x - y)[l.length >> 1], own = this.mins.length > 2 ? mid(this.mins) : null, tight = own == null ? c.min < LOOSE.deep : c.min < Math.min(LOOSE.deep + 10, own - LOOSE.own);
    if (reason === 'moved' && !this.setN && !this.tries) return true; if (!tight) { this.loose = []; return false; }
    const open = (endA - c.min) / (this.lim.up - c.min), before = this.loose, shut = before.filter((x) => x < LOOSE.open).length;
    if (reason === 'lockout') { this.loose = [...before, open].slice(-8); return before.length ? shut >= before.length / 2 && open < 0.9 : !this.setN && open < LOOSE.open; }
    this.loose = []; return !reason && before.length >= (own == null ? 4 : 2) && shut >= before.length / 2;
  }

  // Ligt je telefoon recht voor je?
  facing(c) { return c.up.length > 2 && c.up.map((x) => x[3]).sort((x, y) => x - y)[c.up.length >> 1] > 1.6; }

  // Alleen je hoofd en schouders omlaag? Van opzij en schuin zie je of je heupen meezakken.
  // Recht van voren zitten je heupen achter je borst. Daar tellen twee dingen samen: hoe ver je romp voorover klapt, en hoe hoog je heupen nog staan als je beneden bent (1 = zo hoog als je schouders bij gestrekte armen).
  // Bij ruim duizend gemeten push-ups, ook met de borst bijna op de grond, kwam die som nooit boven 1,2. Een echte push-up afkeuren is erger dan een keer te veel tellen, dus we blijven daar ruim boven.
  bowing(c) {
    const share = this.bodyShare(c), n = c.up.length, m = (l) => l.slice().sort((x, y) => x - y)[l.length >> 1]; if (!n || c.high0 <= 0.03 || m(c.up.map((x) => x[3])) <= 1.6) return share < BODY.share; if (n < 4) return false; // recht van voren en maar een paar beelden: niet te zien, dus niet afkeuren
    const top = m([c.hands.up, ...c.up.slice(-2).map((x) => x[1])]); if (top <= 0.1) return share < 0.2; // de camera hangt hoger, dan zie je je heupen wel
    const deep = c.up.slice().sort((x, y) => x[0] - y[0]).slice(0, 5), tip = top - m(deep.map((x) => x[1])), hip = m(deep.map((x) => x[0] * x[2])) / c.high0;
    // Heb je net zelf een paar push-ups gedaan, dan weten we hoe die er bij jou uitzien. Doe je daarna iets heel anders, op je knieën voorover buigen bijvoorbeeld, dan valt dat meteen op.
    const k = tip + 1.2 * hip; c.why = [top, tip, hip, share, k].map((x) => Math.round(x * 100)); 
    const fold = m(deep.map((x) => x[4])); if (!this.big) { c.look = [fold, tip]; return false; } // het lichte model beslist met knelt()
    if (hip - BIG.top * top - BIG.share * clamp(share, -0.2, 1) > BIG.max) return true;
    const mine = this.look.length >= OTHER.after && { fold: m(this.look.map((x) => x[0])), tip: m(this.look.map((x) => x[1])) };
    if (mine && mine.fold - fold > OTHER.fold && tip - mine.tip > OTHER.tip && hip - top > OTHER.hip) return true;
    c.look = [fold, tip]; return false;
  }
  // Hoe veel lijkt deze houding op knielen? Kijkt naar je hele lichaam tegelijk, gestrekt en beneden: hoe hoog je hoofd, schouders, ellebogen, heupen, knieën en enkels boven je handen zitten, en hoe je romp staat.
  shape(c) {
    const m = (l) => l.slice().sort((x, y) => x - y)[l.length >> 1], l = c.up.slice().sort((x, y) => x[0] - y[0]), n = Math.max(2, Math.round(l.length * 0.3)), low = l.slice(0, n), top = l.slice(-n), wide = Math.max(0.02, m(top.map((x) => x[6])));
    return [top, low].flatMap((q) => [...[0, 1, 2, 3, 4, 5].map((i) => m(q.map((x) => x[7][i])) / wide), m(q.map((x) => x[1])), m(q.map((x) => x[5])) / 100, m(q.map((x) => x[4]))]);
  }
  knelt(c) {
    const m = (l) => l.slice().sort((x, y) => x - y)[l.length >> 1]; if (c.up.length < 5 || (this.big && c.near > c.n / 2) || m(c.up.map((x) => x[3])) <= 1.6) return false; const K = this.big ? KNEEL : KNEEL_LIGHT;
    const s = c.like = this.shape(c).reduce((a, x, i) => a + x * K.w[i], K.k); return s > KNEEL.at || (this.likes.length > 1 && s > KNEEL.least && s - m(this.likes) > KNEEL.jump);
  }
  // Een push-up op je knieën, van voren gezien: je romp staat veel steiler en je heupen zitten laag achter je handen. Dichtbij klopt dat beeld niet, dan zeggen we niets.
  propped(c) {
    const m = (l) => l.slice().sort((x, y) => x - y)[l.length >> 1], q = c.up.slice(-3); if (q.length < 3) return false; const ratio = m(q.map((x) => x[3])); if (ratio <= 1.6 || c.near > c.n / 2) return false;
    return m([c.hands.up - c.hands.hh, ...q.slice(1).map((x) => x[1] - x[2])]) > (ratio > 5 ? 0.62 : 0.56);
  }
  // Hoeveel zakt je heup mee voor elke centimeter die je schouders zakken? Gemeten vanaf je handen, zodat een bewegende camera niet uitmaakt.
  // Twee keer bepaald: de helling door alle beelden, en laagste punt tegen begin en eind. De hoogste van de twee telt, dus wiebelen of één raar beeld kost je geen push-up.
  // Is er te weinig te zien, dan 1: bij twijfel niet afkeuren.
  bodyShare(c) {
    const l = [[c.hands.sh, c.hands.hp], ...c.drop], n = l.length; if (n < 6) return 1; const m = (q, i) => q.reduce((a, x) => a + x[i], 0) / q.length, a = m(l, 0), b = m(l, 1);
    let xy = 0, xx = 0; for (const [s, h] of l) { xy += (s - a) * (h - b); xx += (s - a) ** 2; } if (Math.sqrt(xx / n) < 0.05 * c.size) return 1;
    const low = l.slice().sort((x, y) => y[0] - x[0]).slice(0, 3), up = [l[0], l.at(-1)]; return Math.max(xy / xx, (m(low, 1) - m(up, 1)) / Math.max(1e-6, m(low, 0) - m(up, 0)));
  }
  // Hoever verschoven de handen? Zijn je voeten te zien, dan meten we tegen de plek waar je handen tijdens deze push-up het langst stonden.
  // Eén beeld waarin een voet verkeerd wordt gezien, of een camera die net ervoor bewoog, telt dan niet als verschuiven.
  slideOf(c) {
    if (c.hx.length < c.n * 0.8 || c.n < 6) return c.slide; const m = (l) => l.slice().sort((x, y) => x - y)[l.length >> 1], x = m(c.hx), y = m(c.hy), d = c.hx.map((v, i) => Math.hypot(v - x, c.hy[i] - y)).sort((p, q) => p - q);
    return Math.min(c.slide, (2 * d[Math.floor(d.length * 0.75)]) / c.size);
  }

  lockOf(a) { const full = Math.max(this.lim.up + 6, Math.min(this.ext || 160, 166)); return clamp((a - (full - 26)) / 20); }
  // Vijf onderdelen van 0 tot 1. null = vanaf deze kant niet te beoordelen; dat telt dan niet mee in de score.
  quality(c, t, endA, ratio, dur) {
    const med = (l) => l.slice().sort((x, y) => x - y)[l.length >> 1], down = this.lim.down, spread = (l) => { const s = l.slice().sort((x, y) => x - y); return s[Math.floor(s.length * 0.9)] - s[Math.floor(s.length * 0.1)]; };
    const depth = Math.max(clamp((down + 14 - c.min) / 32), clamp((0.82 - ratio) / 0.3)), lock = this.lockOf(endA);
    const line = c.lines.length > 3 ? med(c.lines) : null, posture = line == null ? null : clamp(1 - (clamp((this.neutral ?? 172), 160, 176) - line - 5) / 22);
    const ecc = (c.tLow ?? c.tMin) - c.t0, control = 0.55 * clamp((dur - 500) / 700) + 0.3 * clamp((ecc - 120) / 280) + 0.15 * clamp(1 - Math.max(0, c.turns - 1) / 3);
    const w = [clamp(1.15 - c.slide / 0.45)]; if (c.lines.length > 5) w.push(clamp(1.25 - spread(c.lines) / 26)); if (c.uneven.length > 5) w.push(clamp(1.3 - med(c.uneven) / 38)); if (c.tilt.length > 5) w.push(clamp(1.3 - spread(c.tilt) / 20));
    return { depth, lock, posture, control, stability: w.reduce((x, y) => x + y, 0) / w.length, line: line == null ? null : Math.round(line), sag: c.sags.length ? med(c.sags) : 0 };
  }

  finish(out, t) {
    out.idle = t - this.lastMove; out.phase = this.phase; out.elbow = this.elbow; out.cue = this.cue.id; out.valid = this.valid; out.partial = this.partial; out.view = this.view;
    // 0 = armen gestrekt, 1 = diep genoeg. Voor de dieptemeter.
    const byAngle = this.elbow == null ? 0 : (this.lim.up - this.elbow) / (this.lim.up - this.lim.down), r0 = this.cur?.reach0 || this.top?.reach, byTravel = r0 && this.elbow != null && this.elbow <= this.lim.down + this.lim.flex ? (1 - this.reach / r0) / (1 - this.lim.travel) : 0;
    out.depth = clamp(Math.max(byAngle, byTravel));
    // 3 = goed, 2 = redelijk, 1 = onbetrouwbaar. Onder 8 beelden per seconde kan een snelle push-up gemist worden.
    out.trust = this.trust > 0.68 && (this.frames < 20 || this.fps > 11) ? 3 : this.trust > 0.38 && (this.frames < 20 || this.fps > 7) ? 2 : 1; out.slow = this.frames > 40 && this.fps <= 7;
    return out;
  }
}
