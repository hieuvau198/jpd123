import React, { useState, useEffect, useMemo } from 'react';
import {
  Button,
  Popconfirm,
  Tag as AntTag,
  Typography,
  Select,
  Modal,
  Alert,
  Radio,
  Space,
  message,
} from 'antd';
import { Trash2 } from 'lucide-react';
import gradesData from '@/shared/data/grades.json';
import { normalizeText } from '@/shared/utils/textUtils';
import { detectLearningModes, MODE_LABELS } from '@/features/practice/learning/services/learningService';
import { itemMatchesDynamicTag, itemMatchesGrade } from '@/shared/services/tagService';

const { Text } = Typography;

const QuizQuickCleanupModal = ({
  open,
  onClose,
  fetchFn,
  deleteFn,
  onCompleted,
  title = 'Dọn dẹp nhanh dữ liệu',
  itemLabel = 'mục',
  showQuizModes = false,
  supportsGrade = false,
  dynamicTags = [],
}) => {
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [allItems, setAllItems] = useState([]);
  const [mode, setMode] = useState(supportsGrade ? 'by_grade' : 'by_tag');
  const [selectedGrades, setSelectedGrades] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]);

  useEffect(() => {
    if (!open) return;
    setMode(supportsGrade ? 'by_grade' : 'by_tag');
    setSelectedGrades([]);
    setSelectedTags([]);

    let active = true;
    const loadAll = async () => {
      setLoading(true);
      try {
        const res = await fetchFn(true);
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
  }, [open, fetchFn, itemLabel, supportsGrade]);

  // Valid grade set derived from grades.json
  const validGradeSet = useMemo(
    () => new Set(gradesData.map((g) => normalizeText(g))),
    []
  );

  // Valid tag set derived purely from dynamicTags (no hardcoded tags.json)
  const validTagSet = useMemo(() => {
    const set = new Set();
    (dynamicTags || []).forEach((t) => {
      if (t.id) set.add(normalizeText(t.id));
      if (t.tagKey) set.add(normalizeText(t.tagKey));
      if (t.name) set.add(normalizeText(t.name));
    });
    return set;
  }, [dynamicTags]);

  // Tag options: combine configured dynamicTags + any raw tags discovered in existing items
  const tagSelectOptions = useMemo(() => {
    const seen = new Set();
    const options = [];

    (dynamicTags || []).forEach((t) => {
      const val = t.id || t.tagKey || t.name;
      const key = normalizeText(val);
      if (!key || seen.has(key)) return;
      seen.add(key);
      if (t.tagKey) seen.add(normalizeText(t.tagKey));
      options.push({
        value: val,
        label: t.grade ? `${t.name} (${t.grade})` : t.name,
        tagObj: t,
      });
    });

    (allItems || []).forEach((item) => {
      if (!Array.isArray(item?.tags)) return;
      item.tags.forEach((rawTag) => {
        const key = normalizeText(rawTag);
        if (!key || seen.has(key)) return;
        seen.add(key);
        options.push({
          value: rawTag,
          label: `${rawTag} (tag cũ / tự do)`,
          tagObj: rawTag,
        });
      });
    });

    return options;
  }, [dynamicTags, allItems]);

  const targets = useMemo(() => {
    if (!allItems.length) return [];
    if (mode === 'all') return allItems;

    if (mode === 'by_grade') {
      if (!selectedGrades.length) return [];
      return allItems.filter((item) =>
        selectedGrades.some((g) => itemMatchesGrade(item, g))
      );
    }

    if (mode === 'by_tag') {
      if (!selectedTags.length) return [];
      const selectedTagObjs = selectedTags.map((val) => {
        const found = tagSelectOptions.find((o) => o.value === val);
        return found?.tagObj || val;
      });
      return allItems.filter((item) =>
        selectedTagObjs.some((tagObj) => itemMatchesDynamicTag(item, tagObj))
      );
    }

    if (mode === 'incompatible_tags') {
      return allItems.filter((item) => {
        // If this data type uses grades and the item has a valid grade, keep it (normal item)
        if (supportsGrade) {
          const itemHasValidGrade =
            Boolean(item?.grade) && validGradeSet.has(normalizeText(item.grade));
          if (itemHasValidGrade) return false;
        }

        if (!Array.isArray(item?.tags) || item.tags.length === 0) return true;
        if (validTagSet.size === 0) return supportsGrade;
        return item.tags.every((t) => !validTagSet.has(normalizeText(t)));
      });
    }

    return [];
  }, [
    allItems,
    mode,
    selectedGrades,
    selectedTags,
    tagSelectOptions,
    validTagSet,
    validGradeSet,
    supportsGrade,
  ]);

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
      setSelectedGrades([]);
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
      width={660}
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
            {supportsGrade && <Radio value="by_grade">Xóa theo khối lớp được chọn</Radio>}
            <Radio value="by_tag">Xóa theo tag được chọn</Radio>
            {(supportsGrade || dynamicTags.length > 0) && (
              <Radio value="incompatible_tags">
                {supportsGrade
                  ? 'Xóa dữ liệu không có khối hợp lệ và không có tag (hoặc tag không khớp hệ thống)'
                  : 'Xóa dữ liệu không có tag hoặc tag không khớp danh sách tag đang quản lý'}
              </Radio>
            )}
            <Radio value="all">Xóa tất cả dữ liệu {itemLabel}</Radio>
          </Radio.Group>
        </div>

        {mode === 'by_grade' && supportsGrade && (
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Chọn khối lớp cần xóa:
            </Text>
            <Select
              mode="multiple"
              allowClear
              placeholder="Chọn một hoặc nhiều khối..."
              value={selectedGrades}
              onChange={setSelectedGrades}
              style={{ width: '100%' }}
              options={[
                { value: '__unassigned__', label: 'Chưa gán khối' },
                ...gradesData.map((g) => ({ value: g, label: g })),
              ]}
            />
          </div>
        )}

        {mode === 'by_tag' && (
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Chọn tag cần xóa:
            </Text>
            <Select
              mode="multiple"
              allowClear
              placeholder={
                tagSelectOptions.length > 0
                  ? 'Chọn một hoặc nhiều tag...'
                  : 'Không tìm thấy tag nào trong dữ liệu hiện tại'
              }
              value={selectedTags}
              onChange={setSelectedTags}
              style={{ width: '100%' }}
              options={tagSelectOptions.map(({ value, label }) => ({ value, label }))}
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
            <div style={{ marginTop: 8, maxHeight: 190, overflowY: 'auto' }}>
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
                        const { modes } = detectLearningModes(item);
                        return modes.length
                          ? ` [${modes.map((m) => MODE_LABELS[m]).join(', ')}]`
                          : '';
                      })()}
                  </Text>
                  <Space wrap size={[4, 4]}>
                    {supportsGrade &&
                      (item.grade ? (
                        <AntTag color="geekblue">{item.grade}</AntTag>
                      ) : (
                        <AntTag>Chưa gán khối</AntTag>
                      ))}
                    {Array.isArray(item.tags) && item.tags.length > 0 ? (
                      item.tags.map((t, idx) => (
                        <AntTag
                          key={`${item.id}-${idx}`}
                          color={
                            validTagSet.size === 0 || validTagSet.has(normalizeText(t))
                              ? 'green'
                              : 'red'
                          }
                        >
                          {t}
                        </AntTag>
                      ))
                    ) : (
                      <AntTag color="orange">Không có tag</AntTag>
                    )}
                  </Space>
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
