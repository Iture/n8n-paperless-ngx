import type { IExecuteFunctions, INodeExecutionData } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import { NodeOperationError } from "n8n-workflow";
import { paperlessApiRequest } from "../../../../nodes/PaperlessNgx/transport";
import { taskGetStatus } from "../../../../nodes/PaperlessNgx/actions/task";

jest.mock("../../../../nodes/PaperlessNgx/transport");

const mockPaperlessApiRequest = paperlessApiRequest as jest.MockedFunction<
  typeof paperlessApiRequest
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

const SAMPLE_TASK = {
  id: 1,
  task_id: "550e8400-e29b-41d4-a716-446655440000",
  task_name: "paperless.tasks.consume_file",
  task_file_name: "invoice.pdf",
  date_created: "2024-01-16T10:00:00Z",
  date_done: "2024-01-16T10:00:05Z",
  type: "file",
  status: "SUCCESS" as const,
  result: "Success. New document id 42 created",
  acknowledged: false,
  related_document: 42,
  duplicate_documents: [],
};

const TASK_UUID = "550e8400-e29b-41d4-a716-446655440000";

// ---------------------------------------------------------------------------
// taskGetStatus
// ---------------------------------------------------------------------------

describe("taskGetStatus", () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    jest.clearAllMocks();
  });

  it("calls paperlessApiRequest with GET /api/tasks/ and task_id query param", async () => {
    ctx.getNodeParameter.calledWith("taskId", 0).mockReturnValue(TASK_UUID);
    mockPaperlessApiRequest.mockResolvedValue([SAMPLE_TASK]);

    await taskGetStatus.call(ctx, 0);

    expect(mockPaperlessApiRequest).toHaveBeenCalledWith(
      "GET",
      "/api/tasks/",
      undefined,
      { task_id: TASK_UUID },
    );
  });

  it("returns the first task from the response array", async () => {
    ctx.getNodeParameter.calledWith("taskId", 0).mockReturnValue(TASK_UUID);
    mockPaperlessApiRequest.mockResolvedValue([SAMPLE_TASK]);

    const results = await taskGetStatus.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]!.json).toEqual(SAMPLE_TASK);
  });

  it("output item has pairedItem set to item index", async () => {
    ctx.getNodeParameter.calledWith("taskId", 0).mockReturnValue(TASK_UUID);
    mockPaperlessApiRequest.mockResolvedValue([SAMPLE_TASK]);

    const results = await taskGetStatus.call(ctx, 0);

    expect(results[0]).toMatchObject({ pairedItem: 0 });
  });

  it("output item has pairedItem matching non-zero call index", async () => {
    ctx.getNodeParameter.calledWith("taskId", 4).mockReturnValue(TASK_UUID);
    mockPaperlessApiRequest.mockResolvedValue([SAMPLE_TASK]);

    const results = await taskGetStatus.call(ctx, 4);

    expect(results[0]).toMatchObject({ pairedItem: 4 });
  });

  it("returns empty array when API returns empty array (no matching task)", async () => {
    ctx.getNodeParameter.calledWith("taskId", 0).mockReturnValue(TASK_UUID);
    mockPaperlessApiRequest.mockResolvedValue([]);

    const results = await taskGetStatus.call(ctx, 0);

    expect(results).toEqual([]);
  });

  it("returns error item when continueOnFail=true and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("taskId", 0).mockReturnValue(TASK_UUID);
    const error = new Error("Network error");
    mockPaperlessApiRequest.mockRejectedValue(error);

    const results = await taskGetStatus.call(ctx, 0);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(results[0]).toHaveProperty("error");
  });

  it("rethrows when continueOnFail=false and request fails", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("taskId", 0).mockReturnValue(TASK_UUID);
    mockPaperlessApiRequest.mockRejectedValue(new Error("API down"));

    await expect(taskGetStatus.call(ctx, 0)).rejects.toThrow();
  });

  it("result item json contains all PaperlessTask fields", async () => {
    ctx.getNodeParameter.calledWith("taskId", 0).mockReturnValue(TASK_UUID);
    mockPaperlessApiRequest.mockResolvedValue([SAMPLE_TASK]);

    const results = await taskGetStatus.call(ctx, 0);

    const json = results[0]!.json as typeof SAMPLE_TASK;
    expect(json.task_id).toBe(TASK_UUID);
    expect(json.status).toBe("SUCCESS");
    expect(json.related_document).toBe(42);
  });

  it("pairedItem is a number on each output item", async () => {
    ctx.getNodeParameter.calledWith("taskId", 0).mockReturnValue(TASK_UUID);
    mockPaperlessApiRequest.mockResolvedValue([SAMPLE_TASK]);

    const results = await taskGetStatus.call(ctx, 0);

    for (const item of results) {
      expect(typeof (item as INodeExecutionData).pairedItem).toBe("number");
    }
  });

  it("returns empty array when API returns non-array response", async () => {
    ctx.getNodeParameter.calledWith("taskId", 0).mockReturnValue(TASK_UUID);
    mockPaperlessApiRequest.mockResolvedValue({ count: 0 });

    const results = await taskGetStatus.call(ctx, 0);

    expect(results).toEqual([]);
  });

  it("passes through NodeOperationError unchanged in continueOnFail=true branch", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("taskId", 0).mockReturnValue(TASK_UUID);
    const nodeError = new NodeOperationError(
      ctx.getNode() as ReturnType<IExecuteFunctions["getNode"]>,
      "already wrapped",
    );
    mockPaperlessApiRequest.mockRejectedValue(nodeError);

    const results = await taskGetStatus.call(ctx, 0);

    expect(results[0]).toHaveProperty("error");
    expect(results[0]!.error).toBeInstanceOf(NodeOperationError);
  });
});
