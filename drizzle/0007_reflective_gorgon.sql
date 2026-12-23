ALTER TABLE "whatsapp_attachment_drafts" DROP CONSTRAINT "whatsapp_attachment_drafts_mime_check";--> statement-breakpoint
ALTER TABLE "whatsapp_attachment_drafts" ADD CONSTRAINT "whatsapp_attachment_drafts_mime_check" CHECK ("whatsapp_attachment_drafts"."mime_type" IN (
        'image/jpeg',
        'image/png',
        'image/webp',
        'audio/flac',
        'audio/mp4',
        'audio/mpeg',
        'audio/ogg',
        'audio/wav',
        'audio/webm'
      ));