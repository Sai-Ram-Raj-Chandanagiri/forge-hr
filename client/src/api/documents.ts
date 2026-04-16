import api from './client';
import type { Document, ApiResponse, DocumentType } from '../types';

export const uploadDocument = (
  employeeId: string,
  file: File,
  meta: { name: string; type: DocumentType; description?: string; expiresAt?: string },
) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('name', meta.name);
  formData.append('type', meta.type);
  if (meta.description) formData.append('description', meta.description);
  if (meta.expiresAt) formData.append('expiresAt', meta.expiresAt);
  return api
    .post<ApiResponse<Document>>(`/employees/${employeeId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data);
};

export const deleteDocument = (id: string) =>
  api.delete<ApiResponse<void>>(`/documents/${id}`).then((r) => r.data);
