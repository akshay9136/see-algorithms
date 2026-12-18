import { fireEvent, render, screen } from '@testing-library/react';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import UserAuth from '@/components/layout/user-auth';
import useAdFree from '@/hooks/useAdFree';
import useCredits from '@/hooks/useCredits';
import AppContext from '@/common/context';

jest.mock('@/hooks/useCredits', () => jest.fn());
jest.mock('@/hooks/useAdFree', () => jest.fn());

const push = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  useRouter.mockReturnValue({ asPath: '/', push });
  useCredits.mockReturnValue({ credits: 75 });
  useAdFree.mockReturnValue({ isAdFree: false, adFreeUntil: null });
});

describe('UserAuth profile menu', () => {
  test('shows Remove Ads button for non-subscribers and navigates to pricing page', () => {
    useSession.mockReturnValue({
      data: { user: { name: 'Ada Lovelace', email: 'ada@example.com' } },
    });
    render(
      <AppContext.Provider value={{ setContext: jest.fn() }}>
        <UserAuth />
      </AppContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText(/AI Credits:/i)).toHaveTextContent('AI Credits: 75');
    const removeAdsItem = screen.getByRole('menuitem', { name: /Remove Ads/i });
    expect(removeAdsItem).toBeInTheDocument();
    fireEvent.click(removeAdsItem);
    expect(push).toHaveBeenCalledWith('/remove-ads');
  });

  test('displays Ad-Free badge and expiration date for active subscribers', () => {
    useSession.mockReturnValue({
      data: { user: { name: 'Ada Lovelace', email: 'ada@example.com' } },
    });
    useAdFree.mockReturnValue({
      isAdFree: true,
      adFreeUntil: '2027-06-15T12:00:00.000Z',
    });
    render(
      <AppContext.Provider value={{ setContext: jest.fn() }}>
        <UserAuth />
      </AppContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(screen.queryByText('Remove Ads')).not.toBeInTheDocument();
    expect(screen.getByText('Ad-Free')).toBeInTheDocument();
    expect(screen.getByText(/Expires Jun 15, 2027/)).toBeInTheDocument();
    expect(screen.getByText(/AI Credits:/i)).toHaveTextContent('AI Credits: 75');
  });
});
