import type { INodeProperties } from 'n8n-workflow';

/**
 * Operation dropdown for the Tag resource.
 * Shown when `resource` equals `'tag'`.
 */
export const tagOperations: INodeProperties[] = [
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: {
      show: {
        resource: ['tag'],
      },
    },
    options: [
      {
        name: 'Create',
        value: 'create',
        description: 'Create a new tag',
        action: 'Create a tag',
      },
      {
        name: 'Delete',
        value: 'delete',
        description: 'Delete a tag',
        action: 'Delete a tag',
      },
      {
        name: 'Get',
        value: 'get',
        description: 'Retrieve a single tag by ID',
        action: 'Get a tag',
      },
      {
        name: 'List',
        value: 'list',
        description: 'Retrieve a list of tags',
        action: 'List tags',
      },
      {
        name: 'Update',
        value: 'update',
        description: 'Update a tag',
        action: 'Update a tag',
      },
    ],
    default: 'list',
  },
];

/**
 * Matching algorithm options shared between Create and Update additional fields.
 * Values match paperless-ngx API: 0=None, 1=Any, 2=All, 3=Literal, 4=Regex, 5=Fuzzy, 6=Auto.
 */
const matchingAlgorithmOptions = [
  { name: 'All', value: 2 },
  { name: 'Any', value: 1 },
  { name: 'Auto', value: 6 },
  { name: 'Fuzzy', value: 5 },
  { name: 'Literal', value: 3 },
  { name: 'None', value: 0 },
  { name: 'Regex', value: 4 },
];

/**
 * Additional (optional) fields collection used by both Create and Update operations.
 */
const additionalFieldsCollection: INodeProperties = {
  displayName: 'Additional Fields',
  name: 'additionalFields',
  type: 'collection',
  placeholder: 'Add Field',
  default: {},
  options: [
    {
      displayName: 'Color',
      name: 'color',
      type: 'color',
      default: '#a6cee3',
      description: 'Tag color as a 6-digit hex string (#rrggbb)',
    },
    {
      displayName: 'Is Inbox Tag',
      name: 'isInboxTag',
      type: 'boolean',
      default: false,
      description: 'Whether this tag marks documents as being in the inbox',
    },
    {
      displayName: 'Match',
      name: 'match',
      type: 'string',
      default: '',
      description: 'Pattern used for automatic tag assignment',
    },
    {
      displayName: 'Matching Algorithm',
      name: 'matchingAlgorithm',
      type: 'options',
      options: matchingAlgorithmOptions,
      default: 0,
      description: 'Algorithm used to match documents against the match pattern',
    },
    {
      displayName: 'Parent Tag',
      name: 'parent',
      type: 'resourceLocator',
      default: { mode: 'list', value: '' },
      description: 'Parent tag for hierarchical nesting (max depth 5)',
      modes: [
        {
          displayName: 'From List',
          name: 'list',
          type: 'list',
          placeholder: 'Select a tag...',
          typeOptions: {
            searchListMethod: 'getTags',
            searchable: true,
          },
        },
        {
          displayName: 'By ID',
          name: 'id',
          type: 'string',
          placeholder: '42',
          validation: [
            {
              type: 'regex',
              properties: {
                regex: '^[0-9]+$',
                errorMessage: 'Not a valid numeric ID',
              },
            },
          ],
        },
      ],
    },
  ],
};

/**
 * Field definitions for all Tag operations.
 * Each field uses `displayOptions` to appear only in its relevant operation(s).
 */
export const tagFields: INodeProperties[] = [
  // ------------------------------------------------------------------
  // List
  // ------------------------------------------------------------------
  {
    displayName: 'Return All',
    name: 'returnAll',
    type: 'boolean',
    default: false,
    description: 'Whether to return all results or only up to a given limit',
    displayOptions: {
      show: {
        resource: ['tag'],
        operation: ['list'],
      },
    },
  },
  {
    displayName: 'Limit',
    name: 'limit',
    type: 'number',
    default: 50,
    typeOptions: {
      minValue: 1,
    },
    description: 'Max number of results to return',
    displayOptions: {
      show: {
        resource: ['tag'],
        operation: ['list'],
        returnAll: [false],
      },
    },
  },

  // ------------------------------------------------------------------
  // Get / Update / Delete — tagId (required)
  // ------------------------------------------------------------------
  {
    displayName: 'Tag ID',
    name: 'tagId',
    type: 'number',
    required: true,
    default: 0,
    description: 'Numeric ID of the tag',
    displayOptions: {
      show: {
        resource: ['tag'],
        operation: ['get', 'update', 'delete'],
      },
    },
  },

  // ------------------------------------------------------------------
  // Create — name (required)
  // ------------------------------------------------------------------
  {
    displayName: 'Name',
    name: 'name',
    type: 'string',
    required: true,
    default: '',
    description: 'Name of the tag to create',
    displayOptions: {
      show: {
        resource: ['tag'],
        operation: ['create'],
      },
    },
  },

  // ------------------------------------------------------------------
  // Create — additional optional fields
  // ------------------------------------------------------------------
  {
    ...additionalFieldsCollection,
    displayOptions: {
      show: {
        resource: ['tag'],
        operation: ['create'],
      },
    },
  },

  // ------------------------------------------------------------------
  // Update — additional optional fields (separate collection to avoid name collision)
  // ------------------------------------------------------------------
  {
    ...additionalFieldsCollection,
    displayName: 'Update Fields',
    name: 'updateFields',
    displayOptions: {
      show: {
        resource: ['tag'],
        operation: ['update'],
      },
    },
    options: [
      ...additionalFieldsCollection.options!,
      {
        displayName: 'Name',
        name: 'name',
        type: 'string',
        default: '',
        description: 'New name for the tag',
      },
    ],
  },
];
