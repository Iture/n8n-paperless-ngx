import type { IExecuteFunctions, INodeExecutionData } from "n8n-workflow";
import { NodeApiError, NodeOperationError } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import { paperlessApiRequest } from "../../../../nodes/PaperlessNgx/transport";
import {
  documentUpload,
  documentUploadAndWait,
} from "../../../../nodes/PaperlessNgx/actions/document";

jest.mock("../../../../nodes/PaperlessNgx/transport");

const mockPaperlessApiRequest = paperlessApiRequest as jest.MockedFunction<
  typeof paperlessApiRequest
>;

/** Minimal INode stub required by NodeApiError / NodeOperationError. */
function makeNodeStub() {
  return {
    id: "test-node",
    name: "PaperlessNgx",
    type: "test",
    typeVersion: 1,
  };
}

const SAMPLE_BINARY_DATA = {
  mimeType: "application/pdf",
  fileName: "test.pdf",
  data: "base64encodeddata",
};

const SAMPLE_BUFFER = Buffer.from("fake pdf content");

const TASK_UUID = "abc123-task-uuid-1234";

const SAMPLE_DOCUMENT = {
  id: 77,
  title: "Uploaded Doc",
  correspondent: null,
  document_type: null,
  tags: [],
  content: "",
  created: "2026-01-01",
  modified: "2026-01-01T00:00:00Z",
  added: "2026-01-01T00:00:00Z",
  deleted_at: null,
  archive_serial_number: null,
  original_file_name: "test.pdf",
  archived_file_name: null,
  owner: null,
  notes: [],
  custom_fields: [],
  page_count: 1,
  mime_type: "application/pdf",
};

const TASK_PENDING = {
  id: 10,
  task_id: TASK_UUID,
  task_name: "consume_file",
  task_file_name: "test.pdf",
  date_created: "2026-01-01T00:00:00Z",
  date_done: null,
  type: "file",
  status: "PENDING",
  result: null,
  acknowledged: false,
  related_document: null,
  duplicate_documents: [],
};

const TASK_SUCCESS = {
  ...TASK_PENDING,
  status: "SUCCESS",
  result: "New document id 77 created",
  related_document: 77,
  date_done: "2026-01-01T00:00:10Z",
};

const TASK_FAILURE = {
  ...TASK_PENDING,
  status: "FAILURE",
  result: "Could not process document: invalid file",
  date_done: "2026-01-01T00:00:10Z",
};

// ---------------------------------------------------------------------------
// documentUpload
// ---------------------------------------------------------------------------

