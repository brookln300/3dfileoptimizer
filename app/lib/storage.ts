import { Tier } from './tiers';

// Download window per tier (days)
export const EXPIRY_DAYS: Record<Tier, number> = {
  free: 3,
  pro: 7,
  premium: 30,
};

// Max stored files per tier
export const MAX_STORED_FILES: Record<Tier, number> = {
  free: 5,
  pro: 50,
  premium: 200,
};

export function getExpiryDate(tier: Tier): string {
  const date = new Date();
  date.setDate(date.getDate() + EXPIRY_DAYS[tier]);
  return date.toISOString();
}

export function getStoragePath(userId: string, fileName: string): string {
  const timestamp = Date.now();
  const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${userId}/${timestamp}_${sanitized}`;
}
