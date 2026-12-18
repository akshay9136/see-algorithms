import { useSession } from 'next-auth/react';
import { fetcher } from '@/common/utils';
import { isAdFreeActive } from '@/utils/ad-free';
import useSWR from 'swr';

export default function useAdFree() {
  const { data: session, status } = useSession();
  const hasUser = Boolean(session?.user?.email || session?.user?.id);

  const { data, error, isLoading, mutate } = useSWR(
    hasUser ? '/api/ad-free' : null,
    fetcher,
    { revalidateOnFocus: true },
  );

  const adFreeUntil = data?.adFreeUntil ?? null;
  const isAdFree = Boolean(hasUser && isAdFreeActive(adFreeUntil));
  const resolved =
    status !== 'loading' &&
    (!hasUser || data !== undefined || Boolean(error) || !isLoading);

  return {
    isAdFree,
    adFreeUntil,
    isLoading: !resolved,
    error,
    fetchAdFree: mutate,
  };
}
