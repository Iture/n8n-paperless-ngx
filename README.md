# n8n-nodes-paperless-ngx

n8n community node for [paperless-ngx](https://docs.paperless-ngx.com/) document management system.

Provides Document CRUD, Tag/Correspondent/Document Type management, binary file upload/download, and two trigger modes (webhook + polling) for new document events.

## Installation

This package is not published on npm. Clone the repo, build, and point n8n
at the built package via `N8N_CUSTOM_EXTENSIONS`.

### 1. Build

```bash
git clone https://github.com/kapturm/n8n-nodes-paperless-ngx.git
cd n8n-nodes-paperless-ngx
npm install
npm run build
```

### 2. Copy to target machine

n8n needs **two things** from this repo — the root `package.json` (contains
`n8n.nodes` paths pointing to `dist/...`) and the `dist/` directory (compiled
JS, icons, codex files). Nothing else is needed at runtime.

```
n8n-nodes-paperless-ngx/
├── package.json
└── dist/
    ├── credentials/
    └── nodes/
```

Copy this to the machine running n8n, e.g. to
`/opt/n8n-custom/n8n-nodes-paperless-ngx/`.

### 3. Tell n8n where to find it

Set `N8N_CUSTOM_EXTENSIONS` to the directory containing `package.json` + `dist/`.

#### Docker Compose

```yaml
services:
  n8n:
    image: n8nio/n8n
    environment:
      - N8N_CUSTOM_EXTENSIONS=/home/node/custom-nodes/n8n-nodes-paperless-ngx
    volumes:
      - /opt/n8n-custom/n8n-nodes-paperless-ngx:/home/node/custom-nodes/n8n-nodes-paperless-ngx:ro
```

#### Self-hosted (bare metal / VM)

```bash
export N8N_CUSTOM_EXTENSIONS=/opt/n8n-custom/n8n-nodes-paperless-ngx
n8n start
```

Restart n8n. The three nodes appear in the editor.

### Development

```bash
npm run dev   # starts a local n8n instance that auto-loads this package
# open http://localhost:5678
```

## Credential setup

1. In n8n, go to **Credentials > Add Credential > Paperless-ngx API**
2. Fill in:
   - **API Token** — generate one in paperless-ngx under **Settings > Auth Tokens**
   - **Base URL** — your instance API URL, e.g. `https://paperless.example.com/api`
3. Click **Test** to verify connectivity

## Nodes

### Paperless-ngx (action node)

Main node for interacting with paperless-ngx resources.

| Resource | Operations |
|----------|------------|
| Document | list, get, create, update, delete, download, upload, upload and wait, get thumbnail |
| Document Tags | add, remove, set |
| Tag | list, get, create, update, delete |
| Correspondent | list, get, create, update, delete |
| Document Type | list, get, create, update, delete |
| Task | get status |

Key features:
- **Full-text search** on document list via paperless-ngx search engine
- **Upload and Wait** — uploads a file and polls the task endpoint until processing completes, returning the created document
- **Binary download** — downloads archived PDF, original file, or thumbnail as binary data for use in subsequent nodes
- **Multi-tag assignment** — set, add, or remove tags on documents
- **Dynamic dropdowns** — tags, correspondents, and document types are loaded from your instance

### Paperless-ngx Trigger (polling)

Polls paperless-ngx for new documents at a configurable interval (default: 60 seconds).

Parameters:
- **Poll Interval** — seconds between checks
- **Tag / Correspondent / Document Type** — optional filters

No configuration needed on the paperless-ngx side. Good for simple setups where instant delivery is not required.

### Paperless-ngx Webhook Trigger

Receives instant document events via HTTP POST from a paperless-ngx Workflow.

Parameters:
- **Fetch Full Document** — when enabled, fetches the complete document object from the API (instead of just the webhook payload)

Setup on the paperless-ngx side:
1. Go to **Administration > Workflows**
2. Create a workflow with trigger **Document Added** (or **Document Updated**)
3. Add action **Webhook** with URL: the webhook URL shown in the n8n node (copy from the node's settings)
4. Save the workflow

## Compatibility

- **n8n**: >= 1.0.0
- **paperless-ngx**: tested with v2.x; uses unversioned API for broad compatibility
- **Node.js**: >= 18 (as required by n8n)

## License

MIT
