/**
 * TypeScript interfaces for paperless-ngx API v10 response shapes.
 * Based on API documentation: https://docs.paperless-ngx.com/api/
 */

/** API version pinned to v10 (integer for Accept header construction). */
export const API_VERSION = 10;

/** Default page size matching paperless-ngx server default (src/paperless/views.py:60). */
export const DEFAULT_PAGE_SIZE = 25;

/** Accept header value required for all API requests. */
export const PAPERLESS_API_VERSION_HEADER = `application/json; version=${API_VERSION}`;

// ---------------------------------------------------------------------------
// Shared permission shape
// ---------------------------------------------------------------------------

interface PermissionSet {
  users: number[];
  groups: number[];
}

export interface PaperlessPermissions {
  view: PermissionSet;
  change: PermissionSet;
}

// ---------------------------------------------------------------------------
// Resource interfaces
// ---------------------------------------------------------------------------

/**
 * Document object from paperless-ngx API.
 * Endpoint: GET /api/documents/{id}/
 */
export interface PaperlessDocument {
  id: number;
  correspondent: number | null;
  document_type: number | null;
  storage_path: number | null;
  title: string;
  content: string;
  tags: number[];
  /** Date string "YYYY-MM-DD" (v10 changed from datetime). */
  created: string;
  /** Datetime ISO 8601. */
  modified: string;
  /** Datetime ISO 8601. */
  added: string;
  deleted_at: string | null;
  archive_serial_number: number | null;
  original_file_name: string;
  archived_file_name: string | null;
  owner: number | null;
  notes: unknown[];
  custom_fields: unknown[];
  page_count: number | null;
  mime_type: string | null;
  permissions?: PaperlessPermissions;
  user_can_change?: boolean;
}

/**
 * Tag object from paperless-ngx API.
 * Endpoint: GET /api/tags/{id}/
 */
export interface PaperlessTag {
  id: number;
  slug: string;
  name: string;
  /** "#rrggbb" hex string. */
  color: string;
  /** Computed automatically — read-only. */
  text_color: string;
  match: string;
  matching_algorithm: number;
  is_insensitive: boolean;
  is_inbox_tag: boolean;
  document_count: number;
  owner: number | null;
  parent: number | null;
  children: number[];
  permissions: PaperlessPermissions;
  user_can_change: boolean;
}

/**
 * Correspondent object from paperless-ngx API.
 * Endpoint: GET /api/correspondents/{id}/
 */
export interface PaperlessCorrespondent {
  id: number;
  slug: string;
  name: string;
  match: string;
  matching_algorithm: number;
  is_insensitive: boolean;
  document_count: number;
  owner: number | null;
  permissions: PaperlessPermissions;
  user_can_change: boolean;
}

/**
 * Document type object from paperless-ngx API.
 * Endpoint: GET /api/document_types/{id}/
 */
export interface PaperlessDocumentType {
  id: number;
  slug: string;
  name: string;
  match: string;
  matching_algorithm: number;
  is_insensitive: boolean;
  document_count: number;
  owner: number | null;
  permissions: PaperlessPermissions;
  user_can_change: boolean;
}

/**
 * Task status object from paperless-ngx API.
 * Endpoint: GET /api/tasks/?task_id={uuid}
 * Used to poll async document upload/processing status.
 */
export interface PaperlessTask {
  id: number;
  task_id: string;
  task_name: string;
  task_file_name: string | null;
  /** Datetime ISO 8601. */
  date_created: string;
  /** Datetime ISO 8601; null while pending. */
  date_done: string | null;
  type: string;
  status: "PENDING" | "STARTED" | "SUCCESS" | "FAILURE" | "RETRY" | "REVOKED";
  result: string | null;
  acknowledged: boolean;
  related_document: number | null;
  duplicate_documents: number[];
}

/**
 * Paginated response wrapper returned by all list endpoints.
 */
export interface PaperlessPaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
