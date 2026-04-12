import type { IExecuteFunctions, IBinaryData } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import {
  documentDownload,
  documentGetThumbnail,
} from "../../../../nodes/PaperlessNgx/actions/document";

const BASE_URL = "http://localhost:8000";
const CREDENTIALS = { apiToken: "test-token", baseUrl: BASE_URL };

function makeNodeStub() {
  return {
    id: "test-node",
    name: "PaperlessNgx",
    type: "test",
    typeVersion: 1,
  };
}

const MOCK_BINARY_DATA: IBinaryData = {
  mimeType: "application/pdf",
  fileType: "pdf",
  fileName: "document.pdf",
  data: "ZmFrZS1wZGYtY29udGVudA==",
};

const MOCK_WEBP_BINARY_DATA: IBinaryData = {
  mimeType: "image/webp",
  fileType: "image",
  fileName: "thumbnail.webp",
  data: "ZmFrZS13ZWJw",
};

// ---------------------------------------------------------------------------
// documentDownload
// ---------------------------------------------------------------------------

describe("documentDownload", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.getCredentials.mockResolvedValue(CREDENTIALS);
    ctx.continueOnFail.mockReturnValue(false);
  });

  it("calls httpRequestWithAuthentication with GET /api/documents/{id}/download/ and arraybuffer responseType", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("downloadOriginal", 0)
      .mockReturnValue(false);
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(
      Buffer.from("fake-pdf-content"),
    );
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_BINARY_DATA);

    await documentDownload.call(ctx, 0);

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledWith(
      "paperlessNgxApi",
      expect.objectContaining({
        method: "GET",
        url: `${BASE_URL}/api/documents/42/download/`,
        responseType: "arraybuffer",
      }),
    );
  });

  it("does not add original=true query param when downloadOriginal=false", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("downloadOriginal", 0)
      .mockReturnValue(false);
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(
      Buffer.from("fake-pdf-content"),
    );
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_BINARY_DATA);

    await documentDownload.call(ctx, 0);

    const callOptions = (ctx.helpers.httpRequestWithAuthentication as jest.Mock)
      .mock.calls[0]?.[1];
    const qs = callOptions?.qs ?? {};
    expect(qs.original).toBeUndefined();
  });

  it("adds original=true query param when downloadOriginal=true", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("downloadOriginal", 0)
      .mockReturnValue(true);
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(
      Buffer.from("fake-pdf-content"),
    );
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_BINARY_DATA);

    await documentDownload.call(ctx, 0);

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledWith(
      "paperlessNgxApi",
      expect.objectContaining({
        qs: expect.objectContaining({ original: true }),
      }),
    );
  });

  it("calls prepareBinaryData with the buffer, a filename, and application/pdf mime type", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("downloadOriginal", 0)
      .mockReturnValue(false);
    const fakeBuffer = Buffer.from("fake-pdf-content");
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(fakeBuffer);
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_BINARY_DATA);

    await documentDownload.call(ctx, 0);

    expect(ctx.helpers.prepareBinaryData).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.any(String),
      "application/pdf",
    );
  });

  it('returns output item with binary property named "data" containing the IBinaryData', async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("downloadOriginal", 0)
      .mockReturnValue(false);
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(
      Buffer.from("fake-pdf-content"),
    );
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_BINARY_DATA);

    const results = await documentDownload.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.binary).toEqual({ data: MOCK_BINARY_DATA });
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("documentId", 3).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("downloadOriginal", 3)
      .mockReturnValue(false);
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(
      Buffer.from("fake-pdf-content"),
    );
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_BINARY_DATA);

    const results = await documentDownload.call(ctx, 3);

    expect(results[0]).toMatchObject({ pairedItem: 3 });
  });

  it("returns error item when continueOnFail=true and download fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("downloadOriginal", 0)
      .mockReturnValue(false);
    ctx.helpers.httpRequestWithAuthentication.mockRejectedValue(
      new Error("Network error"),
    );

    const results = await documentDownload.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and download fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("downloadOriginal", 0)
      .mockReturnValue(false);
    ctx.helpers.httpRequestWithAuthentication.mockRejectedValue(
      new Error("Forbidden"),
    );

    await expect(documentDownload.call(ctx, 0)).rejects.toThrow();
  });

  it("uses application/octet-stream mime type when downloadOriginal=true", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("downloadOriginal", 0)
      .mockReturnValue(true);
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(
      Buffer.from("fake-original-content"),
    );
    ctx.helpers.prepareBinaryData.mockResolvedValue({
      ...MOCK_BINARY_DATA,
      mimeType: "application/octet-stream",
    });

    await documentDownload.call(ctx, 0);

    expect(ctx.helpers.prepareBinaryData).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.any(String),
      "application/octet-stream",
    );
  });

  it("uses application/pdf mime type when downloadOriginal=false (archived)", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.getNodeParameter
      .calledWith("downloadOriginal", 0)
      .mockReturnValue(false);
    const fakeBuffer = Buffer.from("fake-pdf-content");
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(fakeBuffer);
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_BINARY_DATA);

    await documentDownload.call(ctx, 0);

    expect(ctx.helpers.prepareBinaryData).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.any(String),
      "application/pdf",
    );
  });
});

// ---------------------------------------------------------------------------
// documentGetThumbnail
// ---------------------------------------------------------------------------

describe("documentGetThumbnail", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.getCredentials.mockResolvedValue(CREDENTIALS);
    ctx.continueOnFail.mockReturnValue(false);
  });

  it("calls httpRequestWithAuthentication with GET /api/documents/{id}/thumb/ and arraybuffer responseType", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(
      Buffer.from("fake-webp"),
    );
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_WEBP_BINARY_DATA);

    await documentGetThumbnail.call(ctx, 0);

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledWith(
      "paperlessNgxApi",
      expect.objectContaining({
        method: "GET",
        url: `${BASE_URL}/api/documents/42/thumb/`,
        responseType: "arraybuffer",
      }),
    );
  });

  it("calls prepareBinaryData with image/webp mime type", async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(
      Buffer.from("fake-webp"),
    );
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_WEBP_BINARY_DATA);

    await documentGetThumbnail.call(ctx, 0);

    expect(ctx.helpers.prepareBinaryData).toHaveBeenCalledWith(
      expect.any(Buffer),
      expect.any(String),
      "image/webp",
    );
  });

  it('returns output item with binary property named "data" containing the IBinaryData', async () => {
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(
      Buffer.from("fake-webp"),
    );
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_WEBP_BINARY_DATA);

    const results = await documentGetThumbnail.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.binary).toEqual({ data: MOCK_WEBP_BINARY_DATA });
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("documentId", 5).mockReturnValue(42);
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue(
      Buffer.from("fake-webp"),
    );
    ctx.helpers.prepareBinaryData.mockResolvedValue(MOCK_WEBP_BINARY_DATA);

    const results = await documentGetThumbnail.call(ctx, 5);

    expect(results[0]).toMatchObject({ pairedItem: 5 });
  });

  it("returns error item when continueOnFail=true and thumbnail request fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.helpers.httpRequestWithAuthentication.mockRejectedValue(
      new Error("Not Found"),
    );

    const results = await documentGetThumbnail.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and thumbnail request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("documentId", 0).mockReturnValue(42);
    ctx.helpers.httpRequestWithAuthentication.mockRejectedValue(
      new Error("Server Error"),
    );

    await expect(documentGetThumbnail.call(ctx, 0)).rejects.toThrow();
  });
});
