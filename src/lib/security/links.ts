import { getAppUrl } from "@/lib/config";
import {
  createManageToken,
  createUnsubscribeToken,
  createVerifyToken,
} from "./tokens";

export function resultUrl(prefix: string): string {
  return `${getAppUrl()}/muayene/${encodeURIComponent(prefix)}`;
}

export function emailVerifyUrl(contactId: number): string {
  return `${getAppUrl()}/dogrula?token=${encodeURIComponent(createVerifyToken(contactId))}`;
}

export function manageUrl(contactId: number): string {
  return `${getAppUrl()}/yonet/${encodeURIComponent(createManageToken(contactId))}`;
}

export function unsubscribePageUrl(contactId: number): string {
  return `${getAppUrl()}/abonelikten-cik/${encodeURIComponent(createUnsubscribeToken(contactId))}`;
}

export function unsubscribeOneClickUrl(contactId: number): string {
  return `${getAppUrl()}/api/unsubscribe/${encodeURIComponent(createUnsubscribeToken(contactId))}`;
}
