import type { IExecuteFunctions } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import { NodeOperationError } from "n8n-workflow";
import {
  paperlessApiRequest,
  paperlessApiRequestAllItems,
} from "../../../../nodes/PaperlessNgx/transport";
import {
  tagList,
  tagGet,
  tagCreate,
  tagUpdate,
  tagDelete,
} from "../../../../nodes/PaperlessNgx/actions/tag";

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

const SAMPLE_TAG = {
  id: 7,
  slug: "invoices",
  name: "Invoices",
  color: "#a6cee3",
  text_color: "#000000",
  match: "",
  matching_algorithm: 0,
  is_insensitive: false,
  is_inbox_tag: false,
  document_count: 12,
  owner: null,
  parent: null,
  children: [],
  permissions: { view: { users: [], groups: [] }, change: { users: [], groups: [] } },
  user_can_change: true,
};

// ---------------------------------------------------------------------------
// tagList
// ---------------------------------------------------------------------------

describe("tagList", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequestAllItems with GET /api/tags/ when returnAll=true", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockResolvedValue([SAMPLE_TAG]);

    await tagList.call(ctx, 0);

    expect(mockPaperlessApiRequestAllItems).toHaveBeenCalledWith(
      "GET",
      "/api/tags/",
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
      results: [SAMPLE_TAG],
    });

    await tagList.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/tags/",
      undefined,
      expect.objectContaining({ page_size: 25 }),
    );
    expect(mockPaperlessApiRequestAllItems).not.toHaveBeenCalled();
  });

  it("output items have pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockResolvedValue([SAMPLE_TAG]);

    const results = await tagList.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns empty array when no tags found", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockResolvedValue([]);

    const results = await tagList.call(ctx, 0);

    expect(results).toEqual([]);
  });

  it("returns error item when continueOnFail=true and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    const error = new Error("Network error");
    mockPaperlessApiRequestAllItems.mockRejectedValue(error);

    const results = await tagList.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(true);
    mockPaperlessApiRequestAllItems.mockRejectedValue(new Error("API down"));

    await expect(tagList.call(ctx, 0)).rejects.toThrow();
  });

  it("returns empty array when returnAll=false and response has no results array", async () => {
    ctx.getNodeParameter.calledWith("returnAll", 0).mockReturnValue(false);
    ctx.getNodeParameter.calledWith("limit", 0, 50).mockReturnValue(10);
    mockPaperlessApiRequest.mockResolvedValue({ count: 0 });

    const results = await tagList.call(ctx, 0);

    expect(results).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// tagGet
// ---------------------------------------------------------------------------

describe("tagGet", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with GET /api/tags/{id}/", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    await tagGet.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith("GET", "/api/tags/7/");
  });

  it("returns full tag JSON in output item", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    const results = await tagGet.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_TAG);
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    const results = await tagGet.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and tag not found", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(999);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await tagGet.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(999);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    await expect(tagGet.call(ctx, 0)).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// tagCreate
// ---------------------------------------------------------------------------

describe("tagCreate", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with POST /api/tags/ and name in body", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoices");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    await tagCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/tags/",
      expect.objectContaining({ name: "Invoices" }),
    );
  });

  it("maps isInboxTag to is_inbox_tag in body", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Inbox");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ isInboxTag: true });
    mockPaperlessApiRequest.mockResolvedValue({ ...SAMPLE_TAG, is_inbox_tag: true });

    await tagCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/tags/",
      expect.objectContaining({ is_inbox_tag: true }),
    );
  });

  it("maps matchingAlgorithm to matching_algorithm in body", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Auto-tag");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ matchingAlgorithm: 6 });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    await tagCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/tags/",
      expect.objectContaining({ matching_algorithm: 6 }),
    );
  });

  it("maps isInsensitive to is_insensitive in body", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Case-insensitive");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ isInsensitive: true });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    await tagCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/tags/",
      expect.objectContaining({ is_insensitive: true }),
    );
  });

  it("passes color and match from additionalFields unchanged", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Colored");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({ color: "#ff0000", match: "invoice" });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    await tagCreate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "POST",
      "/api/tags/",
      expect.objectContaining({ color: "#ff0000", match: "invoice" }),
    );
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("New Tag");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    const results = await tagCreate.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns created tag JSON in output item", async () => {
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoices");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    const results = await tagCreate.call(ctx, 0);

    expect(results[0]!.json).toEqual(SAMPLE_TAG);
  });

  it("rethrows when continueOnFail=false and POST fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoices");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Server Error"));

    await expect(tagCreate.call(ctx, 0)).rejects.toThrow("Server Error");
  });

  it("passes through NodeOperationError unchanged in continueOnFail=true branch", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("name", 0).mockReturnValue("Invoices");
    ctx.getNodeParameter
      .calledWith("additionalFields", 0, {})
      .mockReturnValue({});
    const nodeError = new NodeOperationError(
      ctx.getNode() as ReturnType<IExecuteFunctions["getNode"]>,
      "already wrapped",
    );
    mockPaperlessApiRequest.mockRejectedValue(nodeError);

    const results = await tagCreate.call(ctx, 0);

    expect(results[0]).toHaveProperty("error");
    expect(results[0]!.error).toBeInstanceOf(NodeOperationError);
  });
});

// ---------------------------------------------------------------------------
// tagUpdate
// ---------------------------------------------------------------------------

describe("tagUpdate", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with PATCH /api/tags/{id}/", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    await tagUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/tags/7/",
      expect.any(Object),
    );
  });

  it("sends name in PATCH body when provided in updateFields", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ name: "Renamed Tag" });
    mockPaperlessApiRequest.mockResolvedValue({ ...SAMPLE_TAG, name: "Renamed Tag" });

    await tagUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/tags/7/",
      expect.objectContaining({ name: "Renamed Tag" }),
    );
  });

  it("maps isInboxTag to is_inbox_tag in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ isInboxTag: false });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    await tagUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/tags/7/",
      expect.objectContaining({ is_inbox_tag: false }),
    );
  });

  it("maps matchingAlgorithm to matching_algorithm in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ matchingAlgorithm: 3 });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    await tagUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/tags/7/",
      expect.objectContaining({ matching_algorithm: 3 }),
    );
  });

  it("maps isInsensitive to is_insensitive in PATCH body", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({ isInsensitive: true });
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    await tagUpdate.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "PATCH",
      "/api/tags/7/",
      expect.objectContaining({ is_insensitive: true }),
    );
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockResolvedValue(SAMPLE_TAG);

    const results = await tagUpdate.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns error item when continueOnFail=true and update fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(999);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await tagUpdate.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and PATCH fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    ctx.getNodeParameter
      .calledWith("updateFields", 0, {})
      .mockReturnValue({});
    mockPaperlessApiRequest.mockRejectedValue(new Error("Server Error"));

    await expect(tagUpdate.call(ctx, 0)).rejects.toThrow("Server Error");
  });
});

// ---------------------------------------------------------------------------
// tagDelete
// ---------------------------------------------------------------------------

describe("tagDelete", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with DELETE /api/tags/{id}/", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    await tagDelete.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "DELETE",
      "/api/tags/7/",
    );
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    const results = await tagDelete.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("returns success indicator in output item json", async () => {
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(undefined);

    const results = await tagDelete.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toMatchObject({ success: true });
  });

  it("returns error item when continueOnFail=true and delete fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(999);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    const results = await tagDelete.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("tagId", 0).mockReturnValue(999);
    mockPaperlessApiRequest.mockRejectedValue(new Error("Not Found"));

    await expect(tagDelete.call(ctx, 0)).rejects.toThrow();
  });
});
