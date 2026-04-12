import type { IExecuteFunctions, INodeExecutionData } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import {
  paperlessApiRequest,
  paperlessApiRequestAllItems,
} from "../../../../nodes/PaperlessNgx/transport";
import {
  documentList,
  documentGet,
  documentCreate,
  documentUpdate,
  documentDelete,
} from "../../../../nodes/PaperlessNgx/actions/document";

jest.mock("../../../../nodes/PaperlessNgx/transport");

const mockPaperlessApiRequest = paperlessApiRequest as jest.MockedFunction<
  typeof paperlessApiRequest
>;
const mockPaperlessApiRequestAllItems =
  paperlessApiRequestAllItems as jest.MockedFunction<
    typeof paperlessApiRequestAllItems
  >;

/** Minimal INode stub required by NodeApiError and continueOnFail. */
function makeNodeStub() {
  return {
    id: "test-node",
    name: "PaperlessNgx",
    type: "test",
    typeVersion: 1,
  };
}

const SAMPLE_DOCUMENT = {
  id: 42,
  title: "Invoice 2024-01",
  correspondent: 1,
  document_type: 2,
  tags: [3, 4],
  content: "Sample content",
  created: "2024-01-15",
  modified: "2024-01-16T10:00:00Z",
  added: "2024-01-16T10:00:00Z",
  deleted_at: null,
  archive_serial_number: null,
  original_file_name: "invoice.pdf",
  archived_file_name: "invoice_archived.pdf",
  owner: null,
  notes: [],
  custom_fields: [],
  page_count: 2,
  mime_type: "application/pdf",
};

// ---------------------------------------------------------------------------
// documentList
// ---------------------------------------------------------------------------

describe("documentList", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequestAllItems with GET /api/documents/ when returnAll=true", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter.calledWith("filters", 0, {}).mockReturnValue({});
    mockPaperlessApiRequestAllItems.mockResolvedValue([SAMPLE_DOCUMENT]);

    await documentList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.any(Object),
    );
    expect(mockPaperlessApiRequest).not.toHaveBeenCalled();
  });

  it("calls paperlessApiRequest with page_size=10 when returnAll=false and limit=10", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(false);
    ctx.getNodeParameter.calledWith("limit", 0, 50).mockReturnValue(10);
    ctx.getNodeParameter.calledWith("filters", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [SAMPLE_DOCUMENT],
    });

    await documentList.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ page_size: 10 }),
    );
    expect(mockPaperlessApiRequestAllItems).not.toHaveBeenCalled();
  });

  it("passes titleContains as title__icontains query param", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(false);
    ctx.getNodeParameter.calledWith("limit", 0, 50).mockReturnValue(50);
    ctx.getNodeParameter
      .calledWith("filters", 0, {})
      .mockReturnValue({ titleContains: "Invoice" });
    mockPaperlessApiRequest.mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });

    await documentList.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ title__icontains: "Invoice" }),
    );
  });

  it("passes correspondentId as correspondent__id query param", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter
      .calledWith("filters", 0, {})
      .mockReturnValue({ correspondentId: "5" });
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    await documentList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ correspondent__id: "5" }),
    );
  });

  it("passes documentTypeId as document_type__id query param", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter
      .calledWith("filters", 0, {})
      .mockReturnValue({ documentTypeId: "3" });
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    await documentList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ document_type__id: "3" }),
    );
  });

  it("passes tagIds as tags__id__all query param", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter
      .calledWith("filters", 0, {})
      .mockReturnValue({ tagIds: "7" });
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    await documentList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ tags__id__all: "7" }),
    );
  });

  it("passes createdAfter as created__gte query param", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter
      .calledWith("filters", 0, {})
      .mockReturnValue({ createdAfter: "2024-01-01" });
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    await documentList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ created__gte: "2024-01-01" }),
    );
  });

  it("passes createdBefore as created__lte query param", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter
      .calledWith("filters", 0, {})
      .mockReturnValue({ createdBefore: "2024-12-31" });
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    await documentList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ created__lte: "2024-12-31" }),
    );
  });

  it("passes isInInbox as is_in_inbox query param", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter
      .calledWith("filters", 0, {})
      .mockReturnValue({ isInInbox: true });
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    await documentList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ is_in_inbox: true }),
    );
  });

  it("passes ordering query param directly", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter
      .calledWith("filters", 0, {})
      .mockReturnValue({ ordering: "-created" });
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    await documentList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ ordering: "-created" }),
    );
  });

  it("output items have pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter.calledWith("filters", 0, {}).mockReturnValue({});
    mockPaperlessApiRequestAllItems.mockResolvedValue([SAMPLE_DOCUMENT]);

    const results = await documentList.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns empty array when no documents found", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter.calledWith("filters", 0, {}).mockReturnValue({});
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    const results = await documentList.call(ctx, 0);

    expect(results).toEqual([]);
  });

  it("returns error item when continueOnFail=true and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter.calledWith("filters", 0, {}).mockReturnValue({});
    const error = new Error("Network error");
    mockPaperlessApiRequestAllItems.mockRejectedValue(error);

    const results = await documentList.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter.calledWith("filters", 0, {}).mockReturnValue({});
    mockPaperlessApiRequestAllItems.mockRejectedValue(new Error("API down"));

    await expect(documentList.call(ctx, 0)).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// documentGet
// ---------------------------------------------------------------------------

describe("documentGet", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with GET /api/documents/{id}/", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentGet.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/42/",
    );
  });

  it("returns full document JSON in output item", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    const results = await documentGet.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_DOCUMENT);
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    const results = await documentGet.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and document not found", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(999);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await documentGet.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(999);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    await expect(documentGet.call(ctx, 0)).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// documentCreate
// ---------------------------------------------------------------------------

