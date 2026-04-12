import type { IWebhookFunctions } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import { paperlessApiRequest } from "../../../nodes/PaperlessNgx/transport";

// Mock transport so webhook() tests don't make real HTTP calls
jest.mock("../../../nodes/PaperlessNgx/transport");

const mockPaperlessApiRequest = paperlessApiRequest as jest.MockedFunction<
  typeof paperlessApiRequest
>;

// Import the class under test — this file does not exist yet (Red phase)
import { PaperlessNgxWebhookTrigger } from "../../../nodes/PaperlessNgx/PaperlessNgxWebhookTrigger.node";

/** Minimal INode stub required by n8n internals. */
function makeNodeStub() {
  return {
    id: "webhook-trigger-node",
    name: "PaperlessNgxWebhookTrigger",
    type: "paperlessNgxWebhookTrigger",
    typeVersion: 1,
  };
}

/** Paperless-ngx webhook POST body with placeholder-resolved values. */
const SAMPLE_WEBHOOK_BODY = {
  id: "123",
  title: "Invoice",
  correspondent: "ACME",
  document_type: "Invoice",
  tags: "invoices,inbox",
  added: "2026-01-15T10:00:00Z",
};

/** Full document object returned by GET /api/documents/{id}/ */
const SAMPLE_FULL_DOCUMENT = {
  id: 123,
  title: "Invoice",
  correspondent: 5,
  document_type: 2,
  tags: [1, 3],
  content: "Full document content from OCR",
  created: "2026-01-15",
  modified: "2026-01-16T10:00:00Z",
  added: "2026-01-15T10:00:00Z",
  archive_serial_number: 42,
  original_file_name: "invoice.pdf",
};

// ---------------------------------------------------------------------------
// Description properties
// ---------------------------------------------------------------------------

