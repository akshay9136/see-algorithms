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
  useCredits.mockReturnValue({ credits: 25, planId: 'free' });
  useAdFree.mockReturnValue({ isAdFree: false, adFreeUntil: null });
});

describe('UserAuth profile menu', () => {
  test('shows Go Ad-free button for non-subscribers and navigates to pricing page', () => {
    useSession.mockReturnValue({
      data: { user: { name: 'Ada Lovelace', email: 'ada@example.com' } },
    });
    render(
      <AppContext.Provider value={{ setContext: jest.fn() }}>
        <UserAuth />
      </AppContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText(/AI Credits:/i)).toHaveTextContent('AI Credits: 25');
    const viewPlansItem = screen.getByRole('menuitem', { name: /Go Ad-free/i });
    expect(viewPlansItem).toBeInTheDocument();
    fireEvent.click(viewPlansItem);
    expect(push).toHaveBeenCalledWith('/buy-credits');
  });

  test('displays Ad-Free badge and expiration date for active subscribers', () => {
    useSession.mockReturnValue({
      data: { user: { name: 'Ada Lovelace', email: 'ada@example.com' } },
    });
    useAdFree.mockReturnValue({ isAdFree: true });
    useCredits.mockReturnValue({
      credits: 25,
      planId: 'plus-15d',
      planExpiresAt: '2027-06-15T12:00:00.000Z',
    });
    render(
      <AppContext.Provider value={{ setContext: jest.fn() }}>
        <UserAuth />
      </AppContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(screen.queryByText('Go Ad-free')).not.toBeInTheDocument();
    expect(screen.getByText('Plus · Ad-Free')).toBeInTheDocument();
    expect(screen.getByText(/Expires Jun 15, 2027/)).toBeInTheDocument();
    expect(screen.getByText(/AI Credits:/i)).toHaveTextContent('AI Credits: 25');
  });
});
