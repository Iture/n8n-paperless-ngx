# Devcontainer do rozwoju community node n8n — Research

> Zbadano: 2026-04-11 (zaktualizowano)
> Uwaga: WebSearch/WebFetch niedostepne; ustalenia oparte na wiedzy treningowej.
> Zweryfikuj URL-e i numery wersji przed implementacja.
> Kontekst: Developer posiada dzialajace instancje paperless-ngx i n8n.

---

## Decyzja projektowa: lekki devcontainer

Devcontainer **nie** zawiera paperless-ngx, PostgreSQL ani Redis.
Developer posiada dzialajaca instancje paperless-ngx — devcontainer laczy sie
z nia zewnetrznie przez URL + token API (credentiale zarzadzane w UI n8n).

Devcontainer skupia sie na:
1. **Srodowisko budowania** — Node.js 22, TypeScript, ESLint, npm
2. **Instancja n8n dev/test** — via `npm run dev` z `@n8n/node-cli` (wbudowane)
3. **Claude Code** — CLI + rozszerzenie VS Code, z konfiguracją hosta

Eliminuje to 4 kontenery (paperless, postgres, redis, oddzielny n8n) i redukuje
konfiguracje do pojedynczego Dockerfile.

---

## 1. Obraz bazowy

n8n wymaga **Node.js v22+** (wg README n8n-nodes-starter). Rekomendowany obraz:

```dockerfile
mcr.microsoft.com/devcontainers/typescript-node:22
```

Obraz zawiera Node.js 22, npm, git oraz standardowe narzedzia developerskie.

---

## 2. Struktura devcontainer.json

### Opcja A: Standalone Dockerfile (rekomendowana — najprostsza)

```jsonc
{
  "name": "n8n-paperless-ngx",
  "build": {
    "dockerfile": "Dockerfile"
  },
  "workspaceFolder": "/workspaces/${localWorkspaceFolderBasename}",

  "features": {
    "ghcr.io/devcontainers/features/github-cli:1": {}
  },

  "customizations": {
    "vscode": {
      "extensions": [
        "dbaeumer.vscode-eslint",
        "esbenp.prettier-vscode",
        "ms-vscode.vscode-typescript-next",
        "humao.rest-client"
      ],
      "settings": {
        "editor.formatOnSave": true,
        "editor.defaultFormatter": "esbenp.prettier-vscode",
        "typescript.tsdk": "node_modules/typescript/lib"
      }
    }
  },

  "forwardPorts": [5678],
  "portsAttributes": {
    "5678": { "label": "n8n (dev)", "onAutoForward": "notify" }
  },

  "postCreateCommand": "npm install",

  "remoteEnv": {
    "ANTHROPIC_API_KEY": "${localEnv:ANTHROPIC_API_KEY}"
  },

  "remoteUser": "node"
}
```

### Opcja B: Docker Compose (tylko jesli pojawia sie dodatkowe serwisy)

Zarezerwowana na przyszlosc — np. dedykowana instancja test paperless-ngx
do testow integracyjnych mutujacych dane.

Kluczowe decyzje:
- **Tylko port 5678**: instancja n8n dev uruchamiana przez `npm run dev`.
  Brak portu paperless — jest zewnetrzny.
- **`remoteEnv`**: przekazuje zmienne srodowiskowe hosta (tylko `ANTHROPIC_API_KEY`).
- **Brak Docker Compose**: pojedynczy kontener wystarczy do budowania i testowania.

---

## 3. Instancja n8n dev/test

`@n8n/node-cli` dostarcza wbudowany serwer n8n dev:

```bash
npm run dev
```

Komenda:
1. Kompiluje TypeScript z `tsc --watch`
2. Uruchamia **lokalna instancje n8n** na `localhost:5678` wewnatrz kontenera
3. Automatycznie rejestruje node'y i credentiale pluginu
4. Obserwuje zmiany plikow — przebudowuje przy zapisie
5. n8n laduje przebudowane node'y przy kolejnym wykonaniu workflow

To **rekomendowane podejscie** z n8n-nodes-starter. Brak oddzielnego kontenera n8n,
brak volume mount, brak `N8N_CUSTOM_EXTENSIONS` — CLI obsluguje wszystko.

### Workflow testowania

1. `npm run dev` — uruchamia n8n na `localhost:5678` z pluginem zaladowanym
2. Otworz UI n8n w przegladarce (port forwarded z devcontainer)
3. Utworz testowy workflow uzywajac node'a PaperlessNgx
4. Skonfiguruj credentiale w UI n8n wskazujace na istniejaca instancje paperless-ngx
5. Wykonaj workflow — plugin komunikuje sie z zewnetrznym paperless-ngx przez HTTP
6. Edytuj kod pluginu — `tsc --watch` przebudowuje, zmiany widoczne przy kolejnym wykonaniu

### Persystencja danych

