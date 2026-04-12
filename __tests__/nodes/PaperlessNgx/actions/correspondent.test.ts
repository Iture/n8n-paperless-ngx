import type { IExecuteFunctions } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import { NodeOperationError } from "n8n-workflow";
import {
  paperlessApiRequest,
  paperlessApiRequestAllItems,
} from "../../../../nodes/PaperlessNgx/transport";
import {
  correspondentList,
  correspondentGet,
  correspondentCreate,
  correspondentUpdate,
  correspondentDelete,
} from "../../../../nodes/PaperlessNgx/actions/correspondent";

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

const SAMPLE_CORRESPONDENT = {
  id: 7,
  name: "Acme Corp",
  slug: "acme-corp",
  match: "acme",
  matching_algorithm: 1,
  is_insensitive: false,
  document_count: 3,
};

// ---------------------------------------------------------------------------
// correspondentList
// ---------------------------------------------------------------------------

describe("correspondentList", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequestAllItems with GET /api/correspondents/ when returnAll=true", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockResolvedValue([SAMPLE_CORRESPONDENT]);

    await correspondentList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/correspondents/",
      undefined,
      expect.any(Object),
    );
    expect(mockPaperlessApiRequest).not.toHaveBeenCalled();
  });

  it("calls paperlessApiRequest with page_size when returnAll=false", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(false);
    ctx.getNodeParameter.calledWith("limit", 0, 50).mockReturnValue(25);
    mockPaperlessApiRequest.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [SAMPLE_CORRESPONDENT],
    });

    await correspondentList.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/correspondents/",
      undefined,
      expect.objectContaining({ page_size: 25 }),
    );
    expect(mockPaperlessApiRequestAllItems).not.toHaveBeenCalled();
  });

  it("output items have pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockResolvedValue([SAMPLE_CORRESPONDENT]);

    const results = await correspondentList.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns empty array when no correspondents found", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    const results = await correspondentList.call(ctx, 0);

    expect(results).toEqual([]);
  });

  it("returns error item when continueOnFail=true and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockRejectedValue(new Error("Network error"));

    const results = await correspondentList.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockRejectedValue(new Error("API down"));

    await expect(correspondentList.call(ctx, 0)).rejects.toThrow();
  });

  it("returns empty array when returnAll=false and response has no results array", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(false);
    ctx.getNodeParameter.calledWith("limit", 0, 50).mockReturnValue(10);
    mockPaperlessApiRequest.mockResolvedValue({ count: 0 });

    const results = await correspondentList.call(ctx, 0);

    expect(results).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// correspondentGet
// ---------------------------------------------------------------------------

describe("correspondentGet", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with GET /api/correspondents/{id}/", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    await correspondentGet.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/correspondents/7/",
    );
  });

  it("returns full correspondent JSON in output item", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    const results = await correspondentGet.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_CORRESPONDENT);
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    const results = await correspondentGet.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and correspondent not found", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(999);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await correspondentGet.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(999);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    await expect(correspondentGet.call(ctx, 0)).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// correspondentCreate
// ---------------------------------------------------------------------------

describe("correspondentCreate", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with POST /api/correspondents/ and name", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Acme Corp");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    await correspondentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/correspondents/",
      expect.objectContaining({ name: "Acme Corp" }),
    );
  });

  it("maps matchingAlgorithm to matching_algorithm in POST body", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Acme Corp");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ matchingAlgorithm: 2 });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    await correspondentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/correspondents/",
      expect.objectContaining({ matching_algorithm: 2 }),
    );
  });

  it("maps isInsensitive to is_insensitive in POST body", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Acme Corp");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ isInsensitive: true });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    await correspondentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/correspondents/",
      expect.objectContaining({ is_insensitive: true }),
    );
  });

  it("passes match directly to POST body", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Acme Corp");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ match: "acme" });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    await correspondentCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/correspondents/",
      expect.objectContaining({ match: "acme" }),
    );
  });

  it("returns created correspondent JSON in output item with pairedItem", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Acme Corp");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    const results = await correspondentCreate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_CORRESPONDENT);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and POST fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Acme Corp");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Forbidden"));

    const results = await correspondentCreate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and POST fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Acme Corp");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Server Error"));

    await expect(correspondentCreate.call(ctx, 0)).rejects.toThrow("Server Error");
  });

  it("passes through NodeOperationError unchanged in continueOnFail=true branch", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Acme Corp");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    const nodeError = new NodeOperationError(
      ctx.getNode() as ReturnType<IExecuteFunctions["getNode"]>,
      "already wrapped",
    );
    mockPaperlessApiRequest.mockRejectedValue(nodeError);

    const results = await correspondentCreate.call(ctx, 0);

    expect(results[0]).toHaveProperty("error");
    expect(results[0]!.error).toBeInstanceOf(NodeOperationError);
  });
});

// ---------------------------------------------------------------------------
// correspondentUpdate
// ---------------------------------------------------------------------------

describe("correspondentUpdate", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with PATCH /api/correspondents/{id}/", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    await correspondentUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/correspondents/7/",
      expect.any(Object),
    );
  });

  it("maps name from updateFields to PATCH body", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ name: "New Name" });
    mockPaperlessApiRequest.mockResolvedValue({
      ...SAMPLE_CORRESPONDENT,
      name: "New Name",
    });

    await correspondentUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/correspondents/7/",
      expect.objectContaining({ name: "New Name" }),
    );
  });

  it("maps matchingAlgorithm to matching_algorithm in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ matchingAlgorithm: 3 });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    await correspondentUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/correspondents/7/",
      expect.objectContaining({ matching_algorithm: 3 }),
    );
  });

  it("maps isInsensitive to is_insensitive in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ isInsensitive: true });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    await correspondentUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/correspondents/7/",
      expect.objectContaining({ is_insensitive: true }),
    );
  });

  it("passes match directly to PATCH body", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ match: "invoice" });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    await correspondentUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/correspondents/7/",
      expect.objectContaining({ match: "invoice" }),
    );
  });

  it("returns updated correspondent JSON in output item with pairedItem", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_CORRESPONDENT);

    const results = await correspondentUpdate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_CORRESPONDENT);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and PATCH fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await correspondentUpdate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and PATCH fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    ctx.getNodeParameter.calledWith("updateFields", 0, {}).mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    await expect(correspondentUpdate.call(ctx, 0)).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// correspondentDelete
// ---------------------------------------------------------------------------

describe("correspondentDelete", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with DELETE /api/correspondents/{id}/", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    await correspondentDelete.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "DELETE",
      "/api/correspondents/7/",
    );
  });

  it("returns success output item with pairedItem", async () => {
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    const results = await correspondentDelete.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and DELETE fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await correspondentDelete.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and DELETE fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("correspondentId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    await expect(correspondentDelete.call(ctx, 0)).rejects.toThrow();
  });
});
