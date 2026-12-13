# Ballas AI Orchestrator — v0.1.0

A local-first, dependency-free experimental multi-model workspace. Maintained by Ballaskmb. **Early prototype; not production-ready or a public service.** No paid calls in demo mode.

## Quick start (Windows / Linux / macOS)

Install Node.js 22 or newer. From a terminal in this repository:

```sh
npm test
npm start
```

Open http://127.0.0.1:8787 in a browser. No npm install is required. Demo output is explicitly simulated, not AI. Choose a provider and enter an exact API model ID for live calls.

For live providers, copy .env.example to .env and set your own API keys. Windows PowerShell: `Copy-Item .env.example .env`. Restart the server. Never paste secrets into GitHub or browser code. ChatGPT/Gemini/Claude consumer subscriptions do not necessarily include API usage.

## Features
- OpenAI and DeepSeek chat-completions, Gemini generateContent and Anthropic Messages adapters; configurable model IDs.
- Chat, parallel Arena, four-role multi-agent pipeline, analytical research mode (no web retrieval), basic rule-based automatic mode selection.
- Hungarian responsive interface, browser speech input where supported, text/image/PDF attachments (provider dependent, max 3 MB).
- Local JSON history (latest 100 runs), optional context from last three chat exchanges, result export.
- Provider token counts and optional user-entered price estimates; unknown usage is not invented. Estimates exclude special pricing, caching, reasoning and other charges where not reflected in returned usage.
- Opt-in interval scheduler: 60–10,080 minutes, maximum ten jobs. No push notifications; results appear in local history. Runs only while the server is running. Paid schedules require explicit consent; can incur repeated charges. Stop jobs in the UI.
- Node built-in test runner, no third-party runtime dependencies.

## Security / privacy
Loopback only, strict host/origin checks, JSON requests, CSP, fixed outbound provider endpoints, bounded prompt and attachment size, server-side environment keys. Data is saved locally in data/state.json; it is **not encrypted**. Do not send sensitive, official, personal or regulated data. Live prompts and attachments go to the selected external providers; review their policies. Browser speech may use an external recognition service. Do not expose this service publicly: it has no multi-user authentication, TLS or hardened sandbox. Text output is rendered as plain text rather than unsanitized HTML.

This is not a full security audit. Provider compatibility and live usage require real credentials and model availability. Research mode is a reasoning workflow, not an internet research engine. Auto mode uses simple prompt length/target count, not learned routing. Arena presents independent results without automated ranking. Multi-agent calls may increase cost by up to four calls per run; each adapter requests a 4096-token output limit.

## Roadmap
- Live provider compatibility checks, streamed output, richer benchmarks and human scoring.
- Authentication for any remote deployment; encrypted storage; spend ceilings, stronger job controls and notifications.
- Model discovery, richer routing, web research with verified citations, additional multimodal formats.
- Accessibility and browser tests, community feedback and publication review.

## Magyar útmutató
Telepítsd a Node.js 22 vagy újabb verzióját, nyisd meg a projekt mappáját, majd futtasd: `npm test`, `npm start`. Nyisd meg a http://127.0.0.1:8787 címet. A demo módban nincs szükség kulcsra. Éles használathoz másold a .env.example fájlt .env néven, töltsd ki a szükséges saját kulcsokat, és indítsd újra a szervert. Az API-k használata fizetős lehet. Az ütemezés csak futó számítógép és szerver mellett működik. A projekt korai fejlesztési változat; az éles használat további ellenőrzést igényel.

Licensing: the code in this directory is distributed under the [MIT License](LICENSE), as approved by the repository owner. Third-party services and models have their own terms. See [SECURITY.md](SECURITY.md) for security boundaries and [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidance.
