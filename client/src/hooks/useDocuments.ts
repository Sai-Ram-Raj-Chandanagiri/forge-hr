import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as documentApi from '../api/documents';
import type { DocumentType } from '../types';

export const useUploadDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      employeeId,
      file,
      meta,
    }: {
      employeeId: string;
      file: File;
      meta: { name: string; type: DocumentType; description?: string; expiresAt?: string };
    }) => documentApi.uploadDocument(employeeId, file, meta),
    onSuccess: (_data, { employeeId }) => {
      qc.invalidateQueries({ queryKey: ['employees', employeeId, 'documents'] });
    },
  });
};

export const useDeleteDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => documentApi.deleteDocument(id),
    onSuccess: () => {
      // Invalidate all employee document queries since we don't know which employee
      qc.invalidateQueries({ queryKey: ['employees'] });
    },
  });
};
