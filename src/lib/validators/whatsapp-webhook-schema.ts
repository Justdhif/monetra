import { z } from "zod";

const whatsappMessageSchema = z.object({
  id: z.string().min(1).max(255),
  from: z.string().min(1).max(80).regex(/^[A-Za-z0-9._-]+$/),
  type: z.string().min(1).max(40),
  context: z
    .object({
      id: z.string().min(1).max(255),
    })
    .optional(),
  text: z.object({ body: z.string().max(4096) }).optional(),
  image: z
    .object({
      id: z.string().min(1).max(255),
      mime_type: z.string().min(1).max(100),
      caption: z.string().max(4096).optional(),
    })
    .optional(),
  audio: z
    .object({
      id: z.string().min(1).max(255),
      mime_type: z.string().min(1).max(100),
      voice: z.boolean().optional(),
      caption: z.string().max(4096).optional(),
    })
    .optional(),
  interactive: z
    .object({
      type: z.string().min(1).max(40),
      button_reply: z
        .object({
          id: z.string().min(1).max(256),
          title: z.string().min(1).max(20),
        })
        .optional(),
      list_reply: z
        .object({
          id: z.string().min(1).max(256),
          title: z.string().min(1).max(24),
          description: z.string().max(72).optional(),
        })
        .optional(),
    })
    .optional(),
});

export const whatsappWebhookSchema = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          field: z.string(),
          value: z.object({
            metadata: z
              .object({ phone_number_id: z.string().optional() })
              .optional(),
            messages: z.array(whatsappMessageSchema).optional(),
          }),
        }),
      ),
    }),
  ),
});

export type WhatsAppWebhookPayload = z.infer<typeof whatsappWebhookSchema>;
export type WhatsAppWebhookMessage = z.infer<typeof whatsappMessageSchema>;
