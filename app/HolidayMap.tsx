"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { startFireworks, type Fireworks } from "./fireworks";
import { newYearSound } from "./new-year-sound";
import { countdown, holidayAt, holidayPreview, holidayRides, holidaysShown, newYear, newYearPause, newYearShift, onHolidaysChanged, showHolidays, type Holiday } from "./holidays";
import "./holidays.css";

/** The holiday of today, unless the visitor hides the decorations. */
export function useHoliday() {
  const shown = useSyncExternalStore(onHolidaysChanged, holidaysShown, () => true);
  const [holiday, setHoliday] = useState<Holiday | null>(null);
  useEffect(() => {
    // Opening a panel removes the parameters from the address, so read them once.
    const { hostname, search } = window.location;
    const check = () => setHoliday(holidayAt(Date.now(), { hostname, search }));
    const frame = requestAnimationFrame(() => {
      check();
      // Asking for a preview means wanting to see it, also after hiding the decorations earlier.
      if (holidayPreview({ hostname, search })) try { showHolidays(true); } catch { /* It was never hidden. */ }
    });
    const timer = window.setInterval(check, 30_000);
    return () => { cancelAnimationFrame(frame); window.clearInterval(timer); };
  }, []);
  return shown ? holiday : null;
}

/** Jokes and decorations on holidays. They are not part of the train data, so search, counts and boards never see them. */
export function HolidayMap({ map, language, trains, holiday }: { map: RefObject<MapLibreMap | null>; language: "nl" | "en"; trains: boolean; holiday: Holiday | null }) {
  if (holiday === "newyear") return <NewYear map={map} language={language} />;
  return holiday && (trains || holiday === "sinterklaas") ? <HolidayRide map={map} language={language} active={holiday} /> : null;
}

const quietKey = "liveopweg-newyear-quiet";

