import type {
  IExecuteFunctions,
  ILoadOptionsFunctions,
  IPollFunctions,
  IWebhookFunctions,
  IHttpRequestMethods,
  IDataObject,
  IHttpRequestOptions,
  JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';
import { PAPERLESS_API_VERSION_HEADER, type PaperlessPaginatedResponse } from './interfaces';

type ExecutionContext =
  | IExecuteFunctions
  | ILoadOptionsFunctions
  | IPollFunctions
  | IWebhookFunctions;

const METHODS_WITH_BODY = new Set<IHttpRequestMethods>(['POST', 'PUT', 'PATCH']);

/**
 * Makes a single authenticated HTTP request to the paperless-ngx API.
 * Prepends the base URL from credentials and injects the API version Accept header.
 */
export async function paperlessApiRequest(
  this: ExecutionContext,
  method: IHttpRequestMethods,
  endpoint: string,
  body?: Record<string, unknown>,
  qs: IDataObject = {},
): Promise<unknown> {
  const credentials = await this.getCredentials('paperlessNgxApi');
  const baseUrl = (credentials.baseUrl as string).replace(/\/+$/, '');

  const options: IHttpRequestOptions = {
    method,
    url: `${baseUrl}${endpoint}`,
    headers: {
      Accept: PAPERLESS_API_VERSION_HEADER,
    },
    qs,
    json: true,
  };

  if (METHODS_WITH_BODY.has(method) && body !== undefined && Object.keys(body).length > 0) {
    options.body = body;
  }

  try {
    return await this.helpers.httpRequestWithAuthentication.call(this, 'paperlessNgxApi', options);
  } catch (error) {
    throw new NodeApiError(this.getNode(), error as JsonObject);
  }
}

/**
 * Auto-paginating variant of paperlessApiRequest.
 * Uses a page counter and preserves original query params across all pages.
 * Stops when there is no `next` page or `limit` is reached.
 */
export async function paperlessApiRequestAllItems(
  this: ExecutionContext,
  method: IHttpRequestMethods,
  endpoint: string,
  body?: Record<string, unknown>,
  qs: IDataObject = {},
  limit?: number,
): Promise<unknown[]> {
  const credentials = await this.getCredentials('paperlessNgxApi');
  const baseUrl = (credentials.baseUrl as string).replace(/\/+$/, '');

  const allItems: unknown[] = [];
  let page = 1;
  let hasNext = true;

  while (hasNext) {
    const pageQs: IDataObject = { ...qs, page };

    const options: IHttpRequestOptions = {
      method,
      url: `${baseUrl}${endpoint}`,
      headers: {
        Accept: PAPERLESS_API_VERSION_HEADER,
      },
      qs: pageQs,
      json: true,
    };

    if (METHODS_WITH_BODY.has(method) && body !== undefined && Object.keys(body).length > 0) {
      options.body = body;
    }

    let response: PaperlessPaginatedResponse<unknown>;
    try {
      response = (await this.helpers.httpRequestWithAuthentication.call(
        this,
        'paperlessNgxApi',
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

    hasNext = response.next !== null;
    page += 1;
  }

  return allItems;
}
