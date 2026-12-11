<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/liveopweg-dark.svg">
    <img alt="Liveopweg" src="public/brand/liveopweg.svg" width="300">
  </picture>
</p>

<p align="center">
  <strong>Actuele trein- en busposities, stations, reisadvies en meldingen op één kaart.</strong>
</p>

<p align="center">
  <a href="https://www.liveopweg.nl">Website</a>
  ·
  <a href="docs/architecture.md">Architectuur</a>
  ·
  <a href="docs/data-sources.md">Databronnen</a>
  ·
  <a href="https://github.com/Clyvora/liveopweg/issues">Issues</a>
</p>

<p align="center">
  <a href=".github/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Clyvora/liveopweg/ci.yml?branch=main&style=flat-square&label=CI&labelColor=4b5563&color=94a3b8" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Node.js-22-4b5563?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=4b5563" alt="Node.js 22">
  <img src="https://img.shields.io/badge/React-19-4b5563?style=flat-square&logo=react&logoColor=white&labelColor=4b5563" alt="React 19">
  <img src="https://img.shields.io/badge/MapLibre-GL-4b5563?style=flat-square&logo=maplibre&logoColor=white&labelColor=4b5563" alt="MapLibre GL">
  <img src="https://img.shields.io/badge/Cloudflare-Workers-4b5563?style=flat-square&logo=cloudflare&logoColor=white&labelColor=4b5563" alt="Cloudflare Workers">
</p>

## Wat Liveopweg biedt

Liveopweg brengt live trein- en busposities, ritinformatie, stations, favorieten, reisadvies en meldingen samen in één overzichtelijke kaartervaring voor desktop en mobiel.

- Live treinlocaties en treinvolging
- Busposities, bushaltes, halteborden en busmeldingen
- Lokaal weer op de kaart
- Zoekbare stations en vertrekinformatie
- Reisadvies met overstappen en perroninformatie
- Storingen en werkzaamheden op kaart en in lijst
- Materieel, samenstellingen en actuele snelheidsmetingen
- Lokaal opgeslagen favoriete stations
- Nederlands en Engels
- Toetsenbordnavigatie en mobiel paneelgedrag

Liveopweg gebruikt geen account. Locaties en routevoorkeuren worden pas gebruikt voor de gekozen clientactie.

## Kaart en stations

De standaardkaart gebruikt OpenStreetMap. De nachtkaart gebruikt OpenFreeMap
met een verduisterde OpenStreetMap-kaart als terugval. De luchtfoto en labels
komen van PDOK. De kaart vermeldt ook de bronnen van het spoor en de busdienstregeling.

De kaart heeft een inklapbare weerkaart, zoeken in de bovenbalk en een
compact kaartmenu. Gebruik `Ctrl+K` of `⌘K` om te zoeken. Op de kaart
pan je met de pijltjestoetsen en zoom je met `+` of `-`. Via Kaart → Toon
zoomknoppen kun je de knoppen terugzetten. De widget en gatewayconfiguratie
staan beschreven in [de weerintegratie](docs/weather-integration.md). Het
[herontwerpverslag](docs/ui-redesign.md) volgt de tien fasen van de opdracht.

