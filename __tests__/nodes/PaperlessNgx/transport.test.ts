import type { IExecuteFunctions } from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';
import { mockDeep } from 'jest-mock-extended';
import {
  paperlessApiRequest,
  paperlessApiRequestAllItems,
} from '../../../nodes/PaperlessNgx/transport';
import { PAPERLESS_API_VERSION_HEADER } from '../../../nodes/PaperlessNgx/interfaces';

const BASE_URL = 'http://localhost:8000';
const CREDENTIALS = { apiToken: 'test-token', baseUrl: BASE_URL };

/** Build a minimal INode stub — NodeApiError requires a node reference. */
function makeNodeStub() {
  return { id: 'test-node', name: 'PaperlessNgx', type: 'test', typeVersion: 1 };
}

describe('paperlessApiRequest', () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getCredentials.mockResolvedValue(CREDENTIALS);
    ctx.getNode.mockReturnValue(makeNodeStub() as ReturnType<IExecuteFunctions['getNode']>);
  });

  it('calls httpRequestWithAuthentication with credential name paperlessNgxApi', async () => {
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue({ id: 1 });

    await paperlessApiRequest.call(ctx, 'GET', '/api/documents/1/');

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledWith(
      'paperlessNgxApi',
      expect.any(Object),
    );
  });

  it('prepends base URL from credentials to the endpoint path', async () => {
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue({ id: 1 });

    await paperlessApiRequest.call(ctx, 'GET', '/api/documents/');

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        url: `${BASE_URL}/api/documents/`,
      }),
    );
  });

  it('strips trailing slash from baseUrl to avoid double-slash URLs', async () => {
    ctx.getCredentials.mockResolvedValue({ ...CREDENTIALS, baseUrl: 'http://localhost:8000/' });
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue({ id: 1 });

    await paperlessApiRequest.call(ctx, 'GET', '/api/documents/');

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        url: 'http://localhost:8000/api/documents/',
      }),
    );
  });

  it('adds Accept header with API version 10 to every request', async () => {
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue({});

    await paperlessApiRequest.call(ctx, 'GET', '/api/tags/');

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({
          Accept: PAPERLESS_API_VERSION_HEADER,
        }),
      }),
    );
  });

  it('passes through the HTTP method', async () => {
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue({});

    await paperlessApiRequest.call(ctx, 'DELETE', '/api/documents/5/');

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('passes through query string parameters', async () => {
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue({ results: [] });
    const qs = { page: 2, page_size: 10 };

    await paperlessApiRequest.call(ctx, 'GET', '/api/documents/', undefined, qs);

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ qs }),
    );
  });

  it('passes through request body on PATCH', async () => {
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue({ id: 7, title: 'Updated' });
    const body = { title: 'Updated' };

    await paperlessApiRequest.call(ctx, 'PATCH', '/api/documents/7/', body);

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ body }),
    );
  });

  it('does not include body on GET requests', async () => {
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue({ results: [] });

    await paperlessApiRequest.call(ctx, 'GET', '/api/documents/');

    const callOptions = ctx.helpers.httpRequestWithAuthentication.mock.calls[0]![1];
    expect(callOptions).not.toHaveProperty('body');
  });

  it('does not include body on DELETE requests', async () => {
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValue({});

    await paperlessApiRequest.call(ctx, 'DELETE', '/api/documents/5/');

    const callOptions = ctx.helpers.httpRequestWithAuthentication.mock.calls[0]![1];
    expect(callOptions).not.toHaveProperty('body');
  });
});

