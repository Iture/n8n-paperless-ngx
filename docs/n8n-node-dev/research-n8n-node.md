# Badanie rozwoju Community Node dla n8n

> Zbadano: 2026-04-11
> Przeprowadzone wyszukiwania: 0 (wszystkie dane pobrane bezpośrednio z GitHub za pomocą gh CLI i WebFetch)
> Skonsultowane źródła: 12 (repozytorium n8n-nodes-starter, główne monorepo n8n, pakiet @n8n/node-cli)

---

## 1. Struktura Community Node

### Scaffolding — szybka ścieżka

```bash
# Tworzenie nowego pakietu interaktywnie (zalecane)
npm create @n8n/node

# Lub sklonowanie startera i dostosowanie
gh repo clone n8n-io/n8n-nodes-starter n8n-nodes-<service>
npm install
npm run dev   # uruchamia n8n lokalnie z hot-reload
```

`npm create @n8n/node` wywołuje `n8n-node new` wewnątrz `@n8n/node-cli` v0.26.0.
Wyświetla monit o nazwę pakietu i oferuje dwa style node'ów: **deklaratywny** (HTTP API) i **programistyczny**.

### Kanoniczny układ plików

```
n8n-nodes-<service>/
├── .github/workflows/publish.yml   # automatyczna publikacja na npm
├── credentials/
│   └── ServiceApi.credentials.ts   # implementacja ICredentialType
├── nodes/
│   └── Service/
│       ├── Service.node.ts          # implementacja INodeType
│       ├── Service.node.json        # codex (kategorie, linki do dokumentacji)
│       ├── service.svg              # ikona (jasna)
│       ├── service.dark.svg         # ikona (ciemna, opcjonalna)
│       └── resources/               # deklaratywny: pliki per-operacja
│           └── thing/
│               ├── create.ts
│               ├── get.ts
│               └── getAll.ts
├── icons/                           # współdzielone ikony referencjonowane przez credentials
├── dist/                            # skompilowane wyjście (w gitignore)
├── package.json
├── tsconfig.json
└── eslint.config.mjs
```

### Konwencje nazewnictwa

| Element | Konwencja | Przykład |
|---|---|---|
| Pakiet npm | `n8n-nodes-<service>` lub `@org/n8n-nodes-<service>` | `n8n-nodes-paperless-ngx` |
| Klasa Node | PascalCase nazwa usługi | `PaperlessNgx` |
| Właściwość `name` Node | camelCase | `paperlessNgx` |
| Klasa Credential | PascalCase + typ autoryzacji | `PaperlessNgxApi` |
| Właściwość `name` Credential | camelCase | `paperlessNgxApi` |
| Plik: node | `<Name>.node.ts` | `PaperlessNgx.node.ts` |
| Plik: credential | `<Name>.credentials.ts` | `PaperlessNgxApi.credentials.ts` |
| Plik: codex | `<Name>.node.json` | `PaperlessNgx.node.json` |

### Wymagane pola w package.json

```json
{
  "name": "n8n-nodes-<service>",
  "version": "0.1.0",
  "license": "MIT",
  "keywords": ["n8n-community-node-package"],
  "author": { "name": "...", "email": "..." },
  "repository": { "type": "git", "url": "https://github.com/..." },
  "files": ["dist"],
  "n8n": {
    "n8nNodesApiVersion": 1,
    "strict": true,
    "credentials": [
      "dist/credentials/ServiceApi.credentials.js"
    ],
    "nodes": [
      "dist/nodes/Service/Service.node.js"
    ]
  },
  "devDependencies": {
    "@n8n/node-cli": "*"
  },
  "peerDependencies": {
    "n8n-workflow": "*"
  }
}
```

Kluczowe punkty:
- `keywords` **musi** zawierać `n8n-community-node-package` — w ten sposób wyszukiwarka npm i n8n odnajdują pakiet.
- `n8nNodesApiVersion: 1` to aktualny format v1.
- `"strict": true` włącza ściślejszą walidację lintingową.
- `files: ["dist"]` — publikowane jest tylko skompilowane wyjście; kod źródłowy nie jest wysyłany.
- `n8n-workflow` jest **peer dependency**, nie bezpośrednią zależnością; dostarcza ją instalacja hosta n8n.

