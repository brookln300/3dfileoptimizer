export type Tier = 'free' | 'pro' | 'premium';

export interface TierConfig {
  name: string;
  price: string;
  priceId: string | null;
  productId: string | null;
  maxFileSizeMB: number;
  filesPerDay: number;
  features: string[];
  optimizations: string[];
  badge: string;
}

export const TIERS: Record<Tier, TierConfig> = {
  free: {
    name: 'Free',
    price: '$0',
    priceId: null,
    productId: null,
    maxFileSizeMB: 5,
    filesPerDay: 3,
    badge: 'Starter',
    features: [
      'G-code file analysis & stats',
      'STL/OBJ file inspection',
      'Up to 5MB file size',
      '3 files per day',
      'Basic optimization (comments + whitespace)',
    ],
    optimizations: [
      'Remove comments',
      'Remove empty lines',
    ],
  },
  pro: {
    name: 'Pro',
    price: '$4.99/mo',
    priceId: 'price_1TGmG7Hq1rKDa4FgLq2yNn4I',
    productId: 'prod_UFGnkG4lveVi4S',
    maxFileSizeMB: 50,
    filesPerDay: -1, // unlimited
    badge: 'Most Popular',
    features: [
      'Everything in Free',
      'Up to 50MB file size',
      'Unlimited files per day',
      'Full optimization suite',
      'Download optimized files',
      'Batch file processing',
    ],
    optimizations: [
      'Remove comments & whitespace',
      'Remove duplicate temperature commands',
      'Remove redundant retractions',
      'Remove redundant feed rates',
      'Coordinate decimal truncation',
    ],
  },
  premium: {
    name: 'Premium',
    price: '$14.99/mo',
    priceId: 'price_1TGmGVHq1rKDa4Fgt1JL1h5L',
    productId: 'prod_UFGoMtVj27Z5lW',
    maxFileSizeMB: 200,
    filesPerDay: -1,
    badge: 'Best Value',
    features: [
      'Everything in Pro',
      'Up to 200MB file size',
      'AI-powered analysis (coming soon)',
      'Print failure prediction (coming soon)',
      'Priority processing',
      'API access (coming soon)',
    ],
    optimizations: [
      'All Pro optimizations',
      'Remove M400 wait commands',
      'AI suggestions (coming soon)',
      'Custom optimization profiles (coming soon)',
    ],
  },
};
