# Architektura: Srodowisko devcontainer

**Data**: 2026-04-11
**Status**: Approved

---

## Streszczenie

Srodowisko developerskie oparte na pojedynczym kontenerze devcontainer z Node.js 22.
Wewnatrz kontenera `npm run dev` (`@n8n/node-cli`) uruchamia instancje n8n dev/test
z automatycznie zaladowanym pluginem i hot reload. Polaczenie z istniejacym zewnetrznym
paperless-ngx przez HTTP — credentiale zarzadzane w UI n8n. Claude Code dostepny
via rozszerzenie VS Code z zamontowana konfiguracja hosta.

---

## Kontekst

### Stan obecny

Projekt greenfield — brak istniejacego kodu. Developer posiada dzialajace instancje
paperless-ngx i n8n produkcyjnego. Repozytorium zawiera jedynie `zalozenia.md` i
katalog `docs/` z dokumentacja researchowa.

### Problem / Potrzeba

Powtarzalne srodowisko do budowy, testowania i debugowania community node n8n dla
paperless-ngx. Musi obslugiwac TypeScript, ESLint z regulami n8n, hot reload
i dostep do Claude Code z pelnym zestawem pluginow/skilli.

### Ograniczenia

- **Techniczne**: Node.js v22+ (wymog n8n-nodes-starter v0.26.0), TypeScript z
  targetem `es2019`, modul `commonjs`
- **Wydajnosc**: Start kontenera <2 min, hot reload <5s
- **Bezpieczenstwo**: Sekrety (`ANTHROPIC_API_KEY`) nie commitowane do repo;
  credentiale paperless-ngx tylko w UI n8n
- **Infrastruktura**: Docker Desktop na hoscie; zewnetrzny paperless-ngx dostepny
  sieciowo z kontenera

---

## Architektura

### Diagram kontekstu systemu

```mermaid
C4Context
    title Kontekst systemu — Devcontainer

    Person(dev, "Developer", "Rozwija plugin n8n-paperless-ngx")

    System_Boundary(dc, "Devcontainer") {
        System(devenv, "Srodowisko dev", "Node.js 22, TypeScript, ESLint")
        System(n8ndev, "n8n dev/test", "Instancja n8n via npm run dev")
    }

    System_Ext(paperless, "paperless-ngx", "Istniejaca instancja produkcyjna/stagingowa")
    System_Ext(vscode, "VS Code", "IDE z Dev Containers extension")
    System_Ext(claude, "Claude Code", "Rozszerzenie VS Code + ~/.claude/")

    Rel(dev, vscode, "Edytuje kod")
    Rel(vscode, devenv, "Otwiera w kontenerze", "Dev Containers")
    Rel(devenv, n8ndev, "npm run dev", "tsc --watch + n8n")
    Rel(n8ndev, paperless, "REST API", "HTTP/HTTPS")
    Rel(dev, n8ndev, "Testuje workflow", "localhost:5678")
    Rel(claude, devenv, "Asystuje w kodowaniu", "~/.claude/ mount")
```

**Uzasadnienie**: Devcontainer to jedyna granica systemu. paperless-ngx jest
zewnetrzny — nie ma powodu go duplikowac skoro juz dziala. VS Code i Claude Code
sa narzediami hosta, ktore integruja sie z kontenerem.

### Diagram komponentow

```mermaid
C4Component
    title Komponenty — Devcontainer

    Container_Boundary(devcontainer, "Devcontainer") {
        Component(dockerfile, "Dockerfile", "Node.js 22 + build-essential + python3")
        Component(dcjson, "devcontainer.json", "Konfiguracja VS Code, porty, env, mount")
        Component(envfile, ".env.example", "Szablon zmiennych srodowiskowych")
    }

    Container_Boundary(tooling, "Tooling wewnatrz kontenera") {
        Component(nodecli, "@n8n/node-cli", "Build, lint, dev server, release")
        Component(tsc, "TypeScript Compiler", "tsc --watch, target es2019, commonjs")
        Component(eslint, "ESLint", "20 regul community node n8n")
        Component(n8ninstance, "n8n dev instance", "localhost:5678, auto-load pluginu")
    }

    Rel(dcjson, dockerfile, "build.dockerfile")
    Rel(nodecli, tsc, "Uruchamia")
    Rel(nodecli, eslint, "Uruchamia")
    Rel(nodecli, n8ninstance, "Uruchamia")
```

**Uzasadnienie**: Devcontainer zawiera 3 pliki konfiguracyjne. Wewnatrz kontenera
`@n8n/node-cli` orkiestruje caly tooling — brak potrzeby oddzielnych skryptow.

### Diagram przeplywu danych

