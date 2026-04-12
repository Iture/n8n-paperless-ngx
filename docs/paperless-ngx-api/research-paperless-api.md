# paperless-ngx REST API — Wyniki badań

> Zbadano: 2026-04-11
> Liczba konsultowanych źródeł: 7 (pliki z repozytorium GitHub pobrane przez `gh api`)
> Najnowsza stabilna wersja: **v2.20.13** (wydana 2026-03-21)

---

## Kluczowe ustalenia

### 1. Uwierzytelnianie

paperless-ngx obsługuje pięć metod uwierzytelniania na wszystkich endpoint-ach `/api/`:

#### Token Authentication (główna metoda dla klientów API)

Token można uzyskać wysyłając dane logowania metodą POST na `/api/token/`:

```http
POST /api/token/
Content-Type: application/json

{"username": "admin", "password": "secret"}
```

Odpowiedź: `{"token": "<hex-token>"}`

Następnie każde kolejne żądanie uwierzytelniaj za pomocą:

```http
Authorization: Token <hex-token>
```

Token-y można również generować lub rotować przez interfejs użytkownika ("My Profile" → przycisk ze
strzałką kołową) lub programowo przez `POST /api/profile/generate_auth_token/` (wymaga już
uwierzytelnionej sesji). Endpoint usuwa istniejący token i tworzy nowy.

Endpoint token-a podlega ograniczeniu częstotliwości żądań (`throttle_scope = "login"`).

#### Inne obsługiwane metody

| Metoda | Nagłówek/Mechanizm |
|---|---|
| Basic auth | `Authorization: Basic <base64(user:pass)>` |
| Session auth | Oparta na cookie (logowanie przez przeglądarkę) |
| Remote User | `PAPERLESS_ENABLE_HTTP_REMOTE_USER_API=true` + nagłówek `Remote-User` |
| Headless OIDC | przez `django-allauth`; endpoint-y pod `/api/auth/` |

---

### 2. Wersjonowanie API

Wszystkie żądania powinny zawierać:

```http
Accept: application/json; version=10
```

Domyślna wersja w przypadku pominięcia: **10**. Obsługiwane wersje: `9` i `10`.

Nagłówki odpowiedzi serwera potwierdzają kompatybilność:

```http
X-Api-Version: 10
X-Version: 2.20.13
```

Nieprawidłowa wersja → `406 Not Acceptable`.

---

### 3. Główne endpoint-y — CRUD dokumentów

Bazowy URL: `/api/documents/`  
Wszystkie endpoint-y listujące obsługują pagination. Wszystkie wymagają nagłówka `Authorization`.

| Operacja | Metoda | URL | Uwagi |
|---|---|---|---|
| Lista | GET | `/api/documents/` | Paginowana, z możliwością filtrowania |
| Pobranie | GET | `/api/documents/{id}/` | Obsługuje `?version={version_id}` |
| Aktualizacja (częściowa) | PATCH | `/api/documents/{id}/` | Metadane niezwiązane z treścią dotyczą dokumentu głównego |
| Aktualizacja (pełna) | PUT | `/api/documents/{id}/` | |
| Usunięcie | DELETE | `/api/documents/{id}/` | Soft-delete (przeniesienie do kosza) |
| Upload | POST | `/api/documents/post_document/` | Multipart; asynchroniczny |
| Następny ASN | GET | `/api/documents/next_asn/` | Zwraca następny dostępny numer seryjny archiwum |
| Edycja masowa | POST | `/api/documents/bulk_edit/` | Ciało w formacie JSON |
| Usuwanie masowe | POST | `/api/documents/delete/` | |
| Pobieranie masowe | POST | `/api/documents/bulk_download/` | Zwraca plik zip |
| Ponowne przetwarzanie | POST | `/api/documents/reprocess/` | Ponowne uruchomienie OCR/consumer |
| Obrót | POST | `/api/documents/rotate/` | |
| Scalanie | POST | `/api/documents/merge/` | |
| Edycja PDF | POST | `/api/documents/edit_pdf/` | |
| Usunięcie hasła | POST | `/api/documents/remove_password/` | |
| Dane selekcji | POST | `/api/documents/selection_data/` | Liczniki per tag/correspondent itp. |

