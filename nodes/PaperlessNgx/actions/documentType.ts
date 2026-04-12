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
 * List document types with optional pagination.
 */
export async function documentTypeList(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const returnAll = this.getNodeParameter("returnAll", i) as boolean;

    let documentTypes: unknown[];

    if (returnAll) {
      documentTypes = await paperlessApiRequestAllItems.call(
        this,
        "GET",
        "/api/document_types/",
        undefined,
        {},
      );
    } else {
      const limit = this.getNodeParameter("limit", i, 50) as number;
      const response = await paperlessApiRequest.call(
        this,
        "GET",
        "/api/document_types/",
        undefined,
        { page_size: limit },
      );
      const paginated = response as { results: unknown[] };
      documentTypes = Array.isArray(paginated.results)
        ? paginated.results
        : [];
    }

    return documentTypes.map((item) => ({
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
 * Get a single document type by ID.
 */
export async function documentTypeGet(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentTypeId = this.getNodeParameter("documentTypeId", i) as number;
    const documentType = await paperlessApiRequest.call(
      this,
      "GET",
      `/api/document_types/${documentTypeId}/`,
    );

    return [{ json: documentType as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Create a new document type.
 */
export async function documentTypeCreate(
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

    const documentType = await paperlessApiRequest.call(
      this,
      "POST",
      "/api/document_types/",
      body as Record<string, unknown>,
    );

    return [{ json: documentType as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Update an existing document type via PATCH.
 */
export async function documentTypeUpdate(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentTypeId = this.getNodeParameter("documentTypeId", i) as number;
    const updateFields = this.getNodeParameter(
      "updateFields",
      i,
      {},
    ) as IDataObject;
    const body = mapFields(updateFields);

    const documentType = await paperlessApiRequest.call(
      this,
      "PATCH",
      `/api/document_types/${documentTypeId}/`,
      body as Record<string, unknown>,
    );

    return [{ json: documentType as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Delete a document type by ID.
 */
export async function documentTypeDelete(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentTypeId = this.getNodeParameter("documentTypeId", i) as number;
    await paperlessApiRequest.call(
      this,
      "DELETE",
      `/api/document_types/${documentTypeId}/`,
    );

    return [{ json: { success: true }, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}
