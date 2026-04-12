# Feature Research: Srodowisko devcontainer do rozwoju pluginu n8n

**Data**: 2026-04-11
**Status**: Finalny

## Opis funkcjonalnosci

Srodowisko developerskie oparte na devcontainer do budowy community node n8n
dla paperless-ngx. Pojedynczy kontener z Node.js 22, narzediami TypeScript
i wbudowana instancja n8n dev/test via `npm run dev`. Laczy sie z istniejacym
zewnetrznym serwerem paperless-ngx do testowania.

## Wartosc dla uzytkownika

- **User Story**: Jako developer chce miec powtarzalne, skonteneryzowane srodowisko
  developerskie, abym mogl rozwijac i testowac plugin n8n-paperless-ngx bez
  recznej konfiguracji.
- **Oczekiwany wplyw**: Od zera do kodowania w <5 minut; spojne srodowisko na roznych maszynach.
- **Zapotrzebowanie**: Standardowa praktyka dla rozwoju community node n8n.

## Analiza techniczna

### Podejscie implementacyjne

Pojedynczy devcontainer (bez Docker Compose) z:
1. **Kontener dev** — Node.js 22, TypeScript, ESLint, Claude Code
2. **Instancja n8n dev/test** — uruchamiana przez `npm run dev` (`@n8n/node-cli`)
   wewnatrz kontenera na `localhost:5678`. Automatycznie laduje plugin, obserwuje
   zmiany, przebudowuje przy zapisie.
3. **Zewnetrzny paperless-ngx** — istniejaca instancja produkcyjna/stagingowa,
   credentiale zarzadzane przez UI n8n (formularz credentiali)

Brak kontenerow paperless-ngx, PostgreSQL ani Redis.

### Punkty integracji

| System | Metoda integracji |
|---|---|
| VS Code | `.devcontainer/devcontainer.json` + Dockerfile |
| n8n dev/test | `npm run dev` (wbudowane w `@n8n/node-cli`) — dziala wewnatrz kontenera |
| paperless-ngx | Zewnetrzne API HTTP; credentiale zarzadzane w UI n8n (nie env vars) |
| Claude Code | Rozszerzenie VS Code (auto-forwarded) + `ANTHROPIC_API_KEY` via `remoteEnv` |
| Konfiguracja Claude hosta | `~/.claude/` zamontowane read-only dla serwerow MCP, skilli, pluginow |

### Zaleznosci

- **Nowe**: `.devcontainer/devcontainer.json`, `.devcontainer/Dockerfile`,
  `.devcontainer/.env.example`
- **Modyfikowane**: Brak (projekt greenfield)

### Ocena zlozonosci

- **Zlozonosc**: Niska
- **Szacowany naklad**: 1-2 godziny
- **Poziom ryzyka**: Niski

## Analiza porownawcza

| Podejscie | Zalety | Wady |
|---|---|---|
| Devcontainer + `npm run dev` | Najprostsze, jeden kontener, wbudowany hot reload | Wymaga Docker |
| Docker Compose (dev + n8n + paperless) | Pelny izolowany stack | Przesada — paperless juz istnieje, 5 kontenerow |
| Lokalna instalacja npm | Bez Docker | Reczne zarzadzanie wersja Node.js, niespojnosc |
| GitHub Codespaces | Chmurowe | Opoznienia sieciowe do zewnetrznego paperless-ngx |

## Przekazanie do architekta

### Dotyczace istniejace komponenty

| Komponent | Lokalizacja | Wplyw |
|---|---|---|
| Brak | N/A | Projekt greenfield — wszystkie pliki nowe |

### Wymagania danych

| Encja danych | Zrodlo | Operacje | Uwagi |
|---|---|---|---|
| Konfiguracja srodowiska dev | `.devcontainer/` | Odczyt przez VS Code | Statyczne pliki konfiguracyjne |
| Dane n8n dev | Docker volume `n8n-dev-data` | Persystencja testowych workflow | Opcjonalne, domyslnie ulotne |

### Sugerowane wzorce architektoniczne

- **Pojedynczy kontener devcontainer**: `npm run dev` uruchamia jednoczesnie build
  watcher i instancje testowa n8n w jednym procesie — brak potrzeby orkiestracji
- **Przekazywanie zmiennych srodowiskowych**: `remoteEnv` w devcontainer.json
  przekazuje sekrety hosta bez commitowania ich
- **Montowanie konfiguracji hosta**: `~/.claude/` zamontowane read-only daje
  Claude Code pelny dostep do serwerow MCP i skilli bez duplikacji

### Odkryte ograniczenia

- Node.js v22+ wymagany (wg n8n-nodes-starter v0.26.0)
- n8n uzywa modulow CommonJS (`target: es2019`, `module: commonjs`)
- Docker Desktop lub kompatybilne srodowisko uruchomieniowe wymagane na hoscie
- `npm run dev` zajmuje terminal — uzyj split terminal w VS Code do innych zadan
- Zewnetrzny paperless-ngx musi byc dostepny sieciowo z kontenera

---

## Rekomendacja

**Rekomendacja**: Implementowac
**Uzasadnienie**: Minimalna zlozonosc — pojedynczy Dockerfile, bez Compose, bez
dodatkowych serwisow. `npm run dev` z `@n8n/node-cli` zapewnia wszystko: build
watcher, instancje testowa n8n, auto-ladowanie pluginu. Istniejacy paperless-ngx
uzywany as-is przez HTTP, credentiale w UI n8n.
**Priorytet**: Wysoki — warunek wstepny do rozwoju pluginu