```mermaid
flowchart LR
    subgraph Host
        SRC[Kod zrodlowy<br/>.ts pliki]
        CLAUDE[~/.claude/<br/>konfiguracja]
        APIKEY[ANTHROPIC_API_KEY]
    end

    subgraph Devcontainer
        TSC[tsc --watch]
        DIST[dist/<br/>skompilowany JS]
        N8N[n8n dev<br/>localhost:5678]
        TESTS[__tests__/<br/>testy]
    end

    subgraph Zewnetrzne
        PNGX[paperless-ngx<br/>API]
    end

    SRC -->|volume mount| TSC
    TSC -->|kompilacja| DIST
    DIST -->|auto-load| N8N
    N8N -->|HTTP REST| PNGX
    TESTS -->|HTTP REST| PNGX
    CLAUDE -->|bind mount ro| Devcontainer
    APIKEY -->|remoteEnv| Devcontainer
```

**Uzasadnienie**: Kod zrodlowy jest montowany z hosta (volume mount). `tsc --watch`
kompiluje do `dist/`, n8n dev laduje skompilowane pliki automatycznie. paperless-ngx
jest jedynym zewnetrznym punktem komunikacji HTTP.

### Diagram sekwencji — workflow developmentu

```mermaid
sequenceDiagram
    actor Dev as Developer
    participant VSCode as VS Code
    participant DC as Devcontainer
    participant TSC as tsc --watch
    participant N8N as n8n dev :5678
    participant PNGX as paperless-ngx

    Dev->>VSCode: Otwiera projekt
    VSCode->>DC: Reopen in Container
    DC->>DC: postCreateCommand: npm install

    Dev->>DC: npm run dev
    DC->>TSC: Uruchom kompilacje
    DC->>N8N: Uruchom instancje n8n
    TSC-->>N8N: Plugin zaladowany

    Dev->>N8N: Otwiera localhost:5678
    Dev->>N8N: Konfiguruje PaperlessNgx credential
    Note over N8N: URL + Token w UI n8n<br/>(zaszyfrowane w bazie n8n)
    Dev->>N8N: Tworzy testowy workflow
    N8N->>PNGX: GET /api/documents/
    PNGX-->>N8N: 200 JSON
    N8N-->>Dev: Wyniki w UI

    Dev->>VSCode: Edytuje .ts plik
    TSC->>TSC: Przebudowuje dist/
    Dev->>N8N: Wykonuje workflow ponownie
    Note over N8N: Nowa wersja pluginu zaladowana
```

**Uzasadnienie**: Caly cykl dev (edycja -> build -> test) odbywa sie wewnatrz
jednego kontenera. Jedyna interakcja zewnetrzna to HTTP do paperless-ngx.

### Diagram wdrozenia

```mermaid
C4Deployment
    title Wdrozenie — Devcontainer

    Deployment_Node(host, "Maszyna developera", "macOS / Linux / Windows") {
        Deployment_Node(docker, "Docker Desktop") {
            Deployment_Node(dc, "Devcontainer") {
                Container(node, "Node.js 22", "Build environment")
                Container(n8n, "n8n dev", "localhost:5678")
            }
        }
        Deployment_Node(vscode_host, "VS Code") {
            Container(dcext, "Dev Containers ext.", "Zarzadza kontenerem")
            Container(claudeext, "Claude Code ext.", "AI asystent")
        }
    }

    Deployment_Node(network, "Siec zewnetrzna") {
        Container(pngx, "paperless-ngx", "Istniejaca instancja")
    }

    Rel(dc, pngx, "HTTP/HTTPS", "REST API")
    Rel(dcext, dc, "Attach", "Dev Containers protocol")
```

**Uzasadnienie**: Wszystko lokalne na maszynie developera. Jedyny element
sieciowy to polaczenie z zewnetrznym paperless-ngx.

---

## Kluczowe decyzje projektowe

- [ADR-001: Lekki devcontainer bez lokalnych serwisow](adr-001-lean-devcontainer.md)

---

## Wymagania niefunkcjonalne

| NFR | Cel | Podejscie |
|-----|-----|-----------|
| Czas startu | <2 min (pierwszy), <30s (kolejne) | Pojedynczy kontener, Docker cache warstw |
| Hot reload | <5s od zapisu do gotowosci | `tsc --watch` wbudowany w `npm run dev` |
| Powtarzalnosc | Identyczne srodowisko na kazdej maszynie | Dockerfile z pinowanym obrazem bazowym |
| Bezpieczenstwo | Sekrety nie w repo | `remoteEnv` + `.env` w `.gitignore` |
| Ergonomia | Pelny tooling Claude Code | Mount `~/.claude/` read-only z hosta |

---

## Punkty integracji

| System / Serwis | Kierunek | Protokol | Uwagi |
|---|---|---|---|
| VS Code | Wejscie | Dev Containers protocol | Otwieranie, edycja, terminal |
| paperless-ngx | Wyjscie | HTTP/HTTPS REST | Credentiale w UI n8n, nie env vars |
| Claude Code | Wejscie | VS Code extension API | `~/.claude/` mount + `ANTHROPIC_API_KEY` |
| npm registry | Wyjscie | HTTPS | `npm install` przy tworzeniu kontenera |
| GitHub | Wyjscie | HTTPS (gh CLI) | Opcjonalne — feature ghcr.io/devcontainers/features/github-cli |

