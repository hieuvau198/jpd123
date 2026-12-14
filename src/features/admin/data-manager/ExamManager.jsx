// src/components/admin/DataManager/ExamManager.jsx
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Upload,
  Button,
  message,
  Popconfirm,
  Tag as AntTag,
  Typography,
  Modal,
  Input,
  Space,
  Switch} from 'antd';
import {
  UploadCloud,
  Trash2,
  RefreshCw,
  Download,
  Eye,
  ClipboardCheck,
} from 'lucide-react';
import {
  getAllExams,
  saveExamSet,
  updateExamSet,
  deleteExamSet,
} from '@/features/practice/exams/services/examService';
import { itemMatchesDynamicTag, itemMatchesGrade } from '@/shared/services/tagService';
import { normalizeText } from '@/shared/utils/textUtils';
import { sortDataItems } from './dataSortUtils';
import ImportGradeTagModal from './ImportGradeTagModal';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text } = Typography;
const { TextArea } = Input;
const EMPTY_TAGS = [];

const countQuestions = (record) => {
  return (record?.sections || []).reduce((acc, s) => acc + (s.questions?.length || 0), 0);
};

const readFileAsText = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => reject(new Error(`Không thể đọc file ${file.name}`));
    reader.readAsText(file);
  });

const ExamManager = ({
  icon = <ClipboardCheck size={20} color="#d97706" />,
  color = 'gold',
  uploadText = 'Import Đề thi / Exams (JSON)',
  uploadColor = '#d97706',
  externalGrade = 'all',
  externalTag = 'none',
  externalSort,
  dynamicTags = EMPTY_TAGS,
}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const activeSort = externalSort || 'id_asc';

  const pendingFilesRef = useRef([]);
  const queueTimerRef = useRef(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [queuedFiles, setQueuedFiles] = useState([]);

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [jsonContent, setJsonContent] = useState('');
  const [editingId, setEditingId] = useState(null);

  const tagLabelMap = useMemo(() => {
    const map = {};
    (dynamicTags || []).forEach((t) => {
      if (t.id) map[normalizeText(t.id)] = t.name;
      if (t.tagKey) map[normalizeText(t.tagKey)] = t.name;
    });
    return map;
  }, [dynamicTags]);

  const shouldSkipLoad = externalGrade === 'none' && externalTag === 'none';

  useEffect(() => {
    loadData();
  }, [externalGrade, externalTag, dynamicTags]);

  const loadData = async (forceRefresh = false) => {
    if (shouldSkipLoad) {
      setData([]);
      return;
    }

    setLoading(true);
    try {
      const allItems = await getAllExams(forceRefresh);
      let filtered = allItems || [];

      if (externalGrade && externalGrade !== 'all' && externalGrade !== 'none') {
        filtered = filtered.filter((item) => itemMatchesGrade(item, externalGrade));
      }

      if (externalTag && externalTag !== 'all' && externalTag !== 'none') {
        const tagObj =
          dynamicTags.find((t) => t.id === externalTag || t.tagKey === externalTag) || externalTag;
        filtered = filtered.filter((item) => itemMatchesDynamicTag(item, tagObj));
      }

      setData(filtered);
    } catch (err) {
      console.error('Failed to load exams:', err);
      message.error('Không thể tải danh sách đề thi.');
    } finally {
      setLoading(false);
    }
  };

  const handleQueueImport = (file) => {
    pendingFilesRef.current.push(file);
    if (queueTimerRef.current) {
      clearTimeout(queueTimerRef.current);
    }
    queueTimerRef.current = setTimeout(() => {
      const batch = [...pendingFilesRef.current];
      pendingFilesRef.current = [];
      if (batch.length > 0) {
        setQueuedFiles(batch);
        setImportModalOpen(true);
      }
    }, 60);
    return false;
  };

  const handleConfirmImport = async ({
    files,
    grade,
    subject,
    author,
    authorId,
    tags,
    keepJsonTags,
    groupId,
    groupTitle,
  }) => {
    setImporting(true);
    let successCount = 0;
    let overwriteCount = 0;
    let skipCount = 0;
    let errorCount = 0;

    try {
      for (const file of files) {
        try {
          const text = await readFileAsText(file);
          const json = JSON.parse(text);
          if (!json.id) throw new Error('Thiếu trường "id" trong file');
          if (!Array.isArray(json.sections) || json.sections.length === 0) {
            throw new Error("File đề thi JSON phải có mảng 'sections' không rỗng.");
          }

          const existingTags = keepJsonTags && Array.isArray(json.tags) ? json.tags : [];
          const mergedTags = Array.from(new Set([...existingTags, ...(tags || [])]));

          const resolvedGroupId = groupId || json.groupId;
          const resolvedGroupTitle = groupTitle || json.groupTitle;

          const result = await saveExamSet(
            {
              ...json,
              grade,
              ...(subject ? { subject } : {}),
              ...(author ? { author } : {}),
              ...(authorId ? { authorId } : {}),
              ...(resolvedGroupId ? { groupId: resolvedGroupId } : {}),
              ...(resolvedGroupTitle ? { groupTitle: resolvedGroupTitle } : {}),
              tags: mergedTags,
            },
            { overwrite: overwriteExisting }
          );
          if (result.success) {
            if (result.action === 'overwritten') {
              overwriteCount += 1;
            } else {
              successCount += 1;
            }
          } else {
            skipCount += 1;
            message.warning(`Bỏ qua ${file.name}: ${result.message}`);
          }
        } catch (err) {
          errorCount += 1;
          message.error(`Lỗi xử lý ${file.name}: ${err.message}`);
        }
      }

      if (successCount > 0 || overwriteCount > 0) {
        const parts = [];
        if (successCount > 0) parts.push(`thêm mới ${successCount}`);
        if (overwriteCount > 0) parts.push(`ghi đè ${overwriteCount}`);
        const skipNote = skipCount ? ` (bỏ qua ${skipCount})` : '';
        message.success(`Đã ${parts.join(', ')} đề thi vào ${grade}${skipNote}.`);
      } else if (errorCount === 0 && skipCount > 0) {
        message.info(`Tất cả ${skipCount} file đã tồn tại và được bỏ qua.`);
      }

      setImportModalOpen(false);
      setQueuedFiles([]);
      await loadData(true);
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      setLoading(true);
      await deleteExamSet(id);
      message.success('Đã xóa đề thi.');
      loadData(true);
    } catch {
      message.error('Không thể xóa đề thi.');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRowKeys.length === 0) return;
    setLoading(true);
    try {
      await Promise.all(selectedRowKeys.map((id) => deleteExamSet(id)));
      message.success(`Đã xóa ${selectedRowKeys.length} đề thi.`);
      setSelectedRowKeys([]);
      loadData(true);
    } catch {
      message.error('Xóa một số đề thi thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (record) => {
    const dataStr = JSON.stringify(record, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `${record.id || 'exam'}.json`;
    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleView = (record) => {
    setEditingId(record.id);
    setJsonContent(JSON.stringify(record, null, 2));
    setIsModalVisible(true);
  };

  const handleSaveEdit = async () => {
    try {
      const parsedJson = JSON.parse(jsonContent);
      if (!parsedJson.id) throw new Error("JSON phải có trường 'id'.");

      setLoading(true);
      const result = await updateExamSet(parsedJson.id, parsedJson);
      if (result.success) {
        message.success('Đã cập nhật đề thi!');
        setIsModalVisible(false);
        loadData(true);
      } else {
        message.error(`Cập nhật thất bại: ${result.message}`);
      }
    } catch (err) {
      message.error(`JSON không hợp lệ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    {
      title: 'Title',
      dataIndex: 'title',
      key: 'title',
      render: (text, record) => (
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <span style={{ marginRight: 12 }}>{icon}</span>
          <div>
            <div style={{ fontWeight: 500 }}>{text}</div>
            <Text type="secondary" style={{ fontSize: '0.8em' }}>
              {record.id} ({record.sections?.length || 0} phần • {countQuestions(record)} câu
              {record.duration_minutes ? ` • ${record.duration_minutes}p` : ''})
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Khối & Tag',
      key: 'info',
      render: (_, record) => (
        <Space wrap size={[4, 4]}>
          {record.grade ? (
            <AntTag color="geekblue">{record.grade}</AntTag>
          ) : (
            <AntTag color="default" style={{ borderStyle: 'dashed' }}>
              Chưa gán khối
            </AntTag>
          )}
          {record.subject && <AntTag color={color}>{record.subject}</AntTag>}
          {record.groupId && (
            <AntTag color="cyan" title={`groupId: ${record.groupId}`}>
              Nhóm: {record.groupTitle || record.groupId}
            </AntTag>
          )}
          {record.author && <AntTag color="purple">GV: {record.author}</AntTag>}
          {record.tags?.map((tag, i) => (
            <AntTag key={i}>{tagLabelMap[normalizeText(tag)] || tag}</AntTag>
          ))}
        </Space>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      width: 140,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="text"
            title="View/Edit JSON"
            icon={<Eye size={16} />}
            onClick={() => handleView(record)}
          />
          <Button
            type="text"
            title="Download JSON"
            icon={<Download size={16} />}
            onClick={() => handleDownload(record)}
          />
          <Popconfirm
            title="Delete?"
            onConfirm={() => handleDelete(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button danger type="text" title="Delete" icon={<Trash2 size={16} />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const sortedData = useMemo(() => sortDataItems(data, activeSort), [data, activeSort]);

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 15,
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '4px 12px',
            background: '#fffbe6',
            border: '1px solid #ffe58f',
            borderRadius: 6,
          }}
        >
          <Switch
            size="small"
            checked={overwriteExisting}
            onChange={setOverwriteExisting}
          />
          <Text style={{ fontSize: 13 }}>
            Cho phép ghi đè dữ liệu đã có (nếu trùng ID)
          </Text>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {selectedRowKeys.length > 0 && (
            <Popconfirm
              title={`Delete ${selectedRowKeys.length} items?`}
              onConfirm={handleBulkDelete}
              okText="Yes"
              cancelText="No"
            >
              <Button danger type="primary" icon={<Trash2 size={16} />}>
                Delete Selected ({selectedRowKeys.length})
              </Button>
            </Popconfirm>
          )}
          <Button
            icon={<RefreshCw size={16} />}
            onClick={() => loadData(true)}
            loading={loading}
            disabled={shouldSkipLoad}
          >
            Refresh
          </Button>
        </div>
      </div>

      <div
        style={{
          marginBottom: 20,
          padding: 20,
          border: '1px dashed #d9d9d9',
          borderRadius: 8,
          background: '#fafafa',
        }}
      >
        <Upload.Dragger
          accept=".json"
          multiple={true}
          showUploadList={false}
          beforeUpload={handleQueueImport}
        >
          <p className="ant-upload-drag-icon">
            <UploadCloud size={32} color={uploadColor} />
          </p>
          <p className="ant-upload-text">{uploadText}</p>
          <p className="ant-upload-hint">
            Kéo thả file JSON đề thi — hệ thống sẽ hỏi Khối lớp và Tag phân loại trước khi lưu.
          </p>
        </Upload.Dragger>
      </div>

      <AdminResponsiveTable
        rowSelection={{ selectedRowKeys, onChange: setSelectedRowKeys }}
        columns={columns}
        dataSource={sortedData}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10, size: 'small' }}
        size="small"
        scroll={{ x: 'max-content' }}
      />

      <Modal
        title={`View & Edit JSON - ${editingId}`}
        open={isModalVisible}
        onOk={handleSaveEdit}
        onCancel={() => setIsModalVisible(false)}
        okText="Save Changes"
        cancelText="Cancel"
        width={800}
        confirmLoading={loading}
      >
        <TextArea
          rows={20}
          value={jsonContent}
          onChange={(e) => setJsonContent(e.target.value)}
          spellCheck={false}
          style={{ fontFamily: 'monospace', fontSize: '14px' }}
        />
      </Modal>

      <ImportGradeTagModal
        open={importModalOpen}
        files={queuedFiles}
        dataType="exam"
        dataTypeLabel="Đề thi"
        defaultGrade={
          externalGrade && externalGrade !== 'all' && externalGrade !== 'none' && externalGrade !== '__unassigned__'
            ? externalGrade
            : ''
        }
        confirmLoading={importing}
        onConfirm={handleConfirmImport}
        onCancel={() => {
          if (!importing) {
            setImportModalOpen(false);
            setQueuedFiles([]);
          }
        }}
      />
    </div>
  );
};

export default ExamManager;