### Codex JSON (`Service.node.json`)

Dostarcza metadane odkrywania wyświetlane w interfejsie n8n:

```json
{
  "node": "n8n-nodes-<service>",
  "nodeVersion": "1.0",
  "codexVersion": "1.0",
  "categories": ["Development", "Developer Tools"],
  "resources": {
    "primaryDocumentation": [{ "url": "https://github.com/org/repo#readme" }],
    "credentialDocumentation": [{ "url": "https://github.com/org/repo#credentials" }]
  }
}
```

---

## 2. Typy Node'ów

### 2a. Zwykły (akcyjny) node — styl programistyczny

Używa interfejsu `INodeType` z metodą `execute()`. Najlepszy dla złożonej logiki, operacji I/O innych niż HTTP lub integracji opartych na SDK.

```typescript
import type {
  IExecuteFunctions, INodeExecutionData, INodeType, INodeTypeDescription
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

export class MyNode implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'My Node',
    name: 'myNode',
    icon: { light: 'file:mynode.svg', dark: 'file:mynode.dark.svg' },
    group: ['input'],
    version: 1,
    description: 'What this node does',
    defaults: { name: 'My Node' },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    usableAsTool: true,    // makes node available as AI tool
    credentials: [{ name: 'myNodeApi', required: true }],
    properties: [/* INodeProperties[] */],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const results: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      try {
        const param = this.getNodeParameter('myParam', i, '') as string;
        const response = await this.helpers.httpRequestWithAuthentication
          .call(this, 'myNodeApi', { method: 'GET', url: '...' });
        results.push({ json: response, pairedItem: i });
      } catch (error) {
        if (this.continueOnFail()) {
          results.push({ json: {}, error, pairedItem: i });
        } else {
          throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
        }
      }
    }
    return [results];
  }
}
```

### 2b. Zwykły node — styl deklaratywny

Brak metody `execute()`. Żądania HTTP są opisywane bezpośrednio w tablicy `properties` za pomocą `routing`. Zalecane dla czystych node'ów REST API — szybsza akceptacja na n8n Cloud.

```typescript
export class MyNode implements INodeType {
  description: INodeTypeDescription = {
    // ...
    requestDefaults: {
      baseURL: 'https://api.example.com',
      headers: { 'Content-Type': 'application/json' },
    },
    properties: [
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        options: [{ name: 'Get', value: 'get' }],
        default: 'get',
        routing: {
          request: { method: 'GET', url: '/resource/{{$parameter.id}}' }
        },
      },
    ],
  };

  // No execute() — n8n handles HTTP automatically
}
```

Obiekt `routing` na każdej właściwości może określać:
- `request`: metoda, URL, nagłówki, query string, body
- `output.postReceive`: transformacja odpowiedzi
- `send.paginate` + `operations.pagination`: automatyczna paginacja

### 2c. Trigger node (polling / interwał)

Implementuje `trigger()` zwracający `ITriggerResponse`. Wejścia muszą być puste (`[]`); wyjścia to `[NodeConnectionTypes.Main]`. Grupa to `'trigger'`.

```typescript
import type {
  ITriggerFunctions, INodeType, INodeTypeDescription, ITriggerResponse
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

export class MyTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'My Trigger',
    name: 'myTrigger',
    group: ['trigger'],
    version: 1,
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
    // ...
  };

  async trigger(this: ITriggerFunctions): Promise<ITriggerResponse> {
    const pollInterval = 60_000;

    const executeTrigger = async () => {
      const data = await this.helpers.httpRequestWithAuthentication
        .call(this, 'myNodeApi', { method: 'GET', url: '/events' });
      if (data.length) {
        this.emit([this.helpers.returnJsonArray(data)]);
      }
    };

    await executeTrigger();   // run once on manual execution
    const intervalId = setInterval(executeTrigger, pollInterval);

    return {
      closeFunction: async () => clearInterval(intervalId),
    };
  }
}
```

