import { z } from 'zod';

export const MAX_MESSAGE_LENGTH = 1000;

const turnSchema = z
  .object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
  })
  .strict();

export const chatSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, 'Message is required')
      .max(MAX_MESSAGE_LENGTH, `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer`),
    history: z.array(turnSchema).max(10).default([]),
  })
  .strict();

export type ChatInput = z.infer<typeof chatSchema>;
