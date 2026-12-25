# Ordos Coal Chain Strategy Platform — competition delivery package

This repository holds the deliverables for the **Ordos coal trading and intelligent decision platform** competition entry: a Docker-packaged full stack plus a WeChat mini program, and the mini program source kept under `apps/`.

---

## 📦 What is in this repository

| Path | Contents |
|---|---|
| `output/鄂尔多斯煤链智策平台_Docker全栈提交包.zip` | Docker full stack: startup guide, Web/API service, Docker Compose, research CSVs, blank environment-variable template |
| `output/鄂尔多斯煤链智策平台_微信小程序源码_可直接导入.zip` | Mini program source, directly importable into WeChat DevTools |
| `output/鄂尔多斯煤链智策平台_微信小程序源码提交包.zip` | Mini program source packaged for submission |
| `apps/miniprogram/` | The mini program source in the repository — pages for overview, listings, sessions, pricing and reports, plus request and demo-state utilities |

---

## 🚀 Running the Docker stack

```bash
unzip 鄂尔多斯煤链智策平台_Docker全栈提交包.zip
cd <extracted folder>
cp .env.example .env      # fill in your own values
docker compose up -d
```

The package ships a blank environment template on purpose: **no AMap (Gaode) key, no local `.env`, no WeChat DevTools private config and no production credentials are included in the repository.** You supply your own keys.

---

## 📱 Running the mini program

Import `apps/miniprogram/` (or the packaged zip) into [WeChat DevTools](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html).

The committed `project.config.json` uses the `touristappid` placeholder. **For a real preview or upload you must replace it with a mini program AppID that your team owns and has permission for.**

---

## 🏗 What the platform does

The product connects four capabilities into one workflow for coal sellers, buyers, platform operators and analysts:

1. **Supply and demand publication** — listings, inquiries, listings by auction and bidding.
2. **Price reference** — recorded per delivery basis (pit, rail siding, plant, port), with raw values and standardised values stored separately.
3. **Session review** — multi-session analysis per coal grade, with every figure traceable to a source record.
4. **Risk prompts** — rule-triggered evidence with a human review step; the platform informs decisions, it never executes a trade.

**Design principles carried through the build**

- Price location, coal quality, tax status, freight terms and settlement terms travel with every price record; identical coal names are never assumed comparable.
- Raw, canonical and persistent data zones are separated, so a standardised value never overwrites what the source said.
- Every report, price and risk event resolves to a source record, an immutable computation snapshot and the rule version that produced it.
- Field-level authorisation with an audit trail; hiding a field in the UI is not access control.
- Demo, pilot and production environments are isolated, and pilot runs read-only by default.

---

## 📄 Design documents

The underlying design work — the pricing data contract and field dictionary, the platform architecture and core data model (module boundaries, state machine, lineage, permissions and environment isolation), the model-validation and acceptance matrix, and the data-source admission and authorisation gates — is maintained in a separate working space because it contains client-side material.

**It is available on request** — ask for the *Ordos coal trading platform: data contract, architecture and model validation* pack.

---

## ⚠️ Scope and status

This is a **competition entry and prototype**. The demo data is synthetic, the Docker workbench binds to the loopback interface only, and there is no login, tenant isolation or role-based access control yet. No external trading API, price-index licence or historical transaction sample has been confirmed. Treat it as a design proposal and working prototype, not a production platform.

---

## 📄 License

See the competition submission notes in `output/GitHub提交说明.md` for what each package contains and what is deliberately excluded.
