import type { IExecuteFunctions, INodeExecutionData, IDataObject } from "n8n-workflow";
import { NodeApiError, NodeOperationError } from "n8n-workflow";
import { paperlessApiRequest, paperlessApiRequestAllItems } from "../transport";

/** Maps camelCase UI field names to snake_case API field names for tags. */
const TAG_FIELD_MAP: Record<string, string> = {
  isInboxTag: "is_inbox_tag",
  matchingAlgorithm: "matching_algorithm",
  isInsensitive: "is_insensitive",
};

/** Normalises a caught value into NodeApiError | NodeOperationError for INodeExecutionData. */
function toNodeError(
  ctx: IExecuteFunctions,
  error: unknown,
): NodeApiError | NodeOperationError {
  if (error instanceof NodeApiError || error instanceof NodeOperationError) {
    return error;
  }
  return new NodeOperationError(ctx.getNode(), error as Error);
}

/** Extracts the raw value from a resourceLocator field. */
function unwrapRl(value: unknown): IDataObject[string] {
  if (
    typeof value === "object" &&
    value !== null &&
    "__rl" in (value as Record<string, unknown>)
  ) {
    return (value as Record<string, unknown>).value as IDataObject[string];
  }
  return value as IDataObject[string];
}

/** Converts a UI fields object to an API body object, applying tag field name mappings. */
function mapTagFields(fields: IDataObject): IDataObject {
  const body: IDataObject = {};
  for (const [key, value] of Object.entries(fields)) {
    const mappedKey = TAG_FIELD_MAP[key] ?? key;
    body[mappedKey] = unwrapRl(value);
  }
  return body;
}

/**
 * List all tags with optional pagination.
 */
export async function tagList(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const returnAll = this.getNodeParameter("returnAll", i) as boolean;

    let tags: unknown[];

    if (returnAll) {
      tags = await paperlessApiRequestAllItems.call(
        this,
        "GET",
        "/api/tags/",
        undefined,
        {},
      );
    } else {
      const limit = this.getNodeParameter("limit", i, 50) as number;
      const response = await paperlessApiRequest.call(this, "GET", "/api/tags/", undefined, {
        page_size: limit,
      });
      const paginated = response as { results: unknown[] };
      tags = Array.isArray(paginated.results) ? paginated.results : [];
    }

    return tags.map((tag) => ({
      json: tag as IDataObject,
      pairedItem: i,
    }));
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Get a single tag by ID.
 */
export async function tagGet(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const tagId = this.getNodeParameter("tagId", i) as number;
    const tag = await paperlessApiRequest.call(this, "GET", `/api/tags/${tagId}/`);

    return [{ json: tag as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Create a new tag.
 */
export async function tagCreate(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const name = this.getNodeParameter("name", i) as string;
    const additionalFields = this.getNodeParameter("additionalFields", i, {}) as IDataObject;
    const body: IDataObject = { name, ...mapTagFields(additionalFields) };

    const tag = await paperlessApiRequest.call(
      this,
      "POST",
      "/api/tags/",
      body as Record<string, unknown>,
    );

    return [{ json: tag as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Update an existing tag via PATCH.
 */
export async function tagUpdate(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const tagId = this.getNodeParameter("tagId", i) as number;
    const updateFields = this.getNodeParameter("updateFields", i, {}) as IDataObject;
    const body = mapTagFields(updateFields);

    const tag = await paperlessApiRequest.call(
      this,
      "PATCH",
      `/api/tags/${tagId}/`,
      body as Record<string, unknown>,
    );

    return [{ json: tag as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Delete a tag by ID.
 */
export async function tagDelete(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const tagId = this.getNodeParameter("tagId", i) as number;
    await paperlessApiRequest.call(this, "DELETE", `/api/tags/${tagId}/`);

    return [{ json: { success: true }, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}
