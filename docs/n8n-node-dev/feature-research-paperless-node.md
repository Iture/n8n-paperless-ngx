# Feature Research: Community node n8n dla paperless-ngx

**Data**: 2026-04-11
**Status**: Finalny

## Opis funkcjonalnosci

Community node n8n (`n8n-nodes-paperless-ngx`) umozliwiajacy automatyzacje
workflow z systemem zarzadzania dokumentami paperless-ngx. Obsluguje CRUD
dokumentow, zarzadzanie tagami, upload/download plikow, triggery pollingu
oraz autoryzacje tokenem API.

## Wartosc dla uzytkownika

- **User Story**: Jako uzytkownik n8n chce automatyzowac workflow dokumentow
  z paperless-ngx, abym mogl przetwarzac, tagowac i routowac dokumenty bez
  recznej interwencji.
- **Oczekiwany wplyw**: Eliminuje reczne zadania zarzadzania dokumentami; umozliwia
  automatyczna klasyfikacje, powiadomienia i routing dokumentow miedzy systemami.
- **Zapotrzebowanie**: paperless-ngx ma 37 989 gwiazdek na GitHub; brak oficjalnej
  integracji z n8n. Wiele prosb spolecznosci na forach n8n.

## Analiza techniczna

### Podejscie implementacyjne

**Styl programatyczny** (nie deklaratywny) — wybrany poniewaz:
- Upload dokumentow wymaga multipart form data z obsluga pliku binarnego
- Asynchroniczny flow uploadu (zwraca task UUID, wymaga pollingu dla zakonczenia)
- Download zwraca dane binarne wymagajace konwersji `prepareBinaryData`
- Filtr custom field query uzywa zlozonego kodowania JSON
- Trigger node webhook wymaga oddzielnej implementacji `webhook()`

#### Komponenty node'a

| Komponent | Plik | Typ |
|---|---|---|
| Credentials | `PaperlessNgxApi.credentials.ts` | `ICredentialType` z Token auth |
| Glowny node | `PaperlessNgx.node.ts` | `INodeType` z `execute()` |
| Trigger node | `PaperlessNgxTrigger.node.ts` | `INodeType` z `trigger()` (polling) |

#### Macierz operacji

| Zasob | Operacje | Endpointy API |
|---|---|---|
| Document | List, Get, Create, Update, Delete | `/api/documents/`, `/api/documents/{id}/` |
| Document | Upload (zwraca task UUID) | `POST /api/documents/post_document/` |
| Document | Upload and Wait (polluje do zakonczenia) | `POST /api/documents/post_document/` + `GET /api/tasks/` |
| Document | Download, Download Original, Thumbnail | `/api/documents/{id}/download/`, `?original=true`, `/api/documents/{id}/thumb/` |
| Tag | List, Get, Create, Update, Delete | `/api/tags/`, `/api/tags/{id}/` |
| Correspondent | List, Get, Create, Update, Delete | `/api/correspondents/`, `/api/correspondents/{id}/` |
| Document Type | List, Get, Create, Update, Delete | `/api/document_types/`, `/api/document_types/{id}/` |
| Task | Get Status | `/api/tasks/?task_id={uuid}` |

Uwaga: Custom Fields eksponowane jako metadane przy Document Create/Update (pole
opcjonalne), nie jako oddzielny zasob z CRUD. Operacje bulk wykluczone z v1.

#### Strategia trigger node'a

paperless-ngx obsluguje natywne webhooki przez system Workflow, ale ich
konfiguracja wymaga dostepu po stronie serwera. Dla trigger node'a n8n
**polling** jest praktycznym podejsciem:

- Poll `GET /api/documents/?ordering=-added&page_size=25` w interwalach
- Sledzenie ostatniego `added` timestamp via `this.getWorkflowStaticData('node')`
- Emitowanie nowych dokumentow od ostatniego pollu
- Domyslny interwal pollingu: 60 sekund (konfigurowalny)
- Opcjonalne filtry: tag (`tags__id__all`), typ dokumentu (`document_type__id`),
  korespondent (`correspondent__id`)