Instancja n8n dev przechowuje dane w `~/.n8n/` wewnatrz kontenera. Domyslnie sa
ulotne (tracone przy przebudowie kontenera). Aby zachowac testowe workflow miedzy
przebudowami:

```jsonc
// devcontainer.json
"mounts": [
  "source=n8n-dev-data,target=/home/node/.n8n,type=volume"
]
```

---

## 4. Rozszerzenia VS Code

| Rozszerzenie | ID | Zastosowanie |
|---|---|---|
| ESLint | `dbaeumer.vscode-eslint` | Reguly lint n8n community node |
| Prettier | `esbenp.prettier-vscode` | Formatowanie kodu |
| TypeScript | `ms-vscode.vscode-typescript-next` | Najnowsze funkcje TS |
| REST Client | `humao.rest-client` | Szybkie testowanie API paperless-ngx |

---

## 5. Integracja Claude Code

Dwie sciezki (obie dzialaja):

**A. Rozszerzenie VS Code (najprostsze)**:
Dev Containers przekazuje rozszerzenia VS Code do kontenera.
Zainstaluj rozszerzenie Claude Code na hoscie — bedzie dostepne w kontenerze automatycznie.

**B. CLI w kontenerze**:

```dockerfile
# .devcontainer/Dockerfile
FROM mcr.microsoft.com/devcontainers/typescript-node:22

RUN npm install -g @anthropic-ai/claude-code
```

Kluczowe kwestie:
- `ANTHROPIC_API_KEY` przekazywany via `remoteEnv` w devcontainer.json
- Globalna konfiguracja Claude Code (`~/.claude/`) — zamontuj z hosta jesli
  potrzebne sa serwery MCP, skille i pluginy:

```jsonc
// devcontainer.json
"mounts": [
  "source=${localEnv:HOME}/.claude,target=/home/node/.claude,type=bind,readonly"
]
```

---

## 6. Polaczenie z istniejacym paperless-ngx

Plugin laczy sie z zewnetrzna instancja paperless-ngx przez HTTP. Docker networking
nie jest potrzebny — devcontainer ma dostep do sieci.

### Zarzadzanie credentialami — dwa oddzielne zagadnienia

**A. Credentiale pluginu (UI n8n)** — metoda glowna, tak uzytkownicy beda uzywac node'a:
- URL i token API wprowadzane w formularzu credentiali n8n (PaperlessNgx API credential)
- n8n przechowuje je zaszyfrowane w wewnetrznej bazie danych
- `IAuthenticateGeneric` wstrzykuje naglowek `Authorization: Token <token>` automatycznie
- Podczas developmentu: konfiguracja credentiali w UI n8n dev na `localhost:5678`

**B. Zmienne srodowiskowe** — tylko do narzedzi developerskich poza n8n:
- Testy integracyjne (`__tests__/`) — kod testowy czyta `process.env.PAPERLESS_URL`
- Pliki REST Client `.http` — `{{$dotenv PAPERLESS_URL}}` do eksploracji API
- **Nie** sa uzywane przez sam plugin

### .env.example (commitowany)

```bash
# .devcontainer/.env.example
# Skopiuj do .env i uzupelnij wartosci

# Tylko do testow integracyjnych i plikow REST Client.
# Credentiale pluginu sa zarzadzane przez UI n8n.
PAPERLESS_URL=http://localhost:8000
PAPERLESS_API_TOKEN=
ANTHROPIC_API_KEY=
```

---

## 7. Port Forwarding

| Port | Serwis | Zastosowanie |
|---|---|---|
| 5678 | n8n (dev, wewnatrz kontenera) | Edytor workflow i wykonywanie |

Tylko jeden port. paperless-ngx jest zewnetrzny (dostep przez URL, nie port forwarding).

---

## 8. Dockerfile

```dockerfile
FROM mcr.microsoft.com/devcontainers/typescript-node:22

# n8n dev server potrzebuje tych pakietow do poprawnego dzialania
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    python3 \
    && rm -rf /var/lib/apt/lists/*

# Claude Code CLI (opcjonalnie — rozszerzenie VS Code jako alternatywa)
# RUN npm install -g @anthropic-ai/claude-code
```

Minimalny — Node.js 22 base + narzedzia budowania dla natywnych modulow npm.
`build-essential` i `python3` moga byc wymagane przez niektorych zaleznosci n8n
uzywajacych natywnych addonow (node-gyp).

---

## Zrodla

1. [VS Code Dev Containers docs](https://containers.dev/) — specyfikacja devcontainer.json
2. [n8n-nodes-starter](https://github.com/n8n-io/n8n-nodes-starter) — workflow `npm run dev`
3. [n8n Docker docs](https://docs.n8n.io/hosting/installation/docker/) — referencja zmiennych srodowiskowych
4. [Microsoft devcontainer features](https://github.com/devcontainers/features) — dostepne features

> **Uwaga**: URL-e z wiedzy treningowej — zweryfikuj przed implementacja.