describe("documentCreate", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with PATCH /api/documents/{id}/", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.any(Object),
    );
  });

  it("maps title from additionalFields to PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ title: "New Title" });
    mockPaperlessApiRequest.mockResolvedValue({
      ...SAMPLE_DOCUMENT,
      title: "New Title",
    });

    await documentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ title: "New Title" }),
    );
  });

  it("maps correspondent from additionalFields to PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ correspondent: "3" });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ correspondent: "3" }),
    );
  });

  it("maps documentType to document_type in PATCH body (camelCase → snake_case)", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ documentType: "2" });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ document_type: "2" }),
    );
  });

  it("passes tags array from multiOptions directly to PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ tags: [1, 6, 7] });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ tags: [1, 6, 7] }),
    );
  });

  it("maps empty tags array to empty array", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ tags: [] });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ tags: [] }),
    );
  });

  it("maps customFields to custom_fields in PATCH body (camelCase → snake_case)", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ customFields: '[{"field":1,"value":"abc"}]' });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ custom_fields: '[{"field":1,"value":"abc"}]' }),
    );
  });

  it("maps archiveSerialNumber to archive_serial_number in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ archiveSerialNumber: 1001 });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ archive_serial_number: 1001 }),
    );
  });

  it("maps created from additionalFields to PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ created: "2024-01-15" });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ created: "2024-01-15" }),
    );
  });

  it("returns the patched document JSON in output item", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    const results = await documentCreate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_DOCUMENT);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and PATCH fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Forbidden"));

    const results = await documentCreate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });
});

// ---------------------------------------------------------------------------
// documentUpdate
// ---------------------------------------------------------------------------

describe("documentUpdate", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with PATCH /api/documents/{id}/", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.any(Object),
    );
  });

  it("maps documentType to document_type in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ documentType: "7" });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ document_type: "7" }),
    );
  });

  it("maps archiveSerialNumber to archive_serial_number in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ archiveSerialNumber: 500 });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ archive_serial_number: 500 }),
    );
  });

  it("maps customFields to custom_fields in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ customFields: '[{"field":2,"value":"xyz"}]' });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ custom_fields: '[{"field":2,"value":"xyz"}]' }),
    );
  });

  it("passes title and correspondent directly when present in updateFields", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ title: "Updated", correspondent: "9" });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    await documentUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      expect.objectContaining({ title: "Updated", correspondent: "9" }),
    );
  });

  it("returns the updated document JSON in output item with pairedItem", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    const results = await documentUpdate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_DOCUMENT);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and PATCH fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Server Error"));

    const results = await documentUpdate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and PATCH fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    await expect(documentUpdate.call(ctx, 0)).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// documentDelete
