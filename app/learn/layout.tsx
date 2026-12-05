import type { ReactNode } from 'react';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { isClerkConfigured } from '@/lib/env-flags';

export const dynamic = 'force-dynamic';

export default async function LearningLayout({ children }: { children: ReactNode }) {
  // Keep all lesson data, including catalogue payloads, behind account access.
  const signInUrl = '/sign-in?redirect_url=%2Flearn';
  if (!isClerkConfigured()) redirect(signInUrl);
  const { userId } = await auth();
  if (!userId) redirect(signInUrl);
  return children;
}