describe("PaperlessNgxWebhookTrigger — description", () => {
  let node: PaperlessNgxWebhookTrigger;

  beforeEach(() => {
    node = new PaperlessNgxWebhookTrigger();
  });

  it("description.name equals 'paperlessNgxWebhookTrigger'", () => {
    expect(node.description.name).toBe("paperlessNgxWebhookTrigger");
  });

  it("description.group is ['trigger']", () => {
    expect(node.description.group).toEqual(["trigger"]);
  });

  it("description.inputs is [] (trigger nodes have no inputs)", () => {
    expect(node.description.inputs).toEqual([]);
  });

  it("description.webhooks array has a POST entry with responseMode 'onReceived'", () => {
    expect(node.description.webhooks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          httpMethod: "POST",
          responseMode: "onReceived",
        }),
      ]),
    );
  });

  it("description.credentials includes paperlessNgxApi", () => {
    expect(node.description.credentials).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "paperlessNgxApi" }),
      ]),
    );
  });

  it("description.properties is a non-empty array", () => {
    expect(Array.isArray(node.description.properties)).toBe(true);
    expect(node.description.properties.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// webhook() — basic POST (Fetch Full Document disabled)
// ---------------------------------------------------------------------------

describe("PaperlessNgxWebhookTrigger — webhook() basic POST", () => {
  let node: PaperlessNgxWebhookTrigger;
  let ctx: ReturnType<typeof mockDeep<IWebhookFunctions>>;

  beforeEach(() => {
    node = new PaperlessNgxWebhookTrigger();
    ctx = mockDeep<IWebhookFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IWebhookFunctions["getNode"]>,
    );
    ctx.getBodyData.mockReturnValue(SAMPLE_WEBHOOK_BODY);
    ctx.getNodeParameter
      .calledWith("fetchFullDocument", false)
      .mockReturnValue(false);
    mockPaperlessApiRequest.mockReset();
  });

  it("returns workflowData shaped as IWebhookResponseData", async () => {
    const result = await node.webhook.call(ctx);

    expect(result).toHaveProperty("workflowData");
    expect(Array.isArray(result.workflowData)).toBe(true);
  });

  it("workflowData contains a single output lane with one item", async () => {
    const result = await node.webhook.call(ctx);

    expect(result.workflowData).toHaveLength(1);
    expect(result.workflowData![0]).toHaveLength(1);
  });

  it("emits the parsed webhook body as json on the workflow item", async () => {
    const result = await node.webhook.call(ctx);

    expect(result.workflowData![0]![0]!.json).toEqual(SAMPLE_WEBHOOK_BODY);
  });

  it("does not call paperlessApiRequest when fetchFullDocument is false", async () => {
    await node.webhook.call(ctx);

    expect(mockPaperlessApiRequest).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// webhook() — Fetch Full Document enabled
// ---------------------------------------------------------------------------

describe("PaperlessNgxWebhookTrigger — webhook() with Fetch Full Document", () => {
  let node: PaperlessNgxWebhookTrigger;
  let ctx: ReturnType<typeof mockDeep<IWebhookFunctions>>;

  beforeEach(() => {
    node = new PaperlessNgxWebhookTrigger();
    ctx = mockDeep<IWebhookFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IWebhookFunctions["getNode"]>,
    );
    ctx.getBodyData.mockReturnValue(SAMPLE_WEBHOOK_BODY);
    ctx.getNodeParameter
      .calledWith("fetchFullDocument", false)
      .mockReturnValue(true);
    mockPaperlessApiRequest.mockReset();
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_FULL_DOCUMENT);
  });

  it("calls paperlessApiRequest with GET and the document endpoint for the id from body", async () => {
    await node.webhook.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/123/",
    );
  });

  it("emits the full document JSON instead of the raw webhook payload", async () => {
    const result = await node.webhook.call(ctx);

    expect(result.workflowData![0]![0]!.json).toEqual(SAMPLE_FULL_DOCUMENT);
  });

  it("returns workflowData with one lane and one item containing full document", async () => {
    const result = await node.webhook.call(ctx);

    expect(result.workflowData).toHaveLength(1);
    expect(result.workflowData![0]).toHaveLength(1);
    expect(result.workflowData![0]![0]!.json).toMatchObject({ id: 123 });
  });

  it("falls back to raw body data when body has no id field", async () => {
    const bodyWithoutId = { title: "Invoice", correspondent: "ACME" };
    ctx.getBodyData.mockReturnValue(bodyWithoutId);

    const result = await node.webhook.call(ctx);

    expect(mockPaperlessApiRequest).not.toHaveBeenCalled();
    expect(result.workflowData![0]![0]!.json).toEqual(bodyWithoutId);
  });
});

// ---------------------------------------------------------------------------
// webhook() — returns 200 OK (IWebhookResponseData shape)
// ---------------------------------------------------------------------------

describe("PaperlessNgxWebhookTrigger — webhook() returns 200 OK", () => {
  let node: PaperlessNgxWebhookTrigger;
  let ctx: ReturnType<typeof mockDeep<IWebhookFunctions>>;

  beforeEach(() => {
    node = new PaperlessNgxWebhookTrigger();
    ctx = mockDeep<IWebhookFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IWebhookFunctions["getNode"]>,
    );
    ctx.getBodyData.mockReturnValue(SAMPLE_WEBHOOK_BODY);
    ctx.getNodeParameter
      .calledWith("fetchFullDocument", false)
      .mockReturnValue(false);
  });

  it("webhook() resolves to a value (does not reject or throw)", async () => {
    await expect(node.webhook.call(ctx)).resolves.toBeDefined();
  });

  it("returned object has workflowData key (IWebhookResponseData contract)", async () => {
    const result = await node.webhook.call(ctx);

    expect(Object.keys(result)).toContain("workflowData");
  });

  it("workflowData is a 2D array (INodeExecutionData[][])", async () => {
    const result = await node.webhook.call(ctx);

    expect(Array.isArray(result.workflowData)).toBe(true);
    expect(Array.isArray(result.workflowData![0])).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Error handling
// ---------------------------------------------------------------------------

describe("PaperlessNgxWebhookTrigger — webhook() error handling", () => {
  let node: PaperlessNgxWebhookTrigger;
  let ctx: ReturnType<typeof mockDeep<IWebhookFunctions>>;

  beforeEach(() => {
    node = new PaperlessNgxWebhookTrigger();
    ctx = mockDeep<IWebhookFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IWebhookFunctions["getNode"]>,
    );
    ctx.getBodyData.mockReturnValue(SAMPLE_WEBHOOK_BODY);
    ctx.getNodeParameter
      .calledWith("fetchFullDocument", false)
      .mockReturnValue(true);
    mockPaperlessApiRequest.mockReset();
  });

  it("falls back to raw body data when paperlessApiRequest throws", async () => {
    mockPaperlessApiRequest.mockRejectedValue(new Error("Network error"));

    const result = await node.webhook.call(ctx);

    expect(result.workflowData![0]![0]!.json).toEqual(SAMPLE_WEBHOOK_BODY);
  });

  it("does not re-throw API errors — webhook always resolves", async () => {
    mockPaperlessApiRequest.mockRejectedValue(
      new Error("Connection refused"),
    );

    await expect(node.webhook.call(ctx)).resolves.toBeDefined();
  });
});