// ---------------------------------------------------------------------------

describe("documentDelete", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with DELETE /api/documents/{id}/", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    await documentDelete.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "DELETE",
      "/api/documents/42/",
    );
  });

  it("returns a success item with documentId and deleted=true", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    const results = await documentDelete.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toMatchObject({ id: 42, deleted: true });
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    const results = await documentDelete.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and DELETE fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await documentDelete.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and DELETE fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Forbidden"));

    await expect(documentDelete.call(ctx, 0)).rejects.toThrow();
  });

  it("does not call paperlessApiRequestAllItems", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    await documentDelete.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// documentList — edge case: non-array results in response
// ---------------------------------------------------------------------------

describe("documentList — non-array results edge case", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("returns empty array when response.results is not an array (returnAll=false)", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(false);
    ctx.getNodeParameter.calledWith("limit", 0, 50).mockReturnValue(50);
    ctx.getNodeParameter.calledWith("filters", 0, {}).mockReturnValue({});
    // Malformed response with null results
    mockPaperlessApiRequest.mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: null,
    });

    const results = await documentList.call(ctx, 0);

    expect(results).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// mapFields / mapFilters null and undefined branch coverage
// ---------------------------------------------------------------------------

describe("documentCreate and documentUpdate — null/undefined fields edge cases", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("documentCreate sends empty body when additionalFields is null", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    // getNodeParameter returns null to exercise mapFields(null) → empty object
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue(null as unknown as Record<string, unknown>);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    const results = await documentCreate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      {},
    );
  });

  it("documentUpdate sends empty body when updateFields is undefined", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue(undefined as unknown as Record<string, unknown>);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    const results = await documentUpdate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/documents/42/",
      {},
    );
  });

  it("documentList passes empty qs when filters is null", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    ctx.getNodeParameter
      .calledWith("filters", 0, {})
      .mockReturnValue(null as unknown as Record<string, unknown>);
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    const results = await documentList.call(ctx, 0);

    expect(results).toEqual([]);
    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      {},
    );
  });
});

// ---------------------------------------------------------------------------
// pairedItem contract — all operations must return INodeExecutionData[]
// ---------------------------------------------------------------------------

describe("pairedItem contract", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("documentList output items each have numeric pairedItem", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 2).mockReturnValue(true);
    ctx.getNodeParameter.calledWith("filters", 2, {}).mockReturnValue({});
    mockPaperlessApiRequestAllItems.mockResolvedValue([
      SAMPLE_DOCUMENT,
      { ...SAMPLE_DOCUMENT, id: 43 },
    ]);

    const results = await documentList.call(ctx, 2);

    for (const item of results) {
      expect(typeof (item as INodeExecutionData).pairedItem).toBe("number");
    }
  });

  it("documentGet output item has pairedItem matching the call index", async () => {
    ctx.getNodeParameter.calledWith("documentId", 3).mockReturnValue(42);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    const results = await documentGet.call(ctx, 3);

    expect(results[0]).toMatchObject({ pairedItem: 3 });
  });

  it("documentCreate output item has pairedItem matching the call index", async () => {
    ctx.getNodeParameter.calledWith("documentId", 5).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("additionalFields", 5, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    const results = await documentCreate.call(ctx, 5);

    expect(results[0]).toMatchObject({ pairedItem: 5 });
  });

  it("documentUpdate output item has pairedItem matching the call index", async () => {
    ctx.getNodeParameter.calledWith("documentId", 7).mockReturnValue(42);
    ctx.getNodeParameter.calledWith("updateFields", 7, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT);

    const results = await documentUpdate.call(ctx, 7);

    expect(results[0]).toMatchObject({ pairedItem: 7 });
  });

  it("documentDelete output item has pairedItem matching the call index", async () => {
    ctx.getNodeParameter.calledWith("documentId", 9).mockReturnValue(42);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    const results = await documentDelete.call(ctx, 9);

    expect(results[0]).toMatchObject({ pairedItem: 9 });
  });
});
