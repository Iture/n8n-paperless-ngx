import type {
  IDataObject,
  ILoadOptionsFunctions,
  INodeListSearchResult,
  INodePropertyOptions,
} from "n8n-workflow";
import { paperlessApiRequest } from "../transport";

interface PaperlessItem {
  id: number;
  name: string;
}

interface PaperlessListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: PaperlessItem[];
}

async function fetchListSearchResults(
  this: ILoadOptionsFunctions,
  endpoint: string,
  filter?: string,
): Promise<INodeListSearchResult> {
  const qs: IDataObject = { page_size: 100 };
  if (filter) {
    qs.name__icontains = filter;
  }

  const response = (await paperlessApiRequest.call(
    this,
    "GET",
    endpoint,
    undefined,
    qs,
  )) as PaperlessListResponse;

  return {
    results: response.results.map((item) => ({
      name: item.name,
      value: item.id,
    })),
  };
}

export async function getTags(
  this: ILoadOptionsFunctions,
  filter?: string,
): Promise<INodeListSearchResult> {
  return fetchListSearchResults.call(this, "/api/tags/", filter);
}

export async function getCorrespondents(
  this: ILoadOptionsFunctions,
  filter?: string,
): Promise<INodeListSearchResult> {
  return fetchListSearchResults.call(this, "/api/correspondents/", filter);
}

export async function getDocumentTypes(
  this: ILoadOptionsFunctions,
  filter?: string,
): Promise<INodeListSearchResult> {
  return fetchListSearchResults.call(this, "/api/document_types/", filter);
}

// ---------------------------------------------------------------------------
// loadOptions methods — return INodePropertyOptions[] for multiOptions fields
// ---------------------------------------------------------------------------

async function fetchOptions(
  this: ILoadOptionsFunctions,
  endpoint: string,
): Promise<INodePropertyOptions[]> {
  const response = (await paperlessApiRequest.call(
    this,
    "GET",
    endpoint,
    undefined,
    { page_size: 500 },
  )) as PaperlessListResponse;

  return response.results.map((item) => ({
    name: item.name,
    value: item.id,
  }));
}

export async function getTagOptions(
  this: ILoadOptionsFunctions,
): Promise<INodePropertyOptions[]> {
  return fetchOptions.call(this, "/api/tags/");
}