De radar heeft ook de modi **Trein**, **Bus** en **Alles**. Zoom in voor de
buslaag en klik een bus aan of zoek op lijn of bestemming binnen het kaartgebied.
De positie is een meting van OVapi. De lijn en tijden zijn gepland. Lees de
[backendinstructies](https://github.com/nyakaito/ClyvoraAPI/tree/main/services/liveopweg)
voor de lokale OVapi-import en de gatewayoptie `BUS_RADAR_ENABLED`.
Met `NEXT_PUBLIC_BUS_RADAR_ENABLED=false` kan een frontendbuild de busbediening
verbergen. Een bushalte is vindbaar bij **Bus** en **Alles**. Het haltebord
toont geplande, verwachte en vervallen vertrekken uit OVapi. Gebruikers kunnen
de halte bewaren of de locatie delen. Busmeldingen staan bij de getroffen
halte en in het meldingenpaneel. De lokale browserfixture maakt geen verzoeken
aan de OVapi-feed.

```text
npm run dev -- --port 3151
playwright-cli -s=liveopweg-bus open http://localhost:3151
playwright-cli -s=liveopweg-bus run-code --filename tests/bus-radar-browser.mjs
```

Het stationbord wisselt tussen aankomst en vertrek en ververst elke 15 seconden zolang het paneel open is. `GET /v1/stations/{code}/board` geeft ontvangen ritten voor de komende 60 minuten, geordend op actuele tijd (of geplande tijd wanneer onbekend). Verlopen ritproducten en doorrijdende treinen zonder stop worden uitgesloten. Een vervallen geplande stop blijft als ‘Vervalt’ zichtbaar. Onbekende vertraging wordt nooit als ‘Op tijd’ gepresenteerd.

Het bord is **geen volledige dienstregeling**: alleen de ontvangen NDOV InfoPlus-ritberichten zijn beschikbaar. Lege, verouderde en niet-bereikbare borden hebben verschillende meldingen. Doorklikken naar een trein vereist hetzelfde treinnummer én Nederlandse dienstdatum en een GPS-bronpositie van maximaal twee minuten oud; anders is de rij niet interactief.

## Snel starten

### Vereisten

- Node.js 22 (vanaf 22.13)
- npm
- Een lokale of externe Liveopweg realtime backend

### Frontend

```sh
git clone https://github.com/Clyvora/liveopweg.git
cd liveopweg
npm ci
cp .env.example .env
npm run dev
```

Open vervolgens http://localhost:3000.

De `.env.example` bevat de benodigde lokale instellingen. Zet API-sleutels en credentials uitsluitend in het serverproces, nooit in `NEXT_PUBLIC_*`-variabelen.

### Realtime backend

Ingestie, API en WebSocket gateway bevinden zich in een afzonderlijke repositoryservice onder:

```text
../ClyvoraAPI/services/liveopweg
```

Installeer eerst de afhankelijkheden van de backend. Start daarna de frontend en realtime service samen.

```sh
npm --prefix ../ClyvoraAPI/services/liveopweg ci
npm run dev:phase1
```

De overige `dev:phase*` scripts zijn beschikbaar voor ontwikkelfases; controleer `package.json` voor het juiste commando in je omgeving.

## Commando's

| Commando | Doel |
| --- | --- |
| `npm run dev` | Start de frontend |
| `npm run dev:phase1` | Start frontend en realtime backend |
| `npm run build` | Maak een Cloudflare/Vinext build |
| `npm run build:vercel` | Maak een Vercel/Nitro build |
| `npm run typecheck` | Voer TypeScript-controle uit |
| `npm run lint` | Controleer code met ESLint |
| `npm test` | Voer tests en gerenderde HTML-controles uit |
| `npm run db:generate` | Genereer Drizzle migraties |
| `npm run db:migrate-postgis` | Importeer/migreer PostGIS-data |

## Architectuur

```mermaid
flowchart LR
  Sources[Externe rail-, road-, NS- en geobronnen] --> Ingest[Validatie en normalisatie]
  Ingest --> Live[Live state en cache]
  Ingest --> Store[PostgreSQL + PostGIS]
  Live --> Gateway[REST + WebSocket]
  Store --> Gateway
  Gateway --> Web[React en MapLibre frontend]
```

- Frontend: React 19, TypeScript, Vite/Vinext en MapLibre GL
- Realtime: REST- en WebSocket gateway
- Opslag: PostgreSQL/PostGIS en optionele Redis live state
- Validatie: Zod en schema-afhankelijke decoders
- Deployment: Cloudflare Workers/Vinext of Vercel/Nitro

Meer informatie:

- [Architectuur](docs/architecture.md)
- [Realtime pipeline](docs/realtime-pipeline.md)
- [Databronnen](docs/data-sources.md)
- [Release-readiness](RELEASE_READINESS.md)

## Databronnen

Liveopweg combineert officiële en open bronnen waar beschikbaar:

- NS reisinformatie en reisadvies
- NDOV/GOVI realtime treinposities en ritdata
- ProRail/PDOK spoorinfrastructuur
- NDW wegmeldingen en verkeersdata
- OVapi busposities, dienstregelingen en busmeldingen
- Open-Meteo voor weersverwachtingen en PDOK voor plaatsnamen
- OpenStreetMap voor kaartattributie

Bronbeschikbaarheid, licenties en meetkwaliteit verschillen per product. Een live positie is daarom niet automatisch een exacte fysieke of wisselpositie. De interface behoudt waar mogelijk bronstatus, leeftijd en fouttoestand.

Zie [docs/data-sources.md](docs/data-sources.md) voor details en beperkingen.

## Kwaliteit en CI

Het project bevat unit-, regressie-, layout- en browsergerichte controles voor routing, reisadvies, favorieten, paneelnavigatie, kaartstatus, rendering en datavalidatie.

```sh
npm run typecheck
npm run lint
npx vitest run
npm run build
npm run build:vercel
node --test tests/rendered-html.test.mjs
```

De [CI-workflow](.github/workflows/ci.yml) voert deze controles uit plus `npm audit --omit=dev` en beide productiebuilds.

### Controle na publicatie

For a post-release smoke check, run the browser check during normal service:

```sh
playwright-cli -s=liveopweg-public open https://www.liveopweg.nl/
playwright-cli -s=liveopweg-public run-code --filename tests/public-smoke-browser.mjs
```

It checks the first mapped train, the Utrecht Centraal station board and NS
journey advice to Amsterdam Centraal. The check uses live data and reports
elapsed times for the three steps.

## Deployment

<details>
<summary><strong>Cloudflare</strong></summary>

```sh
npm run build
npm start
```

De lokale Cloudflare/Vite-instellingen staan in `vite.config.ts`. Wrangler en Miniflare bewaren lokale toolstate in `.wrangler`.

</details>

<details>
<summary><strong>Vercel</strong></summary>

```sh
npm run build:vercel
```

`vercel.json` gebruikt het Nitro/Vercel buildpad. Stel publieke variabelen en backendcredentials veilig in via het deploymentdashboard.

</details>

<details>
<summary><strong>Docker</strong></summary>

For a reviewed production build with sibling checkouts, use
`docker compose --env-file infra/docker/production.env -f infra/docker/compose.production.yml -f infra/docker/compose.clyvora-api.yml build`.
Create that untracked env file from the example using real deployment values
outside source control. The override builds migration/bootstrap/realtime from
ClyvoraAPI; web/proxy and existing volumes retain their original roles. Keep
both Compose files in all future commands. Original deployment definitions
are retained for history; their legacy realtime target contains wrappers and
must not be used alone after this migration. Do not bring this stack up until
the data-volume backup and provider/domain configuration review is complete.

Voorbeeldwaarden voor een productiebackend staan in `infra/docker/production.env.example`. Gebruik lange, unieke passwords en houd publieke hosts in de beveiligde deploymentconfiguratie.

</details>

## Configuratie

```dotenv
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_REALTIME_URL=ws://127.0.0.1:8081/v1/realtime
CORS_ALLOWED_ORIGIN=http://localhost:3000
```

Alleen servervariabelen mogen API-sleutels bevatten.

## Bijdragen

Bijdragen zijn welkom:

1. Maak een fork en een featurebranch.
2. Houd elke wijziging klein en gerelateerd aan één bug of feature.
3. Voeg gerichte tests toe voor nieuw gedrag.
4. Voer typecheck, lint en de relevante tests uit.
5. Dien een pull request in met reproduceerbare stappen en screenshots voor UI-wijzigingen.

Lees [RELEASE_READINESS.md](RELEASE_READINESS.md) voordat je productiegedrag of externe datatoegang aanpast.

## Bronvermelding

Kaart-, trein- en stationsmateriaal bevat bronvermelding in de interface. OpenStreetMap, Wikimedia-trainfotoattributie en stationscataloguslicenties worden afzonderlijk behandeld.

Controleer alle dataleveringsvoorwaarden voordat je Liveopweg-datasets of modellen hergebruikt.

---

<p align="center">
  <a href="https://www.liveopweg.nl">Liveopweg</a>
  ·
  <a href="https://github.com/Clyvora/liveopweg">GitHub</a>
  ·
  <a href="docs/architecture.md">Architectuur</a>
  ·
  <a href="docs/data-sources.md">Databronnen</a>
</p>
