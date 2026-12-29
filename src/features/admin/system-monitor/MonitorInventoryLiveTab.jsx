import React, { useEffect, useMemo, useState } from 'react';
import { Button, Card, Empty, Tag, Typography, message } from 'antd';
import { Activity, HardDrive, RefreshCw, Send } from 'lucide-react';
import dayjs from 'dayjs';
import {
  COLLECTION_CATEGORIES,
  getCollectionMeta,
} from '@/shared/services/telemetryCatalog';
import {
  flushTelemetry,
  getSessionTelemetrySnapshot,
  subscribeTelemetry,
} from '@/shared/services/telemetryTracker';
import { formatFullNumber, formatRelativeTime } from './monitorUtils';

const { Text } = Typography;

const OP_TAG_META = {
  read: { label: 'READ', color: 'blue' },
  write: { label: 'WRITE', color: 'gold' },
  delete: { label: 'DEL', color: 'red' },
  sdk_cache: { label: 'SDK CACHE', color: 'cyan' },
  cache: { label: 'APP CACHE', color: 'green' },
};

const MonitorInventoryLiveTab = ({
  inventory,
  scanningInventory,
  onRefreshInventory,
  onAfterFlush,
}) => {
  const [liveStats, setLiveStats] = useState(getSessionTelemetrySnapshot);
  const [flushing, setFlushing] = useState(false);

  useEffect(() => {
    setLiveStats(getSessionTelemetrySnapshot());
    return subscribeTelemetry((snap) => {
      setLiveStats(snap);
    });
  }, []);

  const groupedInventory = useMemo(() => {
    const groups = {
      content: { ...COLLECTION_CATEGORIES.content, items: [], total: 0 },
      activity: { ...COLLECTION_CATEGORIES.activity, items: [], total: 0 },
      operations: { ...COLLECTION_CATEGORIES.operations, items: [], total: 0 },
    };

    (inventory?.collections || []).forEach((item) => {
      const meta = getCollectionMeta(item.id);
      const bucket = groups[meta.category] || groups.operations;
      bucket.items.push({ ...meta, count: Number(item.count) || 0 });
      bucket.total += Number(item.count) || 0;
    });

    Object.values(groups).forEach((g) => {
      g.items.sort((a, b) => b.count - a.count);
    });
    return Object.values(groups);
  }, [inventory]);

  const handleManualFlush = async () => {
    setFlushing(true);
    try {
      const res = await flushTelemetry({ useBeacon: false, force: true });
      if (res?.flushed) {
        message.success('Đã đồng bộ lưu lượng phiên hiện tại lên hệ thống');
        if (typeof onAfterFlush === 'function') {
          await onAfterFlush();
        }
      } else if (res?.reason === 'empty') {
        message.info('Không có thao tác mới nào đang chờ đồng bộ');
      } else {
        message.warning('Chưa thể đồng bộ (kiểm tra kết nối hoặc chế độ dev)');
      }
    } finally {
      setFlushing(false);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Live Session Inspector (0 Firestore reads!) */}
      <Card
        size="small"
        style={{ borderRadius: 12 }}
        styles={{ body: { padding: '14px' } }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Activity size={16} color="#0ea5e9" />
            <Text strong style={{ fontSize: 15 }}>
              Phiên trình duyệt hiện tại (Realtime)
            </Text>
            <Tag color="processing" style={{ margin: 0, fontSize: 11 }}>
              0 reads
            </Tag>
          </div>
          <Button
            size="small"
            type="primary"
            ghost
            icon={<Send size={13} />}
            loading={flushing}
            disabled={liveStats.pendingTotal === 0}
            onClick={handleManualFlush}
          >
            Đồng bộ ngay ({liveStats.pendingTotal})
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
          <div className="px-3 py-2 rounded-xl bg-blue-50 border border-blue-100">
            <div className="text-[11px] text-blue-700">Read (phiên này)</div>
            <div className="text-base font-bold text-blue-800">
              {formatFullNumber(liveStats.reads)}
            </div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-100">
            <div className="text-[11px] text-amber-700">Write (phiên này)</div>
            <div className="text-base font-bold text-amber-800">
              {formatFullNumber(liveStats.writes)}
            </div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-100">
            <div className="text-[11px] text-rose-700">Delete (phiên này)</div>
            <div className="text-base font-bold text-rose-800">
              {formatFullNumber(liveStats.deletes)}
            </div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-100">
            <div className="text-[11px] text-emerald-700">Cache cứu được</div>
            <div className="text-base font-bold text-emerald-800">
              {formatFullNumber(liveStats.cacheHits + liveStats.sdkCacheHits)}
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500 mb-2 flex flex-wrap justify-between gap-2">
          <span>
            Nhật ký thao tác gần nhất trong tab này (tự động gộp gửi sau mỗi 5 phút hoặc khi đóng tab)
          </span>
          {liveStats.lastFlushedAt && (
            <span>
              Đồng bộ cuối: <strong>{dayjs(liveStats.lastFlushedAt).format('HH:mm:ss')}</strong>
            </span>
          )}
        </div>

        {liveStats.recentOps.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa ghi nhận thao tác Firestore nào trong phiên này"
            style={{ margin: '12px 0' }}
          />
        ) : (
          <div className="max-h-[260px] overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl px-2.5">
            {liveStats.recentOps.slice(0, 30).map((op, idx) => {
              const meta = OP_TAG_META[op.op] || OP_TAG_META.read;
              const colMeta = getCollectionMeta(op.collection);
              return (
                <div
                  key={`${op.ts}-${idx}`}
                  className="py-1.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Tag
                      color={meta.color}
                      style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 5px' }}
                    >
                      {meta.label}
                    </Tag>
                    <span className="font-medium text-slate-700 truncate">{colMeta.label}</span>
                    {op.docId && (
                      <span className="text-[11px] text-slate-400 font-mono truncate max-w-[110px] hidden sm:inline">
                        /{op.docId}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400 hidden md:inline">
                      ({op.method})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <strong className="text-slate-800">×{op.count}</strong>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {dayjs(op.ts).format('HH:mm:ss')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Database Inventory (count() aggregation snapshot) */}
      <Card
        size="small"
        style={{ borderRadius: 12 }}
        styles={{ body: { padding: '14px' } }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <HardDrive size={16} color="#4f46e5" />
              <Text strong style={{ fontSize: 15 }}>
                Quy mô kho dữ liệu Firestore
              </Text>
              {inventory && (
                <Tag color="geekblue" style={{ margin: 0 }}>
                  {formatFullNumber(inventory.totalDocs)} docs
                </Tag>
              )}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Dùng hàm đếm server <code>count()</code> (chỉ ~1 read/bảng, cache 30 phút)
              {inventory?.updatedAt ? ` · Cập nhật ${formatRelativeTime(inventory.updatedAt)}` : ''}
            </div>
          </div>

          <Button
            size="small"
            icon={<RefreshCw size={13} />}
            loading={scanningInventory}
            onClick={onRefreshInventory}
          >
            Quét lại
          </Button>
        </div>

        {!inventory ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa tải quy mô kho dữ liệu"
            style={{ margin: '14px 0' }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {groupedInventory.map((group) => {
              const maxInGroup = Math.max(...group.items.map((x) => x.count), 1);
              return (
                <div
                  key={group.key}
                  className="rounded-xl border border-slate-100 bg-slate-50/50 p-3"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className="text-xs font-bold uppercase tracking-wide"
                      style={{ color: group.color }}
                    >
                      {group.label}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      {formatFullNumber(group.total)}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {group.items.map((item) => {
                      const pct =
                        item.count > 0 ? Math.max(4, Math.round((item.count / maxInGroup) * 100)) : 0;
                      return (
                        <div key={item.id} className="py-1.5">
                          <div className="flex justify-between text-xs mb-0.5">
                            <span className="text-slate-700 truncate pr-2">{item.label}</span>
                            <span className="font-semibold text-slate-800 shrink-0">
                              {formatFullNumber(item.count)}
                            </span>
                          </div>
                          <div className="w-full h-1 bg-slate-200/70 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: item.color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};

export default MonitorInventoryLiveTab;
