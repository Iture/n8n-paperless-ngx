import type { IExecuteFunctions, INodeExecutionData } from "n8n-workflow";
import { mockDeep } from "jest-mock-extended";
import { NodeOperationError } from "n8n-workflow";

// Mock all action modules so routing tests don't execute real API calls
jest.mock("../../../nodes/PaperlessNgx/actions/document");
jest.mock("../../../nodes/PaperlessNgx/actions/tag");
jest.mock("../../../nodes/PaperlessNgx/actions/correspondent");
jest.mock("../../../nodes/PaperlessNgx/actions/documentType");
jest.mock("../../../nodes/PaperlessNgx/actions/task");
jest.mock("../../../nodes/PaperlessNgx/methods/listSearch");

import * as documentActions from "../../../nodes/PaperlessNgx/actions/document";
import * as tagActions from "../../../nodes/PaperlessNgx/actions/tag";
import * as correspondentActions from "../../../nodes/PaperlessNgx/actions/correspondent";
import * as documentTypeActions from "../../../nodes/PaperlessNgx/actions/documentType";
import * as taskActions from "../../../nodes/PaperlessNgx/actions/task";

// Import the class under test — this file does not exist yet (Red phase)
import { PaperlessNgx } from "../../../nodes/PaperlessNgx/PaperlessNgx.node";

/** Minimal INode stub required by NodeOperationError and continueOnFail. */
function makeNodeStub() {
  return {
    id: "test-node",
    name: "PaperlessNgx",
    type: "paperlessNgx",
    typeVersion: 1,
  };
}

/** Typed mock helper for action functions. */
type ActionFn = (this: IExecuteFunctions, i: number) => Promise<INodeExecutionData[]>;

function mockedAction(fn: ActionFn): jest.MockedFunction<ActionFn> {
  return fn as jest.MockedFunction<ActionFn>;
}

const EMPTY_OUTPUT: INodeExecutionData[] = [{ json: {}, pairedItem: 0 }];
const DUMMY_ITEM: INodeExecutionData = { json: { id: 1 } };

// ---------------------------------------------------------------------------
// Description properties
// ---------------------------------------------------------------------------

describe("PaperlessNgx — description", () => {
  let node: PaperlessNgx;

  beforeEach(() => {
    node = new PaperlessNgx();
  });

  it("description.name equals 'paperlessNgx'", () => {
    expect(node.description.name).toBe("paperlessNgx");
  });

  it("description.displayName equals 'Paperless-ngx'", () => {
    expect(node.description.displayName).toBe("Paperless-ngx");
  });

  it("description.credentials includes paperlessNgxApi required credential", () => {
    expect(node.description.credentials).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "paperlessNgxApi", required: true }),
      ]),
    );
  });

  it("description.usableAsTool is true", () => {
    expect(node.description.usableAsTool).toBe(true);
  });

  it("description.properties is a non-empty array", () => {
    expect(Array.isArray(node.description.properties)).toBe(true);
    expect(node.description.properties.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Methods registration
// ---------------------------------------------------------------------------

describe("PaperlessNgx — methods.listSearch", () => {
  let node: PaperlessNgx;

  beforeEach(() => {
    node = new PaperlessNgx();
  });

  it("node.methods.listSearch contains getTags", () => {
    expect(node.methods?.listSearch).toHaveProperty("getTags");
  });

  it("node.methods.listSearch contains getCorrespondents", () => {
    expect(node.methods?.listSearch).toHaveProperty("getCorrespondents");
  });

  it("node.methods.listSearch contains getDocumentTypes", () => {
    expect(node.methods?.listSearch).toHaveProperty("getDocumentTypes");
  });
});

// ---------------------------------------------------------------------------
// Router dispatch
// ---------------------------------------------------------------------------

describe("PaperlessNgx — execute() routing", () => {
  let node: PaperlessNgx;
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    node = new PaperlessNgx();
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getInputData.mockReturnValue([DUMMY_ITEM]);

    // Default stubs for all action mocks
    mockedAction(documentActions.documentList).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentActions.documentGet).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentActions.documentCreate).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentActions.documentUpdate).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentActions.documentDelete).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentActions.documentUpload).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentActions.documentUploadAndWait).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentActions.documentDownload).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentActions.documentGetThumbnail).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(tagActions.tagList).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(tagActions.tagGet).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(tagActions.tagCreate).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(tagActions.tagUpdate).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(tagActions.tagDelete).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(correspondentActions.correspondentList).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(correspondentActions.correspondentGet).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(correspondentActions.correspondentCreate).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(correspondentActions.correspondentUpdate).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(correspondentActions.correspondentDelete).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentTypeActions.documentTypeList).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentTypeActions.documentTypeGet).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentTypeActions.documentTypeCreate).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentTypeActions.documentTypeUpdate).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(documentTypeActions.documentTypeDelete).mockResolvedValue(EMPTY_OUTPUT);
    mockedAction(taskActions.taskGetStatus).mockResolvedValue(EMPTY_OUTPUT);
  });

  function setResourceAndOperation(resource: string, operation: string): void {
    ctx.getNodeParameter.calledWith("resource", 0).mockReturnValue(resource);
    ctx.getNodeParameter.calledWith("operation", 0).mockReturnValue(operation);
  }

  it("routes resource=document, operation=list to documentList", async () => {
    setResourceAndOperation("document", "list");

    await node.execute.call(ctx);

    expect(mockedAction(documentActions.documentList)).toHaveBeenCalledWith(0);
  });

  it("routes resource=document, operation=upload to documentUpload", async () => {
    setResourceAndOperation("document", "upload");

    await node.execute.call(ctx);

    expect(mockedAction(documentActions.documentUpload)).toHaveBeenCalledWith(0);
  });

  it("routes resource=document, operation=download to documentDownload", async () => {
    setResourceAndOperation("document", "download");

    await node.execute.call(ctx);

    expect(mockedAction(documentActions.documentDownload)).toHaveBeenCalledWith(0);
  });

  it("routes resource=tag, operation=create to tagCreate", async () => {
    setResourceAndOperation("tag", "create");

    await node.execute.call(ctx);

    expect(mockedAction(tagActions.tagCreate)).toHaveBeenCalledWith(0);
  });

  it("routes resource=correspondent, operation=get to correspondentGet", async () => {
    setResourceAndOperation("correspondent", "get");

    await node.execute.call(ctx);

    expect(mockedAction(correspondentActions.correspondentGet)).toHaveBeenCalledWith(0);
  });

  it("routes resource=documentType, operation=delete to documentTypeDelete", async () => {
    setResourceAndOperation("documentType", "delete");

    await node.execute.call(ctx);

    expect(mockedAction(documentTypeActions.documentTypeDelete)).toHaveBeenCalledWith(0);
  });

  it("routes resource=task, operation=getStatus to taskGetStatus", async () => {
    setResourceAndOperation("task", "getStatus");

    await node.execute.call(ctx);

    expect(mockedAction(taskActions.taskGetStatus)).toHaveBeenCalledWith(0);
  });
});