### 2d. Webhook trigger node

Implementuje tablicę `webhooks` w opisie oraz metodę `webhook()`. Node odbiera HTTP POST z zewnętrznych usług i emituje dane do workflow.

```typescript
import type {
  IWebhookFunctions, INodeType, INodeTypeDescription, IWebhookResponseData
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

export class MyWebhookTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'My Webhook',
    name: 'myWebhook',
    group: ['trigger'],
    version: 1,
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
    webhooks: [{
      name: 'default',
      httpMethod: 'POST',
      responseMode: 'onReceived',
      path: 'my-service',
    }],
    properties: [],
  };

  async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
    const body = this.getBodyData();
    return {
      workflowData: [[{ json: body as object }]],
    };
  }
}
```

Kształt `IWebhookDescription` (z `n8n-workflow`):
- `name`: zawsze `'default'`, chyba że potrzebujesz wielu webhooków
- `httpMethod`: `'GET' | 'POST' | 'PUT' | 'DELETE'` lub wyrażenie
- `path`: segment ścieżki URL (może być wyrażeniem używającym `$parameter`)
- `responseMode`: `'onReceived'` | `'lastNode'` | `'responseNode'`
- `isFullPath`: boolean, czy ścieżka jest pełną ścieżką

---

## 3. System Credentials

### Interfejs ICredentialType

Wszystkie klasy credentials implementują `ICredentialType` z `n8n-workflow`.

#### API Key (nagłówek)

```typescript
import type {
  IAuthenticateGeneric, ICredentialTestRequest, ICredentialType, INodeProperties
} from 'n8n-workflow';

export class PaperlessNgxApi implements ICredentialType {
  name = 'paperlessNgxApi';
  displayName = 'Paperless-ngx API';
  documentationUrl = 'https://github.com/org/repo#credentials';

  properties: INodeProperties[] = [
    {
      displayName: 'API Token',
      name: 'apiToken',
      type: 'string',
      typeOptions: { password: true },   // masks in UI
      required: true,
      default: '',
    },
    {
      displayName: 'Base URL',
      name: 'baseUrl',
      type: 'string',
      default: 'http://localhost:8000',
      description: 'URL of your Paperless-ngx instance',
    },
  ];

  // Injected automatically into every httpRequestWithAuthentication call
  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '=Token {{$credentials.apiToken}}',
      },
    },
  };

  // n8n pings this endpoint to validate credentials
  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{$credentials.baseUrl}}',
      url: '/api/documents/',
      method: 'GET',
    },
  };
}
```

#### Bearer token (wariant szablonowy)

```typescript
authenticate: IAuthenticateGeneric = {
  type: 'generic',
  properties: {
    headers: { Authorization: '=Bearer {{$credentials.accessToken}}' },
  },
};
```

#### OAuth2 (rozszerza wbudowany)

```typescript
export class MyOAuth2Api implements ICredentialType {
  name = 'myOAuth2Api';
  extends = ['oAuth2Api'];   // inherits OAuth2 machinery
  displayName = 'My Service OAuth2';

  properties: INodeProperties[] = [
    { displayName: 'Grant Type', name: 'grantType', type: 'hidden', default: 'authorizationCode' },
    { displayName: 'Authorization URL', name: 'authUrl', type: 'hidden', default: 'https://...' },
    { displayName: 'Access Token URL', name: 'accessTokenUrl', type: 'hidden', default: 'https://...' },
    { displayName: 'Scope', name: 'scope', type: 'hidden', default: 'read' },
    { displayName: 'Authentication', name: 'authentication', type: 'hidden', default: 'header' },
  ];
}
```

Dostępne wbudowane bazy credentials: `oAuth2Api`, `oAuth1Api`, `httpBasicAuth`, `httpHeaderAuth`, `jwtAuth`.

### Referencjonowanie credentials z node'a

