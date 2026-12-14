import React, { useEffect, useMemo, useState } from 'react';
import {
  Card,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Tag as AntTag,
  Popconfirm,
  Segmented,
  Typography,
  Row,
  Col,
  message,
  Divider} from 'antd';
import {
  Plus,
  Pencil,
  Trash2,
  Eraser,
  Tags,
  RefreshCw,
  FileJson,
  FileQuestion,
  ClipboardCheck,
  FileText,
  Volume2,
  Wrench,
  Mic,
  Shield,
  FlaskConical,
  Beaker,
  HelpCircle,
} from 'lucide-react';
import gradesData from '@/shared/data/grades.json';
import {
  TAG_DATA_TYPES,
  getAllTags,
  saveTag,
  updateTag,
  deleteTag,
  slugifyTagId,
} from '@/shared/services/tagService';
import {
  getAllFlashcards,
  deleteFlashcardSet,
} from '@/features/practice/flashcards/services/flashcardService';
import { getAllQuizzes, deleteQuizSet } from '@/features/practice/quizzes/services/quizService';
import { getAllExams, deleteExamSet } from '@/features/practice/exams/services/examService';
import { getAllReadings, deleteReadingSet } from '@/features/practice/reading/services/readingService';
import {
  getAllPhonetics,
  deletePhoneticSet,
} from '@/features/practice/phonetics/services/phoneticService';
import { getAllRepairs, deleteRepairSet } from '@/features/practice/repairs/services/repairService';
import { getAllSpeaks, deleteSpeakSet } from '@/features/practice/speaking/services/speakService';
import { getAllDefenses, deleteDefenseSet } from '@/features/practice/defense/services/defenseService';
import {
  getAllChemistry,
  deleteChemistrySet,
} from '@/features/practice/chemistry/quiz/services/chemistryService';
import {
  getAllChemReactions,
  deleteChemReactionSet,
} from '@/features/practice/chemistry/reactions/services/chemReactionService';
import {
  getAllDocuments,
  deleteDocumentSet,
} from '@/features/practice/documents/services/documentService';
import {
  getAllOtherQuizzes,
  deleteOtherQuizSet,
} from '@/features/practice/other-quizzes/services/otherQuizService';
import QuizQuickCleanupModal from './QuizQuickCleanupModal';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Title, Text } = Typography;