describe('paperlessApiRequestAllItems', () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getCredentials.mockResolvedValue(CREDENTIALS);
    ctx.getNode.mockReturnValue(makeNodeStub() as ReturnType<IExecuteFunctions['getNode']>);
  });

  it('collects results from all pages using page counter', async () => {
    const page1 = {
      count: 4,
      next: `${BASE_URL}/api/documents/?page=2`,
      previous: null,
      results: [{ id: 1 }, { id: 2 }],
    };
    const page2 = { count: 4, next: null, previous: `${BASE_URL}/api/documents/?page=1`, results: [{ id: 3 }, { id: 4 }] };

    ctx.helpers.httpRequestWithAuthentication
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2);

    const items = await paperlessApiRequestAllItems.call(ctx, 'GET', '/api/documents/');

    expect(items).toHaveLength(4);
    expect(items).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]);
  });

  it('uses page=1 for first request and page=2 for second request', async () => {
    const page1 = {
      count: 4,
      next: `${BASE_URL}/api/documents/?page=2`,
      previous: null,
      results: [{ id: 1 }, { id: 2 }],
    };
    const page2 = { count: 4, next: null, previous: null, results: [{ id: 3 }, { id: 4 }] };

    ctx.helpers.httpRequestWithAuthentication
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2);

    await paperlessApiRequestAllItems.call(ctx, 'GET', '/api/documents/');

    const firstCallQs = ctx.helpers.httpRequestWithAuthentication.mock.calls[0]![1].qs;
    const secondCallQs = ctx.helpers.httpRequestWithAuthentication.mock.calls[1]![1].qs;

    expect(firstCallQs).toMatchObject({ page: 1 });
    expect(secondCallQs).toMatchObject({ page: 2 });
  });

  it('preserves original query params across all pages', async () => {
    const filterQs = { tags__id__all: '5', ordering: '-created' };
    const page1 = { count: 4, next: `${BASE_URL}/api/documents/?page=2`, previous: null, results: [{ id: 1 }] };
    const page2 = { count: 4, next: null, previous: null, results: [{ id: 2 }] };

    ctx.helpers.httpRequestWithAuthentication
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2);

    await paperlessApiRequestAllItems.call(ctx, 'GET', '/api/documents/', undefined, filterQs);

    const firstCallQs = ctx.helpers.httpRequestWithAuthentication.mock.calls[0]![1].qs;
    const secondCallQs = ctx.helpers.httpRequestWithAuthentication.mock.calls[1]![1].qs;

    expect(firstCallQs).toMatchObject({ ...filterQs, page: 1 });
    expect(secondCallQs).toMatchObject({ ...filterQs, page: 2 });
  });

  it('stops pagination when next is null', async () => {
    const singlePage = { count: 2, next: null, previous: null, results: [{ id: 10 }, { id: 11 }] };
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValueOnce(singlePage);

    const items = await paperlessApiRequestAllItems.call(ctx, 'GET', '/api/tags/');

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledTimes(1);
    expect(items).toHaveLength(2);
  });

  it('caps total returned items when limit is provided', async () => {
    const page1 = { count: 6, next: `${BASE_URL}/api/documents/?page=2`, previous: null, results: [{ id: 1 }, { id: 2 }, { id: 3 }] };
    const page2 = { count: 6, next: null, previous: null, results: [{ id: 4 }, { id: 5 }, { id: 6 }] };

    ctx.helpers.httpRequestWithAuthentication
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2);

    const items = await paperlessApiRequestAllItems.call(ctx, 'GET', '/api/documents/', undefined, {}, 4);

    expect(items).toHaveLength(4);
    expect(items).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]);
  });

  it('stops fetching further pages once limit is reached within a page', async () => {
    const page1 = { count: 10, next: `${BASE_URL}/api/documents/?page=2`, previous: null, results: [{ id: 1 }, { id: 2 }, { id: 3 }] };

    ctx.helpers.httpRequestWithAuthentication.mockResolvedValueOnce(page1);

    const items = await paperlessApiRequestAllItems.call(ctx, 'GET', '/api/documents/', undefined, {}, 2);

    expect(ctx.helpers.httpRequestWithAuthentication).toHaveBeenCalledTimes(1);
    expect(items).toHaveLength(2);
  });

  it('handles response with non-array results gracefully', async () => {
    const malformedPage = { count: 0, next: null, previous: null, results: null };
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValueOnce(malformedPage);

    const items = await paperlessApiRequestAllItems.call(ctx, 'GET', '/api/documents/');

    expect(items).toEqual([]);
  });

  it('includes body on paginated POST requests', async () => {
    const page1 = { count: 2, next: null, previous: null, results: [{ id: 1 }] };
    ctx.helpers.httpRequestWithAuthentication.mockResolvedValueOnce(page1);
    const body = { query: 'search term' };

    await paperlessApiRequestAllItems.call(ctx, 'POST', '/api/documents/selection_data/', body);

    const callOptions = ctx.helpers.httpRequestWithAuthentication.mock.calls[0]![1];
    expect(callOptions.body).toEqual(body);
  });

  it('throws NodeApiError when second page fetch fails', async () => {
    const page1 = {
      count: 4,
      next: `${BASE_URL}/api/documents/?page=2`,
      previous: null,
      results: [{ id: 1 }, { id: 2 }],
    };
    const networkError = Object.assign(new Error('Internal Server Error'), {
      statusCode: 500,
      response: { body: '{"detail":"Server error"}' },
    });

    ctx.helpers.httpRequestWithAuthentication
      .mockResolvedValueOnce(page1)
      .mockRejectedValueOnce(networkError);

    await expect(
      paperlessApiRequestAllItems.call(ctx, 'GET', '/api/documents/'),
    ).rejects.toBeInstanceOf(NodeApiError);
  });
});

