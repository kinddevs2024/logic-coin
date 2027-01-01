import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import {
  Alert, Avatar, Box, Button, CircularProgress, Paper, Stack, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Typography,
} from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import ArrowOutwardRounded from '@mui/icons-material/ArrowOutwardRounded';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import DateRangeOutlined from '@mui/icons-material/DateRangeOutlined';
import { useAdminSession } from '@/components/admin/admin-session';
import { request } from '@/lib/api';

const periods = {
  week: { days: 7, href: '/admin/activity-weekly', icon: DateRangeOutlined, ink: '#155b79', tint: '#e5f4fc' },
  month: { days: 30, href: '/admin/activity-monthly', icon: CalendarMonthOutlined, ink: '#624190', tint: '#f0eafb' },
} as const;
type Period = keyof typeof periods;
type ActivityList = {
  from: string;
  to: string;
  total: number;
  more: boolean;
  items: { id: string; name: string; username?: string; referralCode: string }[];
};

export function RatingActivityLinks() {
  return (
    <Box component="nav" aria-label="Активность пользователей" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
      {Object.values(periods).map(({ days, href, icon: Icon, ink, tint }) => (
        <Link key={href} href={href} asChild>
          <Button component="a" variant="outlined" sx={{
            p: 1, gap: 1, borderRadius: 2, borderColor: 'divider', color: 'text.primary',
            bgcolor: '#fff', textAlign: 'left', justifyContent: 'flex-start', textTransform: 'none',
            '&:hover': { bgcolor: tint, borderColor: ink },
          }}>
            <Avatar variant="rounded" sx={{ color: ink, bgcolor: tint, width: 30, height: 30 }}><Icon /></Avatar>
            <Box sx={{ flex: 1 }}>
              <Typography component="span" display="block" fontWeight={700}>Активные за {days} дней</Typography>

            </Box>
            <ArrowOutwardRounded fontSize="small" sx={{ color: ink }} />
          </Button>
        </Link>
      ))}
    </Box>
  );
}

export function RatingActivityPage({ period }: { period: Period }) {
  const { adminToken } = useAdminSession();
  const [page, setPage] = useState(0);
  const { days, icon: Icon, ink, tint } = periods[period];
  const activity = useQuery({
    queryKey: ['admin-rating-activity', period, page, adminToken],
    queryFn: () => request<ActivityList>(`/admin/rating/activity/${period}?page=${page}`, { token: adminToken }),
  });
  const data = activity.data;
  return (
    <Stack spacing={2}>
      <Box>
        <Link href="/admin/rating" asChild>
          <Button component="a" startIcon={<ArrowBackRounded />} sx={{ textTransform: 'none' }}>Рейтинг по дням</Button>
        </Link>
      </Box>
      <Paper variant="outlined" sx={{ borderRadius: 3, p: { xs: 1.5, sm: 2 }, bgcolor: 'background.paper' }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap gap={2}>
          <Stack direction="row" alignItems="center" gap={1.5}>
            <Avatar variant="rounded" sx={{ bgcolor: tint, color: ink, width: 34, height: 34 }}><Icon /></Avatar>
            <Box>
              <Typography component="h1" variant="h6" fontWeight={750}>Активные за {days} дней</Typography>
              {data && <Typography variant="body2" color="text.secondary">{data.from} — {data.to}</Typography>}
            </Box>
          </Stack>
          {data && <Box>
            <Typography variant="h6" fontWeight={750}>{data.total.toLocaleString('ru-RU')}</Typography>
            <Typography variant="body2" color="text.secondary">Уникальные пользователи</Typography>
          </Box>}
        </Stack>
      </Paper>
      {activity.isPending && <Box role="status" aria-label="Загрузка" sx={{ p: 3, textAlign: 'center' }}><CircularProgress size={24} /></Box>}
      {activity.isError && <Alert severity="error" action={<Button color="inherit" onClick={() => void activity.refetch()}>Повторить</Button>}>Не удалось загрузить список</Alert>}
      {data && (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
          <TableContainer>
            <Table aria-label={`Активные за ${days} дней`} size="small">
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell>Пользователь</TableCell>
                  <TableCell>Код профиля</TableCell>
                  <TableCell align="right">Профиль</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.items.map(user => (
                  <TableRow key={user.id} hover>
                    <TableCell component="th" scope="row" sx={{ py: 1.25 }}>
                      <Typography variant="body2" fontWeight={650}>{user.name}</Typography>
                      {user.username && <Typography variant="caption" color="text.secondary">@{user.username}</Typography>}
                    </TableCell>
                    <TableCell>{user.referralCode}</TableCell>
                    <TableCell align="right">
                      <Button href={`/profile/${encodeURIComponent(user.referralCode)}`} target="_blank" rel="noopener"
                        aria-label={`Открыть профиль ${user.name}`} sx={{ minWidth: 40 }}>
                        <ArrowOutwardRounded fontSize="small" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!data.items.length && <TableRow><TableCell colSpan={3}>За этот период активных пользователей нет</TableCell></TableRow>}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
      <Stack direction="row" spacing={1} alignItems="center" justifyContent="flex-end">
        <Button disabled={!page} onClick={() => setPage(page - 1)}>Назад</Button>
        <Typography variant="body2" color="text.secondary">Страница {page + 1}</Typography>
        <Button variant="outlined" disabled={!data?.more} onClick={() => setPage(page + 1)}>Далее</Button>
      </Stack>
    </Stack>
  );
}
