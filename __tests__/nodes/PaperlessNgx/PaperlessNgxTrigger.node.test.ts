import type {
  ITriggerFunctions,
  INodeExecutionData,
  IDataObject,
  INodeProperties,
} from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import { paperlessApiRequest } from "../../../nodes/PaperlessNgx/transport";

// Import the class under test — this file does not exist yet (Red phase)
import { PaperlessNgxTrigger } from "../../../nodes/PaperlessNgx/PaperlessNgxTrigger.node";

jest.mock("../../../nodes/PaperlessNgx/transport");

const mockPaperlessApiRequest = paperlessApiRequest as jest.MockedFunction<
  typeof paperlessApiRequest
>;

/** Minimal INode stub required by the trigger context. */
function makeNodeStub() {
  return {
    id: "test-node",
    name: "PaperlessNgxTrigger",
    type: "paperlessNgxTrigger",
    typeVersion: 1,
  };
}

/** Sample document fixture — `added` field drives lastTimestamp logic. */
const SAMPLE_DOC_A = {
  id: 1,
  title: "Invoice Jan",
  added: "2024-01-15T10:00:00Z",
  correspondent: null,
  document_type: null,
  tags: [],
};

const SAMPLE_DOC_B = {
  id: 2,
  title: "Invoice Feb",
  added: "2024-02-01T08:00:00Z",
  correspondent: null,
  document_type: null,
  tags: [],
};

/** Paginated response helper. */
function paginatedResult<T>(results: T[]) {
  return { count: results.length, next: null, previous: null, results };
}

// ---------------------------------------------------------------------------
// Description properties
// ---------------------------------------------------------------------------

describe("PaperlessNgxTrigger — description", () => {
  let node: PaperlessNgxTrigger;

  beforeEach(() => {
    node = new PaperlessNgxTrigger();
  });

  it("description.name equals 'paperlessNgxTrigger'", () => {
    expect(node.description.name).toBe("paperlessNgxTrigger");
  });

  it("description.displayName equals 'Paperless-ngx Trigger'", () => {
    expect(node.description.displayName).toBe("Paperless-ngx Trigger");
  });

  it("description.group includes 'trigger'", () => {
    expect(node.description.group).toContain("trigger");
  });

  it("description.inputs is an empty array", () => {
    expect(node.description.inputs).toEqual([]);
  });

  it("description.credentials includes paperlessNgxApi", () => {
    expect(node.description.credentials).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "paperlessNgxApi" }),
      ]),
    );
  });

  it("description.properties includes pollInterval as a number with default 60", () => {
    const pollIntervalProp = node.description.properties.find(
      (p: INodeProperties) => p.name === "pollInterval",
    );
    expect(pollIntervalProp).toBeDefined();
    expect(pollIntervalProp?.type).toBe("number");
    expect(pollIntervalProp?.default).toBe(60);
  });
});

// ---------------------------------------------------------------------------
// trigger() — first run (no lastTimestamp)
// ---------------------------------------------------------------------------

