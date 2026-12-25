# WeChat mini program

A native WeChat mini program with no npm dependencies. It covers the regional overview, competition-role demo, supply and demand records, demo sessions, bidding, result entry, price trends, multi-model experiments, single-mine single-grade session review, and manual risk review.

In offline mode it uses synthetic local samples. Once an API is configured, the competition workflow writes to isolated `contest_demo_*` tables and never touches the user-entered workspace.

---

## Import into WeChat DevTools

1. Import this directory (`apps/miniprogram/`) with WeChat DevTools.
2. The committed `project.config.json` uses `touristappid` as a local demo placeholder. Replace it with the team's own mini program AppID for real debugging.
3. The project automatically tries to reach the local Docker API at `http://127.0.0.1:8000/api/v1`, so overview, pricing, catalog and competition-demo actions read and write the local isolated demo database. The DevTools project config has the legal-domain check disabled for that local interface. **Real devices and production never use this address** — an approved HTTPS API domain has to be injected.

---

## Competition demo script

1. Start `docker compose up -d` at the project root, confirm the API is healthy, then open this project and press **Compile**. The simulator shows five tabs: overview, listings, trading, pricing and review.
2. On the overview, state that all data is offline synthetic samples and the map points are illustrative. Switch the **competition demo role** to show the different page permissions of seller, buyer and operator.
3. Demonstrable actions: publish a demo coal source, open a demo session from that source, submit a buyer quote, record the session result, and review one mine / one grade. Offline actions are stored in local storage on the current device only.
4. The **pricing** tab switches between Q4500 / Q5000 / Q5500 quote series, time ranges, manual freight and spot quotes; it also compares five forecasting methods across 1 / 3 / 7-day horizons and downside / normal / upside scenarios by MAE, RMSE and P90.
5. The overview map supports district filtering, point detail and expanding the transport-relation catalog. It is still an illustrative map — the points are not real mine coordinates.
6. To restore the samples, clear the mini program's local cache and compile again. In the demo, state that the offline quote and model series are synthetic experiments; once an API is configured, public market observations still have to carry source and licence status and must not be presented as real-time continuous quotes.

**Local verification record (2026-12-18):** the directory was imported into WeChat DevTools and compiled in guest-mode simulator showing the overview and listings pages. The AppID is still `touristappid`. Guest mode is for local demonstration and will not produce a QR preview code for judges — that requires the team's own AppID and a DevTools session signed in with developer access to that mini program. **Do not borrow another project's AppID.**

---

## Configuring the API

Set `extConfig.apiBaseUrl` in the DevTools project config (or inject it through a custom compile config) to an HTTPS address with a valid certificate that is registered as a request legal domain in the mini program console. The address must end with `/api/v1`, for example:

```js
{ "apiBaseUrl": "https://your-approved-domain.example/api/v1" }
```

The mini program calls these isolated competition-demo endpoints. Requests carry an `X-Demo-Actor` header, and the role is kept in local storage on the device:

- `GET /demo/listings`, `POST /demo/listings` — seller publishes supply; buyer browses available sources read-only
- `GET /demo/sessions`, `POST /demo/sessions` — seller opens a demo session from its own supply; buyer browses open sessions
- `POST /demo/sessions/{id}/quotes` — buyer submits a demo quote
- `PATCH /demo/sessions/{id}/result` — the listing seller records the demo result and its basis
- `GET /demo/reports?mine_id=...&spec_id=...&start_at=...&end_at=...` — seller-side review of one mine and one grade
- `GET /demo/risks`, `PATCH /demo/risks/{id}/review` — only the operator demo role can see risks and record a manual review
- The regional overview, map catalog and read-only pricing research use the existing `/overview`, `/map/points`, `/catalog/*`, `/transport/*` and `/pricing/*` query endpoints

Role selection is a local competition permission demo — **not** WeChat sign-in, real identity verification or production-grade authorisation; the request header can be forged by the client. **Do not expose this interface to the public internet.** Buyers cannot read seller reviews; operators cannot read listings, sessions or reviews, and cannot record results. The client contains no payment or real trade execution.

The listings page captures the mine, calorific grade and basic quality indicators. The price basis is currently fixed as pit price, tax-inclusive, freight-exclusive. With an HTTPS API configured, records are stored in isolated competition-demo SQLite tables; in offline mode they stay on the device. **Neither mode publishes anything to an external platform.**

---

## Product boundaries

- The map is an illustrative layout — not a precise geographic basemap, navigation or live transport layer.
- Map points, the safety classification catalog and transport relations are read from separate sources. The map only shows data whose point ID matches a built-in demo point and whose position source and `location_precision` are explicitly marked as simulated; official registry records never land on demo coordinates.
- The safety classification and transport-relation catalogs only display the source record, source and date when the corresponding endpoint returns `available: true`; otherwise the UI says the catalog source file is unavailable. The safety catalog is **not** a live list of mines or tradable inventory.
- Transport relations are shown as a catalog list. A source record is displayed only when the catalog itself provides one; offline samples are labelled synthetic relation samples. Without verified route geometry no line is drawn, and actual rail/road routes, volumes or in-transit traces are never inferred.
- Price, mine, session and report samples are synthetic demo data with a data timestamp and do not represent real market quotes.
- A report request is fixed to a single mine and a single coal grade; sessions are fetched by date range, and transaction averages are **not** merged when delivery, tax or freight bases differ.
