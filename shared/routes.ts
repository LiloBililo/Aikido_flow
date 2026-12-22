import { z } from 'zod';
import { insertMovementSchema, movements, type MovementSummary } from './schema';

const createMovementInputSchema = insertMovementSchema.extend({
  beltLevel: z.string().trim().min(1).max(80),
  voiceAudioBase64: z
    .string()
    .max(4_194_304)
    .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/)
    .optional(),
  voiceAudioMimeType: z.enum([
    "audio/webm",
    "audio/ogg",
    "audio/mp4",
    "audio/mpeg",
    "audio/wav",
  ]).optional(),
}).superRefine((input, context) => {
  if (Boolean(input.voiceAudioBase64) !== Boolean(input.voiceAudioMimeType)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Audio data and MIME type must be provided together",
      path: ["voiceAudioBase64"],
    });
  }
});

export type CreateMovementInput = z.infer<typeof createMovementInputSchema>;

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
};

export const api = {
  movements: {
    list: {
      method: 'GET' as const,
      path: '/api/movements',
      responses: {
        200: z.array(z.custom<MovementSummary>()),
        401: errorSchemas.unauthorized,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/movements',
      input: createMovementInputSchema,
      responses: {
        201: z.custom<MovementSummary>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/movements/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/movements/:id',
      input: insertMovementSchema.partial(),
      responses: {
        200: z.custom<typeof movements.$inferSelect>(),
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    }
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

export type MovementInput = z.infer<typeof insertMovementSchema>;
