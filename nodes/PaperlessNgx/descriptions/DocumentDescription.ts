import type { INodeProperties } from 'n8n-workflow';

/**
 * Operation dropdown for the Document resource.
 * Shown when resource === 'document'.
 */
export const documentOperations: INodeProperties[] = [
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: {
      show: {
        resource: ['document'],
      },
    },
    options: [
      {
        name: 'Create',
        value: 'create',
        description: 'Set metadata on an existing document (PATCH)',
        action: 'Create a document',
      },
      {
        name: 'Delete',
        value: 'delete',
        description: 'Move a document to the trash (soft-delete)',
        action: 'Delete a document',
      },
      {
        name: 'Download',
        value: 'download',
        description: 'Download the archived or original file as binary data',
        action: 'Download a document',
      },
      {
        name: 'Get',
        value: 'get',
        description: 'Retrieve a single document by ID',
        action: 'Get a document',
      },
      {
        name: 'Get Thumbnail',
        value: 'getThumbnail',
        description: 'Download the thumbnail image (WebP) for a document',
        action: 'Get thumbnail of a document',
      },
      {
        name: 'List',
        value: 'list',
        description: 'Retrieve a list of documents with optional filters',
        action: 'List documents',
      },
      {
        name: 'Update',
        value: 'update',
        description: 'Update document metadata fields (PATCH)',
        action: 'Update a document',
      },
      {
        name: 'Upload',
        value: 'upload',
        description: 'Upload a file to paperless-ngx (async — returns task UUID)',
        action: 'Upload a document',
      },
      {
        name: 'Upload and Wait',
        value: 'uploadAndWait',
        description: 'Upload a file and wait until processing completes, then return the document',
        action: 'Upload a document and wait',
      },
    ],
    default: 'list',
  },
];

/**
 * Per-operation field definitions for the Document resource.
 * Each field uses displayOptions to appear only for its relevant operation(s).
 */
