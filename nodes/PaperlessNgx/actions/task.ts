import type { IExecuteFunctions, INodeExecutionData, IDataObject } from "n8n-workflow";
import { NodeApiError, NodeOperationError } from "n8n-workflow";
import { paperlessApiRequest } from "../transport";

/** Normalises a caught value into NodeApiError | NodeOperationError for INodeExecutionData. */
function toNodeError(
  ctx: IExecuteFunctions,
  error: unknown,
): NodeApiError | NodeOperationError {
  if (error instanceof NodeApiError || error instanceof NodeOperationError) {
    return error;
  }
  return new NodeOperationError(ctx.getNode(), error as Error);
}

/**
 * Get the status of a task by its UUID.
 * Calls GET /api/tasks/ with task_id query param and returns the first matching task.
 */
export async function taskGetStatus(
  this: IExecuteFunctions,
  i: number,
): Promise<INodeExecutionData[]> {
  try {
    const taskId = this.getNodeParameter("taskId", i) as string;

    const response = await paperlessApiRequest.call(
      this,
      "GET",
      "/api/tasks/",
      undefined,
      { task_id: taskId },
    );

    const tasks = Array.isArray(response) ? response : [];

    if (tasks.length === 0) {
      return [];
    }

    return [{ json: tasks[0] as IDataObject, pairedItem: i }];
  } catch (error) {
    if (this.continueOnFail()) {
      return [{ json: {}, error: toNodeError(this, error), pairedItem: i }];
    }
    throw error;
  }
}
