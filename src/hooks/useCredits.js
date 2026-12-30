import { useSession } from 'next-auth/react';
import { fetcher } from '@/common/utils';
import useSWR from 'swr';
import useRefreshAt from './useRefreshAt';

export default function useCredits() {
  const { data: session } = useSession();
  const user = session?.user;
  const userKey = user?.id ?? user?.email;

  const { data, mutate, isLoading } = useSWR(
    userKey ? ['/api/credits', user.provider, userKey] : null,
    ([url]) => fetcher(url),
    { revalidateOnFocus: true },
  );

  useRefreshAt(data?.planExpiresAt, mutate);

  return {
    credits: data?.credits ?? null,
    planId: data?.planId ?? null,
    planExpiresAt: data?.planExpiresAt ?? null,
    baseCredits: data?.baseCredits ?? null,
    saveLimit: data?.saveLimit ?? null,
    isLoading,
    fetchCredits: mutate,
  };
}