#### Pola obiektu dokumentu (API v10)

```json
{
  "id": 123,
  "correspondent": 5,
  "document_type": 2,
  "storage_path": null,
  "title": "Invoice 2024-01",
  "content": "...",
  "tags": [1, 3],
  "created": "2024-01-15",
  "created_date": "2024-01-15",
  "modified": "2024-01-16T10:00:00Z",
  "added": "2024-01-16T09:55:00Z",
  "deleted_at": null,
  "archive_serial_number": 42,
  "original_file_name": "invoice.pdf",
  "archived_file_name": "0000123.pdf",
  "duplicate_documents": [],
  "owner": 1,
  "permissions": {"view": {"users": [], "groups": []}, "change": {"users": [], "groups": []}},
  "user_can_change": true,
  "is_shared_by_requester": false,
  "notes": [],
  "custom_fields": [],
  "page_count": 2,
  "mime_type": "application/pdf",
  "root_document": null,
  "versions": []
}
```

Uwagi dotyczące zmian w v10:
- `created` jest teraz **datą** (nie datetime); `created_date` jest zdeprecjonowane.
- `show_on_dashboard` / `show_in_sidebar` usunięte z zapisanych widoków.
- Parametr `all` na endpoint-ach listujących jest zdeprecjonowany.

---

### 4. Główne endpoint-y — CRUD tagów

Bazowy URL: `/api/tags/`

| Operacja | Metoda | URL |
|---|---|---|
| Lista | GET | `/api/tags/` |
| Pobranie | GET | `/api/tags/{id}/` |
| Utworzenie | POST | `/api/tags/` |
| Aktualizacja | PATCH/PUT | `/api/tags/{id}/` |
| Usunięcie | DELETE | `/api/tags/{id}/` |

#### Pola obiektu tagu

```json
{
  "id": 1,
  "slug": "inbox",
  "name": "Inbox",
  "color": "#a6cee3",
  "text_color": "#000000",
  "match": "",
  "matching_algorithm": 0,
  "is_insensitive": false,
  "is_inbox_tag": true,
  "document_count": 12,
  "owner": 1,
  "permissions": {},
  "user_can_change": true,
  "set_permissions": null,
  "parent": null,
  "children": []
}
```

Tagi obsługują zagnieżdżanie hierarchiczne: `parent` (ID jako liczba całkowita) i `children`
(tablica ID). Maksymalna głębokość zagnieżdżenia wynosi 5. `color` musi być 6-cyfrowym ciągiem
szesnastkowym `#rrggbb`. `text_color` jest obliczany automatycznie (tylko do odczytu).

Filtruj przez `is_root=true`, aby zwrócić tylko tagi najwyższego poziomu.

---

### 5. Inne endpoint-y zasobów (CRUD)

| Zasób | Bazowy URL | Uwagi |
|---|---|---|
| Correspondents | `/api/correspondents/` | Pełny CRUD |
| Document Types | `/api/document_types/` | Pełny CRUD |
| Storage Paths | `/api/storage_paths/` | Pełny CRUD |
| Custom Fields | `/api/custom_fields/` | Pełny CRUD |
| Saved Views | `/api/saved_views/` | Pełny CRUD |
| Users | `/api/users/` | Tylko administrator |
| Groups | `/api/groups/` | Tylko administrator |
| Workflows | `/api/workflows/` | Pełny CRUD |
| Workflow Triggers | `/api/workflow_triggers/` | Pełny CRUD |
| Workflow Actions | `/api/workflow_actions/` | Pełny CRUD |
| Tasks | `/api/tasks/` | Tylko odczyt |
| Mail Accounts | `/api/mail_accounts/` | Pełny CRUD |
| Mail Rules | `/api/mail_rules/` | Pełny CRUD |
| Share Links | `/api/share_links/` | Pełny CRUD |
| Share Link Bundles | `/api/share_link_bundles/` | Pełny CRUD |
| Config | `/api/config/` | Konfiguracja aplikacji |

