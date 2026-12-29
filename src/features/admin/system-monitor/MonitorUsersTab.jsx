import React, { useMemo, useState } from 'react';
import { Card, Drawer, Empty, Input, Segmented, Tag, Typography } from 'antd';
import { ChevronRight, Search, Users } from 'lucide-react';
import { ROLE_META } from '@/shared/services/telemetryCatalog';
import {
  formatCompactNumber,
  formatFullNumber,
  formatRelativeTime,
} from './monitorUtils';

const { Text } = Typography;

const ROLE_FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'Student', label: 'Học sinh' },
  { key: 'Admin', label: 'Admin' },
  { key: 'Teacher', label: 'Giáo viên' },
  { key: 'Guest', label: 'Khách' },
];

const MonitorUsersTab = ({ stats }) => {
  const [roleFilter, setRoleFilter] = useState('all');
  const [sortBy, setSortBy] = useState('totalOps'); // 'totalOps' | 'reads' | 'writes' | 'cache'
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = stats.users || [];
    if (roleFilter !== 'all') {
      list = list.filter((u) => u.role === roleFilter);
    }
    if (q) {
      list = list.filter(
        (u) =>
          String(u.name || '').toLowerCase().includes(q) ||
          String(u.username || '').toLowerCase().includes(q) ||
          String(u.id || '').toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => (b[sortBy] || 0) - (a[sortBy] || 0));
  }, [stats.users, roleFilter, search, sortBy]);

  const maxUserVal = useMemo(() => {
    const m = Math.max(...filteredUsers.map((u) => u[sortBy] || 0), 0);
    return m > 0 ? m : 1;
  }, [filteredUsers, sortBy]);

  return (
    <div className="flex flex-col gap-3.5">
      <Card
        size="small"
        style={{ borderRadius: 12 }}
        styles={{ body: { padding: '14px' } }}
      >
        {/* Header & Sort */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Users size={16} color="#16a34a" />
            <Text strong style={{ fontSize: 15 }}>
              Mức sử dụng theo User ({filteredUsers.length})
            </Text>
          </div>
          <Segmented
            size="small"
            value={sortBy}
            onChange={setSortBy}
            options={[
              { label: 'Tổng', value: 'totalOps' },
              { label: 'Read', value: 'reads' },
              { label: 'Write', value: 'writes' },
              { label: 'Cache', value: 'cache' },
            ]}
          />
        </div>

        {/* Search & Role chips */}
        <div className="flex flex-col sm:flex-row gap-2 mb-3">
          <Input
            allowClear
            size="middle"
            placeholder="Tìm theo tên, username, ID..."
            prefix={<Search size={14} className="text-slate-400" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sm:max-w-[260px]"
          />
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {ROLE_FILTERS.map((rf) => {
              const active = roleFilter === rf.key;
              return (
                <button
                  key={rf.key}
                  type="button"
                  onClick={() => setRoleFilter(rf.key)}
                  className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer border ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {rf.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Flat tappable user list */}
        {filteredUsers.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa có dữ liệu sử dụng của người dùng"
            style={{ margin: '18px 0' }}
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredUsers.map((u, idx) => {
              const roleInfo = ROLE_META[u.role] || {
                label: u.role,
                color: '#64748b',
                tagColor: 'default',
              };
              const barPct = Math.max(2, Math.round(((u[sortBy] || 0) / maxUserVal) * 100));

              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setSelectedUser(u)}
                  className="w-full text-left py-2.5 px-1.5 -mx-1.5 rounded-lg hover:bg-slate-50 active:bg-slate-100 transition flex items-center gap-2.5 cursor-pointer border-0 bg-transparent"
                >
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                    style={{
                      backgroundColor: idx < 3 ? '#eff6ff' : '#f1f5f9',
                      color: idx < 3 ? '#1d4ed8' : '#64748b',
                    }}
                  >
                    {idx + 1}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-sm text-slate-800 truncate">
                          {u.name}
                        </span>
                        <Tag
                          color={roleInfo.tagColor}
                          style={{
                            margin: 0,
                            fontSize: 10,
                            lineHeight: '16px',
                            padding: '0 5px',
                          }}
                        >
                          {roleInfo.label}
                        </Tag>
                      </div>
                      <div className="text-xs font-bold text-slate-800 shrink-0">
                        {formatFullNumber(u[sortBy] || 0)}{' '}
                        <span className="font-normal text-slate-400">({u.sharePct}%)</span>
                      </div>
                    </div>

                    {/* Mini progress bar */}
                    <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden my-1.5 flex">
                      {u.totalOps > 0 ? (
                        <>
                          <div
                            style={{
                              width: `${(u.reads / u.totalOps) * barPct}%`,
                              backgroundColor: '#3b82f6',
                            }}
                          />
                          <div
                            style={{
                              width: `${(u.writes / u.totalOps) * barPct}%`,
                              backgroundColor: '#f59e0b',
                            }}
                          />
                          <div
                            style={{
                              width: `${(u.deletes / u.totalOps) * barPct}%`,
                              backgroundColor: '#f43f5e',
                            }}
                          />
                        </>
                      ) : (
                        <div
                          style={{
                            width: `${barPct}%`,
                            backgroundColor: '#10b981',
                          }}
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                      <div className="flex flex-wrap items-center gap-x-2.5">
                        <span>
                          R <strong className="text-blue-600">{formatCompactNumber(u.reads)}</strong>
                        </span>
                        <span>
                          W <strong className="text-amber-600">{formatCompactNumber(u.writes)}</strong>
                        </span>
                        {u.deletes > 0 && (
                          <span>
                            D <strong className="text-rose-600">{formatCompactNumber(u.deletes)}</strong>
                          </span>
                        )}
                        {u.cache > 0 && (
                          <span className="text-emerald-600">Cache {u.cacheRate}%</span>
                        )}
                        {u.topCol && (
                          <span className="hidden sm:inline text-slate-400">
                            Hay dùng: <strong className="text-slate-600">{u.topCol.label}</strong>
                          </span>
                        )}
                      </div>
                      <span className="text-slate-400">{formatRelativeTime(u.lastAt)}</span>
                    </div>
                  </div>

                  <ChevronRight size={15} className="text-slate-300 shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Mobile-first User Detail Drawer */}
      <Drawer
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={
          selectedUser ? (
            <div className="flex items-center gap-2">
              <span>{selectedUser.name}</span>
              <Tag
                color={ROLE_META[selectedUser.role]?.tagColor || 'default'}
                style={{ margin: 0 }}
              >
                {ROLE_META[selectedUser.role]?.label || selectedUser.role}
              </Tag>
            </div>
          ) : null
        }
        width={420}
      >
        {selectedUser && (
          <div className="flex flex-col gap-4">
            <div className="text-xs text-slate-500 flex flex-wrap justify-between gap-2">
              <span>
                Tài khoản: <strong className="font-mono text-slate-700">{selectedUser.username}</strong>
              </span>
              <span>Hoạt động: {formatRelativeTime(selectedUser.lastAt)}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-100">
                <div className="text-xs text-blue-700">Lượt Read</div>
                <div className="text-lg font-bold text-blue-800">
                  {formatFullNumber(selectedUser.reads)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
                <div className="text-xs text-amber-700">Lượt Write</div>
                <div className="text-lg font-bold text-amber-800">
                  {formatFullNumber(selectedUser.writes)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
                <div className="text-xs text-rose-700">Lượt Delete</div>
                <div className="text-lg font-bold text-rose-800">
                  {formatFullNumber(selectedUser.deletes)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                <div className="text-xs text-emerald-700">Tiết kiệm Cache</div>
                <div className="text-lg font-bold text-emerald-800">
                  {formatFullNumber(selectedUser.cache)} ({selectedUser.cacheRate}%)
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-slate-600">Tỉ trọng trên toàn hệ thống</span>
              <strong className="text-slate-800">
                {selectedUser.sharePct}% ({selectedUser.sessions} lần đồng bộ)
              </strong>
            </div>

            <div>
              <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
                Loại dữ liệu sử dụng nhiều nhất
              </Text>
              {selectedUser.topCols.length === 0 ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Chưa có phân bổ theo collection.
                </Text>
              ) : (
                <div className="divide-y divide-slate-100">
                  {selectedUser.topCols.map((c) => {
                    const maxC = selectedUser.topCols[0]?.ops || 1;
                    const pct = Math.max(4, Math.round((c.ops / maxC) * 100));
                    return (
                      <div key={c.id} className="py-2 flex flex-col gap-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">
                            {c.label}{' '}
                            <span className="text-slate-400 font-mono">({c.id})</span>
                          </span>
                          <strong className="text-slate-800">{formatFullNumber(c.ops)} ops</strong>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: c.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default MonitorUsersTab;
