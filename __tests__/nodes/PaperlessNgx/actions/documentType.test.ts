import type { IExecuteFunctions } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import { NodeOperationError } from "n8n-workflow";
import {
  paperlessApiRequest,
  paperlessApiRequestAllItems,
} from "../../../../nodes/PaperlessNgx/transport";
import {
  documentTypeList,
  documentTypeGet,
  documentTypeCreate,
  documentTypeUpdate,
  documentTypeDelete,
} from "../../../../nodes/PaperlessNgx/actions/documentType";

jest.mock("../../../../nodes/PaperlessNgx/transport");

const mockPaperlessApiRequest = paperlessApiRequest as jest.MockedFunction<
  typeof paperlessApiRequest
>;
const mockPaperlessApiRequestAllItems =
  paperlessApiRequestAllItems as jest.MockedFunction<
    typeof paperlessApiRequestAllItems
  >;

function makeNodeStub() {
  return {
    id: "test-node",
    name: "PaperlessNgx",
    type: "test",
    typeVersion: 1,
  };
}

const SAMPLE_DOCUMENT_TYPE = {
  id: 5,
  name: "Invoice",
  slug: "invoice",
  match: "invoice",
  matching_algorithm: 1,
  is_insensitive: false,
  document_count: 12,
};

// ---------------------------------------------------------------------------
// documentTypeList
// ---------------------------------------------------------------------------

describe("documentTypeList", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequestAllItems with GET /api/document_types/ when returnAll=true", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockResolvedValue([SAMPLE_DOCUMENT_TYPE]);

    await documentTypeList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/document_types/",
      undefined,
      expect.any(Object),
    );
    expect(mockPaperlessApiRequest).not.toHaveBeenCalled();
  });

  it("calls paperlessApiRequest with page_size when returnAll=false", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(false);
    ctx.getNodeParameter.calledWith("limit", 0, 50).mockReturnValue(20);
    mockPaperlessApiRequest.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [SAMPLE_DOCUMENT_TYPE],
    });

    await documentTypeList.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/document_types/",
      undefined,
      expect.objectContaining({ page_size: 20 }),
    );
    expect(mockPaperlessApiRequestAllItems).not.toHaveBeenCalled();
  });

  it("output items have pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockResolvedValue([SAMPLE_DOCUMENT_TYPE]);

    const results = await documentTypeList.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns empty array when no document types found", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    const results = await documentTypeList.call(ctx, 0);

    expect(results).toEqual([]);
  });

  it("returns error item when continueOnFail=true and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockRejectedValue(new Error("Network error"));

    const results = await documentTypeList.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockRejectedValue(new Error("API down"));

    await expect(documentTypeList.call(ctx, 0)).rejects.toThrow();
  });

  it("returns empty array when returnAll=false and response has no results array", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(false);
    ctx.getNodeParameter.calledWith("limit", 0, 50).mockReturnValue(10);
    mockPaperlessApiRequest.mockResolvedValue({ count: 0 });

    const results = await documentTypeList.call(ctx, 0);

    expect(results).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// documentTypeGet
// ---------------------------------------------------------------------------

describe("documentTypeGet", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with GET /api/document_types/{id}/", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    await documentTypeGet.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/document_types/5/",
    );
  });

  it("returns full document type JSON in output item", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    const results = await documentTypeGet.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_DOCUMENT_TYPE);
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    const results = await documentTypeGet.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and document type not found", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(999);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await documentTypeGet.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(999);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    await expect(documentTypeGet.call(ctx, 0)).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// documentTypeCreate
// ---------------------------------------------------------------------------

describe("documentTypeCreate", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with POST /api/document_types/ and name", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoice");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    await documentTypeCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/document_types/",
      expect.objectContaining({ name: "Invoice" }),
    );
  });

  it("maps matchingAlgorithm to matching_algorithm in POST body", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoice");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ matchingAlgorithm: 4 });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    await documentTypeCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/document_types/",
      expect.objectContaining({ matching_algorithm: 4 }),
    );
  });

  it("maps isInsensitive to is_insensitive in POST body", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoice");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ isInsensitive: true });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    await documentTypeCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/document_types/",
      expect.objectContaining({ is_insensitive: true }),
    );
  });

  it("passes match directly to POST body", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoice");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ match: "invoice" });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    await documentTypeCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/document_types/",
      expect.objectContaining({ match: "invoice" }),
    );
  });

  it("returns created document type JSON in output item with pairedItem", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoice");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    const results = await documentTypeCreate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_DOCUMENT_TYPE);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and POST fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoice");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Forbidden"));

    const results = await documentTypeCreate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and POST fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoice");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Server Error"));

    await expect(documentTypeCreate.call(ctx, 0)).rejects.toThrow("Server Error");
  });

  it("passes through NodeOperationError unchanged in continueOnFail=true branch", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoice");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    const nodeError = new NodeOperationError(
      ctx.getNode() as ReturnType<IExecuteFunctions["getNode"]>,
      "already wrapped",
    );
    mockPaperlessApiRequest.mockRejectedValue(nodeError);

    const results = await documentTypeCreate.call(ctx, 0);

    expect(results[0]).toHaveProperty("error");
    expect(results[0]!.error).toBeInstanceOf(NodeOperationError);
  });
});

// ---------------------------------------------------------------------------
// documentTypeUpdate
// ---------------------------------------------------------------------------

describe("documentTypeUpdate", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with PATCH /api/document_types/{id}/", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    await documentTypeUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/document_types/5/",
      expect.any(Object),
    );
  });

  it("maps name from updateFields to PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ name: "Receipt" });
    mockPaperlessApiRequest.mockResolvedValue({
      ...SAMPLE_DOCUMENT_TYPE,
      name: "Receipt",
    });

    await documentTypeUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/document_types/5/",
      expect.objectContaining({ name: "Receipt" }),
    );
  });

  it("maps matchingAlgorithm to matching_algorithm in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ matchingAlgorithm: 6 });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    await documentTypeUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/document_types/5/",
      expect.objectContaining({ matching_algorithm: 6 }),
    );
  });

  it("maps isInsensitive to is_insensitive in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ isInsensitive: true });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    await documentTypeUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/document_types/5/",
      expect.objectContaining({ is_insensitive: true }),
    );
  });

  it("passes match directly to PATCH body", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ match: "receipt" });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    await documentTypeUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/document_types/5/",
      expect.objectContaining({ match: "receipt" }),
    );
  });

  it("returns updated document type JSON in output item with pairedItem", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_DOCUMENT_TYPE);

    const results = await documentTypeUpdate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_DOCUMENT_TYPE);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and PATCH fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await documentTypeUpdate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and PATCH fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    await expect(documentTypeUpdate.call(ctx, 0)).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// documentTypeDelete
// ---------------------------------------------------------------------------

describe("documentTypeDelete", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with DELETE /api/document_types/{id}/", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    await documentTypeDelete.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "DELETE",
      "/api/document_types/5/",
    );
  });

  it("returns success output item with pairedItem", async () => {
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    const results = await documentTypeDelete.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and DELETE fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await documentTypeDelete.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and DELETE fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("documentTypeId", 0).mockReturnValue(5);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    await expect(documentTypeDelete.call(ctx, 0)).rejects.toThrow();
  });
});