/** Now and then a rocket, and at midnight a countdown with a voice, fireworks and music. */
function NewYear({ map, language }: { map: RefObject<MapLibreMap | null>; language: "nl" | "en" }) {
  const [shift] = useState(() => newYearShift(Date.now(), window.location));
  const [state, setState] = useState(() => newYear(Date.now() + shift));
  const [quiet, setQuiet] = useState(() => { try { return localStorage.getItem(quietKey) === "on"; } catch { return false; } });
  const show = useRef<Fireworks | null>(null);
  const sound = useRef<ReturnType<typeof newYearSound> | null>(null);
  const en = language === "en";

  useEffect(() => { sound.current?.mute(quiet); }, [quiet]);
  useEffect(() => {
    const instance = map.current;
    const fireworks = instance && startFireworks(instance);
    if (!fireworks) return;
    show.current = fireworks;
    const audio = newYearSound();
    sound.current = audio;
    try { audio.mute(localStorage.getItem(quietKey) === "on"); } catch { /* Sound stays on. */ }
    const touched = () => audio.unlock();
    window.addEventListener("pointerup", touched);
    window.addEventListener("keydown", touched);
    let last = newYear(Date.now() + shift), timer = 0, reveal = 0;
    const beat = () => {
      const now = Date.now() + shift, next = newYear(now);
      // Again just after the next whole second, so the clock never skips one.
      timer = window.setTimeout(beat, 1_005 - now % 1_000);
      const midnight = next.started && !last.started;
      if (next.seconds !== last.seconds || midnight) setState(next);
      last = next;
      if (!next.started && next.seconds <= 120) audio.approach();
      if (document.hidden) return;
      fireworks.calm(newYearPause(next.seconds, (now - Date.UTC(next.year - 1, 11, 31, 23)) / 1_000));
      if (midnight) {
        fireworks.write("0", 900, 150);
        audio.count(0);
        reveal = window.setTimeout(() => {
          fireworks.write(String(next.year), 11_000);
          fireworks.volley(60_000, 750);
          audio.celebrate();
        }, 850);
      } else if (!next.started && next.seconds <= 10) {
        fireworks.write(String(next.seconds), 1_000, 170);
        audio.count(next.seconds);
      }
    };
    beat();
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(reveal);
      window.removeEventListener("pointerup", touched);
      window.removeEventListener("keydown", touched);
      fireworks.stop();
      audio.stop();
      show.current = null;
      sound.current = null;
    };
  }, [map, shift]);

  const { year, started, seconds } = state;
  // The last ten seconds are in the sky.
  if (!started && seconds <= 10) return null;
  const soundLabel = quiet ? (en ? "Turn on the sound at midnight" : "Geluid om middernacht aanzetten") : (en ? "Turn off the sound at midnight" : "Geluid om middernacht uitzetten");
  return <div className="newYear">
    <button type="button" className="newYearClock" title={en ? "Launch fireworks" : "Vuurwerk afsteken"} onClick={() => {
      show.current?.volley(1_500, 450);
      if (started || seconds > 16) show.current?.write(String(year), 5_000);
    }}>
      {started ? <strong>{en ? `Happy ${year}` : `Gelukkig ${year}`}</strong>
        : <><span>{year}</span><strong role="timer">{countdown(seconds)}</strong></>}
    </button>
    <button type="button" className="newYearTool" aria-pressed={!quiet} aria-label={soundLabel} title={soundLabel} onClick={() => {
      setQuiet(!quiet);
      try { localStorage.setItem(quietKey, quiet ? "off" : "on"); } catch { /* Only for this visit. */ }
    }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />{quiet ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6m2.7-8.7a8 8 0 0 1 0 11.4" />}</svg></button>
    <button type="button" className="newYearTool" aria-label={en ? "Hide holiday decorations" : "Feestversiering verbergen"} onClick={() => { try { showHolidays(false); } catch { /* Without storage the decoration stays. */ } }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg></button>
  </div>;
}

function HolidayRide({ map, language, active }: { map: RefObject<MapLibreMap | null>; language: "nl" | "en"; active: Exclude<Holiday, "newyear"> }) {
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const ride = holidayRides[active];
    const en = language === "en";
    let stopped = false, clear = () => {};
    void import("maplibre-gl").then(({ Marker, Popup }) => {
      if (stopped) return;
      const button = document.createElement("button");
      button.type = "button";
      const title = document.createElement("strong"), note = document.createElement("span"), hide = document.createElement("button");
      title.textContent = ride[language].title;
      note.textContent = ride[language].text;
      button.className = "holidayTrain";
      button.setAttribute("aria-label", ride[language].label);
      const image = document.createElement("img");
      image.src = ride.image;
      image.alt = "";
      button.append(image);
      hide.type = "button";
      hide.textContent = en ? "Hide holiday decorations" : "Feestversiering verbergen";
      hide.addEventListener("click", () => { try { showHolidays(false); } catch { clear(); } });
      const text = document.createElement("div");
      text.append(title, note, hide);

      const place = (): [number, number] => ride.position(Date.now());
      const popup = new Popup({ className: "holidayPopup", offset: 19, maxWidth: "240px" }).setDOMContent(text);
      const marker = new Marker({ element: button, subpixelPositioning: true }).setLngLat(place()).addTo(instance);
      button.addEventListener("click", event => {
        event.stopPropagation();
        if (popup.isOpen()) popup.remove();
        else {
          // Search and weather cover the top of the map on a phone, so the text opens downwards there.
          const place = marker.getLngLat();
          popup.options.anchor = instance.project(place).y < instance.getContainer().clientHeight / 2 ? "top" : "bottom";
          popup.setLngLat(place).addTo(instance);
        }
      });
      const timer = window.setInterval(() => {
        if (document.hidden) return;
        const position = place();
        marker.setLngLat(position);
        if (popup.isOpen()) popup.setLngLat(position);
      }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 5_000 : 100);
      clear = () => { window.clearInterval(timer); popup.remove(); marker.remove(); };
    }).catch(() => { /* The map itself works without the decoration. */ });
    return () => { stopped = true; clear(); };
  }, [active, language, map]);
  return null;
}