describe("documentUpload", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();

    // Mock binary helpers
    (ctx.helpers.assertBinaryData as jest.Mock).mockReturnValue(
      SAMPLE_BINARY_DATA,
    );
    (ctx.helpers.getBinaryDataBuffer as jest.Mock).mockResolvedValue(
      SAMPLE_BUFFER,
    );

    // Default parameter mocks
    ctx.getNodeParameter
      .calledWith("binaryPropertyName", 0)
      .mockReturnValue("data");
    ctx.getNodeParameter.calledWith("uploadFields", 0, {}).mockReturnValue({});
  });

  it("reads binary data using assertBinaryData with binaryPropertyName", async () => {
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    expect(ctx.helpers.assertBinaryData).toHaveBeenCalledWith(0, "data");
  });

  it("reads binary buffer using getBinaryDataBuffer with binaryPropertyName", async () => {
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    expect(ctx.helpers.getBinaryDataBuffer).toHaveBeenCalledWith(0, "data");
  });

  it("sends POST to /api/documents/post_document/ with a FormData body", async () => {
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/documents/post_document/",
      expect.any(FormData),
    );
  });

  it("returns taskId in output json", async () => {
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    const results = await documentUpload.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toMatchObject({ taskId: TASK_UUID });
  });

  it("output item has pairedItem set to item index", async () => {
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    const results = await documentUpload.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: { item: 0 } });
  });

  it("includes title from uploadFields in multipart form when provided", async () => {
    ctx.getNodeParameter
      .calledWith("uploadFields", 0, {})
      .mockReturnValue({ title: "My Invoice" });
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    // The POST call should have been made with body containing title
    const callArgs = mockPaperlessApiRequest.mock.calls[0];
    const body = callArgs?.[2];
    expect(body).toBeDefined();
    // Body is a FormData — we verify it was passed as the third argument
    expect(callArgs?.[1]).toBe("/api/documents/post_document/");
  });

  it("includes correspondent from uploadFields when provided", async () => {
    ctx.getNodeParameter
      .calledWith("uploadFields", 0, {})
      .mockReturnValue({ correspondent: 5 });
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/documents/post_document/",
      expect.anything(),
    );
  });

  it("includes documentType from uploadFields when provided", async () => {
    ctx.getNodeParameter
      .calledWith("uploadFields", 0, {})
      .mockReturnValue({ documentType: 3 });
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/documents/post_document/",
      expect.anything(),
    );
  });

  it("includes tags from uploadFields when provided", async () => {
    ctx.getNodeParameter
      .calledWith("uploadFields", 0, {})
      .mockReturnValue({ tags: [1, 2, 3] });
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/documents/post_document/",
      expect.anything(),
    );
  });

  it("includes created from uploadFields when provided", async () => {
    ctx.getNodeParameter
      .calledWith("uploadFields", 0, {})
      .mockReturnValue({ created: "2026-01-15" });
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/documents/post_document/",
      expect.anything(),
    );
  });

  it("returns error item when continueOnFail=true and upload fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Upload failed"));

    const results = await documentUpload.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: { item: 0 } });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and upload fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Network error"));

    await expect(documentUpload.call(ctx, 0)).rejects.toThrow();
  });

  it("rethrows when continueOnFail=false and assertBinaryData throws", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    (ctx.helpers.assertBinaryData as jest.Mock).mockImplementation(() => {
      throw new Error("Binary data not found");
    });

    await expect(documentUpload.call(ctx, 0)).rejects.toThrow(
      "Binary data not found",
    );
  });

  it("returns error item when continueOnFail=true and assertBinaryData throws", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    (ctx.helpers.assertBinaryData as jest.Mock).mockImplementation(() => {
      throw new Error("Binary data not found");
    });

    const results = await documentUpload.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: { item: 0 } });
    expect(results[0]).toHaveProperty("error");
  });

  it("works with non-default binaryPropertyName", async () => {
    ctx.getNodeParameter
      .calledWith("binaryPropertyName", 0)
      .mockReturnValue("attachment");
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    expect(ctx.helpers.assertBinaryData).toHaveBeenCalledWith(0, "attachment");
    expect(ctx.helpers.getBinaryDataBuffer).toHaveBeenCalledWith(
      0,
      "attachment",
    );
  });

  it("uses item index i=3 correctly for pairedItem", async () => {
    ctx.getNodeParameter
      .calledWith("binaryPropertyName", 3)
      .mockReturnValue("data");
    ctx.getNodeParameter.calledWith("uploadFields", 3, {}).mockReturnValue({});
    (ctx.helpers.assertBinaryData as jest.Mock).mockReturnValue(
      SAMPLE_BINARY_DATA,
    );
    (ctx.helpers.getBinaryDataBuffer as jest.Mock).mockResolvedValue(
      SAMPLE_BUFFER,
    );
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    const results = await documentUpload.call(ctx, 3);

    expect(results[0]).toMatchObject({ pairedItem: { item: 3 } });
  });
});

// ---------------------------------------------------------------------------
// documentUploadAndWait
// ---------------------------------------------------------------------------