Alternatywa: udokumentowac natywny setup webhookow dla zaawansowanych uzytkownikow,
ktorzy chca skonfigurowac akcje Workflow paperless-ngx wskazujaca na node webhook n8n.

### Punkty integracji

| System | Metoda | Szczegoly |
|---|---|---|
| paperless-ngx API | REST/HTTP | Token auth, odpowiedzi JSON, multipart uploads |
| n8n credentials | `IAuthenticateGeneric` | Auto-inject `Authorization: Token <token>` |
| n8n binary data | `prepareBinaryData` / `getBinaryDataBuffer` | Download/upload PDF |
| n8n resource locator | metody `listSearch` | Dynamiczne dropdowny dla tagow, korespondentow, typow dokumentow |

### Zaleznosci

- **Nowe**: Wszystkie pliki node'a (credentials, glowny node, trigger node, codex JSON, ikony)
- **Peer**: `n8n-workflow` (dostarczane przez hosta n8n)
- **Dev**: `@n8n/node-cli`, `typescript`, `jest-mock-extended`
- **Zewnetrzne zaleznosci runtime**: Brak (wymagane do kwalifikacji n8n Cloud)

### Ocena zlozonosci

- **Zlozonosc**: Srednia-Wysoka
- **Szacowany naklad**: 2-3 tygodnie
- **Poziom ryzyka**: Sredni

Czynniki zlozonosci:
- Obsluga danych binarnych (multipart upload, arraybuffer download)
- Asynchroniczna konsumpcja dokumentow (upload zwraca task UUID, wymaga pollingu)
- Rozbudowane parametry filtrowania na liscie dokumentow
- Per-item error handling wymagany przez reguly lint n8n
- Testowanie z mockowanym kontekstem `IExecuteFunctions`

## Analiza konkurencji

| Rozwiazanie | Typ | Pokrycie | Utrzymywane |
|---|---|---|---|
| Brak istniejacego community node n8n | — | — | — |
| Natywne webhooki paperless-ngx | Server-side | Tylko outbound, brak integracji n8n | Tak (wbudowane) |
| n8n HTTP Request node (generyczny) | Reczna konfiguracja | Dowolny endpoint, brak UX | N/A |
| Integracja Home Assistant | Inna platforma | Pelna, ale tylko ekosystem HA | Spolecznosc |

Brak bezposredniej konkurencji w ekosystemie n8n. Uzytkownicy obecnie uzywaja
generycznego node'a HTTP Request, ktory wymaga recznej konfiguracji dla kazdej operacji.

## Przekazanie do architekta

### Dotyczace istniejace komponenty

| Komponent | Lokalizacja | Wplyw |
|---|---|---|
| Brak | N/A | Projekt greenfield — nowa paczka npm |

### Wymagania danych

| Encja danych | Zrodlo | Operacje | Uwagi |
|---|---|---|---|
| Document | paperless-ngx API | CRUD + binary download/upload | Async upload via kolejka zadan |
| Tag | paperless-ngx API | CRUD | Hierarchiczne (parent/children, maks. glebokosc 5) |
| Correspondent | paperless-ngx API | CRUD | Unikalnosc w zakresie wlasciciela |
| Document Type | paperless-ngx API | CRUD | Unikalnosc w zakresie wlasciciela |
| Task | paperless-ngx API | Read (poll) | Status zadania Celery dla async uploads |

### Sugerowane wzorce architektoniczne

- **Programatyczny node ze wzorcem resource/operation**: Standardowy wzorzec n8n —
  dropdown "Resource" najwyzszego poziomu (Document, Tag, itd.) z dropdownem
  "Operation" per-resource (List, Get, Create, Update, Delete)
- **Polling trigger ze static data**: Przechowywanie last-seen timestamp w workflow
  static data aby uniknac duplikatow emisji
- **Passthrough danych binarnych**: Download zwraca `IBinaryData` na wyjsciu; Upload
  czyta `IBinaryData` z wejscia — umozliwia laczenie z innymi node'ami (np. zalaczniki email)
- **Dynamiczny resource locator**: Metody `listSearch` dla tagow, korespondentow,
  typow dokumentow — poprawia UX z przeszukiwalnymi dropdownami zamiast surowych ID

### Kluczowa powierzchnia API

