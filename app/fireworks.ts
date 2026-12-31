import type { Map as MapLibreMap } from "maplibre-gl";

/** Stations that send up rockets: spread over the country, so there is something to see in every region. */
const places: readonly [number, number][] = [
  [4.9003, 52.3789], [4.4689, 51.925], [5.1101, 52.0894], [4.3249, 52.0808], [5.4814, 51.4433], [6.5641, 53.2106], [5.7053, 50.8503],
  [6.0919, 52.5047], [5.8997, 51.985], [5.7922, 53.1958], [4.7799, 51.5955], [6.8902, 52.2223], [5.4732, 52.5079], [3.8893, 51.4949], [4.7625, 52.9551],
];
const pairs = [
  ["#ffd126", "#ff5b3a"], ["#ff4d6d", "#ffd3dc"], ["#4cc9ff", "#e6fbff"], ["#6dff8f", "#ffe066"], ["#ff6df2", "#7a8bff"], ["#ff9d3c", "#fff1c9"], ["#b48bff", "#5ff0ff"],
] as const;
const gold = "#ffc34d", risingMs = 850;

type Kind = "peony" | "willow" | "ring" | "crackle";
type Spark = { x: number; y: number; late: number };
type Burst = { place: readonly [number, number]; at: number; kind: Kind; colors: readonly [string, string]; size: number; lean: number; sparks: Spark[] };
type Writing = { at: number; ms: number; formMs: number; grain: number; points: { x: number; y: number; late: number; drift: number }[] };
const kinds: Record<Kind, { ms: number; drag: number; fall: number; tail: number; count: number }> = {
  peony: { ms: 2_000, drag: 2.7, fall: .5, tail: .16, count: 90 },
  willow: { ms: 3_400, drag: 2, fall: .75, tail: .55, count: 70 },
  ring: { ms: 1_800, drag: 2.7, fall: .4, tail: .12, count: 44 },
  crackle: { ms: 2_300, drag: 3, fall: .4, tail: .1, count: 100 },
};

/** Where a spark is after some seconds, in parts of the size of the burst: air slows it down and gravity pulls it. */
export function sparkAt(spark: { x: number; y: number }, seconds: number, drag: number, fall: number) {
  const reached = 1 - Math.exp(-drag * seconds);
  return { x: spark.x * reached, y: spark.y * reached + fall * (seconds - reached / drag) };
}

function makeSparks(kind: Kind): Spark[] {
  const turn = Math.random() * Math.PI, flat = .35 + Math.random() * .4;
  return Array.from({ length: kinds[kind].count }, (_, index) => {
    if (kind === "ring") {
      const angle = index / kinds.ring.count * Math.PI * 2, x = Math.cos(angle), y = Math.sin(angle) * flat;
      return { x: x * Math.cos(turn) - y * Math.sin(turn), y: x * Math.sin(turn) + y * Math.cos(turn), late: 0 };
    }
    // Even directions on a ball, seen from the front.
    const height = 1 - 2 * (index + .5) / kinds[kind].count, around = index * 2.39996 + turn, wide = Math.sqrt(1 - height * height);
    const speed = .86 + Math.random() * .18;
    return { x: Math.cos(around) * wide * speed, y: height * speed, late: Math.random() };
  });
}