const CLEANUP_TARGETS = [
  {
    key: 'flashcard',
    label: 'Từ vựng',
    itemLabel: 'bộ từ vựng',
    icon: <FileJson size={18} color="#1890ff" />,
    fetchFn: getAllFlashcards,
    deleteFn: deleteFlashcardSet,
    supportsGrade: true,
    showQuizModes: false,
    tagDataType: 'flashcard',
  },
  {
    key: 'quiz',
    label: 'Ngữ pháp',
    itemLabel: 'bài tập ngữ pháp',
    icon: <FileQuestion size={18} color="#52c41a" />,
    fetchFn: getAllQuizzes,
    deleteFn: deleteQuizSet,
    supportsGrade: true,
    showQuizModes: true,
    tagDataType: 'quiz',
  },
  {
    key: 'exam',
    label: 'Đề thi',
    itemLabel: 'đề thi',
    icon: <ClipboardCheck size={18} color="#d97706" />,
    fetchFn: getAllExams,
    deleteFn: deleteExamSet,
    supportsGrade: true,
    showQuizModes: false,
    tagDataType: 'exam',
  },
  {
    key: 'reading',
    label: 'Đọc hiểu',
    itemLabel: 'bài đọc hiểu',
    icon: <FileText size={18} color="#fa541c" />,
    fetchFn: getAllReadings,
    deleteFn: deleteReadingSet,
    supportsGrade: false,
    showQuizModes: false,
  },
  {
    key: 'phonetic',
    label: 'Phát âm',
    itemLabel: 'bài phát âm',
    icon: <Volume2 size={18} color="#fa541c" />,
    fetchFn: getAllPhonetics,
    deleteFn: deletePhoneticSet,
    supportsGrade: false,
    showQuizModes: false,
  },
  {
    key: 'repair',
    label: 'Sửa lỗi',
    itemLabel: 'bộ sửa lỗi',
    icon: <Wrench size={18} color="#722ed1" />,
    fetchFn: getAllRepairs,
    deleteFn: deleteRepairSet,
    supportsGrade: false,
    showQuizModes: false,
  },
  {
    key: 'speak',
    label: 'Luyện nói',
    itemLabel: 'bộ luyện nói',
    icon: <Mic size={18} color="#eb2f96" />,
    fetchFn: getAllSpeaks,
    deleteFn: deleteSpeakSet,
    supportsGrade: false,
    showQuizModes: false,
  },
  {
    key: 'defense',
    label: 'Defense',
    itemLabel: 'màn Defense',
    icon: <Shield size={18} color="#f5222d" />,
    fetchFn: getAllDefenses,
    deleteFn: deleteDefenseSet,
    supportsGrade: false,
    showQuizModes: false,
  },
  {
    key: 'chem_quiz',
    label: 'Hóa học (Quiz)',
    itemLabel: 'bài Hóa học',
    icon: <FlaskConical size={18} color="#722ed1" />,
    fetchFn: getAllChemistry,
    deleteFn: deleteChemistrySet,
    supportsGrade: false,
    showQuizModes: false,
  },
  {
    key: 'chem_reaction',
    label: 'Phản ứng hóa học',
    itemLabel: 'phản ứng hóa học',
    icon: <Beaker size={18} color="#eb2f96" />,
    fetchFn: getAllChemReactions,
    deleteFn: deleteChemReactionSet,
    supportsGrade: false,
    showQuizModes: false,
  },
  {
    key: 'document',
    label: 'Tài liệu',
    itemLabel: 'tài liệu',
    icon: <FileText size={18} color="#1890ff" />,
    fetchFn: getAllDocuments,
    deleteFn: deleteDocumentSet,
    supportsGrade: false,
    showQuizModes: false,
  },
  {
    key: 'other_quiz',
    label: 'Quiz khác',
    itemLabel: 'quiz khác',
    icon: <HelpCircle size={18} color="#fa8c16" />,
    fetchFn: getAllOtherQuizzes,
    deleteFn: deleteOtherQuizSet,
    supportsGrade: false,
    showQuizModes: false,
  },
];

