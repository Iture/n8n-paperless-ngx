import type { IExecuteFunctions } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import {
  documentTagAdd,
  documentTagRemove,
  documentTagSet,
} from "../../../../nodes/PaperlessNgx/actions/documentTag";

jest.mock("../../../../nodes/PaperlessNgx/transport", () => ({
  paperlessApiRequest: jest.fn(),
}));

import { paperlessApiRequest } from "../../../../nodes/PaperlessNgx/transport";

const mockApi = paperlessApiRequest as jest.MockedFunction<typeof paperlessApiRequest>;

const SAMPLE_DOC = { id: 363, title: "Test", tags: [6, 7], document_type: 9 };

function makeCtx(params: Record<string, unknown>) {
  const ctx = mockDeep<IExecuteFunctions>();
  ctx.getNodeParameter.mockImplementation(((name: string) => params[name]) as typeof ctx.getNodeParameter);
  ctx.getNode.mockReturnValue({
    id: "test",
    name: "Test",
    type: "test",
    typeVersion: 1,
  } as ReturnType<IExecuteFunctions["getNode"]>);
  return ctx;
}

describe("documentTagAdd", () => {
  beforeEach(() => mockApi.mockReset());

  it("adds new tags to existing ones", async () => {
    const ctx = makeCtx({ documentId: 363, tags: [1, 3] });
    mockApi.mockResolvedValueOnce(SAMPLE_DOC); // GET
    mockApi.mockResolvedValueOnce({ ...SAMPLE_DOC, tags: [6, 7, 1, 3] }); // PATCH

    const result = await documentTagAdd.call(ctx, 0);

    expect(mockApi).toHaveBeenNthCalledWith(1, "GET", "/api/documents/363/");
    expect(mockApi).toHaveBeenNthCalledWith(2, "PATCH", "/api/documents/363/", {
      tags: [6, 7, 1, 3],
    });
    expect(result[0].json.tags).toEqual([6, 7, 1, 3]);
  });

  it("does not duplicate already present tags", async () => {
    const ctx = makeCtx({ documentId: 363, tags: [6, 3] });
    mockApi.mockResolvedValueOnce(SAMPLE_DOC);
    mockApi.mockResolvedValueOnce({ ...SAMPLE_DOC, tags: [6, 7, 3] });

    await documentTagAdd.call(ctx, 0);

    expect(mockApi).toHaveBeenNthCalledWith(2, "PATCH", "/api/documents/363/", {
      tags: [6, 7, 3],
    });
  });
});

describe("documentTagRemove", () => {
  beforeEach(() => mockApi.mockReset());

  it("removes specified tags", async () => {
    const ctx = makeCtx({ documentId: 363, tags: [7] });
    mockApi.mockResolvedValueOnce(SAMPLE_DOC);
    mockApi.mockResolvedValueOnce({ ...SAMPLE_DOC, tags: [6] });

    const result = await documentTagRemove.call(ctx, 0);

    expect(mockApi).toHaveBeenNthCalledWith(2, "PATCH", "/api/documents/363/", {
      tags: [6],
    });
    expect(result[0].json.tags).toEqual([6]);
  });

  it("ignores tags not present on document", async () => {
    const ctx = makeCtx({ documentId: 363, tags: [99] });
    mockApi.mockResolvedValueOnce(SAMPLE_DOC);
    mockApi.mockResolvedValueOnce(SAMPLE_DOC);

    await documentTagRemove.call(ctx, 0);

    expect(mockApi).toHaveBeenNthCalledWith(2, "PATCH", "/api/documents/363/", {
      tags: [6, 7],
    });
  });
});

describe("documentTagSet", () => {
  beforeEach(() => mockApi.mockReset());

  it("replaces all tags", async () => {
    const ctx = makeCtx({ documentId: 363, tags: [1, 2] });
    mockApi.mockResolvedValueOnce({ ...SAMPLE_DOC, tags: [1, 2] });

    const result = await documentTagSet.call(ctx, 0);

    expect(mockApi).toHaveBeenCalledWith("PATCH", "/api/documents/363/", {
      tags: [1, 2],
    });
    expect(result[0].json.tags).toEqual([1, 2]);
  });

  it("clears all tags with empty array", async () => {
    const ctx = makeCtx({ documentId: 363, tags: [] });
    mockApi.mockResolvedValueOnce({ ...SAMPLE_DOC, tags: [] });

    await documentTagSet.call(ctx, 0);

    expect(mockApi).toHaveBeenCalledWith("PATCH", "/api/documents/363/", {
      tags: [],
    });
  });
});
