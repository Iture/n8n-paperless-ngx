import type { INodeProperties } from 'n8n-workflow';

export const correspondentOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['correspondent'],
			},
		},
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Create a correspondent',
				action: 'Create a correspondent',
			},
			{
				name: 'Delete',
				value: 'delete',
				description: 'Delete a correspondent',
				action: 'Delete a correspondent',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Get a correspondent',
				action: 'Get a correspondent',
			},
			{
				name: 'List',
				value: 'list',
				description: 'List all correspondents',
				action: 'List all correspondents',
			},
			{
				name: 'Update',
				value: 'update',
				description: 'Update a correspondent',
				action: 'Update a correspondent',
			},
		],
		default: 'list',
	},
];

export const correspondentFields: INodeProperties[] = [
	// -------------------------------------------------------------------------
	// List
	// -------------------------------------------------------------------------
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		displayOptions: {
			show: {
				resource: ['correspondent'],
				operation: ['list'],
			},
		},
		default: false,
		description: 'Whether to return all results or only up to a given limit',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		displayOptions: {
			show: {
				resource: ['correspondent'],
				operation: ['list'],
				returnAll: [false],
			},
		},
		typeOptions: {
			minValue: 1,
		},
		default: 50,
		description: 'Max number of results to return',
	},

	// -------------------------------------------------------------------------
	// Get / Update / Delete — correspondentId
	// -------------------------------------------------------------------------
	{
		displayName: 'Correspondent ID',
		name: 'correspondentId',
		type: 'number',
		displayOptions: {
			show: {
				resource: ['correspondent'],
				operation: ['delete', 'get', 'update'],
			},
		},
		default: 0,
		required: true,
		description: 'ID of the correspondent',
	},

	// -------------------------------------------------------------------------
	// Create — name (required)
	// -------------------------------------------------------------------------
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		displayOptions: {
			show: {
				resource: ['correspondent'],
				operation: ['create'],
			},
		},
		default: '',
		required: true,
		description: 'Name of the correspondent',
	},

	// -------------------------------------------------------------------------
	// Create — additional optional fields
	// -------------------------------------------------------------------------
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: {
			show: {
				resource: ['correspondent'],
				operation: ['create'],
			},
		},
		default: {},
		options: [
			{
				displayName: 'Is Insensitive',
				name: 'isInsensitive',
				type: 'boolean',
				default: false,
				description: 'Whether the matching is case-insensitive',
			},
			{
				displayName: 'Match',
				name: 'match',
				type: 'string',
				default: '',
				description: 'Pattern used to match correspondents to documents',
			},
			{
				displayName: 'Matching Algorithm',
				name: 'matchingAlgorithm',
				type: 'options',
				options: [
					{
						name: 'All',
						value: 2,
						description: 'Document must contain all words in the pattern',
					},
					{
						name: 'Any',
						value: 1,
						description: 'Document must contain any word in the pattern',
					},
					{
						name: 'Auto',
						value: 6,
						description: 'Automatic — let paperless decide',
					},
					{
						name: 'Fuzzy',
						value: 5,
						description: 'Fuzzy match (Levenshtein distance)',
					},
					{
						name: 'Literal',
						value: 3,
						description: 'Document must contain the exact string',
					},
					{
						name: 'None',
						value: 0,
						description: 'Do not match correspondents automatically',
					},
					{
						name: 'Regex',
						value: 4,
						description: 'Use a regular expression pattern',
					},
				],
				default: 0,
				description: 'Algorithm used to match the correspondent to documents',
			},
		],
	},

	// -------------------------------------------------------------------------
	// Update — optional fields (separate collection to avoid name collision)
	// -------------------------------------------------------------------------
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: {
			show: {
				resource: ['correspondent'],
				operation: ['update'],
			},
		},
		default: {},
		options: [
			{
				displayName: 'Is Insensitive',
				name: 'isInsensitive',
				type: 'boolean',
				default: false,
				description: 'Whether the matching is case-insensitive',
			},
			{
				displayName: 'Match',
				name: 'match',
				type: 'string',
				default: '',
				description: 'Pattern used to match correspondents to documents',
			},
			{
				displayName: 'Matching Algorithm',
				name: 'matchingAlgorithm',
				type: 'options',
				options: [
					{
						name: 'All',
						value: 2,
						description: 'Document must contain all words in the pattern',
					},
					{
						name: 'Any',
						value: 1,
						description: 'Document must contain any word in the pattern',
					},
					{
						name: 'Auto',
						value: 6,
						description: 'Automatic — let paperless decide',
					},
					{
						name: 'Fuzzy',
						value: 5,
						description: 'Fuzzy match (Levenshtein distance)',
					},
					{
						name: 'Literal',
						value: 3,
						description: 'Document must contain the exact string',
					},
					{
						name: 'None',
						value: 0,
						description: 'Do not match correspondents automatically',
					},
					{
						name: 'Regex',
						value: 4,
						description: 'Use a regular expression pattern',
					},
				],
				default: 0,
				description: 'Algorithm used to match the correspondent to documents',
			},
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				description: 'New name for the correspondent',
			},
		],
	},
];
