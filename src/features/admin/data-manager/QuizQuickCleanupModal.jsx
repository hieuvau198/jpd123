import React, { useState, useEffect, useMemo } from 'react';
import { Button, Popconfirm, Tag as AntTag, Typography, Select, Modal, Alert, Radio, Space, message } from 'antd';
import { Trash2 } from 'lucide-react';
import tagsData from '@/shared/data/tags.json';
import { normalizeText } from '@/shared/utils/textUtils';
import { detectQuizModes, MODE_LABELS } from '@/features/practice/quizzes/services/quizService';
import {
  buildValidTagSet,
  buildSelectedTagSet,
  itemMatchesAnyTag,
  hasAllIncompatibleTags,
} from '@/shared/utils/tagUtils';

const { Text } = Typography;

const QuizQuickCleanupModal = ({
  open,
  onClose,
  fetchFn,
  deleteFn,
  onCompleted,
  title = 'Dọn dẹp nhanh dữ liệu Bài tập',
  itemLabel = 'bài tập',
  showQuizModes = true,
}) => {
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [allItems, setAllItems] = useState([]);
  const [mode, setMode] = useState('by_tag');
  const [selectedTags, setSelectedTags] = useState([]);

  const validTagSet = useMemo(() => buildValidTagSet(tagsData), []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const loadAll = async () => {
      setLoading(true);
      try {
        const res = await fetchFn();
        if (active) setAllItems(res || []);
      } catch (err) {
        console.error('Failed to load items for quick cleanup:', err);
        message.error(`Không thể tải danh sách ${itemLabel} để dọn dẹp.`);
        if (active) setAllItems([]);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadAll();
    return () => {
      active = false;
    };
  }, [open, fetchFn]);

  const targets = useMemo(() => {
    if (!allItems.length) return [];
    if (mode === 'all') return allItems;
    if (mode === 'by_tag') {
      if (!selectedTags.length) return [];
      const selectedSet = buildSelectedTagSet(selectedTags, tagsData);
      return allItems.filter((item) => itemMatchesAnyTag(item, selectedSet));
    }
    if (mode === 'incompatible_tags') {
      return allItems.filter((item) => hasAllIncompatibleTags(item, validTagSet));
    }
    return [];
  }, [allItems, mode, selectedTags, validTagSet]);

  const handleCleanup = async () => {
    if (!targets.length) return;
    setDeleting(true);
    try {
      const chunkSize = 20;
      for (let i = 0; i < targets.length; i += chunkSize) {
        const chunk = targets.slice(i, i + chunkSize);
        await Promise.all(chunk.map((item) => deleteFn(item.id)));
      }
      message.success(`Đã xóa ${targets.length} ${itemLabel}.`);
      setSelectedTags([]);
      onClose();
      onCompleted?.();
    } catch (err) {
      console.error('Quick cleanup failed:', err);
      message.error(`Có lỗi xảy ra khi xóa dữ liệu ${itemLabel}.`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      title={title}
      open={open}
      onCancel={() => !deleting && onClose()}
      width={640}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={deleting}>
          Hủy
        </Button>,
        <Popconfirm
          key="confirm"
          title={`Xác nhận xóa vĩnh viễn ${targets.length} ${itemLabel}?`}
          description="Hành động này không thể hoàn tác."
          onConfirm={handleCleanup}
          okText="Xóa ngay"
          cancelText="Hủy"
          okButtonProps={{ danger: true, loading: deleting }}
          disabled={loading || deleting || targets.length === 0}
        >
          <Button
            danger
            type="primary"
            icon={<Trash2 size={16} />}
            loading={deleting}
            disabled={loading || targets.length === 0}
          >
            Xóa ({targets.length} mục)
          </Button>
        </Popconfirm>,
      ]}
    >
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Alert
          type="warning"
          showIcon
          message={`Tổng số ${itemLabel} hiện có trong hệ thống: ${allItems.length}`}
        />

        <div>
          <Text strong style={{ display: 'block', marginBottom: 8 }}>
            Chọn chế độ dọn dẹp:
          </Text>
          <Radio.Group
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <Radio value="by_tag">Xóa theo tag được chọn</Radio>
            <Radio value="incompatible_tags">
              Xóa dữ liệu có tag không tương thích (không có tag hoặc tất cả tag đều không khớp với hệ thống)
            </Radio>
            <Radio value="all">Xóa tất cả dữ liệu {itemLabel}</Radio>
          </Radio.Group>
        </div>

        {mode === 'by_tag' && (
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Chọn tag cần xóa:
            </Text>
            <Select
              mode="multiple"
              allowClear
              placeholder="Chọn một hoặc nhiều tag..."
              value={selectedTags}
              onChange={setSelectedTags}
              style={{ width: '100%' }}
              options={tagsData.map((tag) => ({
                value: tag.id,
                label: `${tag.name} (${tag.id})`,
              }))}
            />
          </div>
        )}

        <div
          style={{
            padding: 12,
            borderRadius: 8,
            background: '#fafafa',
            border: '1px solid #f0f0f0',
          }}
        >
          <Text strong>
            Kết quả khớp:{' '}
            {loading ? 'Đang tải...' : `${targets.length} / ${allItems.length} ${itemLabel} sẽ bị xóa`}
          </Text>
          {!loading && targets.length > 0 && (
            <div style={{ marginTop: 8, maxHeight: 180, overflowY: 'auto' }}>
              {targets.slice(0, 30).map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '4px 0',
                    borderBottom: '1px dashed #eee',
                    gap: 8,
                  }}
                >
                  <Text ellipsis style={{ maxWidth: 340 }}>
                    <Text code>{item.id}</Text> {item.title || ''}
                    {showQuizModes &&
                      (() => {
                        const { modes } = detectQuizModes(item);
                        return modes.length
                          ? ` [${modes.map((m) => MODE_LABELS[m]).join(', ')}]`
                          : '';
                      })()}
                  </Text>
                  <div>
                    {Array.isArray(item.tags) && item.tags.length > 0 ? (
                      item.tags.map((t, idx) => (
                        <AntTag
                          key={`${item.id}-${idx}`}
                          color={validTagSet.has(normalizeText(t)) ? 'green' : 'red'}
                        >
                          {t}
                        </AntTag>
                      ))
                    ) : (
                      <AntTag color="red">Không có tag</AntTag>
                    )}
                  </div>
                </div>
              ))}
              {targets.length > 30 && (
                <Text type="secondary" style={{ display: 'block', marginTop: 6 }}>
                  ...và {targets.length - 30} mục khác.
                </Text>
              )}
            </div>
          )}
        </div>
      </Space>
    </Modal>
  );
};

export default QuizQuickCleanupModal;
