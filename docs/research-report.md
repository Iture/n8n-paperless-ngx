# Raport z badania: plugin n8n-paperless-ngx

**Data**: 2026-04-11
**Status**: Finalny

---

## Streszczenie

Raport obejmuje badanie dwoch komponentow projektu n8n-paperless-ngx:
(1) srodowisko developerskie oparte na devcontainer, oraz (2) community node n8n
dla API zarzadzania dokumentami paperless-ngx.

Devcontainer to pojedynczy kontener z Node.js 22 i wbudowana instancja n8n dev/test
(`npm run dev`), laczacy sie z istniejacym zewnetrznym serwerem paperless-ngx.
Niska zlozonosc (~1-2 godziny). Node n8n to srednia-wysoka zlozonosc (~2-3 tygodnie),
implementujacy CRUD dokumentow, zarzadzanie tagami, upload/download plikow i polling
trigger — wszystko z uzyciem REST API v10 paperless-ngx z autoryzacja tokenem.

Brak konkurencyjnej integracji n8n dla paperless-ngx (37 989 gwiazdek GitHub).
Projekt jest wykonalny z aktualnym toolingiem community node n8n (`@n8n/node-cli`
v0.26.0, Node.js 22, TypeScript).

---

## Kontekst badania

### Tlo

Celem projektu jest stworzenie produkcyjnej jakosci community node n8n dla paperless-ngx,
rozwijanego w powtarzalnym srodowisku devcontainer z obsluga VS Code i Claude Code.

### Stan obecny

Projekt greenfield. Brak istniejacego kodu. Developer posiada dzialajace instancje
paperless-ngx i n8n. Uzytkownicy obecnie uzywaja generycznego node'a HTTP Request n8n
do integracji z paperless-ngx, co wymaga recznej konfiguracji per operacja.

### Definicja problemu

Uzytkownicy n8n potrzebuja natywnego node'a z wlasciwym UX (dropdowny, obsluga
danych binarnych, zarzadzanie credentialami) do automatyzacji workflow dokumentow
z paperless-ngx.

### Ograniczenia

- **Techniczne**: Node.js 22+, TypeScript, wyjscie CommonJS, brak zewnetrznych zaleznosci runtime
- **Harmonogram**: Nieokreslony
- **Zespol**: Solo developer z asystencja Claude Code

---

## Ustalenia

### Komponent 1: Srodowisko devcontainer

**Ocena: 9/10** — Prosta implementacja z uzyciem standardowego toolingu.

| Aspekt | Decyzja |
|---|---|
| Obraz bazowy | `mcr.microsoft.com/devcontainers/typescript-node:22` |
| Orkiestracja | Pojedynczy Dockerfile (bez Docker Compose) |
| n8n dev/test | `npm run dev` z `@n8n/node-cli` — dziala wewnatrz kontenera |
| Hot reload | Wbudowany w `npm run dev` (tsc --watch + n8n auto-reload) |
| paperless-ngx | Zewnetrzna instancja; credentiale zarzadzane w UI n8n |
| Claude Code | Rozszerzenie VS Code (auto-forwarded) + `ANTHROPIC_API_KEY` via `remoteEnv` |
| Porty | 5678 (n8n dev, wewnatrz kontenera) |

Kluczowy wniosek: `npm run dev` z `@n8n/node-cli` laczy wszystko — TypeScript
watcher, instancje n8n, auto-ladowanie pluginu. Brak oddzielnego kontenera n8n,
brak volume mount, brak `N8N_CUSTOM_EXTENSIONS`. Istniejaca instancja paperless-ngx
uzywana bezposrednio przez HTTP — brak potrzeby stawiania lokalnej kopii.

### Komponent 2: Community node n8n dla paperless-ngx

**Ocena: 8/10** — Wykonalny, dobrze wspierany przez API, ale async upload dodaje zlozonosci.

#### Decyzja architektoniczna: programatyczny zamiast deklaratywnego

