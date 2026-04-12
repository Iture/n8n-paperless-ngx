import type {
  IExecuteFunctions,
  ILoadOptionsFunctions,
  IPollFunctions,
  ITriggerFunctions,
  IWebhookFunctions,
  IHttpRequestMethods,
  IDataObject,
  IHttpRequestOptions,
  JsonObject,
} from "n8n-workflow";
import { NodeApiError } from "n8n-workflow";
import { type PaperlessPaginatedResponse } from "./interfaces";

type ExecutionContext =
  | IExecuteFunctions
  | ILoadOptionsFunctions
  | IPollFunctions
  | ITriggerFunctions
  | IWebhookFunctions;

const METHODS_WITH_BODY = new Set<IHttpRequestMethods>([
  "POST",
  "PUT",
  "PATCH",
]);

/**
 * Build base URL and auth headers from credentials.
 * Strips trailing slashes and /api suffix so endpoints can use /api/... paths.
 */
async function resolveCredentials(ctx: ExecutionContext) {
  const credentials = await ctx.getCredentials("paperlessNgxApi");
  const baseUrl = (credentials.baseUrl as string)
    .replace(/\/+$/, "")
    .replace(/\/api$/, "");
  const token = credentials.apiToken as string;
  return { baseUrl, token };
}

/**
 * Makes a single authenticated HTTP request to the paperless-ngx API.
 * Uses httpRequest directly (not httpRequestWithAuthentication) to ensure
 * full control over headers — n8n's auth injection can overwrite Accept.
 */
export async function paperlessApiRequest(
  this: ExecutionContext,
  method: IHttpRequestMethods,
  endpoint: string,
  body?: Record<string, unknown>,
  qs: IDataObject = {},
): Promise<unknown> {
  const { baseUrl, token } = await resolveCredentials(this);

  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  const options: IHttpRequestOptions = {
    method,
    url: `${baseUrl}${endpoint}`,
    headers: {
      Authorization: `Token ${token}`,
      Accept: 'application/json',
    },
    qs,
  };

  if (METHODS_WITH_BODY.has(method) && body !== undefined) {
    if (isFormData) {
      options.body = body as unknown as Record<string, unknown>;
    } else if (Object.keys(body).length > 0) {
      options.body = body;
      options.json = true;
    }
  }

  try {
    return await this.helpers.httpRequest(options);
  } catch (error: unknown) {
    throw new NodeApiError(this.getNode(), error as JsonObject);
  }
}

/**
 * Auto-paginating variant of paperlessApiRequest.
 * Uses a page counter and preserves original query params across all pages.
 */
export async function paperlessApiRequestAllItems(
  this: ExecutionContext,
  method: IHttpRequestMethods,
  endpoint: string,
  body?: Record<string, unknown>,
  qs: IDataObject = {},
  limit?: number,
): Promise<unknown[]> {
  const { baseUrl, token } = await resolveCredentials(this);

  const allItems: unknown[] = [];
  let page = 1;
  let hasNext = true;

  while (hasNext) {
    const pageQs: IDataObject = { ...qs, page };

    const options: IHttpRequestOptions = {
      method,
      url: `${baseUrl}${endpoint}`,
      headers: {
        Authorization: `Token ${token}`,
        Accept: 'application/json',
      },
      qs: pageQs,
    };

    if (
      METHODS_WITH_BODY.has(method) &&
      body !== undefined &&
      Object.keys(body).length > 0
    ) {
      options.body = body;
    }

    let response: PaperlessPaginatedResponse<unknown>;
    try {
      response = (await this.helpers.httpRequest(
        options,
      )) as PaperlessPaginatedResponse<unknown>;
    } catch (error) {
      throw new NodeApiError(this.getNode(), error as JsonObject);
    }

    const results = Array.isArray(response.results) ? response.results : [];
    allItems.push(...results);

    if (limit !== undefined && allItems.length >= limit) {
      return allItems.slice(0, limit);
    }

    hasNext = !!response.next;
    page += 1;
  }

  return allItems;
}
