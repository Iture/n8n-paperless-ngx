import type {
  IExecuteFunctions,
  INodeExecutionData,
  IDataObject,
  IHttpRequestOptions,
} from "n8n-workflow";
import { NodeApiError, NodeOperationError } from "n8n-workflow";
import { paperlessApiRequest, paperlessApiRequestAllItems } from "../transport";
import { PAPERLESS_ACCEPT_HEADER } from "../interfaces";

/** Upload field names that map from camelCase UI to snake_case API. */
const UPLOAD_FIELD_MAP: Record<string, string> = {
  documentType: "document_type",
  archiveSerialNumber: "archive_serial_number",
};

/** Milliseconds to wait between poll attempts. */
function sleep(ms: number): Promise<void> {
  // eslint-disable-next-line @n8n/community-nodes/no-restricted-globals -- polling delay for upload-and-wait, no n8n helper available
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

/** Maps camelCase field names from UI parameters to snake_case API field names. */
const FIELD_MAP: Record<string, string> = {
  documentType: "document_type",
  archiveSerialNumber: "archive_serial_number",
  customFields: "custom_fields",
};

/** Fields that the API expects as an array (multiOptions returns one already). */
const ARRAY_FIELDS = new Set(["tags"]);

/** Maps camelCase filter names to API query param names. */
const FILTER_MAP: Record<string, string> = {
  query: "query",
  titleContains: "title__icontains",
  correspondentId: "correspondent__id",
  documentTypeId: "document_type__id",
  tagIds: "tags__id__all",
  createdAfter: "created__gte",
  createdBefore: "created__lte",
  isInInbox: "is_in_inbox",
};

/**
 * Extracts the raw value from a resourceLocator field.
 * n8n returns `{ __rl: true, mode: "list", value: "42" }` — the API needs just `42`.
 */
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

/** Converts a UI fields object to an API body object, applying field name mappings. */
function mapFields(fields: IDataObject | undefined | null): IDataObject {
  const body: IDataObject = {};
  if (!fields) return body;
  for (const [key, value] of Object.entries(fields)) {
    const mappedKey = FIELD_MAP[key] ?? key;
    const unwrapped = unwrapRl(value);
    if (ARRAY_FIELDS.has(key) && !Array.isArray(unwrapped)) {
      body[mappedKey] = unwrapped != null && unwrapped !== "" ? [unwrapped] : [];
    } else {
      body[mappedKey] = unwrapped;
    }
  }
  return body;
}

/** Converts UI filter params to API query string params. */
function mapFilters(filters: IDataObject | undefined | null): IDataObject {
  const qs: IDataObject = {};
  if (!filters) return qs;
  for (const [key, value] of Object.entries(filters)) {
    const mappedKey = FILTER_MAP[key] ?? key;
    qs[mappedKey] = unwrapRl(value);
  }
  return qs;
}

/**
 * List documents with optional filters and pagination.
 * AC#2: returns paginated results with optional filters applied.
 */
export async function documentList(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const returnAll = this.getNodeParameter("returnAll", i) as boolean;
    const filters = this.getNodeParameter("filters", i, {}) as IDataObject;
    const qs = mapFilters(filters);

    let documents: unknown[];

    if (returnAll) {
      documents = await paperlessApiRequestAllItems.call(
        this,
        "GET",
        "/api/documents/",
        undefined,
        qs,
      );
    } else {
      const limit = this.getNodeParameter("limit", i, 50) as number;
      const response = await paperlessApiRequest.call(
        this,
        "GET",
        "/api/documents/",
        undefined,
        {
          ...qs,
          page_size: limit,
        },
      );
      const paginated = response as { results: unknown[] };
      documents = Array.isArray(paginated.results) ? paginated.results : [];
    }

    return documents.map((doc) => ({
      json: doc as IDataObject,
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
 * Get a single document by ID.
 * AC#3: returns full document JSON by ID.
 */
export async function documentGet(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentId = this.getNodeParameter("documentId", i) as number;
    const document = await paperlessApiRequest.call(
      this,
      "GET",
      `/api/documents/${documentId}/`,
    );

    return [{ json: document as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Create/update document metadata via PATCH.
 * AC#4: updates document metadata on an existing document.
 */
export async function documentCreate(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentId = this.getNodeParameter("documentId", i) as number;
    const additionalFields = this.getNodeParameter(
      "additionalFields",
      i,
      {},
    ) as IDataObject;
    const body = mapFields(additionalFields);

    const document = await paperlessApiRequest.call(
      this,
      "PATCH",
      `/api/documents/${documentId}/`,
      body as Record<string, unknown>,
    );

    return [{ json: document as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Update document metadata via PATCH.
 * AC#4: updates document metadata fields.
 */
export async function documentUpdate(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentId = this.getNodeParameter("documentId", i) as number;
    const updateFields = this.getNodeParameter(
      "updateFields",
      i,
      {},
    ) as IDataObject;
    const body = mapFields(updateFields);

    const document = await paperlessApiRequest.call(
      this,
      "PATCH",
      `/api/documents/${documentId}/`,
      body as Record<string, unknown>,
    );

    return [{ json: document as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Delete a document by ID (soft-delete / trash).
 * AC#5: sends DELETE and returns success indicator.
 */
export async function documentDelete(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentId = this.getNodeParameter("documentId", i) as number;
    await paperlessApiRequest.call(
      this,
      "DELETE",
      `/api/documents/${documentId}/`,
    );

    return [{ json: { id: documentId, deleted: true }, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Builds FormData for a document upload, appending the file and any metadata fields.
 */
async function buildUploadFormData(
  ctx: IExecuteFunctions,
  i: number,
  binaryPropertyName: string,
  uploadFields: IDataObject,
): Promise<FormData> {
  const binaryData = ctx.helpers.assertBinaryData(i, binaryPropertyName);
  const buffer = await ctx.helpers.getBinaryDataBuffer(i, binaryPropertyName);

  const form = new FormData();
  form.append(
    "document",
    new Blob(
      [
        buffer.buffer.slice(
          buffer.byteOffset,
          buffer.byteOffset + buffer.byteLength,
        ) as ArrayBuffer,
      ],
      { type: binaryData.mimeType },
    ),
    binaryData.fileName ?? "upload",
  );

  for (const [key, value] of Object.entries(uploadFields)) {
    if (value === undefined || value === null) continue;
    const apiKey = UPLOAD_FIELD_MAP[key] ?? key;
    if (Array.isArray(value)) {
      for (const v of value) {
        form.append(apiKey, String(v));
      }
    } else {
      form.append(apiKey, String(value));
    }
  }

  return form;
}

/**
 * Upload a document and immediately return the task UUID.
 * AC#6: sends multipart form data, returns task UUID.
 */
export async function documentUpload(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const binaryPropertyName = this.getNodeParameter(
      "binaryPropertyName",
      i,
    ) as string;
    const uploadFields = this.getNodeParameter(
      "uploadFields",
      i,
      {},
    ) as IDataObject;

    const form = await buildUploadFormData(
      this,
      i,
      binaryPropertyName,
      uploadFields,
    );
    const taskId = await paperlessApiRequest.call(
      this,
      "POST",
      "/api/documents/post_document/",
      form as unknown as Record<string, unknown>,
    );

    return [{ json: { taskId: taskId as string }, pairedItem: { item: i } }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [
        { json: {}, error: toNodeError(this, error), pairedItem: { item: i } },
      ];
    }
    throw error;
  }
}

/** Shape of a task response from GET /api/tasks/?task_id=<uuid>. */
interface PaperlessTask {
  status: string;
  result: string | null;
  related_document: number | null;
}

/**
 * Upload a document and poll the task endpoint until processing completes.
 * AC#7: polls until SUCCESS and returns the created document.
 * AC#8: throws on FAILURE or timeout.
 */
export async function documentUploadAndWait(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const binaryPropertyName = this.getNodeParameter(
      "binaryPropertyName",
      i,
    ) as string;
    const uploadFields = this.getNodeParameter(
      "uploadFields",
      i,
      {},
    ) as IDataObject;
    const timeoutSecs = this.getNodeParameter("timeout", i, 60) as number;
    const pollIntervalSecs = this.getNodeParameter(
      "pollInterval",
      i,
      2,
    ) as number;

    const form = await buildUploadFormData(
      this,
      i,
      binaryPropertyName,
      uploadFields,
    );
    const taskId = (await paperlessApiRequest.call(
      this,
      "POST",
      "/api/documents/post_document/",
      form as unknown as Record<string, unknown>,
    )) as string;

    const startTime = Date.now();
    const timeoutMs = timeoutSecs * 1000;
    const pollMs = pollIntervalSecs * 1000;

    while (true) {
      const tasks = (await paperlessApiRequest.call(
        this,
        "GET",
        "/api/tasks/",
        undefined,
        {
          task_id: taskId,
        },
      )) as PaperlessTask[];

      const task = tasks[0];

      if (task?.status === "SUCCESS") {
        if (
          task.related_document === null ||
          task.related_document === undefined
        ) {
          throw new NodeOperationError(
            this.getNode(),
            "Task succeeded but no document was created (possible duplicate)",
          );
        }
        const document = await paperlessApiRequest.call(
          this,
          "GET",
          `/api/documents/${task.related_document}/`,
        );
        return [{ json: document as IDataObject, pairedItem: { item: i } }];
      }

      if (task?.status === "FAILURE") {
        throw new NodeApiError(this.getNode(), {
          message: task.result ?? "Document processing failed",
        });
      }

      if (task?.status === "REVOKED") {
        throw new NodeOperationError(this.getNode(), "Task was revoked");
      }

      if (Date.now() - startTime >= timeoutMs) {
        throw new NodeOperationError(
          this.getNode(),
          `Document upload timed out after ${timeoutSecs}s`,
        );
      }

      await sleep(pollMs);
    }
  } catch (error) {
    if (this.continueOnFail()) {
      return [
        { json: {}, error: toNodeError(this, error), pairedItem: { item: i } },
      ];
    }
    throw error;
  }
}

/**
 * Download binary content of a document.
 * AC#9: returns IBinaryData with correct MIME type (application/pdf).
 */
export async function documentDownload(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentId = this.getNodeParameter("documentId", i) as number;
    const downloadOriginal = this.getNodeParameter(
      "downloadOriginal",
      i,
    ) as boolean;

    const credentials = await this.getCredentials("paperlessNgxApi");
    const baseUrl = (credentials.baseUrl as string).replace(/\/+$/, "");

    const requestOptions = {
      method: "GET",
      url: `${baseUrl}/api/documents/${documentId}/download/`,
      headers: {
        Accept: PAPERLESS_ACCEPT_HEADER,
      },
      responseType: "arraybuffer",
      ...(downloadOriginal ? { qs: { original: true } } : {}),
    } as IHttpRequestOptions;

    const response = await this.helpers.httpRequestWithAuthentication.call(
      this,
      "paperlessNgxApi",
      requestOptions,
    );

    const mimeType = downloadOriginal
      ? "application/octet-stream"
      : "application/pdf";
    const fileName = downloadOriginal
      ? `document-${documentId}`
      : `document-${documentId}.pdf`;

    const binaryData = await this.helpers.prepareBinaryData(
      Buffer.from(response as ArrayBuffer),
      fileName,
      mimeType,
    );

    return [{ json: {}, binary: { data: binaryData }, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}

/**
 * Download the thumbnail of a document as image/webp.
 * AC#9: returns IBinaryData with correct MIME type (image/webp).
 */
export async function documentGetThumbnail(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const documentId = this.getNodeParameter("documentId", i) as number;

    const credentials = await this.getCredentials("paperlessNgxApi");
    const baseUrl = (credentials.baseUrl as string).replace(/\/+$/, "");

    const response = await this.helpers.httpRequestWithAuthentication.call(
      this,
      "paperlessNgxApi",
      {
        method: "GET",
        url: `${baseUrl}/api/documents/${documentId}/thumb/`,
        headers: {
          Accept: PAPERLESS_ACCEPT_HEADER,
        },
        responseType: "arraybuffer",
      } as IHttpRequestOptions,
    );

    const binaryData = await this.helpers.prepareBinaryData(
      Buffer.from(response as ArrayBuffer),
      `document-${documentId}-thumb.webp`,
      "image/webp",
    );

    return [{ json: {}, binary: { data: binaryData }, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}
