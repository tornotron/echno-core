/**
 * hooks/attachment/use-attachment-mutations.ts
 *
 * React Query mutation hooks for attachments.
 *
 * Cache discipline:
 *   - `useUploadAttachment` — POST returns a full `AttachmentDto`. Backend
 *     doc currently labels it `ResponseDto`; the service parses it as a
 *     single `Attachment` so the actual shape is one full DTO. No current
 *     external callers; cache writes seeded for future use.
 *   - `useDeleteAttachment` — DELETE returns `ApiResponse` (void ack).
 *     Service returns `Promise<void>`. Predicate-scans every parent
 *     namespace that may embed `attachments: Attachment[]` (project, task,
 *     issue, user, organization, employee) and strips the deleted row from
 *     every cached parent shape (detail object, array of entities, paged
 *     container). Falls back to attachment-namespace invalidation only if
 *     nothing in any parent cache matched.
 *
 * Toast notifications are intentionally absent — callers supply onSuccess /
 * onError feedback appropriate to their UI context.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { attachmentService } from "../../services/attachment-service";
import {
  Attachment,
  DirectUploadResult,
  UploadAttachmentRequest,
  UploadProgressCallback,
} from "../../types/attachment";
import { attachmentKeys, ATTACHMENT_PARENT_NAMESPACES } from "./keys";

/**
 * Recursively strip the attachment with `id` from any value the cache might
 * hold. Handles three shapes:
 *   1. An entity object with an `attachments: Attachment[]` field.
 *   2. An array of such entities (list cache).
 *   3. A paged container `{ content: Entity[], … }` (Spring Page).
 *
 * Returns the same reference when nothing changed so React Query can keep its
 * structural-equality cache identity and avoid re-rendering unaffected
 * observers.
 */
function stripAttachmentById<T>(data: T, id: number): T {
  if (!data || typeof data !== "object") return data;

  // Shape 1: entity with attachments array
  if (
    "attachments" in data &&
    Array.isArray((data as { attachments?: unknown }).attachments)
  ) {
    const arr = (data as { attachments: Attachment[] }).attachments;
    const filtered = arr.filter((a) => a.id !== id);
    if (filtered.length === arr.length) return data;
    return { ...(data as object), attachments: filtered } as T;
  }

  // Shape 2: array of entities
  if (Array.isArray(data)) {
    let mutated = false;
    const next = (data as unknown[]).map((item) => {
      const stripped = stripAttachmentById(item, id);
      if (stripped !== item) mutated = true;
      return stripped;
    });
    return (mutated ? next : data) as T;
  }

  // Shape 3: paged container { content: Entity[], … }
  if (
    "content" in data &&
    Array.isArray((data as { content?: unknown }).content)
  ) {
    const content = (data as { content: unknown[] }).content;
    const next = stripAttachmentById(content, id);
    if (next === content) return data;
    return { ...(data as object), content: next } as T;
  }

  return data;
}

/**
 * Predicate matching any cached query under a namespace whose entities may
 * embed `attachments`. Used for the delete-time strip pass and for the
 * fallback-detection bookkeeping below.
 */
function isAttachmentParentCache(query: {
  queryKey: ReadonlyArray<unknown>;
}): boolean {
  const key = query.queryKey;
  return (
    Array.isArray(key) &&
    typeof key[0] === "string" &&
    ATTACHMENT_PARENT_NAMESPACES.has(key[0])
  );
}

/**
 * Hook to upload an attachment for an entity.
 *
 * @example
 * ```tsx
 * const uploadMutation = useUploadAttachment();
 *
 * const handleUpload = async (file: File) => {
 *   const attachment = await uploadMutation.mutateAsync({
 *     entityId: userId,
 *     entityType: 'USER_PROFILE_PICTURE',
 *     files: file,
 *   });
 * };
 * ```
 *
 * Note: no current external callers in this codebase. Uploads on
 * project/task/issue/user/organization edit forms happen through the
 * `useUpdate<X>WithFiles` mutations which bundle files into the entity PATCH.
 * Kept for future single-file upload flows (e.g. direct attachment manager).
 */