const TagAndCleanupTab = ({ onTagsChanged }) => {
  const [selectedType, setSelectedType] = useState('flashcard');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [allTags, setAllTags] = useState([]);
  const [loadingTags, setLoadingTags] = useState(false);

  // Create / Edit Tag Modal
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [editingTag, setEditingTag] = useState(null);
  const [savingTag, setSavingTag] = useState(false);
  const [form] = Form.useForm();

  // Active Quick Cleanup Target
  const [activeCleanupTarget, setActiveCleanupTarget] = useState(null);

  const loadTags = async (force = false) => {
    setLoadingTags(true);
    try {
      const list = await getAllTags(force);
      setAllTags(list || []);
    } finally {
      setLoadingTags(false);
    }
  };

  useEffect(() => {
    loadTags(false);
  }, []);

  const filteredTags = useMemo(() => {
    return allTags.filter((t) => {
      if (t.dataType !== selectedType) return false;
      if (gradeFilter === 'all') return true;
      if (gradeFilter === '__common__') return !t.grade;
      return t.grade === gradeFilter;
    });
  }, [allTags, selectedType, gradeFilter]);

  const openCreateModal = () => {
    setEditingTag(null);
    form.resetFields();
    form.setFieldsValue({
      dataType: selectedType,
      grade: gradeFilter !== 'all' && gradeFilter !== '__common__' ? gradeFilter : '',
      order: filteredTags.length + 1,
    });
    setTagModalOpen(true);
  };

  const openEditModal = (record) => {
    setEditingTag(record);
    form.setFieldsValue({
      name: record.name,
      tagKey: record.tagKey || record.id,
      dataType: record.dataType,
      grade: record.grade || '',
      order: record.order || 0,
    });
    setTagModalOpen(true);
  };

  const handleSaveTag = async () => {
    try {
      const values = await form.validateFields();
      setSavingTag(true);

      let result;
      if (editingTag) {
        result = await updateTag(editingTag.id, {
          name: values.name,
          grade: values.grade || '',
          order: values.order || 0,
        });
      } else {
        result = await saveTag({
          id: values.tagKey || slugifyTagId(values.name),
          name: values.name,
          dataType: values.dataType || selectedType,
          grade: values.grade || '',
          order: values.order || 0,
        });
      }

      if (result.success) {
        message.success(result.message);
        setTagModalOpen(false);
        await loadTags(true);
        onTagsChanged?.();
      } else {
        message.warning(result.message);
      }
    } catch (err) {
      if (err?.errorFields) return;
      message.error(`Lưu tag thất bại: ${err.message}`);
    } finally {
      setSavingTag(false);
    }
  };

  const handleDeleteTag = async (record) => {
    try {
      setLoadingTags(true);
      await deleteTag(record.id);
      message.success(`Đã xóa tag "${record.name}".`);
      await loadTags(true);
      onTagsChanged?.();
    } catch {
      message.error('Không thể xóa tag.');
    } finally {
      setLoadingTags(false);
    }
  };

  const tagColumns = [
    {
      title: 'Tên Tag',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <Text strong>{text}</Text>,
    },
    {
      title: 'Mã Tag',
      key: 'tagKey',
      render: (_, record) => <Text code>{record.tagKey || record.id}</Text>,
    },
    {
      title: 'Khối áp dụng',
      dataIndex: 'grade',
      key: 'grade',
      render: (grade) =>
        grade ? (
          <AntTag color="geekblue">{grade}</AntTag>
        ) : (
          <AntTag color="default">Tất cả khối</AntTag>
        ),
    },
    {
      title: 'Thứ tự',
      dataIndex: 'order',
      key: 'order',
      width: 90,
      render: (order) => order ?? 0,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 120,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="text"
            title="Chỉnh sửa"
            icon={<Pencil size={15} />}
            onClick={() => openEditModal(record)}
          />
          <Popconfirm
            title={`Xóa tag "${record.name}"?`}
            description="Dữ liệu bài học sẽ không bị xóa, chỉ bỏ tag khỏi danh sách quản lý."
            onConfirm={() => handleDeleteTag(record)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button danger type="text" title="Xóa" icon={<Trash2 size={15} />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const activeCleanupDynamicTags = useMemo(() => {
    if (!activeCleanupTarget?.tagDataType) return [];
    return allTags.filter((t) => t.dataType === activeCleanupTarget.tagDataType);
  }, [activeCleanupTarget, allTags]);

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {/* SECTION 1: TAG CRUD BY DATA TYPE */}
      <Card
        styles={{ header: { padding: '12px 16px' }, body: { padding: '12px 16px' } }}
        title={
          <div className="flex flex-wrap items-center justify-between gap-2 py-1">
            <span className="inline-flex items-center gap-2">
              <Tags size={18} color="#1890ff" className="shrink-0" />
              <span className="whitespace-normal">Quản lý Tag theo loại dữ liệu</span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="small" icon={<RefreshCw size={14} />} onClick={() => loadTags(true)} loading={loadingTags}>
                Làm mới
              </Button>
              <Button size="small" type="primary" icon={<Plus size={15} />} onClick={openCreateModal}>
                Thêm Tag mới
              </Button>
            </div>
          </div>
        }
      >
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div className="max-w-full overflow-x-auto">
            <Segmented
              value={selectedType}
              onChange={(val) => {
                setSelectedType(val);
                setGradeFilter('all');
              }}
              options={TAG_DATA_TYPES}
            />
          </div>

          <Select
            value={gradeFilter}
            onChange={setGradeFilter}
            className="w-full sm:w-[220px]"
            options={[
              { value: 'all', label: 'Tất cả khối' },
              { value: '__common__', label: 'Tag dùng chung mọi khối' },
              ...gradesData.map((g) => ({ value: g, label: g })),
            ]}
          />
        </div>

        <AdminResponsiveTable
          columns={tagColumns}
          dataSource={filteredTags}
          rowKey="id"
          loading={loadingTags}
          pagination={{ pageSize: 10, size: 'small' }}
          size="small"
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: 'Chưa có tag nào cho mục này. Nhấn "Thêm Tag mới" để tạo.',
          }}
        />
      </Card>

      {/* SECTION 2: CONSOLIDATED QUICK CLEANUP FOR ALL DATA TYPES */}
      <Card
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Eraser size={18} color="#ff4d4f" />
            <span>Dọn dẹp dữ liệu nhanh (Xóa hàng loạt theo loại dữ liệu)</span>
          </span>
        }
      >
        <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
          Chọn loại dữ liệu cần dọn dẹp nhanh theo khối lớp, theo tag hoặc xóa toàn bộ.
        </Text>

        <Row gutter={[12, 12]}>
          {CLEANUP_TARGETS.map((target) => (
            <Col xs={24} sm={12} md={8} lg={6} key={target.key}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid #f0f0f0',
                  background: '#fafafa',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  {target.icon}
                  <Title level={5} style={{ margin: 0, fontSize: 14 }} ellipsis>
                    {target.label}
                  </Title>
                </div>
                <Button
                  danger
                  size="small"
                  icon={<Eraser size={14} />}
                  onClick={() => setActiveCleanupTarget(target)}
                >
                  Dọn dẹp
                </Button>
              </div>
            </Col>
          ))}
        </Row>
      </Card>

      {/* CREATE / EDIT TAG MODAL */}
      <Modal
        title={editingTag ? `Chỉnh sửa Tag — ${editingTag.name}` : 'Tạo Tag mới'}
        open={tagModalOpen}
        onOk={handleSaveTag}
        onCancel={() => !savingTag && setTagModalOpen(false)}
        okText={editingTag ? 'Lưu thay đổi' : 'Tạo Tag'}
        cancelText="Hủy"
        confirmLoading={savingTag}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            label="Loại dữ liệu"
            name="dataType"
            rules={[{ required: true, message: 'Vui lòng chọn loại dữ liệu' }]}
          >
            <Select disabled={Boolean(editingTag)} options={TAG_DATA_TYPES} />
          </Form.Item>

          <Form.Item
            label="Tên Tag hiển thị"
            name="name"
            rules={[{ required: true, message: 'Vui lòng nhập tên tag' }]}
          >
            <Input
              placeholder="Ví dụ: Unit 1, Thì hiện tại đơn, Ôn thi HK1..."
              onChange={(e) => {
                if (!editingTag) {
                  form.setFieldValue('tagKey', slugifyTagId(e.target.value));
                }
              }}
            />
          </Form.Item>

          <Form.Item
            label="Mã Tag (tự sinh, không dấu)"
            name="tagKey"
            rules={[{ required: !editingTag, message: 'Vui lòng nhập mã tag' }]}
          >
            <Input disabled={Boolean(editingTag)} placeholder="unit-1" />
          </Form.Item>

          <Divider style={{ margin: '12px 0' }} />

          <Form.Item
            label="Khối áp dụng (để trống nếu dùng cho mọi khối)"
            name="grade"
          >
            <Select
              allowClear
              placeholder="Tất cả khối"
              options={[
                { value: '', label: 'Tất cả khối' },
                ...gradesData.map((g) => ({ value: g, label: g })),
              ]}
            />
          </Form.Item>

          <Form.Item label="Thứ tự hiển thị" name="order">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      {/* UNIVERSAL QUICK CLEANUP MODAL */}
      {activeCleanupTarget && (
        <QuizQuickCleanupModal
          open={Boolean(activeCleanupTarget)}
          onClose={() => setActiveCleanupTarget(null)}
          fetchFn={activeCleanupTarget.fetchFn}
          deleteFn={activeCleanupTarget.deleteFn}
          title={`Dọn dẹp nhanh dữ liệu ${activeCleanupTarget.label}`}
          itemLabel={activeCleanupTarget.itemLabel}
          showQuizModes={activeCleanupTarget.showQuizModes}
          supportsGrade={activeCleanupTarget.supportsGrade}
          dynamicTags={activeCleanupDynamicTags}
          onCompleted={() => {
            setActiveCleanupTarget(null);
          }}
        />
      )}
    </Space>
  );
};

export default TagAndCleanupTab;