export const documentFields: INodeProperties[] = [
  // -------------------------------------------------------------------------
  // Shared: documentId — used by get, create, update, delete, download, getThumbnail
  // -------------------------------------------------------------------------
  {
    displayName: 'Document ID',
    name: 'documentId',
    type: 'number',
    required: true,
    default: 0,
    description: 'Numeric ID of the document',
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['get', 'create', 'update', 'delete', 'download', 'getThumbnail'],
      },
    },
  },

  // -------------------------------------------------------------------------
  // List operation
  // -------------------------------------------------------------------------
  {
    displayName: 'Return All',
    name: 'returnAll',
    type: 'boolean',
    default: false,
    description: 'Whether to return all results or only up to a given limit',
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['list'],
      },
    },
  },
  {
    displayName: 'Limit',
    name: 'limit',
    type: 'number',
    default: 50,
    description: 'Maximum number of results to return',
    typeOptions: {
      minValue: 1,
    },
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['list'],
        returnAll: [false],
      },
    },
  },
  {
    displayName: 'Filters',
    name: 'filters',
    type: 'collection',
    placeholder: 'Add Filter',
    default: {},
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['list'],
      },
    },
    options: [
      {
        displayName: 'Correspondent',
        name: 'correspondentId',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Filter documents by correspondent',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getCorrespondents',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric correspondent ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Created After',
        name: 'createdAfter',
        type: 'dateTime',
        default: '',
        description: 'Return documents with created date on or after this date (YYYY-MM-DD)',
      },
      {
        displayName: 'Created Before',
        name: 'createdBefore',
        type: 'dateTime',
        default: '',
        description: 'Return documents with created date on or before this date (YYYY-MM-DD)',
      },
      {
        displayName: 'Document Type',
        name: 'documentTypeId',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Filter documents by document type',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getDocumentTypes',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric document type ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Is In Inbox',
        name: 'isInInbox',
        type: 'boolean',
        default: false,
        description: 'Whether to return only documents currently in the inbox',
      },
      {
        displayName: 'Ordering',
        name: 'ordering',
        type: 'options',
        default: '-created',
        description: 'Field to order results by (prefix with - for descending)',
        options: [
          { name: 'Added (Ascending)', value: 'added' },
          { name: 'Added (Descending)', value: '-added' },
          { name: 'Archive Serial Number (Ascending)', value: 'archive_serial_number' },
          { name: 'Archive Serial Number (Descending)', value: '-archive_serial_number' },
          { name: 'Created (Ascending)', value: 'created' },
          { name: 'Created (Descending)', value: '-created' },
          { name: 'Modified (Ascending)', value: 'modified' },
          { name: 'Modified (Descending)', value: '-modified' },
          { name: 'Title (Ascending)', value: 'title' },
          { name: 'Title (Descending)', value: '-title' },
        ],
      },
      {
        displayName: 'Tag IDs',
        name: 'tagIds',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Filter documents that have all of these tags',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getTags',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric tag ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Title Contains',
        name: 'titleContains',
        type: 'string',
        default: '',
        description: 'Filter documents whose title contains this string (case-insensitive)',
        placeholder: 'e.g. Invoice',
      },
    ],
  },

  // -------------------------------------------------------------------------
  // Create operation — additional optional fields beyond documentId
  // -------------------------------------------------------------------------
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['create'],
      },
    },
    options: [
      {
        displayName: 'Correspondent',
        name: 'correspondent',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Assign a correspondent to the document',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getCorrespondents',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric correspondent ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Custom Fields',
        name: 'customFields',
        type: 'json',
        default: '[]',
        description: 'JSON array of custom field objects, e.g. [{"field": 1, "value": "abc"}]',
        typeOptions: {
          rows: 3,
        },
      },
      {
        displayName: 'Document Type',
        name: 'documentType',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Assign a document type to the document',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getDocumentTypes',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric document type ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Tags',
        name: 'tags',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Tags to assign to the document',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getTags',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric tag ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Archive Serial Number',
        name: 'archiveSerialNumber',
        type: 'number',
        default: 0,
        description: 'Archive serial number (ASN) to assign to the document',
      },
      {
        displayName: 'Created Date',
        name: 'created',
        type: 'dateTime',
        default: '',
        description: 'Document creation date (e.g. 2024-01-15)',
      },
      {
        displayName: 'Title',
        name: 'title',
        type: 'string',
        default: '',
        description: 'Title of the document',
        placeholder: 'e.g. Invoice 2024-01',
      },
    ],
  },

  // -------------------------------------------------------------------------
  // Update operation — additional optional fields beyond documentId
  // -------------------------------------------------------------------------
  {
    displayName: 'Update Fields',
    name: 'updateFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['update'],
      },
    },
    options: [
      {
        displayName: 'Correspondent',
        name: 'correspondent',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Assign a correspondent to the document',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getCorrespondents',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric correspondent ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Custom Fields',
        name: 'customFields',
        type: 'json',
        default: '[]',
        description: 'JSON array of custom field objects, e.g. [{"field": 1, "value": "abc"}]',
        typeOptions: {
          rows: 3,
        },
      },
      {
        displayName: 'Document Type',
        name: 'documentType',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Assign a document type to the document',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getDocumentTypes',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric document type ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Tags',
        name: 'tags',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Tags to assign to the document',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getTags',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric tag ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Archive Serial Number',
        name: 'archiveSerialNumber',
        type: 'number',
        default: 0,
        description: 'Archive serial number (ASN) to assign to the document',
      },
      {
        displayName: 'Created Date',
        name: 'created',
        type: 'dateTime',
        default: '',
        description: 'Document creation date (e.g. 2024-01-15)',
      },
      {
        displayName: 'Title',
        name: 'title',
        type: 'string',
        default: '',
        description: 'New title for the document',
        placeholder: 'e.g. Invoice 2024-01',
      },
    ],
  },

  // -------------------------------------------------------------------------
  // Download operation
  // -------------------------------------------------------------------------
  {
    displayName: 'Download Original',
    name: 'downloadOriginal',
    type: 'boolean',
    default: false,
    description:
      'Whether to download the original uploaded file instead of the archived PDF version',
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['download'],
      },
    },
  },

  // -------------------------------------------------------------------------
  // Upload / UploadAndWait — shared fields
  // -------------------------------------------------------------------------
  {
    displayName: 'Binary Property Name',
    name: 'binaryPropertyName',
    type: 'string',
    default: 'data',
    required: true,
    description: 'Name of the binary property containing the file to upload',
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['upload', 'uploadAndWait'],
      },
    },
  },
  {
    displayName: 'Upload Fields',
    name: 'uploadFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['upload', 'uploadAndWait'],
      },
    },
    options: [
      {
        displayName: 'Correspondent',
        name: 'correspondent',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Assign a correspondent to the uploaded document',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getCorrespondents',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric correspondent ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Created Date',
        name: 'created',
        type: 'dateTime',
        default: '',
        description: 'Document creation date (e.g. 2024-01-15)',
      },
      {
        displayName: 'Document Type',
        name: 'documentType',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Assign a document type to the uploaded document',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getDocumentTypes',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric document type ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Tags',
        name: 'tags',
        type: 'resourceLocator',
        default: { mode: 'list', value: '' },
        description: 'Tags to assign to the uploaded document',
        modes: [
          {
            displayName: 'From List',
            name: 'list',
            type: 'list',
            typeOptions: {
              searchListMethod: 'getTags',
              searchable: true,
            },
          },
          {
            displayName: 'By ID',
            name: 'id',
            type: 'string',
            hint: 'Enter the numeric tag ID',
            validation: [
              {
                type: 'regex',
                properties: {
                  regex: '^[0-9]+$',
                  errorMessage: 'Must be a numeric ID',
                },
              },
            ],
          },
        ],
      },
      {
        displayName: 'Title',
        name: 'title',
        type: 'string',
        default: '',
        description: 'Title to assign to the uploaded document',
        placeholder: 'e.g. Invoice 2024-01',
      },
    ],
  },

  // -------------------------------------------------------------------------
  // UploadAndWait — additional polling fields
  // -------------------------------------------------------------------------
  {
    displayName: 'Poll Interval (Seconds)',
    name: 'pollInterval',
    type: 'number',
    default: 2,
    description: 'How many seconds to wait between task status checks',
    typeOptions: {
      minValue: 1,
    },
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['uploadAndWait'],
      },
    },
  },
  {
    displayName: 'Timeout (Seconds)',
    name: 'timeout',
    type: 'number',
    default: 60,
    description: 'Maximum number of seconds to wait for document processing before giving up',
    typeOptions: {
      minValue: 1,
    },
    displayOptions: {
      show: {
        resource: ['document'],
        operation: ['uploadAndWait'],
      },
    },
  },
];