Operacje masowe na obiektach (uprawnienia lub usuwanie) dla tagów, correspondent-ów, typów
dokumentów i ścieżek przechowywania: `POST /api/bulk_edit_objects/`.

---

### 6. Upload dokumentów

**Endpoint:** `POST /api/documents/post_document/`  
**Content-Type:** `multipart/form-data`  
**Parser:** wyłącznie `MultiPartParser` — ciało w formacie JSON nie jest akceptowane.

#### Pola formularza

| Pole | Typ | Wymagane | Uwagi |
|---|---|---|---|
| `document` | plik | **tak** | Plik do przesłania; typ MIME jest walidowany |
| `title` | string | nie | Tytuł dokumentu |
| `created` | datetime | nie | np. `"2024-01-15"` lub `"2024-01-15T06:15:00+02:00"` |
| `correspondent` | integer | nie | ID correspondent-a |
| `document_type` | integer | nie | ID typu dokumentu |
| `storage_path` | integer | nie | ID ścieżki przechowywania |
| `tags` | integer (wielokrotne) | nie | Pole powtarzane dla każdego ID tagu |
| `archive_serial_number` | integer | nie | ASN; walidacja min/max |
| `custom_fields` | JSON | nie | Tablica ID pól (puste wartości) LUB obiekt `{field_id: value}` |

#### Odpowiedź

W przypadku sukcesu: `HTTP 200` z UUID zadania Celery jako zwykły tekst w ciele odpowiedzi.  
Przetwarzanie jest **asynchroniczne** — dokument nie jest jeszcze zapisany w momencie zwrócenia 200.

Odpytywanie statusu zadania:

```http
GET /api/tasks/?task_id={uuid}
```

Wynik zadania zawiera `"New document id {id} created"` w przypadku sukcesu lub komunikat błędu
w przypadku niepowodzenia. Pole `related_document` w odpowiedzi zadania podaje bezpośrednio ID
utworzonego dokumentu.

#### Sprawdzanie statusu przetwarzania dokumentu (obiekt Task)

```json
{
  "id": 55,
  "task_id": "abc-uuid",
  "task_name": "consume_file",
  "task_file_name": "invoice.pdf",
  "date_created": "2024-01-16T09:55:00Z",
  "date_done": "2024-01-16T09:55:10Z",
  "type": "file",
  "status": "SUCCESS",
  "result": "New document id 123 created",
  "acknowledged": false,
  "related_document": 123,
  "duplicate_documents": []
}
```

Potwierdzanie przetworzonych zadań: `POST /api/tasks/acknowledge/` z `{"tasks": [55]}`.

---

### 7. Pagination

Wszystkie endpoint-y listujące używają `PageNumberPagination` z parametrami:

| Parametr | Domyślnie | Maksymalnie |
|---|---|---|
| `page` | 1 | — |
| `page_size` | 25 | 100 000 |

Struktura odpowiedzi:

```json
{
  "count": 142,
  "next": "http://localhost:8000/api/documents/?page=2",
  "previous": null,
  "results": [...]
}
```

Zdeprecjonowany parametr `all` (zwracający wszystkie ID obok paginowanych wyników) jest nadal
obecny w API v9, ale usunięty w v10.

---

### 8. Filtrowanie i wyszukiwanie dokumentów

#### Wyszukiwanie pełnotekstowe (oparte na Tantivy)

| Parametr | Zachowanie |
|---|---|
| `?text=query` | Wyszukiwanie w tytule + treści (prosty substring) |
| `?title_search=query` | Tylko w tytule (substring) |
| `?query=query` | Pełna składnia zapytań Tantivy |
| `?more_like_id=123` | Dokumenty podobne do dokumentu #123 |

