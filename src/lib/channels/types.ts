export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl?: string;
  unsubscribeOneClickUrl?: string;
}

export interface SendResult {
  providerMessageId: string | null;
}

/** Testlerde sahte gönderici enjekte etmek için kullanılan arayüz. */
export interface Outbound {
  sendEmail(message: EmailMessage): Promise<SendResult>;
  sendTelegram(chatId: string, text: string): Promise<SendResult>;
}