W opisie node'a deklarujesz, które credentials są akceptowane:

```typescript
credentials: [
  {
    name: 'paperlessNgxApi',
    required: true,
  },
  // lub warunkowo na podstawie parametru "authentication":
  {
    name: 'paperlessNgxOAuth2Api',
    required: true,
    displayOptions: { show: { authentication: ['oAuth2'] } },
  },
],
```

### Użycie credentials w execute()

```typescript
// Automatic auth injection (preferred)
const response = await this.helpers.httpRequestWithAuthentication
  .call(this, 'paperlessNgxApi', {
    method: 'POST',
    url: `${baseUrl}/api/documents/post_document/`,
    body: formData,
  });

// Read raw credential values (for custom auth)
const credentials = await this.getCredentials('paperlessNgxApi');
const token = credentials.apiToken as string;
```

---

## 4. Narzędzia deweloperskie

### @n8n/node-cli v0.26.0

CLI to jedyna zależność deweloperska obsługująca wszystko. Instalowana automatycznie przez `npm install`.

| Skrypt | Komenda CLI pod spodem | Co robi |
|---|---|---|
| `npm run dev` | `n8n-node dev` | Buduje, uruchamia n8n na `localhost:5678`, hot-reload przy zapisie |
| `npm run build` | `n8n-node build` | Kompilacja `tsc` → `dist/`; kopiuje zasoby SVG/PNG/JSON |
| `npm run build:watch` | `tsc --watch` | Tryb obserwowania (bez uruchamiania n8n) |
| `npm run lint` | `n8n-node lint` | ESLint z regułami dla community-node |
| `npm run lint:fix` | `n8n-node lint --fix` | Automatyczna naprawa problemów lint |
| `npm run release` | `n8n-node release` | Lint → build → podbicie wersji → CHANGELOG → tag git → push |
| `npm run prepublishOnly` | `n8n-node prerelease` | Walidacja przed publikacją |

Komenda build używa `tsc` (kompilator TypeScript) bezpośrednio — bez webpack ani esbuild. Zasoby statyczne (SVG, PNG, JSON) są kopiowane obok skompilowanego JS.

### Konfiguracja TypeScript

```json
{
  "compilerOptions": {
    "strict": true,
    "module": "commonjs",
    "moduleResolution": "node",
    "target": "es2019",
    "lib": ["es2019", "es2020", "es2022.error"],
    "noImplicitAny": true,
    "noImplicitReturns": true,
    "noUnusedLocals": true,
    "strictNullChecks": true,
    "esModuleInterop": true,
    "resolveJsonModule": true,
    "incremental": true,
    "declaration": true,
    "sourceMap": true,
    "outDir": "./dist/"
  },
  "include": ["credentials/**/*", "nodes/**/*", "nodes/**/*.json", "package.json"]
}
```

Uwaga: `target: "es2019"` i `module: "commonjs"` — skompilowane wyjście to CJS, nie ESM.

### ESLint

`eslint.config.mjs` jest minimalny — importuje współdzieloną konfigurację z CLI:

```js
import { config } from '@n8n/node-cli/eslint';
export default config;
```

Pakiet `@n8n/eslint-plugin-community-nodes` wymusza następujące reguły (podzbiór pełnej listy):

| Reguła | Co wykrywa |
|---|---|
| `require-continue-on-fail` | `execute()` musi wywoływać `this.continueOnFail()` i obsługiwać błędy per-element |
| `missing-paired-item` | Elementy wyjściowe muszą zawierać `pairedItem` dla obsługi referencji elementów |
| `credential-test-required` | Credentials muszą mieć endpoint `test` |
| `credential-password-field` | Pola tajne muszą używać `typeOptions: { password: true }` |
| `no-http-request-with-manual-auth` | Należy używać `httpRequestWithAuthentication`, a nie ręcznego wstrzykiwania nagłówka autoryzacji |
| `options-sorted-alphabetically` | Tablice `options` we właściwościach muszą być posortowane alfabetycznie |
| `resource-operation-pattern` | Zasoby + operacje muszą przestrzegać standardowego nazewnictwa |
| `package-name-convention` | Nazwa pakietu musi pasować do `n8n-nodes-*` lub `@scope/n8n-nodes-*` |
| `node-usable-as-tool` | Node'y powinny deklarować `usableAsTool: true` tam, gdzie to właściwe |
| `icon-validation` | Pliki ikon muszą istnieć i spełniać wymagania rozmiaru |

