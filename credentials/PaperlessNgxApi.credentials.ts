import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class PaperlessNgxApi implements ICredentialType {
	name = 'paperlessNgxApi';
	displayName = 'Paperless-ngx API';
	icon = { light: 'file:paperless-ngx.svg', dark: 'file:paperless-ngx.svg' } as const;
	documentationUrl = 'https://github.com/kapturm/n8n-nodes-paperless-ngx#readme';

	properties: INodeProperties[] = [
		{
			displayName: 'API Token',
			name: 'apiToken',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			required: true,
			default: 'http://localhost:8000/api',
			placeholder: 'http://localhost:8000/api',
			description: 'API URL of your Paperless-ngx instance (include /api)',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Token {{$credentials.apiToken}}',
				Accept: 'application/json',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/documents/?page_size=1',
			method: 'GET',
			headers: { Accept: 'application/json' },
		},
	};
}
