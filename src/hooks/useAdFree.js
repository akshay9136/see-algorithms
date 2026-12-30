import { useSession } from 'next-auth/react';
import { fetcher } from '@/common/utils';
import { isAdFreeActive } from '@/utils/membership';
import useSWR from 'swr';
import useRefreshAt from './useRefreshAt';

export default function useAdFree() {
  const { data: session, status } = useSession();
  const user = session?.user;
  const userKey = user?.id ?? user?.email;
  const hasUser = Boolean(userKey);

  const { data, error, isLoading, mutate } = useSWR(
    hasUser ? ['/api/ad-free', user.provider, userKey] : null,
    ([url]) => fetcher(url),
    { revalidateOnFocus: true },
  );

  const adFreeUntil = data?.adFreeUntil ?? null;
  useRefreshAt(data?.adFree ? adFreeUntil : null, mutate);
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