Wyniki wyszukiwania zawierają pole `__search_hit__` z `score`, `highlights` i `rank`.

Autouzupełnianie: `GET /api/search/autocomplete/?term=inv&limit=10`

#### Standardowe filtry po polach (parametry query)

**Pola dokumentu:**

| Parametr | Typ | Przykład |
|---|---|---|
| `id` / `id__in` | int | `?id=5` |
| `title__icontains` | string | `?title__icontains=invoice` |
| `title__istartswith` / `__iendswith` / `__iexact` | string | |
| `correspondent__id` / `__id__in` | int | `?correspondent__id=3` |
| `correspondent__id__none` | int | wyklucz correspondent-a |
| `correspondent__name__icontains` | string | |
| `correspondent__isnull` | bool | `?correspondent__isnull=true` |
| `document_type__id` / `__id__in` | int | |
| `document_type__id__none` | int | |
| `document_type__isnull` | bool | |
| `storage_path__id` / `__id__in` | int | |
| `storage_path__id__none` | int | |
| `storage_path__isnull` | bool | |
| `tags__id` / `tags__id__in` | int (rozdzielone przecinkami) | `?tags__id__in=1,3` |
| `tags__id__all` | int (rozdzielone przecinkami) | musi mieć WSZYSTKIE tagi |
| `tags__id__none` | int (rozdzielone przecinkami) | nie może mieć ŻADNEGO z tych tagów |
| `tags__name__icontains` | string | |
| `is_tagged` | bool | jakikolwiek tag |
| `is_in_inbox` | bool | `?is_in_inbox=true` |
| `created__gt` / `__gte` / `__lt` / `__lte` | date | `?created__gte=2024-01-01` |
| `created__year` / `__month` / `__day` | int | |
| `added__gt` / `__gte` / `__lt` / `__lte` | datetime | |
| `modified__gt` / `__gte` / `__lt` / `__lte` | datetime | |
| `archive_serial_number` / `__gt` itp. | int | |
| `original_filename__icontains` | string | |
| `checksum__icontains` | string | |
| `owner__id` / `__id__in` | int | |
| `owner__id__none` | int | |
| `owner__isnull` | bool | |
| `mime_type` | string | `?mime_type=application/pdf` |
| `has_custom_fields` | bool | |
| `custom_fields__id__all` / `__id__in` / `__id__none` | int (rozdzielone przecinkami) | |
| `custom_field_query` | JSON | Patrz poniżej |
| `shared_by__id` | int (ID użytkownika) | dokumenty udostępnione przez tego użytkownika |

#### Filtr Custom Field Query

Przekaż zakodowany URL-owo JSON do `custom_field_query`:

```
?custom_field_query=["due", "range", ["2024-08-01", "2024-09-01"]]
?custom_field_query=["customer", "exact", "bob"]
?custom_field_query=["answered", "exact", true]
?custom_field_query=["favorite animal", "in", ["cat", "dog"]]
?custom_field_query=["OR", [["address", "isnull", true], ["address", "exact", ""]]]
?custom_field_query=["foo", "exists", false]
?custom_field_query=["references", "contains", [3, 7]]
```

Obsługiwane operatory według typu:
- **Wszystkie typy:** `exact`, `in`, `isnull`, `exists`
- **String/URL/monetary:** dodatkowo `icontains`, `istartswith`, `iendswith`
- **Integer/float/date:** dodatkowo `gt`, `gte`, `lt`, `lte`, `range`
- **Document links:** dodatkowo `contains` (sprawdzenie nadzbioru)

#### Sortowanie

Parametr `ordering` na endpoint-ach listujących. Obsługiwane pola dla dokumentów:
`archive_serial_number`, `num_notes`, `owner`, `page_count`, `custom_field_*` oraz standardowe
pola modelu.

---

### 9. Dane binarne / Pobieranie plików

#### Pobieranie (jako załącznik)

