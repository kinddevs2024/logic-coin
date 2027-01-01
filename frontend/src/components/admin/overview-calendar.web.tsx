import { useId, useState } from 'react';
import { Box, Button, ButtonBase, IconButton, Popover, Typography } from '@mui/material';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';

const dayFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeZone: 'UTC' });
const fullDayFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'full', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const toDate = (day: string) => new Date(day + 'T12:00:00Z');
const toKey = (day: Date) => day.toISOString().slice(0, 10);
const monthStart = (day: string) => day.slice(0, 7) + '-01';

function shiftMonth(month: string, amount: number) {
  const date = toDate(month);
  date.setUTCMonth(date.getUTCMonth() + amount);
  return toKey(date);
}

export function OverviewCalendar({ value, maxDay, onChange }: {
  value: string;
  maxDay: string;
  onChange: (day: string) => void;
}) {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [month, setMonth] = useState(() => monthStart(value));
  const selectedLabel = dayFormat.format(toDate(value));
  const title = monthFormat.format(toDate(month));
  const firstWeekday = (toDate(month).getUTCDay() + 6) % 7;
  const daysInMonth = Math.round((+toDate(shiftMonth(month, 1)) - +toDate(month)) / 86400000);

  const pick = (day: string) => {
    onChange(day);
    setAnchor(null);
  };

  return (
    <>
      <Button
        variant="outlined"
        endIcon={<CalendarTodayOutlined fontSize="small" />}
        aria-label={`Дата показателей, ${selectedLabel}`}
        aria-haspopup="dialog"
        aria-controls={anchor ? id : undefined}
        aria-expanded={Boolean(anchor)}
        onClick={event => {
          setMonth(monthStart(value));
          setAnchor(event.currentTarget);
        }}
        sx={{ px: 1.5, py: .6, minHeight: 44, gap: 1.5, color: 'text.primary', borderColor: 'divider', borderRadius: 2, textTransform: 'none' }}
      >
        <Box sx={{ textAlign: 'left' }}>
          <Typography component="span" variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.25 }}>
            Дата показателей
          </Typography>
          <Typography component="span" variant="body2" fontWeight={650} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {selectedLabel}
          </Typography>
        </Box>
      </Button>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        marginThreshold={12}
        slotProps={{ paper: {
          id, role: 'dialog', 'aria-label': 'Календарь показателей',
          sx: { mt: .75, width: 332, p: 1.5, borderRadius: 3, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', backgroundImage: 'none' },
        } }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: .75 }}>
          <IconButton size="small" aria-label="Предыдущий месяц" disabled={month === '0001-01-01'} onClick={() => setMonth(current => shiftMonth(current, -1))}>
            <ChevronLeft />
          </IconButton>
          <Typography variant="subtitle2" fontWeight={750} aria-live="polite" sx={{ '&::first-letter': { textTransform: 'uppercase' } }}>
            {title}
          </Typography>
          <IconButton size="small" aria-label="Следующий месяц" disabled={month >= monthStart(maxDay)} onClick={() => setMonth(current => shiftMonth(current, 1))}>
            <ChevronRight />
          </IconButton>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: .4, textAlign: 'center' }}>
          {weekdays.map(label => <Typography key={label} variant="caption" color="text.secondary" sx={{ py: .5 }}>{label}</Typography>)}
          {Array.from({ length: firstWeekday }, (_, i) => <Box key={`space-${i}`} />)}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = month.slice(0, 8) + String(i + 1).padStart(2, '0');
            const selected = day === value;
            return (
              <ButtonBase
                key={day}
                aria-label={fullDayFormat.format(toDate(day))}
                aria-pressed={selected}
                aria-current={day === maxDay ? 'date' : undefined}
                disabled={day > maxDay}
                onClick={() => pick(day)}
                sx={{
                  minHeight: 37, borderRadius: 1.5, fontSize: '.85rem', fontWeight: selected ? 750 : 500,
                  bgcolor: selected ? 'primary.main' : 'transparent',
                  color: selected ? 'primary.contrastText' : day === maxDay ? 'primary.main' : 'text.primary',
                  boxShadow: !selected && day === maxDay ? theme => `inset 0 0 0 1px ${theme.palette.primary.main}` : undefined,
                  '&:hover': { bgcolor: selected ? 'primary.dark' : 'action.hover' },
                  '&.Mui-disabled': { color: 'text.disabled' },
                  '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 1 },
                }}
              >{i + 1}</ButtonBase>
            );
          })}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid', borderColor: 'divider', mt: 1, pt: .75 }}>
          <Button size="small" sx={{ textTransform: 'none' }} onClick={() => pick(maxDay)}>Сегодня</Button>
        </Box>
      </Popover>
    </>
  );
}
