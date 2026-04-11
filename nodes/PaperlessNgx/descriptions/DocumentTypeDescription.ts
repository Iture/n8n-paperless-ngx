import type { INodeProperties } from 'n8n-workflow';

export const documentTypeOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['documentType'],
			},
		},
		options: [
			{
				name: 'Create',
				value: 'create',
				description: 'Create a document type',
				action: 'Create a document type',
			},
			{
				name: 'Delete',
				value: 'delete',
				description: 'Delete a document type',
				action: 'Delete a document type',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Get a document type',
				action: 'Get a document type',
			},
			{
				name: 'List',
				value: 'list',
				description: 'List document types',
				action: 'List document types',
			},
			{
				name: 'Update',
				value: 'update',
				description: 'Update a document type',
				action: 'Update a document type',
			},
		],
		default: 'list',
	},
];

export const documentTypeFields: INodeProperties[] = [
	// ------------------------------------------------------------------
	// Shared: documentTypeId — used by get, update, delete
	// ------------------------------------------------------------------
	{
		displayName: 'Document Type ID',
		name: 'documentTypeId',
		type: 'number',
		required: true,
		displayOptions: {
			show: {
				resource: ['documentType'],
				operation: ['delete', 'get', 'update'],
			},
		},
		default: 0,
		description: 'ID of the document type',
	},

	// ------------------------------------------------------------------
	// create: name (required)
	// ------------------------------------------------------------------
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		displayOptions: {
			show: {
				resource: ['documentType'],
				operation: ['create'],
			},
		},
		default: '',
		description: 'Name of the document type',
	},

	// ------------------------------------------------------------------
	// list: returnAll + limit
	// ------------------------------------------------------------------
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		displayOptions: {
			show: {
				resource: ['documentType'],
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
				resource: ['documentType'],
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

	// ------------------------------------------------------------------
	// create: optional fields
	// ------------------------------------------------------------------
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: {
			show: {
				resource: ['documentType'],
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
				description: 'Pattern used to match documents to this document type',
			},
			{
				displayName: 'Matching Algorithm',
				name: 'matchingAlgorithm',
				type: 'options',
				options: [
					{
						name: 'All',
						value: 2,
						description: 'All words must appear in the document',
					},
					{
						name: 'Any',
						value: 1,
						description: 'Any word must appear in the document',
					},
					{
						name: 'Auto',
						value: 6,
						description: 'Automatic matching',
					},
					{
						name: 'Fuzzy',
						value: 5,
						description: 'Fuzzy word match',
					},
					{
						name: 'Literal',
						value: 3,
						description: 'Exact phrase must appear in the document',
					},
					{
						name: 'None',
						value: 0,
						description: 'No automatic matching',
					},
					{
						name: 'Regex',
						value: 4,
						description: 'Regular expression match',
					},
				],
				default: 0,
				description: 'Algorithm used to match documents to this document type (0=None, 1=Any, 2=All, 3=Literal, 4=Regex, 5=Fuzzy, 6=Auto)',
			},
		],
	},

	// ------------------------------------------------------------------
	// update: optional fields
	// ------------------------------------------------------------------
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		displayOptions: {
			show: {
				resource: ['documentType'],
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
				description: 'Pattern used to match documents to this document type',
			},
			{
				displayName: 'Matching Algorithm',
				name: 'matchingAlgorithm',
				type: 'options',
				options: [
					{
						name: 'All',
						value: 2,
						description: 'All words must appear in the document',
					},
					{
						name: 'Any',
						value: 1,
						description: 'Any word must appear in the document',
					},
					{
						name: 'Auto',
						value: 6,
						description: 'Automatic matching',
					},
					{
						name: 'Fuzzy',
						value: 5,
						description: 'Fuzzy word match',
					},
					{
						name: 'Literal',
						value: 3,
						description: 'Exact phrase must appear in the document',
					},
					{
						name: 'None',
						value: 0,
						description: 'No automatic matching',
					},
					{
						name: 'Regex',
						value: 4,
						description: 'Regular expression match',
					},
				],
				default: 0,
				description: 'Algorithm used to match documents to this document type (0=None, 1=Any, 2=All, 3=Literal, 4=Regex, 5=Fuzzy, 6=Auto)',
			},
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				description: 'Name of the document type',
			},
		],
	},
];
