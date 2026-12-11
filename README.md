<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/liveopweg-dark.svg">
    <img alt="Liveopweg" src="public/brand/liveopweg.svg" width="300">
  </picture>
</p>

<p align="center">
  <strong>Live treinlocaties, stations, reisinformatie en spoormeldingen voor Nederland.</strong>
</p>

<p align="center">
  <a href="https://www.liveopweg.nl">Website</a>
  ·
  <a href="docs/architecture.md">Architectuur</a>
  ·
  <a href="docs/data-sources.md">Databronnen</a>
  ·
  <a href="https://github.com/ue8o/liveopweg/issues">Issues</a>
</p>

<p align="center">
  <a href=".github/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/ue8o/liveopweg/ci.yml?branch=main&style=flat-square&label=CI&labelColor=4b5563&color=94a3b8" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Node.js-22-4b5563?style=flat-square&logo=nodedotjs&logoColor=white&labelColor=4b5563" alt="Node.js 22">
  <img src="https://img.shields.io/badge/React-19-4b5563?style=flat-square&logo=react&logoColor=white&labelColor=4b5563" alt="React 19">
  <img src="https://img.shields.io/badge/MapLibre-GL-4b5563?style=flat-square&logo=maplibre&logoColor=white&labelColor=4b5563" alt="MapLibre GL">
  <img src="https://img.shields.io/badge/Cloudflare-Workers-4b5563?style=flat-square&logo=cloudflare&logoColor=white&labelColor=4b5563" alt="Cloudflare Workers">
</p>

## Wat Liveopweg biedt

Liveopweg brengt live treinposities, ritinformatie, stations, favorieten, reisadvies en spoormeldingen samen in één overzichtelijke kaartervaring voor desktop en mobiel.

- Live treinlocaties en treinvolging
- Zoekbare stations en vertrekinformatie
- Reisadvies met overstappen en perroninformatie
- Storingen en werkzaamheden op kaart en in lijst
- Materieel, samenstellingen en actuele snelheidsmetingen
- Lokaal opgeslagen favoriete stations
- Nederlands en Engels
- Toetsenbordnavigatie en mobiel paneelgedrag

Liveopweg gebruikt geen account. Locaties en routevoorkeuren worden pas gebruikt voor de gekozen clientactie.

## Snel starten

### Vereisten

- Node.js 22
- npm
- Een lokale of externe Liveopweg realtime backend

### Frontend

```sh
git clone https://github.com/ue8o/liveopweg.git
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

Start de frontend en realtime service samen met:

```sh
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
  <a href="https://github.com/ue8o/liveopweg">GitHub</a>
  ·
  <a href="docs/architecture.md">Architectuur</a>
  ·
  <a href="docs/data-sources.md">Databronnen</a>
</p>
