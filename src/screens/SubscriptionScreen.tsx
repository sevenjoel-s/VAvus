import React, { useEffect, useState } from 'react';
import { Check, CreditCard, Crown, Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getAuthHeaders } from '../lib/firebase';

export const SubscriptionScreen: React.FC = () => {
  const { subscription, systemConfig } = useAuth();
  const [paymentsConfigured, setPaymentsConfigured] = useState<boolean | null>(null);
  const [loadingPlan, setLoadingPlan] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function checkPaymentProvider() {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/payments/status', { headers });
        const data = await res.json();
        if (active) setPaymentsConfigured(Boolean(data.configured));
      } catch {
        if (active) setPaymentsConfigured(false);
      }
    }
    checkPaymentProvider();
    return () => {
      active = false;
    };
  }, []);

  const handleCheckout = async (plan: 'premium_monthly' | 'premium_yearly', priceUsd: number) => {
    setLoadingPlan(plan);
    setStatusMessage('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/payments/create-checkout', {
        method: 'POST',
        headers,
        body: JSON.stringify({ plan, priceUsd }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMessage(data.error || 'Payment provider is not configured.');
        return;
      }
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to start checkout.');
    } finally {
      setLoadingPlan('');
    }
  };

  const plans = [
    {
      id: 'free' as const,
      name: 'Free Starter',
      audience: 'For everyday personal communication',
      price: '$0',
      cadence: 'Forever free',
      limits: [
        `${systemConfig.freeDailyLimit} AI requests per day`,
        `Up to ${systemConfig.freeMaxDocMb} MB document uploads`,
        'Standard voice & offline dictionary packs',
        'Multilingual Ge’ez, Qubee & Arabic keyboard',
      ],
    },
    {
      id: 'premium_monthly' as const,
      name: 'Premium Monthly',
      audience: 'For active professionals & creators',
      price: `$${systemConfig.monthlyPriceUsd}`,
      cadence: 'Per month',
      limits: [
        `${systemConfig.premiumDailyLimit.toLocaleString()} AI requests per day`,
        `Up to ${systemConfig.premiumMaxDocMb} MB document uploads`,
        'Priority studio voices & long recordings',
        'Full AI Writing Coach & Guided Outlines',
      ],
    },
    {
      id: 'premium_yearly' as const,
      name: 'Premium Yearly',
      audience: 'For teams & power communicators',
      price: `$${systemConfig.yearlyPriceUsd}`,
      cadence: 'Per year (best value)',
      limits: [
        `${systemConfig.premiumDailyLimit.toLocaleString()} AI requests per day`,
        `Up to ${systemConfig.premiumMaxDocMb} MB document uploads`,
        'Priority processing & extended cloud library',
        'All premium voices, OCR & export formats',
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Crown className="w-6 h-6 text-[#FFBE3D]" />
          <span>VAvus Plans &amp; Subscriptions</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Current Plan: <strong className="text-slate-900 dark:text-white">{subscription?.plan || 'free'}</strong> · Daily limit: <span className="tabular-nums">{subscription?.dailyTranslationLimit || systemConfig.freeDailyLimit}</span> requests · Max upload: <span className="tabular-nums">{subscription?.maxDocSizeMb || systemConfig.freeMaxDocMb}</span> MB.
        </p>
      </div>

      {paymentsConfigured === false && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Verified Payment Gateway Setup Required</p>
            <p className="mt-1">
              <code>STRIPE_SECRET_KEY</code> is not configured on the backend yet. VAvus never simulates or marks unpaid transactions as successful. Add <code>STRIPE_SECRET_KEY</code> in Settings &rarr; Secrets to enable live Stripe Checkout, or ask an administrator to manage account tiers.
            </p>
          </div>
        </div>
      )}

      {statusMessage && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs text-rose-700 dark:text-rose-300">
          {statusMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const isCurrent = (subscription?.plan || 'free') === plan.id;
          return (
            <div
              key={plan.id}
              className={`rounded-2xl border p-6 flex flex-col justify-between gap-6 ${
                plan.id === 'premium_yearly'
                  ? 'border-[#1746A2] bg-white dark:bg-slate-900'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-semibold text-[#12B886]">{plan.audience}</div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                    {plan.name}
                  </h2>
                </div>
                <div>
                  <span className="font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-xs text-slate-500 ml-2">{plan.cadence}</span>
                </div>
                <ul className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {plan.limits.map((lim) => (
                    <li key={lim} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <Check className="w-4 h-4 text-[#12B886] shrink-0" />
                      <span>{lim}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {isCurrent ? (
                <div className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center">
                  Current Active Plan
                </div>
              ) : plan.id === 'free' ? (
                <div className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 flex items-center justify-center">
                  Included Default Tier
                </div>
              ) : (
                <button
                  onClick={() =>
                    handleCheckout(
                      plan.id,
                      plan.id === 'premium_yearly'
                        ? systemConfig.yearlyPriceUsd
                        : systemConfig.monthlyPriceUsd
                    )
                  }
                  disabled={loadingPlan === plan.id}
                  className="w-full min-h-[44px] rounded-xl bg-[#1746A2] text-white text-xs font-semibold hover:bg-[#123882] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loadingPlan === plan.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4 text-[#FFBE3D]" />
                  )}
                  <span>Upgrade with Verified Checkout</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