describe('transport error handling', () => {
  let ctx: ReturnType<typeof mockDeep<IExecuteFunctions>>;

  beforeEach(() => {
    ctx = mockDeep<IExecuteFunctions>();
    ctx.getCredentials.mockResolvedValue(CREDENTIALS);
    ctx.getNode.mockReturnValue(makeNodeStub() as ReturnType<IExecuteFunctions['getNode']>);
  });

  it('maps DRF 400 field validation error {"field": ["msg"]} to NodeApiError', async () => {
    const drfError = Object.assign(new Error('Bad Request'), {
      statusCode: 400,
      response: { body: JSON.stringify({ title: ['This field is required.'] }) },
    });
    ctx.helpers.httpRequestWithAuthentication.mockRejectedValue(drfError);

    await expect(paperlessApiRequest.call(ctx, 'PATCH', '/api/documents/1/', {})).rejects.toBeInstanceOf(
      NodeApiError,
    );
  });

  it('maps 401 Unauthorized HTTP error to NodeApiError', async () => {
    const unauthorizedError = Object.assign(new Error('Unauthorized'), {
      statusCode: 401,
      response: { body: '{"detail":"Authentication credentials were not provided."}' },
    });
    ctx.helpers.httpRequestWithAuthentication.mockRejectedValue(unauthorizedError);

    await expect(paperlessApiRequest.call(ctx, 'GET', '/api/documents/')).rejects.toBeInstanceOf(
      NodeApiError,
    );
  });

  it('maps 403 Forbidden HTTP error to NodeApiError', async () => {
    const forbiddenError = Object.assign(new Error('Forbidden'), {
      statusCode: 403,
      response: { body: '{"detail":"You do not have permission to perform this action."}' },
    });
    ctx.helpers.httpRequestWithAuthentication.mockRejectedValue(forbiddenError);

    await expect(paperlessApiRequest.call(ctx, 'DELETE', '/api/documents/1/')).rejects.toBeInstanceOf(
      NodeApiError,
    );
  });

  it('maps 404 Not Found HTTP error to NodeApiError', async () => {
    const notFoundError = Object.assign(new Error('Not Found'), {
      statusCode: 404,
      response: { body: '{"detail":"Not found."}' },
    });
    ctx.helpers.httpRequestWithAuthentication.mockRejectedValue(notFoundError);

    await expect(paperlessApiRequest.call(ctx, 'GET', '/api/documents/999/')).rejects.toBeInstanceOf(
      NodeApiError,
    );
  });
});