```http
GET /api/documents/{id}/download/
Authorization: Token <token>
```

Zwraca plik jako `Content-Disposition: attachment`. Domyślnie serwuje **zarchiwizowaną wersję PDF**,
jeśli taka istnieje. Aby wymusić pobranie oryginalnego pliku:

```http
GET /api/documents/{id}/download/?original=true
```

Dla konkretnej wersji: `?version={version_id}`

#### Podgląd (inline)

```http
GET /api/documents/{id}/preview/
```

Ta sama logika co przy pobieraniu, ale `Content-Disposition: inline`. Obsługuje `?original=true`
i `?version={version_id}`.

#### Miniatura

```http
GET /api/documents/{id}/thumb/
```

Zwraca `image/webp`. Cachowana z nagłówkiem `Last-Modified`.

#### Metadata

```http
GET /api/documents/{id}/metadata/
```

Zwraca JSON z sumami kontrolnymi, rozmiarami, typami MIME i metadanymi wyodrębnionymi przez parser
zarówno dla wersji oryginalnej, jak i archiwalnej:

```json
{
  "original_checksum": "abc123",
  "original_size": 204800,
  "original_mime_type": "application/pdf",
  "media_filename": "0000123.pdf",
  "has_archive_version": true,
  "original_metadata": {},
  "archive_checksum": "def456",
  "archive_media_filename": "0000123.pdf",
  "original_filename": "invoice.pdf",
  "archive_size": 186000,
  "archive_metadata": {},
  "lang": "en"
}
```

#### Starsze URL-e przekierowań (nadal działają)

```
GET /fetch/doc/{id}   → przekierowuje do /api/documents/{id}/download/
GET /fetch/thumb/{id} → przekierowuje do /api/documents/{id}/thumb/
GET /fetch/preview/{id} → przekierowuje do /api/documents/{id}/preview/
```

---

### 10. Wersjonowanie dokumentów

Wprowadzone w niedawnej wersji — wersje dokumentów pozwalają dołączyć nowe pliki do dokumentu
głównego bez zmiany metadanych.

| Akcja | Metoda | URL |
|---|---|---|
| Pobranie (najnowsza wersja) | GET | `/api/documents/{id}/` |
| Pobranie (konkretna wersja) | GET | `/api/documents/{id}/?version={version_id}` |
| Upload nowej wersji | POST | `/api/documents/{id}/update_version/` (multipart: plik `document` + opcjonalnie `version_label`) |
| Usunięcie wersji niebędącej główną | DELETE | `/api/documents/{id}/versions/{version_id}/` |

---

### 11. Webhook-i / Zdarzenia przetwarzania

paperless-ngx **obsługuje** natywnie wychodzące webhook-i poprzez system **Workflow**.

#### Jak działają Workflow-y

Workflow składa się z jednego lub więcej **Trigger-ów** i jednej lub więcej **Akcji**. Gdy trigger
zostaje uruchomiony, wszystkie powiązane akcje wykonują się asynchronicznie przez Celery.

**Typy trigger-ów** (`WorkflowTrigger.WorkflowTriggerType`):

| Wartość | Nazwa |
|---|---|
| 1 | Consumption Started |
| 2 | Document Added |
| 3 | Document Updated |
| 4 | Scheduled |

Trigger-y mogą być ograniczone do źródła dokumentu (Consume Folder, API Upload, Mail Fetch,
Web UI), filtra ścieżki nazwy pliku oraz kryteriów dopasowania (tag, correspondent, typ dokumentu,
regex tytułu itp.).

**Typ akcji dla webhook-ów** (`WorkflowActionType.WEBHOOK = 4`):

Pola modelu `WorkflowActionWebhook`:

