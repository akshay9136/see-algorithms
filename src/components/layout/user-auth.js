import { useContext, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/router';
import {
  Box,
  Chip,
  Typography,
  Menu,
  MenuItem,
  Avatar,
  Button,
  Divider,
} from '@mui/material';
import {
  Login,
  Logout,
  AccountBalanceWallet,
  BlockOutlined,
  Verified,
} from '@mui/icons-material';
import AppContext from '@/common/context';
import useCredits from '@/hooks/useCredits';
import useAdFree from '@/hooks/useAdFree';
import { formatAdFreeExp } from '@/utils/ad-free';

export default function UserAuth() {
  const { data: session } = useSession();
  const { setContext } = useContext(AppContext);
  const { credits } = useCredits();
  const { isAdFree, adFreeUntil } = useAdFree();
  const [anchorEl, setAnchorEl] = useState(null);
  const userMenuOpen = Boolean(anchorEl);
  const router = useRouter();

  if (session?.user) {
    return (
      <>
        <Button
          sx={{ minWidth: 50 }}
          id="user-button"
          onClick={(e) => setAnchorEl(e.currentTarget)}
          color="warning"
          aria-controls={userMenuOpen ? 'user-menu' : undefined}
          aria-expanded={userMenuOpen ? 'true' : undefined}
          aria-haspopup="true"
        >
          <Avatar
            src={session.user.image}
            alt={session.user.name || 'User'}
            sx={{ width: 32, height: 32 }}
          />
        </Button>
        <Menu
          id="user-menu"
          anchorEl={anchorEl}
          open={userMenuOpen}
          onClose={() => setAnchorEl(null)}
          MenuListProps={{ 'aria-labelledby': 'user-button' }}
          transformOrigin={{ horizontal: 'right', vertical: 'top' }}
          anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        >
          <MenuItem sx={{ pointerEvents: 'none' }}>
            <Typography fontWeight="bold" color="text.secondary">
              {session.user.name}
            </Typography>
          </MenuItem>

          <Divider />

          <MenuItem
            onClick={() => {
              router.push('/buy-credits');
              setAnchorEl(null);
            }}
          >
            <AccountBalanceWallet sx={{ mr: 1 }} color="primary" />
            <Typography>
              AI Credits: <b>{credits !== null ? credits : '...'}</b>
            </Typography>
          </MenuItem>

          {isAdFree ? (
            <MenuItem
              onClick={() => {
                router.push('/remove-ads');
                setAnchorEl(null);
              }}
              sx={{
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 0.5,
              }}
            >
              <Box display="flex" alignItems="center" gap={1}>
                <Chip
                  icon={<Verified fontSize="small" />}
                  label="Ad-Free"
                  color="success"
                  size="small"
                  sx={{ fontWeight: 'bold' }}
                />
              </Box>
              <Typography variant="caption" color="text.secondary">
                Expires {formatAdFreeExp(adFreeUntil)}
              </Typography>
            </MenuItem>
          ) : (
            <MenuItem
              onClick={() => {
                router.push('/remove-ads');
                setAnchorEl(null);
              }}
            >
              <BlockOutlined sx={{ mr: 1 }} color="warning" />
              <Typography>Remove Ads</Typography>
            </MenuItem>
          )}

          <Divider />

          <MenuItem
            onClick={() => {
              signOut({ callbackUrl: '/' });
              setAnchorEl(null);
            }}
          >
            &nbsp;
            <Logout sx={{ mr: 1 }} fontSize="small" />
            Sign out
          </MenuItem>
        </Menu>
      </>
    );
  }

  return (
    <Button
      sx={{ textTransform: 'none', px: 1, mx: 1 }}
      id="signin-button"
      onClick={() =>
        setContext({ signInOpen: true, callbackUrl: router.asPath })
      }
      variant="outlined"
      color="warning"
    >
      <Login fontSize="small" sx={{ mr: 1 }} />
      <Typography fontWeight="bold">Sign in</Typography>
    </Button>
  );
}