Node musi uzywac stylu **programatycznego** (jawna metoda `execute()`) poniewaz:
1. Upload dokumentow wymaga multipart form data z plikiem binarnym
2. Upload jest asynchroniczny (zwraca Celery task UUID, wymaga pollingu)
3. Download zwraca dane binarne wymagajace konwersji `prepareBinaryData`
4. Zlezone filtrowanie (custom field query z kodowaniem JSON)

Styl deklaratywny bylby prostszy, ale nie obsluguje tych wymagan.

#### Struktura paczki node'a

```
n8n-nodes-paperless-ngx/
├── .devcontainer/
│   ├── devcontainer.json
│   ├── Dockerfile
│   └── .env.example
├── credentials/
│   └── PaperlessNgxApi.credentials.ts
├── nodes/
│   └── PaperlessNgx/
│       ├── PaperlessNgx.node.ts
│       ├── PaperlessNgxTrigger.node.ts
│       ├── PaperlessNgx.node.json
│       ├── paperless-ngx.svg
│       └── resources/
│           ├── document/
│           ├── tag/
│           ├── correspondent/
│           └── documentType/
├── __tests__/
├── package.json
├── tsconfig.json
├── eslint.config.mjs
└── docs/
```

#### Podsumowanie operacji

| Zasob | List | Get | Create | Update | Delete | Inne |
|---|---|---|---|---|---|---|
| Document | X | X | X | X | X | Upload, Upload and Wait, Download, Download Original, Thumbnail |
| Tag | X | X | X | X | X | — |
| Correspondent | X | X | X | X | X | — |
| Document Type | X | X | X | X | X | — |
| Task | — | Get Status | — | — | — | — |

#### Autoryzacja

```typescript
authenticate: IAuthenticateGeneric = {
  type: 'generic',
  properties: {
    headers: {
      Authorization: '=Token {{$credentials.apiToken}}',
      Accept: 'application/json; version=10',
    },
  },
};
```

Mapuje sie bezposrednio na format `Authorization: Token <hex-token>` paperless-ngx.
Endpoint testowy credentiali: `GET /api/documents/?page_size=1`.

#### Strategia triggera

Polling trigger z `getWorkflowStaticData`:
- Poll `GET /api/documents/?ordering=-added&added__gte={lastPollTime}&page_size=25`
- Przechowywanie timestamp ostatniego pollu w workflow static data
- Domyslny interwal: 60 sekund (konfigurowalny przez uzytkownika)
- Emitowanie tylko nowych dokumentow od ostatniego pollu
- Opcjonalne filtry: tag (`tags__id__all`), typ dokumentu (`document_type__id`),
  korespondent (`correspondent__id`) — dodawane do query string pollu

### Kluczowe wnioski

1. **API paperless-ngx jest dojrzale i dobrze udokumentowane**: 15 endpointow zasobow,
   schemat OpenAPI pod `/api/schema/`, wersjonowane API (v9/v10), wzorce Django REST
   Framework. Zrodlo: analiza repozytorium GitHub.

2. **Async upload to glowny czynnik zlozonosci**: `POST /api/documents/post_document/`
   zwraca HTTP 200 z task UUID natychmiast. Faktyczna konsumpcja odbywa sie w tle
   w zadaniu Celery. Node powinien oferowac opcje "Czekaj na zakonczenie" pollujaca
   `/api/tasks/?task_id={uuid}` az `status === 'SUCCESS'`.

3. **Tooling community node n8n jest skonsolidowany**: `@n8n/node-cli` v0.26.0 obsluguje
   build, lint, serwer dev i release. 20 regul ESLint wymusza best practices
   (continue-on-fail, paired-item, credential-test). Brak potrzeby zewnetrznych narzedzi budowania.

4. **Brak konkurencyjnej integracji**: Zero community nodes n8n istnieje dla paperless-ngx.
   Generyczny node HTTP Request jest jedynym aktualnym obejsciem.

---

## Rekomendacja

### Glowna rekomendacja

**Implementacja obu komponentow w dwoch fazach.**