| Pole | Typ | Opis |
|---|---|---|
| `url` | string | Docelowy URL (maks. 256 znaków) |
| `use_params` | bool | Wyślij jako parametry formularza (pary klucz/wartość) |
| `as_json` | bool | Wyślij parametry/ciało jako JSON |
| `params` | JSON | Pary `{klucz: wartość_szablonowa}`; obsługuje placeholder-y |
| `body` | text | Surowy ciąg ciała żądania; obsługuje placeholder-y |
| `headers` | JSON | Nagłówki HTTP `{klucz: wartość}` |
| `include_document` | bool | Dołącz oryginalny plik jako pole multipart `file` |

Placeholder-y dostępne w parametrach/ciele: `{{correspondent}}`, `{{document_type}}`,
`{{owner_username}}`, `{{added}}`, `{{filename}}`, `{{current_filename}}`, `{{created}}`,
`{{title}}`, `{{doc_url}}`, `{{id}}`.

Dostarczanie webhook-ów wykorzystuje **httpx** z następującymi ustawieniami:
- Timeout: 5 sekund
- Ponowne próby: do 3 (wykładniczy backoff), ponowienie przy `HTTPStatusError`
- Przekierowania: **nie** są śledzone
- Wewnętrzne URL-e: domyślnie dozwolone (`PAPERLESS_WEBHOOKS_ALLOW_INTERNAL_REQUESTS=true`)

#### Zmienne środowiskowe konfiguracji webhook-ów

| Zmienna | Domyślnie | Przeznaczenie |
|---|---|---|
| `PAPERLESS_WEBHOOKS_ALLOWED_SCHEMES` | `http,https` | Dozwolone schematy URL |
| `PAPERLESS_WEBHOOKS_ALLOWED_PORTS` | (wszystkie) | Biała lista konkretnych portów |
| `PAPERLESS_WEBHOOKS_ALLOW_INTERNAL_REQUESTS` | `true` | Zezwalaj na webhook-i do wewnętrznych adresów IP |

#### Zarządzanie Workflow-ami przez API

```http
GET  /api/workflows/              # lista
POST /api/workflows/              # tworzenie
GET  /api/workflows/{id}/         # pobranie
PATCH /api/workflows/{id}/        # aktualizacja
DELETE /api/workflows/{id}/       # usunięcie

GET  /api/workflow_triggers/      # lista trigger-ów
POST /api/workflow_triggers/      # tworzenie
GET  /api/workflow_actions/       # lista akcji
POST /api/workflow_actions/       # tworzenie
```

#### Alternatywa: skrypt post-consume

Do obsługi skryptów po stronie serwera bez webhook-ów, skonfiguruj:
- `PAPERLESS_POST_CONSUME_SCRIPT=/path/to/script.sh`

Skrypt otrzymuje zmienne środowiskowe zawierające m.in. `DOCUMENT_ID`, `DOCUMENT_DOWNLOAD_URL`,
`DOCUMENT_TAGS`, `DOCUMENT_CORRESPONDENT`, `TASK_ID` i więcej (pełna lista w dokumentacji).
Uruchamiany synchronicznie w procesie przetwarzania.

#### Strategia odpytywania (polling) (jeśli nie używasz webhook-ów)

Odpytuj `GET /api/documents/?ordering=-added&page_size=25` okresowo lub użyj endpoint-u zadań:

```http
GET /api/tasks/?task_id={uuid}
```

Istnieje również endpoint WebSocket pod adresem `ws://host/ws/status/` (`StatusConsumer`) do
aktualizacji statusu przetwarzania w czasie rzeczywistym w interfejsie przeglądarki — nie jest to
udokumentowane stabilne API dla zewnętrznych klientów.

---

### 12. Model uprawnień

Każdy obiekt (dokument, tag itp.) obsługuje uprawnienia na poziomie obiektu przez
`set_permissions`:

```json
{
  "owner": 1,
  "set_permissions": {
    "view": {"users": [2, 3], "groups": [1]},
    "change": {"users": [2], "groups": []}
  }
}
```

Domyślnie odpowiedzi zawierają pole `user_can_change` (bool). Aby uzyskać pełne szczegóły
uprawnień, dodaj `?full_perms=true`.

