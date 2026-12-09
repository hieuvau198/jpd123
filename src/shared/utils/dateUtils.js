import dayjs from 'dayjs';

export const WEEKDAY_LABELS = [
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
  'Chủ Nhật',
];

export const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export const getMondayOfWeek = (date) => {
  const d = dayjs(date).startOf('day');
  const day = d.day(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diff = day === 0 ? -6 : 1 - day;
  return d.add(diff, 'day');
};

export const getWeekdayIndexMon0 = (date) => {
  const d = dayjs(date).day();
  return d === 0 ? 6 : d - 1; // 0 = Mon ... 6 = Sun
};

export const doesClassMatchMonth = (cls, monthDayjs) => {
  if (!monthDayjs) return true;
  if (!cls?.startDate) return false;
  const start = dayjs(cls.startDate);
  if (!start.isValid()) return false;

  if (cls.endDate) {
    const end = dayjs(cls.endDate);
    if (end.isValid()) {
      const monthStart = monthDayjs.startOf('month').startOf('day');
      const monthEnd = monthDayjs.endOf('month').startOf('day');
      return !start.isAfter(monthEnd, 'day') && !end.isBefore(monthStart, 'day');
    }
  }
  return start.year() === monthDayjs.year() && start.month() === monthDayjs.month();
};

export const getTimestampMs = (item) => {
  const raw = item?.createdAt ?? item?.created_at ?? item?.updatedAt;
  if (!raw) return 0;
  if (typeof raw === 'number') return raw;
  if (typeof raw?.toMillis === 'function') return raw.toMillis();
  if (typeof raw?.seconds === 'number') return raw.seconds * 1000;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? 0 : parsed;
};
