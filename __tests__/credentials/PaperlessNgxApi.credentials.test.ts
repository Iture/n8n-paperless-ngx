import type { IAuthenticateGeneric, ICredentialTestRequest, INodeProperties } from 'n8n-workflow';
import { PaperlessNgxApi } from '../../credentials/PaperlessNgxApi.credentials';

describe('PaperlessNgxApi credential', () => {
  let cred: PaperlessNgxApi;

  beforeEach(() => {
    cred = new PaperlessNgxApi();
  });

  describe('identity', () => {
    it('has name paperlessNgxApi', () => {
      expect(cred.name).toBe('paperlessNgxApi');
    });

    it('has displayName Paperless-ngx API', () => {
      expect(cred.displayName).toBe('Paperless-ngx API');
    });
  });

  describe('properties', () => {
    let apiTokenProp: INodeProperties | undefined;
    let baseUrlProp: INodeProperties | undefined;

    beforeEach(() => {
      apiTokenProp = cred.properties.find((p: INodeProperties) => p.name === 'apiToken');
      baseUrlProp = cred.properties.find((p: INodeProperties) => p.name === 'baseUrl');
    });

    it('includes apiToken field', () => {
      expect(apiTokenProp).toBeDefined();
    });

    it('apiToken has type string', () => {
      expect(apiTokenProp?.type).toBe('string');
    });

    it('apiToken has password: true in typeOptions', () => {
      expect(apiTokenProp?.typeOptions).toMatchObject({ password: true });
    });

    it('includes baseUrl field', () => {
      expect(baseUrlProp).toBeDefined();
    });

    it('baseUrl has type string', () => {
      expect(baseUrlProp?.type).toBe('string');
    });

    it('baseUrl has default http://localhost:8000', () => {
      expect(baseUrlProp?.default).toBe('http://localhost:8000');
    });

    it('baseUrl is required', () => {
      expect(baseUrlProp?.required).toBe(true);
    });
  });

  describe('authenticate', () => {
    let auth: IAuthenticateGeneric;

    beforeEach(() => {
      auth = cred.authenticate as IAuthenticateGeneric;
    });

    it('authenticate type is generic', () => {
      expect(auth.type).toBe('generic');
    });

    it('injects Authorization header with Token template', () => {
      const headers = auth.properties.headers as Record<string, string>;
      expect(headers).toBeDefined();
      expect(headers['Authorization']).toMatch(/Token/);
      expect(headers['Authorization']).toMatch(/\$credentials\.apiToken/);
    });
  });

  describe('test', () => {
    let testReq: ICredentialTestRequest;

    beforeEach(() => {
      testReq = cred.test as ICredentialTestRequest;
    });

    it('test request method is GET', () => {
      expect(testReq.request.method).toBe('GET');
    });

    it('test request url is /api/documents/', () => {
      expect(testReq.request.url).toBe('/api/documents/');
    });

    it('test request baseURL references credentials.baseUrl', () => {
      expect(testReq.request.baseURL).toMatch(/\$credentials\.baseUrl/);
    });

    it('test request includes Accept header with API version', () => {
      expect(testReq.request.headers).toMatchObject({ Accept: 'application/json; version=10' });
    });
  });
});