---

### 13. Obsługa błędów

paperless-ngx używa standardowych odpowiedzi błędów DRF. Typowe wzorce:

| Status | Przyczyna |
|---|---|
| `400 Bad Request` | Błąd walidacji (serializer); ciało odpowiedzi to `{"field": ["error message"]}` |
| `401 Unauthorized` | Brak lub nieprawidłowy token uwierzytelniania |
| `403 Forbidden` | Uwierzytelniony, ale brak uprawnień do obiektu lub operacji |
| `404 Not Found` | Dokument/obiekt o podanym ID nie istnieje |
| `406 Not Acceptable` | Nieprawidłowa wersja API podana w nagłówku `Accept` |
| `200 (z UUID zadania)` | Upload dokumentu zaakceptowany (asynchronicznie); nie oznacza sukcesu przetwarzania |

Błędy walidacji przy upload-zie zwracają `raise_exception=True` z serializer-a, generując
odpowiedź 400 z ciałem JSON:

```json
{"document": ["File type application/octet-stream is not supported"]}
```

W przypadku naruszeń unikalności nazwy/właściciela dla tagów, correspondent-ów itp.:

```json
{"error": "Object violates owner / name unique constraint"}
```

---

### 14. Przeglądalne API / Schema

- Swagger UI (interaktywny): `GET /api/schema/view/`
- Schema OpenAPI (JSON/YAML): `GET /api/schema/`

Oba są serwowane z działającej instancji paperless-ngx i odzwierciedlają faktycznie wdrożoną
wersję.

---

## Luki i niepewności

- **Protokół WebSocket `ws/status/`**: `StatusConsumer` istnieje, ale jego schema wiadomości nie
  jest formalnie udokumentowana. Jest używany wyłącznie przez frontend przeglądarki i nie powinien
  być wykorzystywany przez zewnętrzne integracje.
- **Składnia filtrów dopasowania trigger-ów Workflow**: Pełna składnia zapytań Tantivy dla
  trigger-ów (filtrowanie po tytule/treści regex) jest wspomniana, ale dokładna obsługiwana
  gramatyka jest udokumentowana jedynie nieformalnie w przewodniku użytkownika.
- **Limity częstotliwości żądań**: Tylko endpoint `/api/token/` ma jawnie ustawiony rate limit.
  Nie znaleziono w kodzie źródłowym udokumentowanych globalnych limitów dla pozostałych endpoint-ów.
- **Harmonogram wycofania `legacy title_content`**: Usunięte w przyszłej wersji zgodnie z
  notatkami API v10; dokładna wersja usunięcia nie została określona.

---

## Verifiable Claims

| # | Claim | Value | Source URL | Source Text (verbatim) |
|---|-------|-------|-----------|----------------------|
| 1 | Latest stable version | v2.20.13 | `gh api repos/paperless-ngx/paperless-ngx/releases/latest` | `{"date":"2026-03-21T09:25:45Z","name":"Paperless-ngx v2.20.13","tag":"v2.20.13"}` |
| 2 | GitHub stars | 37,989 | `gh api repos/paperless-ngx/paperless-ngx` | `{"stars":37989}` |
| 3 | Default page_size | 25 | `src/paperless/views.py:60` | `page_size = 25` |
| 4 | Max page_size | 100,000 | `src/paperless/views.py:62` | `max_page_size = 100000` |
| 5 | Default API version | 10 | `docs/api.md` | "If no version is specified, Paperless serves the configured default API version (currently `10`)." |
| 6 | Supported API versions | 9 and 10 | `docs/api.md` | "Supported API versions are currently `9` and `10`." |
| 7 | Upload returns task UUID | HTTP 200 | `docs/api.md` | "The endpoint will immediately return HTTP 200 if the document consumption process was started successfully, with the UUID of the consumption task as the data." |
| 8 | Webhook max retries | 3 | `src/documents/workflows/webhooks.py:72` | `max_retries=3` |
| 9 | Webhook timeout | 5 seconds | `src/documents/workflows/webhooks.py:111` | `timeout=5.0` |
| 10 | Tag max nesting depth | 5 | `src/documents/models.py:106` | `MAX_NESTING_DEPTH: Final[int] = 5` |
| 11 | Token endpoint URL | `/api/token/` | `src/paperless/urls.py` | `path("token/", PaperlessObtainAuthTokenView.as_view())` |
| 12 | Upload endpoint URL | `/api/documents/post_document/` | `src/paperless/urls.py` | `re_path("^post_document/", PostDocumentView.as_view(), name="post_document")` |
| 13 | Webhook retries on | `HTTPStatusError` | `src/documents/workflows/webhooks.py:70` | `autoretry_for=(httpx.HTTPStatusError,)` |
| 14 | WEBHOOKS_ALLOW_INTERNAL default | true | `docs/configuration.md:1476` | "Defaults to true, which allows internal requests." |
| 15 | Webhook delivery does not follow redirects | `follow_redirects=False` | `src/documents/workflows/webhooks.py:113` | `follow_redirects=False` |

