import React, { useState } from 'react';
import { Button, DatePicker, Popover } from 'antd';
import { Calendar } from 'lucide-react';
import dayjs from 'dayjs';

const MonthRangeQuickPicker = ({ onSelectRange }) => {
  const [open, setOpen] = useState(false);

  const applyMonth = (monthDayjs) => {
    if (!monthDayjs) return;
    onSelectRange([monthDayjs.startOf('month'), monthDayjs.endOf('month')]);
    setOpen(false);
  };

  return (
    <Popover
      content={
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: 220 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <Button size="small" style={{ flex: 1 }} onClick={() => applyMonth(dayjs())}>
              Tháng này
            </Button>
            <Button
              size="small"
              style={{ flex: 1 }}
              onClick={() => applyMonth(dayjs().add(1, 'month'))}
            >
              Tháng sau
            </Button>
          </div>
          <DatePicker
            picker="month"
            placeholder="Chọn tháng khác..."
            format="MM/YYYY"
            onChange={applyMonth}
            style={{ width: '100%' }}
          />
        </div>
      }
      title="Chọn nhanh theo tháng"
      trigger="click"
      open={open}
      onOpenChange={setOpen}
    >
      <Button size="small" icon={<Calendar size={13} />}>
        Theo Tháng
      </Button>
    </Popover>
  );
};

export default MonthRangeQuickPicker;