**Faza 1: Devcontainer** (warunek wstepny, ~1-2 godziny)
- `.devcontainer/devcontainer.json` + `Dockerfile` (pojedynczy kontener, bez Compose)
- `npm run dev` dla instancji n8n dev/test z auto-ladowaniem pluginu
- `remoteEnv` dla `ANTHROPIC_API_KEY` (credentiale paperless zarzadzane w UI n8n)
- Claude Code via rozszerzenie VS Code + mount hosta `~/.claude/`
- Weryfikacja workflow hot reload: edycja kodu -> auto-przebudowa -> test w UI n8n

**Faza 2: Node n8n** (~2-3 tygodnie)
1. Credentials (`PaperlessNgxApi` z token auth + endpoint testowy)
2. Operacje na dokumentach (List, Get, Create, Update, Delete)
3. Upload dokumentow — dwie operacje:
   - "Upload" — nieblokujacy, zwraca task UUID
   - "Upload and Wait" — polluje `/api/tasks/` co 2s (max 60s), zwraca gotowy dokument
4. Get Task Status — oddzielna operacja do odpytywania statusu zadania
5. Download dokumentow (archived, original, thumbnail — wyjscie danych binarnych)
6. Operacje na tagach (CRUD)
7. Operacje na korespondentach i typach dokumentow (CRUD)
8. Polling trigger node (nowe dokumenty + opcjonalne filtry: tag, typ, korespondent)
9. Dynamiczne dropdowny (`listSearch` dla tagow, korespondentow, typow dokumentow)
10. Setup publishingu (GitHub Actions + npm provenance)

**Uzasadnienie**:
1. Wyrazne zapotrzebowanie — 37 989 gwiazdek dla paperless-ngx, brak integracji n8n
2. Dobrze udokumentowane API redukuje ryzyko implementacji
3. Standardowe wzorce n8n pokrywaja wiekszosc wymagan
4. Async upload to jedyne nietrywialne wyzwanie, mitygowane przez task polling

**Oczekiwane korzysci**:
- Pierwszy community node n8n dla paperless-ngx
- Umozliwia automatyzacje workflow dokumentow (klasyfikacja, routing, powiadomienia)
- Kwalifikuje sie do weryfikacji n8n Cloud (brak zewnetrznych deps, licencja MIT)

**Znane ograniczenia**:
- Async upload wymaga pollingu lub zwrocenia task UUID
- Duze uploady plikow moga wplywac na pamiec n8n (dane binarne trzymane in-memory)
- Polling trigger ma naturalne opoznienie (vs webhooki real-time)

### Alternatywa

**Jesli podejscie devcontainer nie jest mozliwe**: Uzyj bezposredniego rozwoju
lokalnego z `npm run dev` z `@n8n/node-cli` (uruchamia n8n lokalnie).

---

## Przekazanie do architekta

### Kompatybilnosc stosu

| Istniejaca technologia | Kompatybilna | Uwagi |
|---|---|---|
| Node.js 22 | Tak | Wymagany przez n8n-nodes-starter |
| TypeScript (target es2019) | Tak | Wyjscie CommonJS, tryb strict |
| n8n-workflow 2.16.0 | Tak | Peer dependency, dostarcza wszystkie interfejsy |
| @n8n/node-cli 0.26.0 | Tak | Tooling: build, lint, dev, release |
| paperless-ngx API v10 | Tak | Aktualny domyslny, kompatybilny wstecz z v9 |
| Docker (pojedynczy kontener) | Tak | Standalone Dockerfile, bez Compose |
| Zewnetrzny paperless-ngx | Tak | Credentiale zarzadzane w UI n8n, nie env vars |

### Bazowe metryki wydajnosci