---

## Konsultowane źródła

1. [`docs/api.md` (repozytorium paperless-ngx)](https://github.com/paperless-ngx/paperless-ngx/blob/main/docs/api.md) — Pełna dokumentacja API obejmująca uwierzytelnianie, wersjonowanie, wyszukiwanie, upload, edycję masową, uprawnienia, wersje dokumentów
2. [`docs/advanced_usage.md`](https://github.com/paperless-ngx/paperless-ngx/blob/main/docs/advanced_usage.md) — Skrypty pre/post-consume, zmienne środowiskowe
3. [`docs/configuration.md`](https://github.com/paperless-ngx/paperless-ngx/blob/main/docs/configuration.md) — Zmienne środowiskowe konfiguracji webhook-ów, konfiguracja skryptów consume
4. [`src/paperless/urls.py`](https://github.com/paperless-ngx/paperless-ngx/blob/main/src/paperless/urls.py) — Kompletny routing URL; wszystkie zarejestrowane endpoint-y
5. [`src/paperless/views.py`](https://github.com/paperless-ngx/paperless-ngx/blob/main/src/paperless/views.py) — `StandardPagination`, widoki token-ów uwierzytelniania, `GenerateAuthTokenView`
6. [`src/documents/views.py`](https://github.com/paperless-ngx/paperless-ngx/blob/main/src/documents/views.py) — Wszystkie klasy widoków, dekoratory akcji, `PostDocumentView`, `DocumentViewSet`, akcje download/preview/thumb
7. [`src/documents/serialisers.py`](https://github.com/paperless-ngx/paperless-ngx/blob/main/src/documents/serialisers.py) — `DocumentSerializer`, `TagSerializer`, `CorrespondentSerializer`, `PostDocumentSerializer`, `TasksViewSerializer`, `WorkflowActionWebhookSerializer` — wszystkie definicje pól
8. [`src/documents/filters.py`](https://github.com/paperless-ngx/paperless-ngx/blob/main/src/documents/filters.py) — `DocumentFilterSet` — wszystkie parametry filtrów
9. [`src/documents/models.py`](https://github.com/paperless-ngx/paperless-ngx/blob/main/src/documents/models.py) — Definicje modeli `Document`, `Tag`, `WorkflowTrigger`, `WorkflowAction`, `WorkflowActionWebhook`
10. [`src/documents/workflows/webhooks.py`](https://github.com/paperless-ngx/paperless-ngx/blob/main/src/documents/workflows/webhooks.py) — Zadanie Celery `send_webhook`, `WebhookTransport`, konfiguracja ponownych prób
11. [`src/documents/workflows/actions.py`](https://github.com/paperless-ngx/paperless-ngx/blob/main/src/documents/workflows/actions.py) — `execute_webhook_action`, dostępne placeholder-y
