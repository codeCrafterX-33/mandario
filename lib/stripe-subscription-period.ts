import "server-only";

export function getStripeSubscriptionPeriodEnd(subscription: unknown) {
  const subscriptionData = subscription as {
    current_period_end?: number;
    items?: { data?: Array<{ current_period_end?: number }> };
  };
  const timestamp =
    subscriptionData.current_period_end ??
    subscriptionData.items?.data?.[0]?.current_period_end;

  return timestamp ? new Date(timestamp * 1000) : null;
}