// ---------------------------------------------------------------------------
// Per-item loop
// ---------------------------------------------------------------------------

describe("PaperlessNgx — execute() processes each input item", () => {
  let node: PaperlessNgx;
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    node = new PaperlessNgx();
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.continueOnFail.mockReturnValue(false);
    mockedAction(tagActions.tagList).mockResolvedValue(EMPTY_OUTPUT);
  });

  it("calls action once per input item", async () => {
    ctx.getInputData.mockReturnValue([
      { json: { id: 1 } },
      { json: { id: 2 } },
      { json: { id: 3 } },
    ]);
    ctx.getNodeParameter.calledWith("resource", 0).mockReturnValue("tag");
    ctx.getNodeParameter.calledWith("resource", 1).mockReturnValue("tag");
    ctx.getNodeParameter.calledWith("resource", 2).mockReturnValue("tag");
    ctx.getNodeParameter.calledWith("operation", 0).mockReturnValue("list");
    ctx.getNodeParameter.calledWith("operation", 1).mockReturnValue("list");
    ctx.getNodeParameter.calledWith("operation", 2).mockReturnValue("list");

    await node.execute.call(ctx);

    const mockTagList = mockedAction(tagActions.tagList);
    expect(mockTagList).toHaveBeenCalledTimes(3);
    expect(mockTagList).toHaveBeenNthCalledWith(1, 0);
    expect(mockTagList).toHaveBeenNthCalledWith(2, 1);
    expect(mockTagList).toHaveBeenNthCalledWith(3, 2);
  });
});

// ---------------------------------------------------------------------------
// Error handling
// ---------------------------------------------------------------------------

describe("PaperlessNgx — execute() error handling", () => {
  let node: PaperlessNgx;
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    node = new PaperlessNgx();
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getNode.mockReturnValue(
      makeNodeStub() as ReturnType<IExecuteFunctions["getNode"]>,
    );
    ctx.getInputData.mockReturnValue([DUMMY_ITEM]);
  });

  it("throws NodeOperationError for unknown resource", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("resource", 0).mockReturnValue("unknownResource");
    ctx.getNodeParameter.calledWith("operation", 0).mockReturnValue("list");

    await expect(node.execute.call(ctx)).rejects.toBeInstanceOf(NodeOperationError);
  });

  it("throws NodeOperationError for unknown operation on known resource", async () => {
    ctx.continueOnFail.mockReturnValue(false);
    ctx.getNodeParameter.calledWith("resource", 0).mockReturnValue("document");
    ctx.getNodeParameter.calledWith("operation", 0).mockReturnValue("unknownOperation");

    await expect(node.execute.call(ctx)).rejects.toBeInstanceOf(NodeOperationError);
  });

  it("returns error item when continueOnFail=true and resource is unknown", async () => {
    ctx.continueOnFail.mockReturnValue(true);
    ctx.getNodeParameter.calledWith("resource", 0).mockReturnValue("unknownResource");
    ctx.getNodeParameter.calledWith("operation", 0).mockReturnValue("list");

    const result = await node.execute.call(ctx);

    expect(result[0]).toHaveLength(1);
    expect(result[0]![0]).toMatchObject({ json: {}, pairedItem: 0 });
    expect(result[0]![0]).toHaveProperty("error");
  });
});