| API / Interfejs | Cel | Uwagi |
|---|---|---|
| `POST /api/documents/post_document/` | Upload dokumentu | Multipart, zwraca task UUID, async |
| `GET /api/documents/{id}/download/` | Download dokumentu | Binary, `?original=true` dla oryginalu |
| `GET /api/tasks/?task_id={uuid}` | Poll statusu uploadu | Sprawdz `status`, `related_document` |
| `GET /api/documents/?ordering=-added` | Poll triggera | Filtr po `added__gte` dla nowych dokumentow |
| `Authorization: Token <token>` | Naglowek auth | Via auto-injection `IAuthenticateGeneric` |

### Odkryte ograniczenia

- Upload zwraca HTTP 200 natychmiast; faktyczna konsumpcja jest async (zadanie Celery).
  Node musi pollowac `/api/tasks/` dla zakonczenia lub zwrocic task UUID.
- API v10 jest aktualnym domyslnym; wysylaj naglowek `Accept: application/json; version=10`.
- Maks. `page_size` to 100 000 — ale praktyczna paginacja powinna uzywac rozsadnych rozmiarow (25-100).
- Maks. glebokosc zagniezdzen tagow to 5.
- Brak zewnetrznych zaleznosci npm runtime dozwolonych dla weryfikacji n8n Cloud.
- Dostarczanie webhookow z paperless-ngx ma 5s timeout i 3 powtorzenia — nieklonfigurowalne per-webhook.

### Kwestie bezpieczenstwa

- Tokeny API sa dlugozyciowe; credential musi uzywac `typeOptions: { password: true }`.
- Base URL jest konfigurowalny przez uzytkownika — waliduj czy jest poprawnym URL przed requestami.
- Endpoint tokenow (`/api/token/`) jest rate-throttled.
- Upload plikow: n8n obsluguje dane binarne w pamieci; duze pliki moga wplywac na pamiec.

### Ryzyka

| Ryzyko | Prawdopodobienstwo | Wplyw | Mitygacja |
|---|---|---|---|
| Async upload komplikuje UX | Wysokie | Sredni | Dodac opcje "Czekaj na zakonczenie" pollujaca endpoint zadan |
| Duze uploady plikow powoduja problemy z pamiecia | Niskie | Wysoki | Udokumentowac maks. rozmiar pliku; rozwazyc streaming |
| Zmiany wersji API lamia node | Niskie | Sredni | Przypiecie naglowka `Accept: version=10`; monitorowanie releasow paperless-ngx |
| Brak oficjalnego test harness dla community nodes | Srednie | Niski | Uzycie wzorca jest + mock z monorepo n8n |

### Rozstrzygniete decyzje

- [x] **Autoryzacja**: Tylko token auth na v1. Brak OAuth2/OIDC.
- [x] **Upload**: Dwie operacje — "Upload" (nieblokujacy, zwraca task UUID) +
  "Upload and Wait" (polluje co 2s, max 60s, zwraca gotowy dokument).
  Oddzielna operacja "Get Task Status" do recznego odpytywania.
- [x] **Custom Fields**: Tylko metadane przy Document Create/Update. Brak oddzielnego CRUD na v1.
- [x] **Trigger**: Oba tryby — webhook (instant, wymaga konfiguracji Workflow
  w paperless-ngx) + polling (fallback, zero-config). Dwa oddzielne trigger node'y.
- [x] **Filtrowanie triggera**: Tak — opcjonalne filtry po tagu, typie dokumentu, korespondecie.
- [x] **Operacje bulk**: Nie — wykluczone z v1.

---

## Rekomendacja

**Rekomendacja**: Implementowac
**Uzasadnienie**: Brak konkurencyjnej integracji n8n dla paperless-ngx (37 989 gwiazdek).
API paperless-ngx jest dobrze udokumentowane (schemat OpenAPI dostepny pod `/api/schema/`),
oparte na REST i pokrywa wszystkie wymagane operacje. Styl programatyczny node'a
obsluguje wymagania danych binarnych i async uploadu. System credentiali n8n mapuje
sie bezposrednio na token auth paperless-ngx.
**Priorytet**: Wysoki — glowny deliverable projektu
