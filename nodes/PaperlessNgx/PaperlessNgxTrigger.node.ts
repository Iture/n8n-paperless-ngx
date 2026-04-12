import type {
  INodeType,
  INodeTypeDescription,
  ITriggerFunctions,
  ITriggerResponse,
  IDataObject,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import { paperlessApiRequest } from './transport';

interface PaperlessDocumentResult {
  added: string;
  [key: string]: unknown;
}

interface PaperlessPaginatedResult {
  results: PaperlessDocumentResult[];
  count: number;
  next: string | null;
  previous: string | null;
}

// eslint-disable-next-line @n8n/community-nodes/node-usable-as-tool -- trigger nodes cannot be used as tools (type only allows true)
export class PaperlessNgxTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Paperless-ngx Trigger',
    name: 'paperlessNgxTrigger',
    icon: 'file:paperless-ngx.svg',
    group: ['trigger'],
    version: 1,
    description: 'Polls paperless-ngx for new documents at a configurable interval.',
    defaults: {
      name: 'Paperless-ngx Trigger',
    },
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
    credentials: [
      {
        name: 'paperlessNgxApi',
        required: true,
      },
    ],
    properties: [
      {
        displayName: 'Poll Interval (Seconds)',
        name: 'pollInterval',
        type: 'number',
        default: 60,
        description: 'How often to check for new documents (in seconds)',
      },
      {
        displayName: 'Tag ID',
        name: 'tagId',
        type: 'number',
        default: undefined,
        required: false,
        description: 'Filter documents by tag ID',
      },
      {
        displayName: 'Correspondent ID',
        name: 'correspondentId',
        type: 'number',
        default: undefined,
        required: false,
        description: 'Filter documents by correspondent ID',
      },
      {
        displayName: 'Document Type ID',
        name: 'documentTypeId',
        type: 'number',
        default: undefined,
        required: false,
        description: 'Filter documents by document type ID',
      },
    ],
  };

  async trigger(this: ITriggerFunctions): Promise<ITriggerResponse> {
    const pollInterval = this.getNodeParameter('pollInterval', 60) as number;
    const staticData = this.getWorkflowStaticData('node') as IDataObject;

    const executePoll = async (): Promise<void> => {
      const qs: IDataObject = {
        ordering: '-added',
        page_size: 25,
      };

      const lastTimestamp = staticData['lastTimestamp'] as string | undefined;
      if (lastTimestamp) {
        qs['added__gte'] = lastTimestamp;
      }

      const tagId = this.getNodeParameter('tagId', undefined) as number | undefined;
      const correspondentId = this.getNodeParameter('correspondentId', undefined) as number | undefined;
      const documentTypeId = this.getNodeParameter('documentTypeId', undefined) as number | undefined;

      if (tagId !== undefined) {
        qs['tags__id__all'] = tagId;
      }
      if (correspondentId !== undefined) {
        qs['correspondent__id'] = correspondentId;
      }
      if (documentTypeId !== undefined) {
        qs['document_type__id'] = documentTypeId;
      }

      const response = (await paperlessApiRequest.call(
        this,
        'GET',
        '/api/documents/',
        undefined,
        qs,
      )) as PaperlessPaginatedResult;

      const documents = response.results;

      if (documents.length > 0) {
        const maxAdded = documents.reduce((max, doc) => {
          return doc.added > max ? doc.added : max;
        }, documents[0].added);

        staticData['lastTimestamp'] = maxAdded;

        this.emit([this.helpers.returnJsonArray(documents as unknown as IDataObject[])]);
      }
    };

    await executePoll();

    // eslint-disable-next-line @n8n/community-nodes/no-restricted-globals -- ITriggerFunctions requires manual timer for polling loop
    const intervalId = setInterval(executePoll, pollInterval * 1000);

    return {
      closeFunction: async () => {
        // eslint-disable-next-line @n8n/community-nodes/no-restricted-globals
        clearInterval(intervalId);
      },
    };
  }
}