describe("PaperlessNgxTrigger — trigger() first run", () => {
  let node: PaperlessNgxTrigger;
  let ctx: ReturnType<typeof mockDeep<ITriggerFunctions>>;
  let staticData: IDataObject;

  beforeEach(() => {
    jest.useFakeTimers();
    node = new PaperlessNgxTrigger();
    ctx = mockDeep<ITriggerFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<ITriggerFunctions["getNode"]>,
    );

    staticData = {} as IDataObject; // no lastTimestamp
    ctx.getWorkflowStaticData.calledWith("node").mockReturnValue(staticData);
    ctx.getNodeParameter.calledWith("pollInterval", 60).mockReturnValue(60);
    ctx.getNodeParameter.calledWith("tagId", undefined).mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("correspondentId", undefined)
      .mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("documentTypeId", undefined)
      .mockReturnValue(undefined);

    // returnJsonArray converts plain objects to INodeExecutionData[]
    ctx.helpers.returnJsonArray.mockImplementation(
      (items: unknown) =>
        (items as Record<string, unknown>[]).map((json) => ({ json })) as INodeExecutionData[],
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it("polls GET /api/documents/ with ordering=-added and page_size=25 when no lastTimestamp", async () => {
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([SAMPLE_DOC_A]));

    await node.trigger.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({
        ordering: "-added",
        page_size: 25,
      }),
    );
  });

  it("does NOT include added__gte filter on first run", async () => {
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([SAMPLE_DOC_A]));

    await node.trigger.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.not.objectContaining({ added__gte: expect.anything() }),
    );
  });

  it("emits returned documents via this.emit()", async () => {
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([SAMPLE_DOC_A]));

    await node.trigger.call(ctx);

    expect(ctx.emit).toHaveBeenCalledTimes(1);
    expect(ctx.emit).toHaveBeenCalledWith([
      expect.arrayContaining([expect.objectContaining({ json: SAMPLE_DOC_A })]),
    ]);
  });

  it("stores the most recent added value as lastTimestamp in static data", async () => {
    mockPaperlessApiRequest.mockResolvedValue(
      paginatedResult([SAMPLE_DOC_A]),
    );

    await node.trigger.call(ctx);

    expect(staticData["lastTimestamp"]).toBe(SAMPLE_DOC_A.added);
  });

  it("returns ITriggerResponse with a closeFunction", async () => {
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([]));

    const response = await node.trigger.call(ctx);

    expect(response).toHaveProperty("closeFunction");
    expect(typeof response.closeFunction).toBe("function");
  });

  it("closeFunction stops further polling when interval fires after close", async () => {
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([]));

    const response = await node.trigger.call(ctx);
    // Called once on first run
    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(1);

    await response.closeFunction?.();

    // Advancing time should NOT trigger another poll after close
    await jest.advanceTimersByTimeAsync(60_000);
    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// trigger() — subsequent run (has lastTimestamp)
// ---------------------------------------------------------------------------

describe("PaperlessNgxTrigger — trigger() subsequent run", () => {
  const LAST_TS = "2024-01-15T10:00:00Z";
  let node: PaperlessNgxTrigger;
  let ctx: ReturnType<typeof mockDeep<ITriggerFunctions>>;
  let staticData: IDataObject;

  beforeEach(() => {
    jest.useFakeTimers();
    node = new PaperlessNgxTrigger();
    ctx = mockDeep<ITriggerFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<ITriggerFunctions["getNode"]>,
    );

    staticData = { lastTimestamp: LAST_TS } as IDataObject;
    ctx.getWorkflowStaticData.calledWith("node").mockReturnValue(staticData);
    ctx.getNodeParameter.calledWith("pollInterval", 60).mockReturnValue(60);
    ctx.getNodeParameter.calledWith("tagId", undefined).mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("correspondentId", undefined)
      .mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("documentTypeId", undefined)
      .mockReturnValue(undefined);

    ctx.helpers.returnJsonArray.mockImplementation(
      (items: unknown) =>
        (items as Record<string, unknown>[]).map((json) => ({ json })) as INodeExecutionData[],
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it("adds added__gte filter with lastTimestamp value", async () => {
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([SAMPLE_DOC_B]));

    await node.trigger.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ added__gte: LAST_TS }),
    );
  });

  it("emits only documents returned (already filtered by API)", async () => {
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([SAMPLE_DOC_B]));

    await node.trigger.call(ctx);

    expect(ctx.emit).toHaveBeenCalledTimes(1);
    expect(ctx.emit).toHaveBeenCalledWith([
      expect.arrayContaining([expect.objectContaining({ json: SAMPLE_DOC_B })]),
    ]);
  });

  it("updates lastTimestamp to the newest document's added value", async () => {
    mockPaperlessApiRequest.mockResolvedValue(
      paginatedResult([SAMPLE_DOC_B, SAMPLE_DOC_A]),
    );

    await node.trigger.call(ctx);

    // SAMPLE_DOC_B has the later added timestamp
    expect(staticData["lastTimestamp"]).toBe(SAMPLE_DOC_B.added);
  });
});

// ---------------------------------------------------------------------------
// trigger() — no new documents
// ---------------------------------------------------------------------------

describe("PaperlessNgxTrigger — trigger() no new documents", () => {
  let node: PaperlessNgxTrigger;
  let ctx: ReturnType<typeof mockDeep<ITriggerFunctions>>;
  let staticData: IDataObject;

  beforeEach(() => {
    jest.useFakeTimers();
    node = new PaperlessNgxTrigger();
    ctx = mockDeep<ITriggerFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<ITriggerFunctions["getNode"]>,
    );

    staticData = { lastTimestamp: "2024-01-15T10:00:00Z" } as IDataObject;
    ctx.getWorkflowStaticData.calledWith("node").mockReturnValue(staticData);
    ctx.getNodeParameter.calledWith("pollInterval", 60).mockReturnValue(60);
    ctx.getNodeParameter.calledWith("tagId", undefined).mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("correspondentId", undefined)
      .mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("documentTypeId", undefined)
      .mockReturnValue(undefined);

    ctx.helpers.returnJsonArray.mockImplementation(
      (items: unknown) =>
        (items as Record<string, unknown>[]).map((json) => ({ json })) as INodeExecutionData[],
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it("does NOT call emit when API returns empty results", async () => {
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([]));

    await node.trigger.call(ctx);

    expect(ctx.emit).not.toHaveBeenCalled();
  });

  it("leaves lastTimestamp unchanged when no documents are returned", async () => {
    const originalTs = staticData["lastTimestamp"];
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([]));

    await node.trigger.call(ctx);

    expect(staticData["lastTimestamp"]).toBe(originalTs);
  });
});

// ---------------------------------------------------------------------------
// trigger() — optional filters
// ---------------------------------------------------------------------------