| Metryka | Wartosc | Warunki | Zrodlo |
|---|---|---|---|
| Domyslna paginacja paperless-ngx | 25 elementow/strone | Domyslny `page_size` | `src/paperless/views.py:60` |
| Maks. paginacja paperless-ngx | 100 000 elementow/strone | Maks. `page_size` | `src/paperless/views.py:62` |
| Timeout webhookow | 5 sekund | Timeout klienta httpx | `src/documents/workflows/webhooks.py:111` |
| Powtorzenia webhookow | 3 (exponential backoff) | Przy HTTPStatusError | `src/documents/workflows/webhooks.py:72` |

### Kwestie bezpieczenstwa

- Tokeny API sa dlugozyciowe (hex strings); przechowywanie via system credentiali n8n
  z `typeOptions: { password: true }`
- Base URL jest konfigurowalny przez uzytkownika; walidacja przed uzyciem
- Endpoint tokenow jest rate-throttled (DRF throttle scope: `login`)
- Zawartosc plikow przechodzi przez system danych binarnych n8n — brak niestandardowej deserializacji
- Brak sekretow w commitowanych plikach; uzycie `.env` + `.gitignore`

### Wzorce integracji

- **Komunikacja**: REST/HTTP z odpowiedziami JSON, multipart form dla uploadow
- **Autoryzacja**: Token-based via auto-injection `IAuthenticateGeneric`
- **Format danych**: JSON dla metadanych, strumienie binarne dla dokumentow
- **Architektura**: Biblioteka osadzona (paczka npm ladowana przez proces hosta n8n)
- **Kluczowe API**: Patrz podsumowanie operacji powyzej

### Ryzyka

| Ryzyko | Prawdopodobienstwo | Wplyw | Mitygacja |
|---|---|---|---|
| Zamieszanie UX z async uploadu | Wysokie | Sredni | Opcja "Czekaj na zakonczenie" + czytelny status wyjsciowy |
| Presja pamieci przy duzych plikach | Niskie | Wysoki | Limity rozmiaru; rozwazyc streaming |
| Deprecjacja wersji API (usuniecie v9) | Niskie | Sredni | Przypiecie naglowka v10; monitorowanie changelogu |
| Breaking changes API node'ow n8n | Niskie | Sredni | Przypiecie zakresu peer dep `n8n-workflow` |
| Wymog npm provenance (maj 2026) | Pewne | Niski | Uzycie publish.yml ze startera z OIDC |

### Rozstrzygniete decyzje

- [x] **Upload**: Nieblokujacy (zwraca task UUID). Dwie operacje: "Upload" (szybki,
  zwraca UUID) + "Upload and Wait" (polluje `/api/tasks/` co 2s, max 60s, zwraca
  gotowy dokument lub blad timeout). Oddzielna operacja "Get Task Status" do recznego
  odpytywania statusu zadania.
- [x] **Custom Fields**: Tylko metadane na v1 — eksponowane jako pole opcjonalne
  przy Create/Update dokumentu. Brak oddzielnego CRUD. Rozwazyc w v2.
- [x] **Autoryzacja**: Tylko token auth na v1. Brak OAuth2/OIDC.
- [x] **Filtrowanie w trigger node**: Tak — filtrowanie po tagu, typie dokumentu,
  korespondecie. Parametry opcjonalne w konfiguracji triggera.
- [x] **Operacje bulk**: Nie — brak bulk_edit, bulk_download w v1.

---

## Dokumenty wspierajace

| Dokument | Lokalizacja | Cel |
|---|---|---|
| Research rozwoju node'a n8n | `docs/n8n-node-dev/research-n8n-node.md` | Wzorce community node n8n, tooling, publishing |
| Research API paperless-ngx | `docs/paperless-ngx-api/research-paperless-api.md` | Pelna referencja API, endpointy, auth, webhooki |
| Research devcontainer | `docs/devcontainer/research-devcontainer.md` | Konfiguracja Docker, VS Code, hot reload |
| Feature research devcontainer | `docs/devcontainer/feature-research-devcontainer.md` | Analiza implementacji devcontainer |
| Feature research node'a | `docs/n8n-node-dev/feature-research-paperless-node.md` | Analiza implementacji node'a n8n |