export function useUploadAttachment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: UploadAttachmentRequest) =>
      attachmentService.upload(request),
    onSuccess: (attachment: Attachment, variables) => {
      // POST /attachment/web/entity-id/{entityId}/entity-type/{entityType}
      // → full `AttachmentDto`. Backend doc labels this `ResponseDto` but the
      // service parses it as a single Attachment — naming drift, not a
      // partial-DTO response.
      //
      // Seed the single-attachment cache (`useAttachmentByEntity` consumers
      // like profile picture pages).
      queryClient.setQueryData<Attachment>(
        attachmentKeys.byEntity(variables.entityId, variables.entityType),
        attachment,
      );
      // Append to the list-attachment cache (`useAttachmentsByEntity`
      // consumers like task/issue file lists). Functional updater returns
      // undefined when no cache exists so we don't seed an array with a
      // single entry as the source of truth.
      queryClient.setQueryData<Attachment[]>(
        attachmentKeys.listByEntity(variables.entityId, variables.entityType),
        (old) => (old ? [...old, attachment] : undefined),
      );
    },
  });
}

/** Variables for {@link useUploadAttachmentsDirect}. */
export type UploadAttachmentsDirectVariables = UploadAttachmentRequest & {
  /** Optional per-file progress callback (progress, fileIndex). */
  onProgress?: UploadProgressCallback;
};

/**
 * Hook to upload one or more attachments via the presigned direct-to-storage
 * flow (presign → PUT each file straight to object storage → register the
 * keys whose PUT succeeded). Unlike {@link useUploadAttachment}, the bytes
 * never stream through the API, so this path is not bound by the edge's
 * per-request size/time ceilings and can report upload progress.
 *
 * Returns a {@link DirectUploadResult}: `attachments` for the files that
 * registered and `errors` for any that failed, so a partial batch is a normal
 * (non-throwing) outcome the caller renders per file.
 *
 * On success the registered attachments are appended to the list-attachment
 * cache (`useAttachmentsByEntity` consumers) with the same cache discipline as
 * {@link useUploadAttachment}: the functional updater returns `undefined` when
 * no cache exists, so a single upload never seeds the array as source of truth.
 *
 * @example
 * ```tsx
 * const uploadDirect = useUploadAttachmentsDirect();
 *
 * const { attachments, errors } = await uploadDirect.mutateAsync({
 *   entityId: issueId,
 *   entityType: 'ISSUE_ATTACHMENTS',
 *   files,
 *   onProgress: (p, i) => setPercent(i, p.percent ?? 0),
 * });
 * ```
 */
export function useUploadAttachmentsDirect() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      onProgress,
      ...request
    }: UploadAttachmentsDirectVariables) =>
      attachmentService.uploadDirect(request, onProgress),
    onSuccess: (result: DirectUploadResult, variables) => {
      if (result.attachments.length === 0) return;
      // Append the newly registered attachments to the list cache
      // (`useAttachmentsByEntity` consumers like task/issue file lists).
      queryClient.setQueryData<Attachment[]>(
        attachmentKeys.listByEntity(variables.entityId, variables.entityType),
        (old) => (old ? [...old, ...result.attachments] : undefined),
      );
    },
  });
}

/**
 * Hook to delete an attachment.
 *
 * Removes the row from every parent cache that embeds an `attachments` array
 * (project, task, issue, user, organization, employee) by predicate-scanning
 * all six namespaces and patching the matching entries in place. If no parent
 * cache matched (e.g. the consumer is a standalone attachment manager that
 * never loaded the parent), falls back to attachment-namespace invalidation
 * so `useAttachmentByEntity` / `useAttachmentsByEntity` observers refetch.
 *
 * @example
 * ```tsx
 * const deleteMutation = useDeleteAttachment();
 * await deleteMutation.mutateAsync(attachmentId);
 * ```
 */
