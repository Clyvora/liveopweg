import type { Map as MapLibreMap } from "maplibre-gl";

/** Stations with fireworks above them: spread over the country, so there is something to see in every region. */
const places: readonly [number, number][] = [
  [4.9003, 52.3789], [4.4689, 51.925], [5.1101, 52.0894], [4.3249, 52.0808], [5.4814, 51.4433], [6.5641, 53.2106], [5.7053, 50.8503],
  [6.0919, 52.5047], [5.8997, 51.985], [5.7922, 53.1958], [4.7799, 51.5955], [6.8902, 52.2223], [5.4732, 52.5079], [3.8893, 51.4949], [4.7625, 52.9551],
];
const colors = ["#ffd126", "#ff5a5f", "#5ad1ff", "#7dff8a", "#ff8af0", "#ffffff", "#ff9d3c"];
const burstMs = 1_700, risingMs = 450, sparks = 26, frameMs = 33;
type Burst = { place: readonly [number, number]; at: number; color: string; second: string; size: number; turn: number };

/** Decoration in its own canvas on top of the map. It never catches a tap and rests when the page is hidden. */
export function startFireworks(map: MapLibreMap, midnight: () => boolean) {
  const canvas = document.createElement("canvas");
  canvas.className = "fireworks";
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("2d");
  if (!context) return () => {};
  map.getCanvasContainer().append(canvas);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;
  let width = 0, height = 0, frame = 0, drawnAt = 0, nextAt = 0, empty = true;
  let bursts: Burst[] = [];
  const startedAt = performance.now();

  const resize = () => {
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    ({ clientWidth: width, clientHeight: height } = map.getContainer());
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.lineCap = "round";
  };
  const visible = () => places.filter(place => {
    const point = map.project([place[0], place[1]]);
    return point.x > 0 && point.x < width && point.y > 40 && point.y < height;
  });
  const draw = (burst: Burst, age: number) => {
    const station = map.project([burst.place[0], burst.place[1]]);
    const scale = Math.min(3, Math.max(1, 1.5 ** (map.getZoom() - 7))) * burst.size;
    const top = station.y - 34 * scale;
    if (age < risingMs) {
      const y = station.y + (top - station.y) * (age / risingMs);
      context.globalAlpha = .9;
      context.strokeStyle = burst.color;
      context.lineWidth = 2;
      context.beginPath(); context.moveTo(station.x, y + 7 * scale); context.lineTo(station.x, y); context.stroke();
      return;
    }
    const part = (age - risingMs) / (burstMs - risingMs);
    const reach = (1 - (1 - part) ** 3) * 30 * scale;
    context.globalAlpha = Math.min(1, (1 - part) * 1.6);
    for (let index = 0; index < sparks; index += 1) {
      const angle = burst.turn + index / sparks * Math.PI * 2;
      const length = index % 2 ? reach : reach * .62;
      const x = station.x + Math.cos(angle) * length, y = top + Math.sin(angle) * length + part * part * 14 * scale;
      context.strokeStyle = index % 2 ? burst.color : burst.second;
      context.lineWidth = 2.4 * (1 - part * .6);
      context.beginPath();
      context.moveTo(x - Math.cos(angle) * 4 * scale * (1 - part), y - Math.sin(angle) * 4 * scale * (1 - part));
      context.lineTo(x, y);
      context.stroke();
    }
  };
  const launch = (place: readonly [number, number], at: number): Burst =>
    ({ place, at, color: pick(colors), second: pick(colors), size: .75 + Math.random() * .5, turn: Math.random() * Math.PI });
  const clear = () => { context.clearRect(0, 0, width, height); context.globalAlpha = 1; };

  if (still) {
    // Without movement: one open burst above every station.
    bursts = places.map(place => launch(place, 0));
    const paint = () => { clear(); bursts.forEach(burst => draw(burst, 1_000)); };
    const sized = () => { resize(); paint(); };
    sized();
    map.on("move", paint);
    map.on("resize", sized);
    return () => { map.off("move", paint); map.off("resize", sized); canvas.remove(); };
  }
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (now - drawnAt < frameMs) return;
    drawnAt = now;
    if (now >= nextAt) {
      // A lively start, then a rocket now and then so the map stays easy to read. At midnight it goes on.
      const lively = midnight() || now - startedAt < 25_000;
      nextAt = now + (lively ? 260 : 2_200) * (.6 + Math.random() * .8);
      const above = visible();
      if (above.length) bursts.push(launch(pick(above), now));
    }
    bursts = bursts.filter(burst => now - burst.at < burstMs);
    if (!bursts.length && empty) return;
    clear();
    empty = !bursts.length;
    bursts.forEach(burst => draw(burst, now - burst.at));
  };
  resize();
  map.on("resize", resize);
  frame = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(frame); map.off("resize", resize); canvas.remove(); };
}
