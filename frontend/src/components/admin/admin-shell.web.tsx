import { useState, type PropsWithChildren } from 'react';
import { AppBar, Box, Button, createTheme, Divider, Drawer, GlobalStyles, IconButton, List, ListItemButton, ListItemIcon, ListItemText, ThemeProvider, Toolbar, Typography } from '@mui/material';
import MenuOutlined from '@mui/icons-material/MenuOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import SportsEsportsOutlined from '@mui/icons-material/SportsEsportsOutlined';
import EmojiEventsOutlined from '@mui/icons-material/EmojiEventsOutlined';
import ChatOutlined from '@mui/icons-material/ChatOutlined';
import NotificationsOutlined from '@mui/icons-material/NotificationsOutlined';
import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import { usePathname, useRouter } from 'expo-router';
import { useAdminSession } from './admin-session';
import { useAppStore } from '@/store/app-store';
import { AdminMaterialContext } from './material-context';
import { AppThemeOverride, useAppTheme } from '@/hooks/use-app-theme';

const sidebarWidth = 224;
const mui = createTheme({
  palette: {
    mode: 'light', primary: { main: '#2563eb' },
    background: { default: '#f6f8fb', paper: '#fff' },
    text: { primary: '#172b3a', secondary: '#687783' },
    divider: '#e2e8f0',
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: 'Roboto,Arial,sans-serif', button: { textTransform: 'none', fontWeight: 600 },
    h5: { fontWeight: 750 }, h6: { fontWeight: 700 },
  },
  components: {
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 8 } } },
    MuiTooltip: { defaultProps: { arrow: true } },
  },
});

const sections = [
  { title: 'Платформа', items: [
    ['/admin', 'Обзор', DashboardOutlined],
    ['/admin/users', 'Пользователи', PeopleOutlined],
    ['/admin/links', 'Линки', LinkOutlined],
    ['/admin/blocked', 'Блокировки', BlockOutlined],
  ] },
  { title: 'Игры и события', items: [
    ['/admin/challenges', 'Челленджи', SportsEsportsOutlined],
    ['/admin/rating', 'Рейтинг по дням', EmojiEventsOutlined],
    ['/admin/games', 'Игры', SportsEsportsOutlined],
    ['/admin/raffle', 'Розыгрыши', EmojiEventsOutlined],
    ['/admin/winners', 'Объявить победителя', EmojiEventsOutlined],
  ] },
  { title: 'Общение', items: [
    ['/admin/chats', 'Чаты и жалобы', ChatOutlined],
    ['/admin/notifications', 'Системные сообщения', NotificationsOutlined],
  ] },
  { title: 'Финансы', items: [
    ['/admin/budget', 'Бюджет', AccountBalanceWalletOutlined],
    ['/admin/credits', 'Денежные начисления', AccountBalanceWalletOutlined],
    ['/admin/withdrawals', 'Выводы', AccountBalanceWalletOutlined],
    ['/admin/payout-receipts', 'Чеки выплат', ReceiptLongOutlined],
  ] },
] as const;

