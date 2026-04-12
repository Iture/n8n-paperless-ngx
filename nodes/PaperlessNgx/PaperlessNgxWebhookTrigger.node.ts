import type {
  IDataObject,
  INodeType,
  INodeTypeDescription,
  IWebhookFunctions,
  IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import { paperlessApiRequest } from './transport';

// eslint-disable-next-line @n8n/community-nodes/node-usable-as-tool -- trigger nodes cannot be used as tools (type only allows true)
export class PaperlessNgxWebhookTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Paperless-ngx Webhook Trigger',
    name: 'paperlessNgxWebhookTrigger',
    icon: 'file:paperless-ngx.svg',
    group: ['trigger'],
    version: 1,
    description:
      'Receives document events from a paperless-ngx Workflow webhook',
    defaults: {
      name: 'Paperless-ngx Webhook Trigger',
    },
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
    credentials: [
      {
        name: 'paperlessNgxApi',
        required: true,
      },
    ],
    webhooks: [
      {
        name: 'default',
        httpMethod: 'POST',
        responseMode: 'onReceived',
        path: 'paperless-ngx',
      },
    ],
    properties: [
      {
        displayName: 'Fetch Full Document',
        name: 'fetchFullDocument',
        type: 'boolean',
        default: false,
        description:
          'Whether to fetch the complete document from paperless-ngx using the ID in the webhook payload. When disabled, only the raw webhook payload is emitted.',
      },
    ],
  };

  async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
    const body = this.getBodyData();
    const fetchFullDocument = this.getNodeParameter('fetchFullDocument', false) as boolean;

    if (fetchFullDocument && hasStringId(body)) {
      try {
        const document = await paperlessApiRequest.call(
          this,
          'GET',
          `/api/documents/${body.id}/`,
        );
        return {
          workflowData: [[{ json: document as IDataObject }]],
        };
      } catch {
        // Fall back to raw body on API error
      }
    }

    return {
      workflowData: [[{ json: body as IDataObject }]],
    };
  }
}

/** Type guard: checks body is a record that contains a non-empty `id` field. */
function hasStringId(value: unknown): value is Record<string, unknown> & { id: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof (value as Record<string, unknown>).id === 'string' &&
    (value as Record<string, unknown>).id !== ''
  );
}
