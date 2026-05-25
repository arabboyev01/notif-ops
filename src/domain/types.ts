export type NotificationType =
  | 'transactional_email'
  | 'marketing_email'
  | 'transactional_sms'
  | 'marketing_sms'
  | 'marketing_push';
export type Channel = 'email' | 'sms' | 'messenger' | 'push';
export type Region = 'US' | 'EU' | 'ASIA' | 'GLOBAL';

export interface EvaluationInput {
  userId: string;
  notificationType: NotificationType;
  channel: Channel;
  region: Region;
  datetime: Date;
}

export interface EvaluationResult {
  decision: 'allow' | 'deny';
  reason: string;
}