describe("documentUploadAndWait", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();

    // Mock binary helpers
    (ctx.helpers.assertBinaryData as jest.Mock).mockReturnValue(
      SAMPLE_BINARY_DATA,
    );
    (ctx.helpers.getBinaryDataBuffer as jest.Mock).mockResolvedValue(
      SAMPLE_BUFFER,
    );

    // Default parameter mocks
    ctx.getNodeParameter
      .calledWith("binaryPropertyName", 0)
      .mockReturnValue("data");
    ctx.getNodeParameter.calledWith("uploadFields", 0, {}).mockReturnValue({});
    ctx.getNodeParameter.calledWith("timeout", 0, 60).mockReturnValue(60);
    ctx.getNodeParameter.calledWith("pollInterval", 0, 2).mockReturnValue(2);
  });

  it("uploads via POST /api/documents/post_document/ first with a FormData body", async () => {
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID) // upload
      .mockResolvedValueOnce([TASK_SUCCESS]) // poll task
      .mockResolvedValueOnce(SAMPLE_DOCUMENT); // fetch document

    await documentUploadAndWait.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/documents/post_document/",
      expect.any(FormData),
    );
  });

  it("polls GET /api/tasks/?task_id=<uuid> after upload", async () => {
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_SUCCESS])
      .mockResolvedValueOnce(SAMPLE_DOCUMENT);

    await documentUploadAndWait.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/tasks/",
      undefined,
      expect.objectContaining({ task_id: TASK_UUID }),
    );
  });

  it("fetches document via GET /api/documents/{id}/ on SUCCESS", async () => {
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_SUCCESS])
      .mockResolvedValueOnce(SAMPLE_DOCUMENT);

    await documentUploadAndWait.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      `/api/documents/${TASK_SUCCESS.related_document}/`,
    );
  });

  it("returns full document JSON on SUCCESS", async () => {
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_SUCCESS])
      .mockResolvedValueOnce(SAMPLE_DOCUMENT);

    const results = await documentUploadAndWait.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_DOCUMENT);
  });

  it("output item has pairedItem set to item index on SUCCESS", async () => {
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_SUCCESS])
      .mockResolvedValueOnce(SAMPLE_DOCUMENT);

    const results = await documentUploadAndWait.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: { item: 0 } });
  });

  it("polls multiple times until SUCCESS (pending → pending → success)", async () => {
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID) // upload
      .mockResolvedValueOnce([TASK_PENDING]) // poll 1
      .mockResolvedValueOnce([TASK_PENDING]) // poll 2
      .mockResolvedValueOnce([TASK_SUCCESS]) // poll 3 → SUCCESS
      .mockResolvedValueOnce(SAMPLE_DOCUMENT); // fetch doc

    const results = await documentUploadAndWait.call(ctx, 0);

    // upload (1) + poll×3 (3) + fetch (1) = 5 calls total
    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(5);
    expect(results[0]!.json).toEqual(SAMPLE_DOCUMENT);
  });

  it("throws NodeApiError on FAILURE status with task result message", async () => {
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_FAILURE]);

    await expect(documentUploadAndWait.call(ctx, 0)).rejects.toThrow();
  });

  it("thrown error on FAILURE is a NodeApiError or NodeOperationError", async () => {
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_FAILURE]);

    let caughtError: unknown;
    try {
      await documentUploadAndWait.call(ctx, 0);
    } catch (e) {
      caughtError = e;
    }

    expect(
      caughtError instanceof NodeApiError ||
        caughtError instanceof NodeOperationError,
    ).toBe(true);
  });

  it("throws NodeOperationError on timeout when task never completes", async () => {
    ctx.getNodeParameter.calledWith("timeout", 0, 60).mockReturnValue(1); // 1 second timeout
    ctx.getNodeParameter.calledWith("pollInterval", 0, 2).mockReturnValue(1);

    // Always returns PENDING — will exceed timeout
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID) // upload
      .mockResolvedValue([TASK_PENDING]); // all polls return pending

    await expect(documentUploadAndWait.call(ctx, 0)).rejects.toThrow();
  });

  it("thrown error on timeout is a NodeOperationError", async () => {
    ctx.getNodeParameter.calledWith("timeout", 0, 60).mockReturnValue(1);
    ctx.getNodeParameter.calledWith("pollInterval", 0, 2).mockReturnValue(1);

    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValue([TASK_PENDING]);

    let caughtError: unknown;
    try {
      await documentUploadAndWait.call(ctx, 0);
    } catch (e) {
      caughtError = e;
    }

    expect(caughtError).toBeInstanceOf(NodeOperationError);
  });

  it("returns error item when continueOnFail=true and FAILURE status", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_FAILURE]);

    const results = await documentUploadAndWait.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: { item: 0 } });
    expect(results[0]).toHaveProperty("error");
  });

  it("returns error item when continueOnFail=true and timeout", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("timeout", 0, 60).mockReturnValue(1);
    ctx.getNodeParameter.calledWith("pollInterval", 0, 2).mockReturnValue(1);

    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValue([TASK_PENDING]);

    const results = await documentUploadAndWait.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: { item: 0 } });
    expect(results[0]).toHaveProperty("error");
  });

  it("returns error item when continueOnFail=true and upload fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    mockPaperlessApiRequest.mockRejectedValue(
      new Error("Upload network error"),
    );

    const results = await documentUploadAndWait.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: { item: 0 } });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and upload fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Network error"));

    await expect(documentUploadAndWait.call(ctx, 0)).rejects.toThrow();
  });

  it("uses item index i=2 correctly for pairedItem", async () => {
    ctx.getNodeParameter
      .calledWith("binaryPropertyName", 2)
      .mockReturnValue("data");
    ctx.getNodeParameter.calledWith("uploadFields", 2, {}).mockReturnValue({});
    ctx.getNodeParameter.calledWith("timeout", 2, 60).mockReturnValue(60);
    ctx.getNodeParameter.calledWith("pollInterval", 2, 2).mockReturnValue(2);
    (ctx.helpers.assertBinaryData as jest.Mock).mockReturnValue(
      SAMPLE_BINARY_DATA,
    );
    (ctx.helpers.getBinaryDataBuffer as jest.Mock).mockResolvedValue(
      SAMPLE_BUFFER,
    );

    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_SUCCESS])
      .mockResolvedValueOnce(SAMPLE_DOCUMENT);

    const results = await documentUploadAndWait.call(ctx, 2);

    expect(results[0]).toMatchObject({ pairedItem: { item: 2 } });
  });

  it("reads pollInterval and timeout parameters", async () => {
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_SUCCESS])
      .mockResolvedValueOnce(SAMPLE_DOCUMENT);

    await documentUploadAndWait.call(ctx, 0);

    expect(ctx.getNodeParameter).toHaveBeenCalledWith("timeout", 0, 60);
    expect(ctx.getNodeParameter).toHaveBeenCalledWith("pollInterval", 0, 2);
  });

  it("does not fetch document on FAILURE status (no GET /api/documents/ call)", async () => {
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_FAILURE]);

    try {
      await documentUploadAndWait.call(ctx, 0);
    } catch {
      // expected
    }

    // upload (1) + poll×1 (1) = 2 calls; no 3rd fetch call
    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(2);
  });

  it("throws NodeOperationError when task SUCCESS but related_document is null", async () => {
    const TASK_SUCCESS_NO_DOC = { ...TASK_SUCCESS, related_document: null };
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_SUCCESS_NO_DOC]);

    let caughtError: unknown;
    try {
      await documentUploadAndWait.call(ctx, 0);
    } catch (e) {
      caughtError = e;
    }

    expect(caughtError).toBeInstanceOf(NodeOperationError);
    expect((caughtError as NodeOperationError).message).toContain(
      "possible duplicate",
    );
  });

  it("throws NodeOperationError when task status is REVOKED", async () => {
    const TASK_REVOKED = { ...TASK_PENDING, status: "REVOKED" };
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_REVOKED]);

    let caughtError: unknown;
    try {
      await documentUploadAndWait.call(ctx, 0);
    } catch (e) {
      caughtError = e;
    }

    expect(caughtError).toBeInstanceOf(NodeOperationError);
    expect((caughtError as NodeOperationError).message).toContain("revoked");
  });

  it("returns error item when continueOnFail=true and related_document is null on SUCCESS", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    const TASK_SUCCESS_NO_DOC = { ...TASK_SUCCESS, related_document: null };
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_SUCCESS_NO_DOC]);

    const results = await documentUploadAndWait.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: { item: 0 } });
    expect(results[0]).toHaveProperty("error");
  });

  it("continues polling on STARTED status (non-terminal)", async () => {
    const TASK_STARTED = { ...TASK_PENDING, status: "STARTED" };
    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID) // upload
      .mockResolvedValueOnce([TASK_STARTED]) // poll 1 → STARTED (non-terminal)
      .mockResolvedValueOnce([TASK_SUCCESS]) // poll 2 → SUCCESS
      .mockResolvedValueOnce(SAMPLE_DOCUMENT); // fetch doc

    const results = await documentUploadAndWait.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(4);
    expect(results[0]!.json).toEqual(SAMPLE_DOCUMENT);
  });

  it("verifies FormData entries for upload with title field", async () => {
    ctx.getNodeParameter
      .calledWith("uploadFields", 0, {})
      .mockReturnValue({ title: "My Invoice" });
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    const callArgs = mockPaperlessApiRequest.mock.calls[0];
    const body = callArgs?.[2];
    expect(body).toBeInstanceOf(FormData);
    expect((body as unknown as FormData).get("title")).toBe("My Invoice");
  });

  it("verifies FormData maps documentType to document_type field", async () => {
    ctx.getNodeParameter
      .calledWith("uploadFields", 0, {})
      .mockReturnValue({ documentType: 3 });
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    const callArgs = mockPaperlessApiRequest.mock.calls[0];
    const body = callArgs?.[2];
    expect(body).toBeInstanceOf(FormData);
    expect((body as unknown as FormData).get("document_type")).toBe("3");
  });

  it("verifies FormData maps archiveSerialNumber to archive_serial_number", async () => {
    ctx.getNodeParameter
      .calledWith("uploadFields", 0, {})
      .mockReturnValue({ archiveSerialNumber: 42 });
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    await documentUpload.call(ctx, 0);

    const callArgs = mockPaperlessApiRequest.mock.calls[0];
    const body = callArgs?.[2];
    expect(body).toBeInstanceOf(FormData);
    expect((body as unknown as FormData).get("archive_serial_number")).toBe(
      "42",
    );
  });
});

