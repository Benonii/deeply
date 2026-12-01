import { z } from 'zod';
import { PAIRING_CODE_PATTERN } from '../../convex/lib/desktopPairing';

export const desktopSessionBodySchema = z.object({
  oneTimeToken: z.string().min(1).max(256)
});

export const desktopSignInBodySchema = z.object({
  pairingCode: z.string().regex(PAIRING_CODE_PATTERN)
});

export const chatImageMetadataSchema = z.object({
  deeply: z.object({
    imageId: z.string(),
    width: z.number(),
    height: z.number(),
    caption: z.string().optional()
  })
});

export const transcriptResponseSchema = z.object({ text: z.string() });

export const realtimeSecretResponseSchema = z.object({ secret: z.string().min(1) });

export const realtimeServerEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('conversation.item.input_audio_transcription.delta'),
    item_id: z.string(),
    delta: z.string().optional()
  }),
  z.object({
    type: z.literal('conversation.item.input_audio_transcription.completed'),
    item_id: z.string(),
    transcript: z.string()
  }),
  z.object({ type: z.literal('conversation.item.input_audio_transcription.failed'), item_id: z.string() }),
  z.object({ type: z.literal('input_audio_buffer.committed'), item_id: z.string() }),
  z.object({ type: z.literal('error'), error: z.object({ code: z.string().nullish() }).optional() })
]);
