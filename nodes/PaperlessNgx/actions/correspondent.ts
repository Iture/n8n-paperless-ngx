import type {
  IExecuteFunctions,
  INodeExecutionData,
  IDataObject,
} from "n8n-workflow";
import { NodeApiError, NodeOperationError } from "n8n-workflow";
import { paperlessApiRequest, paperlessApiRequestAllItems } from "../transport";

/** Maps camelCase field names to snake_case API field names. */
const FIELD_MAP: Record<string, string> = {
  matchingAlgorithm: "matching_algorithm",
  isInsensitive: "is_insensitive",
};

/** Normalises a caught value into a typed node error. */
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

/** Converts UI fields object to API body, applying field name mappings. */
function mapFields(fields: IDataObject): IDataObject {
  const body: IDataObject = {};
  for (const [key, value] of Object.entries(fields)) {
    const mappedKey = FIELD_MAP[key] ?? key;
    body[mappedKey] = unwrapRl(value);
  }
  return body;
}

/**
 * List correspondents with optional pagination.
 */
export async function correspondentList(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const returnAll = this.getNodeParameter("returnAll", i) as boolean;

    let correspondents: unknown[];

    if (returnAll) {
      correspondents = await paperlessApiRequestAllItems.call(
        this,
        "GET",
        "/api/correspondents/",
        undefined,
        {},
      );
    } else {
      const limit = this.getNodeParameter("limit", i, 50) as number;
      const response = await paperlessApiRequest.call(
        this,
        "GET",
        "/api/correspondents/",
        undefined,
        { page_size: limit },
      );
      const paginated = response as { results: unknown[] };
      correspondents = Array.isArray(paginated.results)
        ? paginated.results
        : [];
    }

    return correspondents.map((item) => ({
      json: item as IDataObject,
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
 * Get a single correspondent by ID.
 */
export async function correspondentGet(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const correspondentId = this.getNodeParameter("correspondentId", i) as number;
    const correspondent = await paperlessApiRequest.call(
      this,
      "GET",
      `/api/correspondents/${correspondentId}/`,
    );

    return [{ json: correspondent as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Create a new correspondent.
 */
export async function correspondentCreate(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const name = this.getNodeParameter("name", i) as string;
    const additionalFields = this.getNodeParameter(
      "additionalFields",
      i,
      {},
    ) as IDataObject;
    const body: IDataObject = { name, ...mapFields(additionalFields) };

    const correspondent = await paperlessApiRequest.call(
      this,
      "POST",
      "/api/correspondents/",
      body as Record<string, unknown>,
    );

    return [{ json: correspondent as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Update an existing correspondent via PATCH.
 */
export async function correspondentUpdate(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const correspondentId = this.getNodeParameter("correspondentId", i) as number;
    const updateFields = this.getNodeParameter(
      "updateFields",
      i,
      {},
    ) as IDataObject;
    const body = mapFields(updateFields);

    const correspondent = await paperlessApiRequest.call(
      this,
      "PATCH",
      `/api/correspondents/${correspondentId}/`,
      body as Record<string, unknown>,
    );

    return [{ json: correspondent as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Delete a correspondent by ID.
 */
export async function correspondentDelete(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const correspondentId = this.getNodeParameter("correspondentId", i) as number;
    await paperlessApiRequest.call(
      this,
      "DELETE",
      `/api/correspondents/${correspondentId}/`,
    );

    return [{ json: { success: true }, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}
