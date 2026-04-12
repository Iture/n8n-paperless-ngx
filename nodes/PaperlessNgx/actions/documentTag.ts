import type {
  IExecuteFunctions,
  INodeExecutionData,
  IDataObject,
} from "n8n-workflow";
import { NodeApiError, NodeOperationError } from "n8n-workflow";
import { paperlessApiRequest } from "../transport";

function toNodeError(
  ctx: IExecuteFunctions,
  error: unknown,
): NodeApiError | NodeOperationError {
  if (error instanceof NodeApiError || error instanceof NodeOperationError) {
    return error;
  }
  return new NodeOperationError(ctx.getNode(), error as Error);
}

interface DocumentResponse {
  tags: number[];
  [key: string]: unknown;
}

/** Fetches current tags for a document. */
async function getCurrentTags(
  ctx: IExecuteFunctions,
  documentId: number,
): Promise<number[]> {
  const doc = (await paperlessApiRequest.call(
    ctx,
    "GET",
    `/api/documents/${documentId}/`,
  )) as DocumentResponse;
  return Array.isArray(doc.tags) ? doc.tags : [];
}

/** Patches the document with a new tags array and returns the result. */
async function patchTags(
  ctx: IExecuteFunctions,
  documentId: number,
  tags: number[],
): Promise<IDataObject> {
  return (await paperlessApiRequest.call(
    ctx,
    "PATCH",
    `/api/documents/${documentId}/`,
    { tags },
  )) as IDataObject;
}

/**
 * Add tags to a document (merges with existing).
 */
export async function documentTagAdd(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentId = this.getNodeParameter("documentId", i) as number;
    const tagsToAdd = this.getNodeParameter("tags", i) as number[];

    const current = await getCurrentTags(this, documentId);
    const merged = [...new Set([...current, ...tagsToAdd])];
    const result = await patchTags(this, documentId, merged);

    return [{ json: result, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Remove tags from a document.
 */
export async function documentTagRemove(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentId = this.getNodeParameter("documentId", i) as number;
    const tagsToRemove = this.getNodeParameter("tags", i) as number[];

    const current = await getCurrentTags(this, documentId);
    const removeSet = new Set(tagsToRemove);
    const filtered = current.filter((t) => !removeSet.has(t));
    const result = await patchTags(this, documentId, filtered);

    return [{ json: result, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Set (replace) all tags on a document.
 */
export async function documentTagSet(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentId = this.getNodeParameter("documentId", i) as number;
    const tags = this.getNodeParameter("tags", i) as number[];

    const result = await patchTags(this, documentId, tags);

    return [{ json: result, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}
