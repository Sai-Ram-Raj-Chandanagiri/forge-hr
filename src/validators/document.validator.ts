import { z } from 'zod';

// ─── Enum values (match Prisma casing exactly) ────────────────────

const DocumentType = z.enum(['RESUME', 'ID_PROOF', 'CONTRACT', 'CERTIFICATE', 'OTHER']);

// ─── Upload Document ──────────────────────────────────────────────

export const uploadDocumentSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(200),
    type: DocumentType,
  }),
});