export function useDeleteAttachment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => attachmentService.delete(id),
    onSuccess: (_void, id) => {
      // DELETE /attachment/web/attachment-id/{id} → ApiResponse (Rule C, void).
      //
      // Strip the attachment from every cached parent shape across all six
      // namespaces. `setQueriesData` calls the updater for each matched
      // query; the updater returns the same reference when nothing changed,
      // so unaffected caches retain identity and don't trigger re-renders.
      let matchedAnyParent = false;
      queryClient.setQueriesData(
        { predicate: isAttachmentParentCache },
        (old: unknown) => {
          const next = stripAttachmentById(old, id);
          if (next !== old) matchedAnyParent = true;
          return next;
        },
      );

      // Fallback: if no parent cache held this attachment (e.g. the caller
      // is a standalone attachment list with no parent loaded), invalidate
      // the attachment namespace so the entity-scoped queries refetch.
      if (!matchedAnyParent) {
        queryClient.invalidateQueries({
          queryKey: attachmentKeys.all,
          refetchType: "active",
        });
      }
    },
  });
}

/**
 * Replace the attachment with `updated.id` in any value the cache might hold,
 * in the same three shapes {@link stripAttachmentById} handles. Returns the same
 * reference when nothing changed.
 */
function replaceAttachment<T>(data: T, updated: Attachment): T {
  if (!data || typeof data !== "object") return data;

  if (
    "attachments" in data &&
    Array.isArray((data as { attachments?: unknown }).attachments)
  ) {
    const arr = (data as { attachments: Attachment[] }).attachments;
    if (!arr.some((a) => a.id === updated.id)) return data;
    return {
      ...(data as object),
      attachments: arr.map((a) => (a.id === updated.id ? updated : a)),
    } as T;
  }

  if (Array.isArray(data)) {
    let changed = false;
    const next = data.map((item) => {
      const replaced = replaceAttachment(item, updated);
      if (replaced !== item) changed = true;
      return replaced;
    });
    return (changed ? next : data) as T;
  }

  if (
    "content" in data &&
    Array.isArray((data as { content?: unknown }).content)
  ) {
    const content = (data as { content: unknown[] }).content;
    const next = replaceAttachment(content, updated);
    if (next === content) return data;
    return { ...(data as object), content: next } as T;
  }

  return data;
}

/**
 * Hook to share a file with the client or owner of its project, or stop
 * sharing it (`PATCH /attachment/web/attachment-id/{id}/sharing`).
 *
 * Patches the file in every parent cache that embeds it directly, then
 * refetches the active parents and attachment lists so nested copies and
 * fetches already in flight cannot keep the old flag.
 *
 * @example
 * ```tsx
 * const sharing = useSetAttachmentSharing();
 * sharing.mutate({ id: file.id, sharedWithClient: true });
 * ```
 */
export function useSetAttachmentSharing() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      sharedWithClient,
    }: {
      id: number;
      sharedWithClient: boolean;
    }) => attachmentService.setSharedWithClient(id, sharedWithClient),
    onSuccess: (updated) => {
      // Returning undefined leaves a cache untouched, so unrelated entries
      // keep their freshness.
      queryClient.setQueriesData(
        { predicate: isAttachmentParentCache },
        (old: unknown) => {
          const next = replaceAttachment(old, updated);
          return next === old ? undefined : next;
        },
      );
      // The parents are refetched as well: a copy nested deeper (a task's
      // files inside a project) is not patched above, and a fetch that
      // started before the change could otherwise land the old flag.
      queryClient.invalidateQueries({
        predicate: isAttachmentParentCache,
        refetchType: "active",
      });
      queryClient.invalidateQueries({
        queryKey: attachmentKeys.all,
        refetchType: "active",
      });
    },
  });
}