export function AdminShell({ children }: PropsWithChildren) {
  const base = useAppTheme();
  const router = useRouter();
  const path = usePathname();
  const { lock } = useAdminSession();
  const isOwner = useAppStore(state => state.user.role === 'owner');
  const [open, setOpen] = useState(false);
  const tokens = {
    ...base, mode: 'light' as const, background: '#f6f8fb', backgroundStart: '#f6f8fb', backgroundMiddle: '#f6f8fb',
    backgroundEnd: '#f6f8fb', surface: '#fff', surfaceRaised: '#fff', surfaceMuted: '#f1f5f9', primary: '#2563eb',
    primaryDark: '#1d4ed8', primarySoft: '#eff6ff', text: '#172b3a', textMuted: '#687783', border: '#e2e8f0',
    success: '#16834a', warning: '#b56d08', danger: '#d32f2f', glassFill: '#fff', glassFillStrong: '#fff',
    glassBorder: '#e2e8f0', glassHighlight: 'transparent', orbOne: 'transparent', orbTwo: 'transparent',
  };
  const content = (
    <>
      <Typography fontSize={17} fontWeight={800} sx={{ px: 2.25, py: 2 }}>Logic Coin</Typography>
      <Divider />
      <List dense sx={{ px: 1.2 }}>
        {sections.map(section => (
          <Box key={section.title} component="li" sx={{ mb: .75 }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 1.2, py: .6 }}>
              {section.title}
            </Typography>
            {section.items.map(([href, label, Icon]) => {
              const active = href === '/admin' ? path === href : path === href || path.startsWith(href + '/');
              return (
                <ListItemButton key={href} selected={active} aria-current={active ? 'page' : undefined}
                  onClick={() => { router.replace(href as never); setOpen(false); }}
                  sx={{ borderRadius: 1.5, minHeight: 35, px: 1.15, py: .4, '&.Mui-selected': { color: 'primary.main', bgcolor: '#edf3ff' } }}>
                  <ListItemIcon sx={{ minWidth: 29, color: 'inherit' }}><Icon sx={{ fontSize: 17 }} /></ListItemIcon>
                  <ListItemText primary={label} slotProps={{ primary: { fontSize: 13, fontWeight: active ? 700 : 500 } }} />
                </ListItemButton>
              );
            })}
          </Box>
        ))}
        {isOwner ? <ListItemButton onClick={() => { router.push('/owner' as never); setOpen(false); }} sx={{ borderRadius: 1.5 }}>
          <ListItemIcon sx={{ minWidth: 29 }}><DashboardOutlined sx={{ fontSize: 17 }} /></ListItemIcon>
          <ListItemText primary="Отчёты владельца" slotProps={{ primary: { fontSize: 13 } }} />
        </ListItemButton> : null}
      </List>
      <Divider />
      <Box sx={{ p: 1.2 }}>
        <Button size="small" startIcon={<ArrowBackOutlined />} onClick={() => router.replace('/(tabs)' as never)}>В приложение</Button>
      </Box>
    </>
  );
  return (
    <ThemeProvider theme={mui}>
      <AdminMaterialContext.Provider value>
        <AppThemeOverride.Provider value={tokens}>
          <GlobalStyles styles={{ '[data-admin-material] *': { boxSizing: 'border-box' } }} />
          <Box data-admin-material={true} data-testid="compact-admin-shell" sx={{ height: '100dvh', overflow: 'auto', bgcolor: 'background.default', color: 'text.primary' }}>
            <Box component="nav" aria-label="Разделы администрации">
              <Drawer variant="permanent" sx={{ display: { xs: 'none', lg: 'block' }, '& .MuiDrawer-paper': { width: sidebarWidth, borderColor: 'divider' } }}>
                {content}
              </Drawer>
              <Drawer open={open} onClose={() => setOpen(false)} sx={{ '& .MuiDrawer-paper': { width: 252 } }}>{content}</Drawer>
            </Box>
            <Box sx={{ ml: { lg: sidebarWidth + 'px' } }}>
              <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
                <Toolbar sx={{ gap: 1, minHeight: '52px !important', px: { xs: 1.5, sm: 2.5 } }}>
                  <IconButton size="small" aria-label="Открыть меню" onClick={() => setOpen(true)} sx={{ display: { lg: 'none' } }}><MenuOutlined /></IconButton>
                  <Typography variant="body2" fontWeight={650} sx={{ flex: 1 }}>Администрация</Typography>
                  <Button size="small" color="inherit" onClick={lock}>Выйти</Button>
                </Toolbar>
              </AppBar>
              <Box component="main" sx={{ p: { xs: 1.5, md: 2.5 }, maxWidth: 1360, mx: 'auto', minWidth: 0 }}>{children}</Box>
            </Box>
          </Box>
        </AppThemeOverride.Provider>
      </AdminMaterialContext.Provider>
    </ThemeProvider>
  );
}