---

## Zakres implementacji

### Modele danych

Brak — devcontainer nie definiuje modeli danych. Konfiguracja to statyczne pliki.

### Kontrakty API

Brak — devcontainer nie eksponuje API.

### Komponenty do utworzenia

| Komponent | Lokalizacja | Odpowiedzialnosc | Zalezy od |
|---|---|---|---|
| Dockerfile | `.devcontainer/Dockerfile` | Obraz bazowy Node.js 22 + build-essential + python3 | — |
| devcontainer.json | `.devcontainer/devcontainer.json` | Konfiguracja VS Code, porty, rozszerzenia, env, mount | Dockerfile |
| .env.example | `.devcontainer/.env.example` | Szablon zmiennych srodowiskowych (do testow i REST Client) | — |
| .gitignore entry | `.gitignore` | Wykluczenie `.devcontainer/.env` z repo | — |

### Komponenty do modyfikacji

Brak — projekt greenfield.

### Graf zaleznosci

```mermaid
flowchart TD
    A[".devcontainer/Dockerfile"] --> B[".devcontainer/devcontainer.json"]
    C[".devcontainer/.env.example"] --> B
    D[".gitignore"] --> C
```

Kolejnosc budowania:
1. `.gitignore` (dodanie wpisu `.devcontainer/.env`)
2. `.devcontainer/Dockerfile`
3. `.devcontainer/.env.example`
4. `.devcontainer/devcontainer.json` (referencja do Dockerfile + env)

---

## Kryteria akceptacji

| # | Kryterium | Weryfikacja |
|---|---|---|
| 1 | `Reopen in Container` w VS Code uruchamia kontener bez bledow | Reczny test: VS Code -> Command Palette -> Reopen in Container |
| 2 | `npm install` wykonuje sie pomyslnie w `postCreateCommand` | Brak bledow w logach kontenera po uruchomieniu |
| 3 | `npm run dev` uruchamia n8n na `localhost:5678` z pluginem | Otwarcie `http://localhost:5678` w przegladarce, plugin widoczny w palecie node'ow |
| 4 | Edycja pliku `.ts` powoduje automatyczna przebudowe | Zmiana kodu -> zapisanie -> `tsc --watch` wyswietla kompilacje w terminalu |
| 5 | Rozszerzenia VS Code (ESLint, Prettier, TS) sa zainstalowane w kontenerze | VS Code Extensions panel wyswietla zainstalowane rozszerzenia |
| 6 | `ANTHROPIC_API_KEY` jest dostepny wewnatrz kontenera | `echo $ANTHROPIC_API_KEY` w terminalu kontenera zwraca wartosc |
| 7 | Claude Code ma dostep do konfiguracji hosta | Skille i pluginy z `~/.claude/` dostepne w kontenerze |
| 8 | `.devcontainer/.env` nie jest commitowany do repo | `git status` nie wyswietla pliku `.env` |

---

## Ryzyka i mitygacje

| Ryzyko | Prawdopodobienstwo | Wplyw | Mitygacja |
|---|---|---|---|
| Zewnetrzny paperless-ngx nieosiagalny z kontenera | Niskie | Wysoki | Test polaczenia w postCreateCommand; dokumentacja troubleshootingu |
| `build-essential`/`python3` niepotrzebne (brak natywnych addonow) | Srednie | Niski | Minimalne zuzycie miejsca (~50MB); mozna usunac jesli potwierdzone |
| Docker Desktop niedostepny na maszynie developera | Niskie | Wysoki | Podman jako alternatywa; fallback do lokalnego `npm run dev` bez kontenera |
| Aktualizacja obrazu bazowego lamie srodowisko | Niskie | Sredni | Pinowanie wersji tagu obrazu w Dockerfile |

---

## Rekomendacje technologiczne

| Obszar | Rekomendacja | Uzasadnienie |
|---|---|---|
| Obraz bazowy | `mcr.microsoft.com/devcontainers/typescript-node:22` | Oficjalny obraz Microsoft z Node.js 22, npm, git, standardowe narzedzia |
| Orkiestracja | Standalone Dockerfile (bez Docker Compose) | Jeden serwis wystarczy; Compose to zbedna zlozonosc |
| n8n dev/test | `npm run dev` z `@n8n/node-cli` | Oficjalne rekomendowane podejscie; obsluguje build + n8n + hot reload |
| Claude Code | Rozszerzenie VS Code + mount `~/.claude/` | Najprostsze; auto-forwarding rozszerzen przez Dev Containers |
| Sekrety | `remoteEnv` w devcontainer.json | Przekazuje sekrety hosta bez commitowania; natywna funkcja Dev Containers |

---

## Otwarte pytania

Brak — wszystkie pytania rozstrzygniete.