### Testowanie

Monorepo n8n używa `jest` + `jest-mock-extended` do testów node'ów. Community node'y używają tych samych wzorców przez `@nodes-testing/node-test-harness` (wewnętrzny). Do rozwoju community możesz testować za pomocą `vitest` (którego `@n8n/node-cli` używa wewnętrznie) lub jest. Wzorzec:

```typescript
import { mock } from 'jest-mock-extended';
import type { IExecuteFunctions } from 'n8n-workflow';
import { MyNode } from '../MyNode.node';

describe('MyNode', () => {
  it('should execute successfully', async () => {
    const context = mock<IExecuteFunctions>();
    context.getInputData.mockReturnValue([{ json: {} }]);
    context.getNodeParameter.mockReturnValue('some-value');
    context.helpers.httpRequestWithAuthentication.mockResolvedValue({ id: 1 });
    context.continueOnFail.mockReturnValue(false);

    const node = new MyNode();
    const result = await node.execute.call(context);

    expect(result[0][0].json).toEqual({ id: 1 });
  });
});
```

---

## 5. Publikacja

### Wymagania pakietu npm

- Nazwa pakietu: `n8n-nodes-<service>` (lub `@scope/n8n-nodes-<service>`)
- `keywords` musi zawierać `"n8n-community-node-package"`
- Licencja: MIT (wymagana do weryfikacji n8n Cloud)
- Publikowany z GitHub Actions z atestacją provenance npm (**wymagane od 1 maja 2026**)

### Automatyczna publikacja przez GitHub Actions

Starter zawiera `.github/workflows/publish.yml`, który uruchamia się na tagach wersji (`*.*.*`). Używa zaufanej publikacji OIDC (preferowane — bez długotrwałych sekretów) lub sekretu `NPM_TOKEN`.

Jednorazowa konfiguracja (opcja OIDC):
1. Na npmjs.com otwórz ustawienia pakietu → Trusted Publishers → Add publisher
2. Ustaw właściciela repozytorium, nazwę repozytorium, nazwę workflow: `publish.yml`
3. Nie potrzeba `NPM_TOKEN` w repozytorium

Proces wydania:
```bash
npm run release   # monit o podbicie wersji, aktualizacja CHANGELOG, tag, push → CI publikuje
```

### Odkrywanie node'ów w n8n

n8n odkrywa community node'y na dwa sposoby:
1. **Wyszukiwanie słów kluczowych npm**: n8n przeszukuje npm po `keywords: n8n-community-node-package`
2. **Instalacja ręczna**: użytkownicy instalują przez GUI n8n lub ustawiając zmienną środowiskową `N8N_CUSTOM_EXTENSIONS`

### Weryfikacja dla n8n Cloud (opcjonalna)

