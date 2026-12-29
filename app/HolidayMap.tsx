"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { startFireworks } from "./fireworks";
import { holidayAt, holidayRides, holidaysShown, newYear, onHolidaysChanged, showHolidays, type Holiday } from "./holidays";
import "./holidays.css";

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", hour: "2-digit", minute: "2-digit" });

/** Jokes and decorations on holidays. They are not part of the train data, so search, counts and boards never see them. */
export function HolidayMap({ map, language, trains }: { map: RefObject<MapLibreMap | null>; language: "nl" | "en"; trains: boolean }) {
  const shown = useSyncExternalStore(onHolidaysChanged, holidaysShown, () => true);
  const [holiday, setHoliday] = useState<Holiday | null>(null);
  useEffect(() => {
    // Opening a panel removes the parameters from the address, so read them once.
    const { hostname, search } = window.location;
    const check = () => setHoliday(holidayAt(Date.now(), { hostname, search }));
    const frame = requestAnimationFrame(check);
    const timer = window.setInterval(check, 30_000);
    return () => { cancelAnimationFrame(frame); window.clearInterval(timer); };
  }, []);
  const active = shown && holiday && (trains || holiday === "newyear" || holiday === "sinterklaas") ? holiday : null;

  useEffect(() => {
    const instance = map.current;
    if (!instance || !active) return;
    const ride = active === "newyear" ? null : holidayRides[active];
    const en = language === "en";
    let stopped = false, clear = () => {};
    void import("maplibre-gl").then(({ Marker, Popup }) => {
      if (stopped) return;
      const button = document.createElement("button");
      button.type = "button";
      const title = document.createElement("strong"), note = document.createElement("span"), hide = document.createElement("button");
      const describe = () => {
        if (ride) {
          title.textContent = ride[language].title;
          note.textContent = ride[language].text;
          return;
        }
        const { year, started } = newYear(Date.now());
        button.textContent = String(year);
        button.setAttribute("aria-label", en ? `Happy ${year}, New Year decoration` : `Gelukkig ${year}, versiering voor oud en nieuw`);
        title.textContent = started ? (en ? `Happy ${year}!` : `Gelukkig ${year}!`) : (en ? `Almost ${year}!` : `Bijna ${year}!`);
        note.textContent = en ? "The fireworks on the map are a decoration, not real fireworks." : "Het vuurwerk op de kaart is versiering, geen echt vuurwerk.";
      };
      if (ride) {
        button.className = "holidayTrain";
        button.setAttribute("aria-label", ride[language].label);
        const image = document.createElement("img");
        image.src = ride.image;
        image.alt = "";
        button.append(image);
      } else button.className = "newYearBadge";
      describe();
      hide.type = "button";
      hide.textContent = en ? "Hide holiday decorations" : "Feestversiering verbergen";
      hide.addEventListener("click", () => { try { showHolidays(false); } catch { clear(); } });
      const text = document.createElement("div");
      text.append(title, note, hide);

      const place = (): [number, number] => ride ? ride.position(Date.now()) : [5.2, 52.87];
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
      const stopFireworks = ride ? null : startFireworks(instance, () => clock.format(Date.now()) < "00:30");
      const timer = window.setInterval(() => {
        if (document.hidden) return;
        if (!ride) { describe(); return; }
        const position = place();
        marker.setLngLat(position);
        if (popup.isOpen()) popup.setLngLat(position);
      }, !ride ? 1_000 : window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 5_000 : 100);
      clear = () => { window.clearInterval(timer); stopFireworks?.(); popup.remove(); marker.remove(); };
    }).catch(() => { /* The map itself works without the decoration. */ });
    return () => { stopped = true; clear(); };
  }, [active, language, map]);
  return null;
}
