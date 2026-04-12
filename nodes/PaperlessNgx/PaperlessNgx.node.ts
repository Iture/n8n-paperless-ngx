import type {
  IExecuteFunctions,
  INodeExecutionData,
  INodeProperties,
  INodeType,
  INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
  documentOperations,
  documentFields,
} from './descriptions/DocumentDescription';
import { tagOperations, tagFields } from './descriptions/TagDescription';
import {
  correspondentOperations,
  correspondentFields,
} from './descriptions/CorrespondentDescription';
import {
  documentTypeOperations,
  documentTypeFields,
} from './descriptions/DocumentTypeDescription';
import { taskOperations, taskFields } from './descriptions/TaskDescription';
import {
  documentTagOperations,
  documentTagFields,
} from './descriptions/DocumentTagDescription';

import {
  getTags,
  getCorrespondents,
  getDocumentTypes,
  getTagOptions,
} from './methods/listSearch';

import {
  documentList,
  documentGet,
  documentCreate,
  documentUpdate,
  documentDelete,
  documentUpload,
  documentUploadAndWait,
  documentDownload,
  documentGetThumbnail,
} from './actions/document';
import {
  tagList,
  tagGet,
  tagCreate,
  tagUpdate,
  tagDelete,
} from './actions/tag';
import {
  correspondentList,
  correspondentGet,
  correspondentCreate,
  correspondentUpdate,
  correspondentDelete,
} from './actions/correspondent';
import {
  documentTypeList,
  documentTypeGet,
  documentTypeCreate,
  documentTypeUpdate,
  documentTypeDelete,
} from './actions/documentType';
import { taskGetStatus } from './actions/task';
import {
  documentTagAdd,
  documentTagRemove,
  documentTagSet,
} from './actions/documentTag';

type ActionFn = (this: IExecuteFunctions, i: number) => Promise<INodeExecutionData[]>;

/** Dispatch table mapping resource → operation → action function. */
const ACTIONS: Record<string, Record<string, ActionFn>> = {
  document: {
    list: documentList,
    get: documentGet,
    create: documentCreate,
    update: documentUpdate,
    delete: documentDelete,
    upload: documentUpload,
    uploadAndWait: documentUploadAndWait,
    download: documentDownload,
    getThumbnail: documentGetThumbnail,
  },
  tag: {
    list: tagList,
    get: tagGet,
    create: tagCreate,
    update: tagUpdate,
    delete: tagDelete,
  },
  correspondent: {
    list: correspondentList,
    get: correspondentGet,
    create: correspondentCreate,
    update: correspondentUpdate,
    delete: correspondentDelete,
  },
  documentType: {
    list: documentTypeList,
    get: documentTypeGet,
    create: documentTypeCreate,
    update: documentTypeUpdate,
    delete: documentTypeDelete,
  },
  task: {
    getStatus: taskGetStatus,
  },
  documentTag: {
    add: documentTagAdd,
    remove: documentTagRemove,
    set: documentTagSet,
  },
};

/** Resource selector dropdown — options sorted alphabetically by display name. */
const resourceProperty: INodeProperties = {
  displayName: 'Resource',
  name: 'resource',
  type: 'options',
  noDataExpression: true,
  options: [
    {
      name: 'Correspondent',
      value: 'correspondent',
    },
    {
      name: 'Document',
      value: 'document',
    },
    {
      name: 'Document Tags',
      value: 'documentTag',
    },
    {
      name: 'Document Type',
      value: 'documentType',
    },
    {
      name: 'Tag',
      value: 'tag',
    },
    {
      name: 'Task',
      value: 'task',
    },
  ],
  default: 'document',
};

export class PaperlessNgx implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Paperless-ngx',
    name: 'paperlessNgx',
    icon: 'file:paperless-ngx.svg',
    group: ['input'],
    version: 1,
    description: 'Interact with paperless-ngx document management system',
    defaults: { name: 'Paperless-ngx' },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    usableAsTool: true,
    credentials: [{ name: 'paperlessNgxApi', required: true }],
    properties: [
      resourceProperty,
      ...documentOperations,
      ...documentFields,
      ...tagOperations,
      ...tagFields,
      ...correspondentOperations,
      ...correspondentFields,
      ...documentTypeOperations,
      ...documentTypeFields,
      ...taskOperations,
      ...taskFields,
      ...documentTagOperations,
      ...documentTagFields,
    ],
  };

  methods = {
    listSearch: { getTags, getCorrespondents, getDocumentTypes },
    loadOptions: { getTagOptions },
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const results: INodeExecutionData[] = [];

    for (let i = 0; i < items.length; i++) {
      const resource = this.getNodeParameter('resource', i) as string;
      const operation = this.getNodeParameter('operation', i) as string;

      try {
        const actionFn = ACTIONS[resource]?.[operation];
        if (!actionFn) {
          throw new NodeOperationError(
            this.getNode(),
            `Unknown resource/operation: ${resource}/${operation}`,
            { itemIndex: i },
          );
        }
        const output = await actionFn.call(this, i);
        results.push(...output);
      } catch (error) {
        if (this.continueOnFail()) {
          const nodeError =
            error instanceof NodeApiError || error instanceof NodeOperationError
              ? error
              : new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
          results.push({ json: {}, pairedItem: i, error: nodeError });
          continue;
        }
        throw error;
      }
    }

    return [results];
  }
}
