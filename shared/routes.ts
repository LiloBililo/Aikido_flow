import { z } from 'zod';
import { insertMovementSchema, type MovementSummary } from './schema';

const movementInputSchema = insertMovementSchema.extend({
  beltLevel: z.string().trim().min(1).max(80),
  order: z.number().int().min(0).max(1_000_000).default(0),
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
});

type MovementAudioInput = {
  voiceAudioBase64?: string;
  voiceAudioMimeType?: "audio/webm" | "audio/ogg" | "audio/mp4" | "audio/mpeg" | "audio/wav";
};

function validateMovementAudioPair(
  input: MovementAudioInput,
  context: z.RefinementCtx,
) {
  if (Boolean(input.voiceAudioBase64) !== Boolean(input.voiceAudioMimeType)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Audio data and MIME type must be provided together",
      path: ["voiceAudioBase64"],
    });
  }
}

const createMovementInputSchema = movementInputSchema.superRefine(validateMovementAudioPair);
const updateMovementInputSchema = movementInputSchema.partial().superRefine(validateMovementAudioPair);

export type CreateMovementInput = z.infer<typeof createMovementInputSchema>;
export type UpdateMovementInput = z.infer<typeof updateMovementInputSchema>;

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
      input: updateMovementInputSchema,
      responses: {
        200: z.custom<MovementSummary>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
        401: errorSchemas.unauthorized,
      },
    },
    updateOrder: {
      method: 'PATCH' as const,
      path: '/api/movements/:id/order',
      input: z.object({ order: z.number().int().min(0).max(1_000_000) }),
      responses: {
        204: z.void(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
        404: errorSchemas.notFound,
      },
    },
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