/** Decoration in its own canvas on top of the map. It never catches a tap and rests when the page is hidden. */
export function startFireworks(map: MapLibreMap) {
  const canvas = document.createElement("canvas");
  canvas.className = "fireworks";
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("2d");
  if (!context) return null;
  map.getCanvasContainer().append(canvas);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = window.matchMedia("(pointer: coarse)").matches;
  const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;
  let width = 0, height = 0, frame = 0, drawnAt = 0, nextAt = 0, empty = true, pause = 45_000, busyUntil = 0, busyPause = 300, mostBursts = 6, pace = 16;
  let bursts: Burst[] = [];
  let writing: Writing | null = null;

  const glows = new Map<string, HTMLCanvasElement>();
  const glow = (color: string) => {
    let image = glows.get(color);
    if (!image) {
      image = document.createElement("canvas");
      image.width = image.height = 128;
      const paint = image.getContext("2d")!, shade = paint.createRadialGradient(64, 64, 0, 64, 64, 64);
      shade.addColorStop(0, color); shade.addColorStop(.25, color + "88"); shade.addColorStop(.6, color + "22"); shade.addColorStop(1, color + "00");
      paint.fillStyle = shade;
      paint.fillRect(0, 0, 128, 128);
      glows.set(color, image);
    }
    return image;
  };
  const shine = (color: string, x: number, y: number, radius: number, strength: number) => {
    if (strength < .01) return;
    context.globalAlpha = Math.min(1, strength);
    context.drawImage(glow(color), x - radius, y - radius, radius * 2, radius * 2);
  };
  const resize = () => {
    const ratio = Math.min(phone ? 1.5 : 2, window.devicePixelRatio || 1);
    ({ clientWidth: width, clientHeight: height } = map.getContainer());
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineCap = "round";
  };
  const launch = (at: number): Burst | null => {
    const above = places.filter(([lon, lat]) => {
      const point = map.project([lon, lat]);
      return point.x > 0 && point.x < width && point.y > 90 && point.y < height + 40;
    });
    if (!above.length) return null;
    const chance = Math.random(), kind: Kind = chance < .5 ? "peony" : chance < .7 ? "willow" : chance < .84 ? "ring" : "crackle";
    return { place: pick(above), at, kind, colors: kind === "willow" ? [gold, "#fff0c2"] : pick(pairs), size: .7 + Math.random() * .6, lean: (Math.random() - .5) * .7, sparks: makeSparks(kind) };
  };

  const drawBurst = (burst: Burst, age: number) => {
    const station = map.project([burst.place[0], burst.place[1]]);
    const reach = Math.min(92, Math.max(44, Math.min(width, height) * .1)) * burst.size * Math.min(1.7, Math.max(1, 1.25 ** (map.getZoom() - 7)));
    const topX = station.x + burst.lean * reach, topY = station.y - reach * 1.35;
    if (age < risingMs) {
      // The rocket slows down on its way up and leaves a tail of gold.
      const at = (time: number) => { const part = Math.max(0, time) / risingMs, up = 1 - (1 - part) ** 2; return [station.x + (topX - station.x) * up, station.y + (topY - station.y) * up] as const; };
      context.strokeStyle = gold;
      for (let step = 5; step >= 0; step -= 1) {
        const from = at(age - (step + 1) * 38), to = at(age - step * 38);
        context.globalAlpha = .9 - step * .15;
        context.lineWidth = 2.6 - step * .35;
        context.beginPath(); context.moveTo(...from); context.lineTo(...to); context.stroke();
      }
      shine("#fff0c2", ...at(age), 9, .9);
      return;
    }
    const { ms, drag, fall, tail } = kinds[burst.kind], seconds = (age - risingMs) / 1_000, part = (age - risingMs) / ms;
    const fade = part < .45 ? 1 : ((1 - part) / .55) ** 1.4;
    // The flash lights up the land around the station.
    shine("#ffffff", topX, topY, reach * .9, Math.exp(-seconds * 11));
    shine(burst.colors[0], topX, topY + reach * .15, reach * 2.3, .5 * Math.exp(-seconds * 2.6));
    const steps = burst.kind === "willow" ? 5 : 3;
    for (let group = 0; group < 2; group += 1) {
      context.strokeStyle = burst.colors[group]!;
      for (let step = steps - 1; step >= 0; step -= 1) {
        const newer = seconds - tail * step / steps, older = Math.max(0, seconds - tail * (step + 1) / steps);
        if (newer <= 0) continue;
        context.globalAlpha = fade * (1 - step / steps) ** 1.3;
        context.lineWidth = Math.max(.7, 2.5 * (1 - part * .5) * (1 - step / steps * .5));
        context.beginPath();
        for (let index = group; index < burst.sparks.length; index += 2) {
          const spark = burst.sparks[index]!;
          const from = sparkAt(spark, older, drag, fall), to = sparkAt(spark, newer, drag, fall);
          context.moveTo(topX + from.x * reach, topY + from.y * reach);
          context.lineTo(topX + to.x * reach, topY + to.y * reach);
        }
        context.stroke();
      }
    }
    // Bright heads; at the end of a crackling burst they flash one by one.
    const crackling = burst.kind === "crackle" && part > .3;
    context.fillStyle = "#fffdf2";
    context.globalAlpha = crackling ? Math.min(1, fade * 1.6) : fade * Math.max(0, 1 - part * 1.3);
    for (const spark of burst.sparks) {
      if (crackling && (spark.late * 9 + seconds * 7) % 1 > .3) continue;
      const point = sparkAt(spark, seconds, drag, fall), dot = crackling ? 3 : 2;
      context.fillRect(topX + point.x * reach - dot / 2, topY + point.y * reach - dot / 2, dot, dot);
    }
  };

  /** Turns letters into places for sparks. */
  const pointsOf = (text: string) => {
    const sheet = document.createElement("canvas"), size = 150;
    const paint = sheet.getContext("2d", { willReadFrequently: true });
    if (!paint) return { points: [], grain: 1 };
    const font = `800 ${size}px ${getComputedStyle(map.getContainer()).fontFamily || "sans-serif"}`;
    paint.font = font;
    sheet.width = Math.ceil(paint.measureText(text).width) + 8;
    sheet.height = size;
    paint.font = font;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    paint.fillText(text, sheet.width / 2, size / 2);
    const data = paint.getImageData(0, 0, sheet.width, size).data, scale = Math.min(width * .78 / sheet.width, height * .34 / size, 1.7);
    // Small letters need finer sparks to stay readable.
    const fine = scale < .9, gap = (fine ? 4.6 : 7.5) / scale, loose = fine ? .45 : .8, points: Writing["points"] = [];
    for (let row = 0, y = gap / 2; y < size; row += 1, y += gap * .87) {
      for (let x = row % 2 ? gap : gap / 2; x < sheet.width; x += gap) {
        if (data[(Math.floor(y) * sheet.width + Math.floor(x)) * 4 + 3]! > 120) {
          // A little out of line, so it looks like sparks and not like a board of lamps.
          points.push({ x: (x - sheet.width / 2 + (Math.random() - .5) * gap * loose) * scale, y: (y - size / 2 + (Math.random() - .5) * gap * loose) * scale, late: Math.random(), drift: Math.random() - .5 });
        }
      }
    }
    return { points, grain: fine ? .68 : 1 };
  };
  const drawWriting = (text: Writing, age: number) => {
    const middleX = width / 2, middleY = height * (width < 760 ? .47 : .42), end = text.ms * .68;
    shine("#ffffff", middleX, middleY, 200, Math.exp(-age / 90));
    shine(gold, middleX, middleY, Math.min(width, 640) * .62, .34 * Math.min(1, age / text.formMs) * Math.max(0, 1 - age / text.ms));
    const { grain } = text, light = glow(gold), heads: number[] = [];
    for (const point of text.points) {
      const formed = Math.min(1, age / (text.formMs * (.7 + point.late * .3))), out = 1 - (1 - formed) ** 3;
      const gone = Math.max(0, (age - end) / (text.ms - end)), alpha = Math.max(0, 1 - gone * (1 + point.late * .7));
      if (!alpha) continue;
      const x = middleX + point.x * out + point.drift * gone * 34, y = middleY + point.y * out + gone * gone * (50 + point.late * 70);
      const twinkle = .62 + .38 * Math.sin(age / 110 + point.late * 40);
      context.globalAlpha = alpha * twinkle * .75;
      const wide = (7 + (point.drift + .5) * 6) * grain;
      context.drawImage(light, x - wide, y - wide, wide * 2, wide * 2);
      heads.push(x, y, alpha * twinkle, (1.8 + (point.drift + .5) * 1.6) * grain);
    }
    context.fillStyle = "#fffbe6";
    for (let index = 0; index < heads.length; index += 4) {
      const dot = heads[index + 3]!;
      context.globalAlpha = heads[index + 2]!;
      context.fillRect(heads[index]! - dot / 2, heads[index + 1]! - dot / 2, dot, dot);
    }
  };
  const clear = () => { context.globalCompositeOperation = "source-over"; context.clearRect(0, 0, width, height); context.globalCompositeOperation = "lighter"; };

  resize();
  if (still) {
    // Without movement: some open bursts above the stations.
    bursts = places.filter((_, index) => index % 2 === 0).flatMap(place => { const burst = launch(0); return burst ? [{ ...burst, place }] : []; });
    const paint = () => { clear(); bursts.forEach(burst => drawBurst(burst, risingMs + 600)); if (writing) drawWriting(writing, writing.formMs + 200); };
    let erase = 0;
    const sized = () => { resize(); paint(); };
    paint();
    map.on("move", paint);
    map.on("resize", sized);
    return {
      // The words stand still: they appear and go away again.
      write(text: string, ms: number, formMs = 650) {
        writing = { at: 0, ms: ms * 3, formMs, ...pointsOf(text) };
        window.clearTimeout(erase);
        erase = window.setTimeout(() => { writing = null; paint(); }, ms);
        paint();
      },
      volley() {}, calm() {}, stop() { window.clearTimeout(erase); map.off("move", paint); map.off("resize", sized); canvas.remove(); } };
  }
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (phone && now - drawnAt < 30) return;
    // A slow computer gets fewer rockets at the same time instead of a jerky map.
    if (!empty && now - drawnAt < 250) {
      pace += (now - drawnAt - pace) * .06;
      if (pace > (phone ? 46 : 25)) { mostBursts = Math.max(3, mostBursts - 1); pace = 16; }
    }
    drawnAt = now;
    if (now >= nextAt) {
      // On a quiet moment one or two rockets go up together, and then it is dark for a while.
      if (now >= busyUntil && pause > 5_000) {
        busyUntil = now + 700;
        busyPause = 600;
        nextAt = now + busyPause;
      } else {
        const every = now < busyUntil ? busyPause : pause;
        nextAt = now + every * (.5 + Math.random());
      }
      const burst = bursts.length < mostBursts ? launch(now) : null;
      if (burst) bursts.push(burst);
    }
    bursts = bursts.filter(burst => now - burst.at < risingMs + kinds[burst.kind].ms);
    if (writing && now - writing.at >= writing.ms) writing = null;
    if (!bursts.length && !writing && empty) return;
    clear();
    empty = !bursts.length && !writing;
    bursts.forEach(burst => drawBurst(burst, now - burst.at));
    if (writing) drawWriting(writing, now - writing.at);
  };
  nextAt = performance.now() + 5_000;
  map.on("resize", resize);
  frame = requestAnimationFrame(tick);
  return {
    /** Writes a word in the sky with sparks. */
    write(text: string, ms: number, formMs = 650) { writing = { at: performance.now(), ms, formMs, ...pointsOf(text) }; },
    /** Many rockets for a while. */
    volley(ms: number, every: number) { busyUntil = performance.now() + ms; busyPause = every; nextAt = 0; },
    /** The usual time between two rockets. */
    calm(every: number) {
      // When it becomes busier, do not wait for the long pause that was running.
      if (every < pause) nextAt = Math.min(nextAt, performance.now() + every);
      pause = every;
    },
    stop() { cancelAnimationFrame(frame); map.off("resize", resize); canvas.remove(); },
  };
}
export type Fireworks = NonNullable<ReturnType<typeof startFireworks>>;
