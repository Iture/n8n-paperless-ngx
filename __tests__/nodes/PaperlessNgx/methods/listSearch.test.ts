import type { ILoadOptionsFunctions } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import { paperlessApiRequest } from "../../../../nodes/PaperlessNgx/transport";
import {
  getTags,
  getCorrespondents,
  getDocumentTypes,
} from "../../../../nodes/PaperlessNgx/methods/listSearch";

jest.mock("../../../../nodes/PaperlessNgx/transport");

const mockPaperlessApiRequest = paperlessApiRequest as jest.MockedFunction<
  typeof paperlessApiRequest
>;

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const SAMPLE_TAGS = [
  { id: 1, name: "Invoices", slug: "invoices", color: "#a6cee3" },
  { id: 2, name: "Receipts", slug: "receipts", color: "#ff7f00" },
];

const SAMPLE_CORRESPONDENTS = [
  { id: 10, name: "ACME Corp", slug: "acme-corp" },
  { id: 11, name: "Bank of Earth", slug: "bank-of-earth" },
];

const SAMPLE_DOCUMENT_TYPES = [
  { id: 20, name: "Invoice", slug: "invoice" },
  { id: 21, name: "Contract", slug: "contract" },
];

function makeTagResponse(items = SAMPLE_TAGS) {
  return { count: items.length, next: null, previous: null, results: items };
}

function makeCorrespondentResponse(items = SAMPLE_CORRESPONDENTS) {
  return { count: items.length, next: null, previous: null, results: items };
}

function makeDocumentTypeResponse(items = SAMPLE_DOCUMENT_TYPES) {
  return { count: items.length, next: null, previous: null, results: items };
}

// ---------------------------------------------------------------------------
// getTags
// ---------------------------------------------------------------------------

describe("getTags", () => {
  let ctx: ReturnType<typeof mockDeep<ILoadOptionsFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<ILoadOptionsFunctions>();
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with GET /api/tags/ and page_size 100", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeTagResponse());

    await getTags.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/tags/",
      undefined,
      { page_size: 100 },
    );
  });

  it("maps results to {name, value} pairs using tag.name and tag.id", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeTagResponse());

    const result = await getTags.call(ctx);

    expect(result.results).toEqual([
      { name: "Invoices", value: 1 },
      { name: "Receipts", value: 2 },
    ]);
  });

  it("returns INodeListSearchResult shape with results array", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeTagResponse());

    const result = await getTags.call(ctx);

    expect(result).toHaveProperty("results");
    expect(Array.isArray(result.results)).toBe(true);
  });

  it("returns empty results array when API returns no tags", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeTagResponse([]));

    const result = await getTags.call(ctx);

    expect(result.results).toEqual([]);
  });

  it("passes optional filter string to paperlessApiRequest query params", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeTagResponse([SAMPLE_TAGS[0]!]));

    await getTags.call(ctx, "Inv");

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/tags/",
      undefined,
      expect.objectContaining({ name__icontains: "Inv" }),
    );
  });

  it("omits filter param when filter argument is undefined", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeTagResponse());

    await getTags.call(ctx, undefined);

    const callArgs = mockPaperlessApiRequest.mock.calls[0]!;
    const qs = callArgs[3] as Record<string, unknown>;
    expect(qs).not.toHaveProperty("name__icontains");
  });

  it("omits filter param when filter argument is empty string", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeTagResponse());

    await getTags.call(ctx, "");

    const callArgs = mockPaperlessApiRequest.mock.calls[0]!;
    const qs = callArgs[3] as Record<string, unknown>;
    expect(qs).not.toHaveProperty("name__icontains");
  });
});

// ---------------------------------------------------------------------------
// getCorrespondents
// ---------------------------------------------------------------------------

describe("getCorrespondents", () => {
  let ctx: ReturnType<typeof mockDeep<ILoadOptionsFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<ILoadOptionsFunctions>();
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with GET /api/correspondents/ and page_size 100", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeCorrespondentResponse());

    await getCorrespondents.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/correspondents/",
      undefined,
      { page_size: 100 },
    );
  });

  it("maps results to {name, value} pairs using correspondent.name and correspondent.id", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeCorrespondentResponse());

    const result = await getCorrespondents.call(ctx);

    expect(result.results).toEqual([
      { name: "ACME Corp", value: 10 },
      { name: "Bank of Earth", value: 11 },
    ]);
  });

  it("returns INodeListSearchResult shape with results array", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeCorrespondentResponse());

    const result = await getCorrespondents.call(ctx);

    expect(result).toHaveProperty("results");
    expect(Array.isArray(result.results)).toBe(true);
  });

  it("returns empty results array when API returns no correspondents", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeCorrespondentResponse([]));

    const result = await getCorrespondents.call(ctx);

    expect(result.results).toEqual([]);
  });

  it("passes optional filter string to paperlessApiRequest query params", async () => {
    mockPaperlessApiRequest.mockResolvedValue(
      makeCorrespondentResponse([SAMPLE_CORRESPONDENTS[0]!]),
    );

    await getCorrespondents.call(ctx, "ACME");

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/correspondents/",
      undefined,
      expect.objectContaining({ name__icontains: "ACME" }),
    );
  });

  it("omits filter param when filter argument is undefined", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeCorrespondentResponse());

    await getCorrespondents.call(ctx, undefined);

    const callArgs = mockPaperlessApiRequest.mock.calls[0]!;
    const qs = callArgs[3] as Record<string, unknown>;
    expect(qs).not.toHaveProperty("name__icontains");
  });
});

// ---------------------------------------------------------------------------
// getDocumentTypes
// ---------------------------------------------------------------------------

describe("getDocumentTypes", () => {
  let ctx: ReturnType<typeof mockDeep<ILoadOptionsFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<ILoadOptionsFunctions>();
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with GET /api/document_types/ and page_size 100", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeDocumentTypeResponse());

    await getDocumentTypes.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/document_types/",
      undefined,
      { page_size: 100 },
    );
  });

  it("maps results to {name, value} pairs using documentType.name and documentType.id", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeDocumentTypeResponse());

    const result = await getDocumentTypes.call(ctx);

    expect(result.results).toEqual([
      { name: "Invoice", value: 20 },
      { name: "Contract", value: 21 },
    ]);
  });

  it("returns INodeListSearchResult shape with results array", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeDocumentTypeResponse());

    const result = await getDocumentTypes.call(ctx);

    expect(result).toHaveProperty("results");
    expect(Array.isArray(result.results)).toBe(true);
  });

  it("returns empty results array when API returns no document types", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeDocumentTypeResponse([]));

    const result = await getDocumentTypes.call(ctx);

    expect(result.results).toEqual([]);
  });

  it("passes optional filter string to paperlessApiRequest query params", async () => {
    mockPaperlessApiRequest.mockResolvedValue(
      makeDocumentTypeResponse([SAMPLE_DOCUMENT_TYPES[0]!]),
    );

    await getDocumentTypes.call(ctx, "Inv");

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/document_types/",
      undefined,
      expect.objectContaining({ name__icontains: "Inv" }),
    );
  });

  it("omits filter param when filter argument is undefined", async () => {
    mockPaperlessApiRequest.mockResolvedValue(makeDocumentTypeResponse());

    await getDocumentTypes.call(ctx, undefined);

    const callArgs = mockPaperlessApiRequest.mock.calls[0]!;
    const qs = callArgs[3] as Record<string, unknown>;
    expect(qs).not.toHaveProperty("name__icontains");
  });
});
