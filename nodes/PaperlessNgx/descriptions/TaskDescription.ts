import type { INodeProperties } from 'n8n-workflow';

export const taskOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['task'],
			},
		},
		options: [
			{
				name: 'Get Status',
				value: 'getStatus',
				description: 'Get the status of a task by its UUID',
				action: 'Get task status',
			},
		],
		default: 'getStatus',
	},
];

export const taskFields: INodeProperties[] = [
	{
		displayName: 'Task ID',
		name: 'taskId',
		type: 'string',
		required: true,
		displayOptions: {
			show: {
				resource: ['task'],
				operation: ['getStatus'],
			},
		},
		default: '',
		description: 'UUID of the task to retrieve status for',
		placeholder: 'e.g. 550e8400-e29b-41d4-a716-446655440000',
	},
];