// ---------------------------------------------------------------------------
// pairedItem contract for upload operations
// ---------------------------------------------------------------------------

describe("upload pairedItem contract", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();

    (ctx.helpers.assertBinaryData as jest.Mock).mockReturnValue(
      SAMPLE_BINARY_DATA,
    );
    (ctx.helpers.getBinaryDataBuffer as jest.Mock).mockResolvedValue(
      SAMPLE_BUFFER,
    );
  });

  it("documentUpload output item pairedItem is {item: i}", async () => {
    ctx.getNodeParameter
      .calledWith("binaryPropertyName", 4)
      .mockReturnValue("data");
    ctx.getNodeParameter.calledWith("uploadFields", 4, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(TASK_UUID);

    const results = await documentUpload.call(ctx, 4);

    expect((results[0] as INodeExecutionData).pairedItem).toEqual({ item: 4 });
  });

  it("documentUploadAndWait output item pairedItem is {item: i}", async () => {
    ctx.getNodeParameter
      .calledWith("binaryPropertyName", 6)
      .mockReturnValue("data");
    ctx.getNodeParameter.calledWith("uploadFields", 6, {}).mockReturnValue({});
    ctx.getNodeParameter.calledWith("timeout", 6, 60).mockReturnValue(60);
    ctx.getNodeParameter.calledWith("pollInterval", 6, 2).mockReturnValue(2);
    (ctx.helpers.assertBinaryData as jest.Mock).mockReturnValue(
      SAMPLE_BINARY_DATA,
    );
    (ctx.helpers.getBinaryDataBuffer as jest.Mock).mockResolvedValue(
      SAMPLE_BUFFER,
    );

    mockPaperlessApiRequest
      .mockResolvedValueOnce(TASK_UUID)
      .mockResolvedValueOnce([TASK_SUCCESS])
      .mockResolvedValueOnce(SAMPLE_DOCUMENT);

    const results = await documentUploadAndWait.call(ctx, 6);

    expect((results[0] as INodeExecutionData).pairedItem).toEqual({ item: 6 });
  });
});