describe("PaperlessNgxTrigger — trigger() with optional filters", () => {
  let node: PaperlessNgxTrigger;
  let ctx: ReturnType<typeof mockDeep<ITriggerFunctions>>;

  beforeEach(() => {
    jest.useFakeTimers();
    node = new PaperlessNgxTrigger();
    ctx = mockDeep<ITriggerFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<ITriggerFunctions["getNode"]>,
    );

    ctx.getWorkflowStaticData.calledWith("node").mockReturnValue({});
    ctx.getNodeParameter.calledWith("pollInterval", 60).mockReturnValue(60);

    ctx.helpers.returnJsonArray.mockImplementation(
      (items: unknown) =>
        (items as Record<string, unknown>[]).map((json) => ({ json })) as INodeExecutionData[],
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it("adds tags__id__all filter when tagId is set", async () => {
    ctx.getNodeParameter.calledWith("tagId", undefined).mockReturnValue(5);
    ctx.getNodeParameter
      .calledWith("correspondentId", undefined)
      .mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("documentTypeId", undefined)
      .mockReturnValue(undefined);
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([]));

    await node.trigger.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ tags__id__all: 5 }),
    );
  });

  it("adds correspondent__id filter when correspondentId is set", async () => {
    ctx.getNodeParameter.calledWith("tagId", undefined).mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("correspondentId", undefined)
      .mockReturnValue(3);
    ctx.getNodeParameter
      .calledWith("documentTypeId", undefined)
      .mockReturnValue(undefined);
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([]));

    await node.trigger.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ correspondent__id: 3 }),
    );
  });

  it("adds document_type__id filter when documentTypeId is set", async () => {
    ctx.getNodeParameter.calledWith("tagId", undefined).mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("correspondentId", undefined)
      .mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("documentTypeId", undefined)
      .mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([]));

    await node.trigger.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({ document_type__id: 7 }),
    );
  });

  it("combines all optional filters with added__gte when lastTimestamp exists", async () => {
    const staticData: IDataObject = { lastTimestamp: "2024-01-15T10:00:00Z" };
    ctx.getWorkflowStaticData.calledWith("node").mockReturnValue(staticData);
    ctx.getNodeParameter.calledWith("tagId", undefined).mockReturnValue(5);
    ctx.getNodeParameter
      .calledWith("correspondentId", undefined)
      .mockReturnValue(3);
    ctx.getNodeParameter
      .calledWith("documentTypeId", undefined)
      .mockReturnValue(7);
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([]));

    await node.trigger.call(ctx);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/documents/",
      undefined,
      expect.objectContaining({
        added__gte: "2024-01-15T10:00:00Z",
        tags__id__all: 5,
        correspondent__id: 3,
        document_type__id: 7,
      }),
    );
  });
});

// ---------------------------------------------------------------------------
// trigger() — manual / immediate first execution
// ---------------------------------------------------------------------------

describe("PaperlessNgxTrigger — trigger() manual execution", () => {
  let node: PaperlessNgxTrigger;
  let ctx: ReturnType<typeof mockDeep<ITriggerFunctions>>;

  beforeEach(() => {
    jest.useFakeTimers();
    node = new PaperlessNgxTrigger();
    ctx = mockDeep<ITriggerFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<ITriggerFunctions["getNode"]>,
    );

    ctx.getWorkflowStaticData.calledWith("node").mockReturnValue({});
    ctx.getNodeParameter.calledWith("pollInterval", 60).mockReturnValue(60);
    ctx.getNodeParameter.calledWith("tagId", undefined).mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("correspondentId", undefined)
      .mockReturnValue(undefined);
    ctx.getNodeParameter
      .calledWith("documentTypeId", undefined)
      .mockReturnValue(undefined);

    ctx.helpers.returnJsonArray.mockImplementation(
      (items: unknown) =>
        (items as Record<string, unknown>[]).map((json) => ({ json })) as INodeExecutionData[],
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it("executes the poll immediately on first call before interval fires", async () => {
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([SAMPLE_DOC_A]));

    await node.trigger.call(ctx);

    // API must have been called once synchronously (before any timer advances)
    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(1);
  });

  it("polls again when the interval fires (default 60s)", async () => {
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([]));

    await node.trigger.call(ctx);
    // First poll happened on trigger() call
    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(1);

    // Advance time by the default interval
    await jest.advanceTimersByTimeAsync(60_000);
    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(2);
  });

  it("uses pollInterval in seconds converted to milliseconds for the interval", async () => {
    ctx.getNodeParameter.calledWith("pollInterval", 60).mockReturnValue(120);
    mockPaperlessApiRequest.mockResolvedValue(paginatedResult([]));

    await node.trigger.call(ctx);
    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(1);

    // 119 999 ms — should NOT have fired yet
    await jest.advanceTimersByTimeAsync(119_999);
    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(1);

    // 1 more ms — now it fires
    await jest.advanceTimersByTimeAsync(1);
    expect(mockPaperlessApiRequest).toHaveBeenCalledTimes(2);
  });
});
