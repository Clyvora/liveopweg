"use client";

import { useEffect, type RefObject } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { isSantaSeason, santaPosition } from "./santa-train";
import "./santa-train.css";

/** A Christmas joke. It is not part of the train data, so search, counts and boards never see it. */
export function SantaTrain({ map, language }: { map: RefObject<MapLibreMap | null>; language: string }) {
  useEffect(() => {
    const instance = map.current;
    // Opening a panel removes the parameters from the address, so read them once.
    const { hostname, search } = window.location;
    if (!instance || !isSantaSeason(Date.now(), { hostname, search })) return;
    const english = language === "en";
    let stopped = false, clear = () => {};
    void import("maplibre-gl").then(({ Marker, Popup }) => {
      if (stopped) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "santaTrain";
      button.setAttribute("aria-label", english ? "Santa's train, a Christmas joke" : "De trein van de Kerstman, een kerstgrapje");
      const image = document.createElement("img");
      image.src = "/trains/kerstman.svg";
      image.alt = "";
      button.append(image);

      const text = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = english ? "Ho ho ho! Santa's train" : "Ho ho ho! De Kersttrein";
      const note = document.createElement("span");
      note.textContent = english
        ? "Santa is taking a trip around the Netherlands. This is a joke, not a real train. Merry Christmas!"
        : "De Kerstman rijdt een rondje door Nederland. Dit is een grapje, geen echte trein. Fijne kerst!";
      text.append(title, note);

      const popup = new Popup({ className: "santaPopup", offset: 26, maxWidth: "240px" }).setDOMContent(text);
      const marker = new Marker({ element: button, subpixelPositioning: true }).setLngLat(santaPosition(Date.now())).addTo(instance);
      button.addEventListener("click", event => {
        event.stopPropagation();
        if (popup.isOpen()) popup.remove();
        else popup.setLngLat(marker.getLngLat()).addTo(instance);
      });
      const timer = window.setInterval(() => {
        if (document.hidden) return;
        const now = Date.now();
        if (!isSantaSeason(now, { hostname, search })) { clear(); return; }
        const position = santaPosition(now);
        marker.setLngLat(position);
        if (popup.isOpen()) popup.setLngLat(position);
      }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 5_000 : 100);
      clear = () => { window.clearInterval(timer); popup.remove(); marker.remove(); };
    }).catch(() => { /* The map itself works without the joke. */ });
    return () => { stopped = true; clear(); };
  }, [language, map]);
  return null;
}
