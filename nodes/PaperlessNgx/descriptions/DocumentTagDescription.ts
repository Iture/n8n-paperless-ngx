import type { INodeProperties } from 'n8n-workflow';

export const documentTagOperations: INodeProperties[] = [
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: {
      show: {
        resource: ['documentTag'],
      },
    },
    options: [
      {
        name: 'Add',
        value: 'add',
        description: 'Add tags to a document without removing existing ones',
        action: 'Add tags to a document',
      },
      {
        name: 'Remove',
        value: 'remove',
        description: 'Remove specific tags from a document',
        action: 'Remove tags from a document',
      },
      {
        name: 'Set',
        value: 'set',
        description: 'Replace all tags on a document',
        action: 'Set tags on a document',
      },
    ],
    default: 'add',
  },
];

export const documentTagFields: INodeProperties[] = [
  {
    displayName: 'Document ID',
    name: 'documentId',
    type: 'number',
    required: true,
    default: 0,
    description: 'Numeric ID of the document',
    displayOptions: {
      show: {
        resource: ['documentTag'],
      },
    },
  },
  {
    displayName: 'Tags',
    name: 'tags',
    type: 'multiOptions',
    required: true,
    default: [],
    description: 'Tags to add, remove, or set on the document',
    typeOptions: {
      loadOptionsMethod: 'getTagOptions',
    },
    displayOptions: {
      show: {
        resource: ['documentTag'],
      },
    },
  },
];
