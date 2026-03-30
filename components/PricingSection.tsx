'use client';

import { TIERS, Tier } from '@/app/lib/tiers';

interface Props {
  currentTier: Tier;
}

export default function PricingSection({ currentTier }: Props) {
  const handleCheckout = async (tier: Tier) => {
    const config = TIERS[tier];
    if (!config.priceId) return;

    const res = await fetch('/tools/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priceId: config.priceId }),
    });

    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    }
  };

  return (
    <section id="pricing" className="py-16">
      <div className="text-center mb-12">
        <h2 className="text-3xl font-bold text-gray-900">Simple Pricing</h2>
        <p className="text-gray-500 mt-2">Start free. Upgrade when you need more power.</p>
      </div>

      <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
        {(Object.entries(TIERS) as [Tier, typeof TIERS[Tier]][]).map(([key, tier]) => {
          const isCurrentTier = key === currentTier;
          const isPro = key === 'pro';

          return (
            <div
              key={key}
              className={`
                relative rounded-2xl border p-6 flex flex-col
                ${isPro
                  ? 'border-brand-500 shadow-lg shadow-brand-100 scale-[1.02]'
                  : 'border-gray-200'
                }
              `}
            >
              {isPro && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand-600 text-white text-xs font-bold px-3 py-1 rounded-full">
                  {tier.badge}
                </span>
              )}

              <h3 className="text-xl font-bold text-gray-900">{tier.name}</h3>
              <p className="text-3xl font-extrabold text-gray-900 mt-2">
                {tier.price}
              </p>

              <ul className="mt-6 space-y-3 flex-1">
                {tier.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                    <svg className="w-5 h-5 text-green-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    {feature}
                  </li>
                ))}
              </ul>

              <div className="mt-6">
                {key === 'free' ? (
                  <a
                    href="#upload"
                    className="block w-full text-center py-2.5 px-4 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-50 transition-colors"
                  >
                    {isCurrentTier ? 'Current Plan' : 'Get Started Free'}
                  </a>
                ) : (
                  <button
                    onClick={() => handleCheckout(key)}
                    className={`
                      w-full py-2.5 px-4 rounded-lg font-medium transition-colors
                      ${isPro
                        ? 'bg-brand-600 text-white hover:bg-brand-700'
                        : 'bg-gray-900 text-white hover:bg-gray-800'
                      }
                    `}
                  >
                    {isCurrentTier ? 'Current Plan' : `Upgrade to ${tier.name}`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
