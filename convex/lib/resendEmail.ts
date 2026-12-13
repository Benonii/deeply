import type { EmailMessage, EmailSendResult } from './types';

const RESEND_EMAILS_URL = 'https://api.resend.com/emails';

const ERROR_TEXT_LIMIT = 500;

export async function sendResendEmail(email: EmailMessage, apiKey: string): Promise<EmailSendResult> {
  try {
    const response = await fetch(RESEND_EMAILS_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify(email)
    });
    if (response.ok) return { kind: 'sent' };
    const text = await response.text();
    return { kind: 'failed', message: `${response.status} ${text.slice(0, ERROR_TEXT_LIMIT)}` };
  } catch (error) {
    return { kind: 'failed', message: error instanceof Error ? error.message : String(error) };
  }
}