Zgłoszenie przez [n8n Creator Portal](https://creators.n8n.io/nodes). Wymagania:
- Licencja MIT
- Brak zewnętrznych zależności pakietów npm (tylko peer deps)
- Zgodność z wytycznymi projektowymi n8n
- Przejście przeglądu jakości i bezpieczeństwa
- Publikacja przez GitHub Actions z provenance (wymagane od 1 maja 2026; wymagany `@n8n/node-cli >= 0.23.0`)

Korzyści: dostępność w panelu node'ów n8n Cloud, znaczek weryfikacji, zwiększona odkrywalność.

---

## 6. Najlepsze praktyki

### Obsługa błędów

**Obsługa błędów per-element jest wymagana** (wymuszana przez regułę ESLint `require-continue-on-fail`):

```typescript
for (let i = 0; i < items.length; i++) {
  try {
    // ... process item
    results.push({ json: responseData, pairedItem: i });
  } catch (error) {
    if (this.continueOnFail()) {
      // Return error in item, don't throw
      results.push({ json: {}, error, pairedItem: i });
    } else {
      // Attach itemIndex for better error UX
      if (error.context) {
        error.context.itemIndex = i;
        throw error;
      }
      throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
    }
  }
}
```

Używaj `NodeOperationError` dla błędów logicznych widocznych dla użytkownika (nieprawidłowe parametry itp.) i `NodeApiError` dla błędów HTTP API. Oba z `n8n-workflow`.

Zawsze dołączaj `pairedItem` do elementów wyjściowych — wymagane, aby wyrażenia `$('NodeName').item` działały w kolejnych node'ach (wymuszane przez regułę `missing-paired-item`).

### Paginacja

**Styl deklaratywny** (zalecany): użyj `routing.send.paginate` i `routing.operations.pagination`:

```typescript
{
  displayName: 'Return All',
  name: 'returnAll',
  type: 'boolean',
  default: false,
  routing: {
    send: {
      paginate: '={{ $value }}',
      type: 'query',
      property: 'per_page',
      value: '100',
    },
    operations: {
      pagination: {
        type: 'generic',
        properties: {
          continue: `={{ !!parseLinkHeader($response.headers?.link).next }}`,
          request: {
            url: `={{ parseLinkHeader($response.headers?.link)?.next ?? $request.url }}`,
          },
        },
      },
    },
  },
},
```

**Styl programistyczny**: ręczna pętla z parametrami zapytania `page`/`offset`:

```typescript
let page = 1;
const results = [];
while (true) {
  const data = await this.helpers.httpRequestWithAuthentication
    .call(this, 'myApi', { url: '/items', qs: { page, page_size: 100 } });
  results.push(...data.results);
  if (!data.next) break;
  page++;
}
```

### Dane binarne (upload/download plików)

Interfejs `IBinaryData`:
```typescript
interface IBinaryData {
  data: string;          // base64 or binary data ID
  mimeType: string;
  fileName?: string;
  fileExtension?: string;
  fileSize?: string;
  id?: string;           // for streamed/stored binary
}
```

**Pobieranie pliku** (np. dokument z Paperless-ngx):
```typescript
const response = await this.helpers.httpRequestWithAuthentication
  .call(this, 'paperlessNgxApi', {
    method: 'GET',
    url: `/api/documents/${id}/download/`,
    responseType: 'arraybuffer',
    encoding: null,
  });

const binaryData = await this.helpers.prepareBinaryData(
  Buffer.from(response as ArrayBuffer),
  'document.pdf',
  'application/pdf',
);

results.push({
  json: { id },
  binary: { data: binaryData },
  pairedItem: i,
});
```

**Wysyłanie pliku** (multipart/form-data):
```typescript
const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i) as string;
const binaryData = this.helpers.assertBinaryData(i, binaryPropertyName);
const binaryBuffer = await this.helpers.getBinaryDataBuffer(i, binaryPropertyName);

const formData = new FormData();
formData.append('document', new Blob([binaryBuffer], { type: binaryData.mimeType }), binaryData.fileName ?? 'upload');

const response = await this.helpers.httpRequestWithAuthentication
  .call(this, 'paperlessNgxApi', {
    method: 'POST',
    url: '/api/documents/post_document/',
    body: formData,
  });
```

`BinaryHelperFunctions` (dostępne na `this.helpers`):
- `prepareBinaryData(buffer, filePath?, mimeType?)` → `Promise<IBinaryData>`
- `getBinaryDataBuffer(itemIndex, propertyName)` → `Promise<Buffer>`
- `assertBinaryData(propertyName, inputIndex?)` → `IBinaryData` (rzuca wyjątek jeśli nie znaleziono)
- `binaryToBuffer(body)` → `Promise<Buffer>`
- `getBinaryStream(binaryDataId)` → `Promise<Readable>`

### Dynamiczny dropdown (`listSearch`)

Dla przeszukiwalnych list rozwijanych wywołujących API (np. wybór typu dokumentu):

```typescript
// In node description:
methods = {
  listSearch: { getDocumentTypes },
};

// In separate file:
export async function getDocumentTypes(
  this: ILoadOptionsFunctions,
  filter?: string,
): Promise<INodeListSearchResult> {
  const response = await this.helpers.httpRequestWithAuthentication
    .call(this, 'paperlessNgxApi', { url: '/api/document_types/' });
  return {
    results: response.results.map((t: any) => ({
      name: t.name,
      value: t.id,
    })),
  };
}

// In property definition:
{
  displayName: 'Document Type',
  name: 'documentType',
  type: 'resourceLocator',
  default: { mode: 'list', value: '' },
  modes: [{
    displayName: 'From List',
    name: 'list',
    type: 'list',
    typeOptions: { searchListMethod: 'getDocumentTypes', searchable: true },
  }],
}
```

### Wersjonowane node'y

Przy wprowadzaniu zmian łamiących kompatybilność w istniejącym node'ie, podnieś wersję zamiast modyfikować w miejscu:

```typescript
description: INodeTypeDescription = {
  version: [1, 2],     // supports both
  defaultVersion: 2,
  // ...
};
```

Lub użyj `VersionedNodeType` z `n8n-workflow` przy większych rozbieżnościach między wersjami.

### Wsparcie dla narzędzi AI

Ustaw `usableAsTool: true` w opisie node'a, aby udostępnić go jako narzędzie AI w node'ach agentowych n8n. Umożliwia to automatyzację sterowaną przez LLM.

---

## Luki i niepewności

- **Framework testowy dla community node'ów**: Monorepo n8n używa jest + `@nodes-testing/node-test-harness` (wewnętrzny). Community node'y nie mają oficjalnego setupu testowego dołączonego do startera. `@n8n/node-cli` używa wewnętrznie vitest. Zarówno jest, jak i vitest będą działać; nie ma narzuconego wyboru.
- **Aktualna wersja n8n**: Najnowszy tag wydania n8n to `stable` (brak tagu semver dostępnego w API wydań GitHub na dzień 2026-04-10). Wersja pakietu `n8n-workflow` to `2.16.0`.
- **`npm create @n8n/node` vs repozytorium starter**: Oba są prawidłowymi punktami wyjścia. Scaffolder CLI jest aktualnie zalecanym podejściem zgodnie z README; repozytorium starter jest przydatne do studiowania pełnej struktury.
- **Zewnętrzne zależności**: Oficjalnie node'y zgłaszane do weryfikacji n8n Cloud muszą mieć "brak zewnętrznych zależności pakietów". Dotyczy to opublikowanego pakietu — dev deps i peer deps są dopuszczalne. Używanie zewnętrznych pakietów npm w `dependencies` (nie devDeps) blokuje akceptację Cloud.

---

## Verifiable Claims

| # | Claim | Value | Source URL | Source Text (verbatim) |
|---|-------|-------|------------|------------------------|
| 1 | n8n-nodes-starter GitHub stars | 1062 | https://github.com/n8n-io/n8n-nodes-starter | `{"stars":1062,"forks":676,...}` (gh API) |
| 2 | n8n-nodes-starter forks | 676 | https://github.com/n8n-io/n8n-nodes-starter | `{"stars":1062,"forks":676,...}` (gh API) |
| 3 | n8n-nodes-starter last updated | 2026-04-10T04:46:54Z | https://github.com/n8n-io/n8n-nodes-starter | `"updated":"2026-04-10T04:46:54Z"` (gh API) |
| 4 | n8n-nodes-starter license | MIT | https://github.com/n8n-io/n8n-nodes-starter | `"license":"MIT"` (gh API) |
| 5 | @n8n/node-cli version (in n8n monorepo) | 0.26.0 | https://github.com/n8n-io/n8n/blob/master/packages/@n8n/node-cli/package.json | `"version": "0.26.0"` |
| 6 | n8n-workflow package version | 2.16.0 | https://github.com/n8n-io/n8n/blob/master/packages/workflow/package.json | `"version": "2.16.0"` |
| 7 | n8nNodesApiVersion current value | 1 | n8n-nodes-starter package.json | `"n8nNodesApiVersion": 1` |
| 8 | npm provenance required from | May 1, 2026 | n8n-nodes-starter publish.yml | "Starting May 1 2026, n8n requires all community nodes to be published via GitHub Actions with npm provenance statements." |
| 9 | @n8n/node-cli min version for provenance | 0.23.0 | n8n-nodes-starter publish.yml | "@n8n/node-cli ≥ 0.23.0 is required. Earlier versions do not support the provenance flag" |
| 10 | Required npm keyword for discovery | `n8n-community-node-package` | n8n-nodes-starter package.json | `"keywords": ["n8n-community-node-package"]` |
| 11 | TypeScript target for node compilation | es2019 | n8n-nodes-starter tsconfig.json | `"target": "es2019"` |
| 12 | Node.js minimum version required | v22 | n8n-nodes-starter README | "Node.js (v22 or higher) and npm" |
| 13 | n8n latest release tag | stable | https://github.com/n8n-io/n8n/releases | `{"tag":"stable","date":"2026-04-10T09:30:55Z"}` (gh API) |

---

## Skonsultowane źródła

1. [n8n-nodes-starter README](https://github.com/n8n-io/n8n-nodes-starter/blob/master/README.md) — pełny przewodnik deweloperski, narzędzia, proces publikacji
2. [n8n-nodes-starter package.json](https://github.com/n8n-io/n8n-nodes-starter/blob/master/package.json) — kanoniczna struktura package.json z blokiem konfiguracji n8n
3. [n8n-nodes-starter tsconfig.json](https://github.com/n8n-io/n8n-nodes-starter/blob/master/tsconfig.json) — opcje kompilatora TypeScript
4. [n8n-nodes-starter publish.yml](https://github.com/n8n-io/n8n-nodes-starter/blob/master/.github/workflows/publish.yml) — workflow publikacji GitHub Actions z provenance
5. [Example.node.ts](https://github.com/n8n-io/n8n-nodes-starter/blob/master/nodes/Example/Example.node.ts) — minimalny programistyczny node ze wzorcem obsługi błędów
6. [GithubIssues.node.ts](https://github.com/n8n-io/n8n-nodes-starter/blob/master/nodes/GithubIssues/GithubIssues.node.ts) — produkcyjny deklaratywny node z wieloma metodami autoryzacji
7. [GithubIssuesApi.credentials.ts](https://github.com/n8n-io/n8n-nodes-starter/blob/master/credentials/GithubIssuesApi.credentials.ts) — wzorzec credential z tokenem API
8. [GithubIssuesOAuth2Api.credentials.ts](https://github.com/n8n-io/n8n-nodes-starter/blob/master/credentials/GithubIssuesOAuth2Api.credentials.ts) — credential OAuth2 rozszerzający wbudowany
9. [n8n-workflow interfaces.ts](https://github.com/n8n-io/n8n/blob/master/packages/workflow/src/interfaces.ts) — interfejsy IBinaryData, BinaryHelperFunctions, INodeExecutionData
10. [N8nTrigger.node.ts](https://github.com/n8n-io/n8n/blob/master/packages/nodes-base/nodes/N8nTrigger/N8nTrigger.node.ts) — wzorzec trigger node z ITriggerFunctions
11. [@n8n/node-cli build.ts](https://github.com/n8n-io/n8n/blob/master/packages/@n8n/node-cli/src/commands/build.ts) — pipeline budowania (tsc + kopiowanie zasobów)
12. [@n8n/eslint-plugin-community-nodes rules/index.ts](https://github.com/n8n-io/n8n/blob/master/packages/@n8n/eslint-plugin-community-nodes/src/rules/index.ts) — pełna lista wymuszanych reguł lint
