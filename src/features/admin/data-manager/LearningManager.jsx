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
  Switch,
  Tooltip,
  Alert} from 'antd';
import {
  UploadCloud,
  Trash2,
  RefreshCw,
  Download,
  Eye,
  BookOpen,
  Dumbbell,
  FilePlus2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  getAllLearnings,
  importLearningSet,
  updateLearningSet,
  deleteLearningSet,
  detectLearningModes,
  MODE_LABELS,
} from '@/features/practice/learning/services/learningService';
import { itemMatchesDynamicTag, itemMatchesGrade } from '@/shared/services/tagService';
import { normalizeText } from '@/shared/utils/textUtils';
import { sortDataItems } from './dataSortUtils';
import ImportGradeTagModal from './ImportGradeTagModal';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text } = Typography;
const { TextArea } = Input;
const EMPTY_TAGS = [];

const readFileAsText = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = () => reject(new Error(`Không thể đọc file ${file.name}.`));
    reader.readAsText(file);
  });

const getLearnStats = (record) => {
  const learn = record?.learn ?? record?.modes?.learn;
  if (!learn) return null;
  const sections = learn?.theory?.sections?.length || 0;
  const stages = learn?.stages?.length || 0;
  const questions = (learn?.stages || []).reduce(
    (sum, st) => sum + (st?.questions?.length || 0),
    0
  );
  return { sections, stages, questions };
};

const getPracticeStats = (record) => {
  const practice = record?.practice ?? record?.modes?.practice;
  if (!practice) return null;
  const questions = Array.isArray(practice)
    ? practice.length
    : Array.isArray(practice.questions)
    ? practice.questions.length
    : 0;
  return questions > 0 ? { questions } : null;
};

const LearningManager = ({
  icon,
  color = 'green',
  uploadText = 'Import Bài Học (JSON — tự động nhận dạng chế độ Học / Thực hành)',
  uploadColor = '#52c41a',
  externalGrade = 'all',
  externalTag = 'none',
  externalSort,
  dynamicTags = EMPTY_TAGS,
}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [overwriteExistingModes, setOverwriteExistingModes] = useState(false);
  const activeSort = externalSort || 'id_asc';
  const processingFiles = useRef(0);

  const pendingFilesRef = useRef([]);
  const queueTimerRef = useRef(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [queuedFiles, setQueuedFiles] = useState([]);

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [jsonContent, setJsonContent] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [importFeedback, setImportFeedback] = useState(null);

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
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const allItems = await getAllLearnings(forceRefresh);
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
      console.error('Failed to load learning lessons:', err);
      message.error('Không thể tải danh sách bài học.');
    } finally {
      setLoading(false);
    }
  };

  // Queue files for new imports -> ask for Grade & Tag first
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
  }) => {
    setImporting(true);
    let lastFeedback = null;

    try {
      for (const file of files) {
        try {
          const text = await readFileAsText(file);
          const json = JSON.parse(text);
          const existingTags = keepJsonTags && Array.isArray(json.tags) ? json.tags : [];
          const mergedTags = Array.from(new Set([...existingTags, ...(tags || [])]));

          const result = await importLearningSet(
            {
              ...json,
              grade,
              ...(subject ? { subject } : {}),
              ...(author ? { author } : {}),
              ...(authorId ? { authorId } : {}),
              tags: mergedTags,
            },
            { overwriteExistingModes }
          );

          if (result.success) {
            message.success(result.message);
            lastFeedback = { type: 'success', text: result.message };
          } else {
            message.warning(result.message);
            lastFeedback = { type: 'warning', text: result.message };
          }
        } catch (err) {
          console.error(`Import error (${file.name}):`, err);
          const errMsg = `Lỗi file ${file.name}: ${err.message}`;
          message.error(errMsg);
          lastFeedback = { type: 'error', text: errMsg };
        }
      }

      if (lastFeedback) setImportFeedback(lastFeedback);
      setImportModalOpen(false);
      setQueuedFiles([]);
      await loadData(true);
    } finally {
      setImporting(false);
    }
  };

  // Direct merge when clicking "Bổ sung" on an existing row (keeps existing grade/tags)
  const processSupplementFile = (file, targetRecord) => {
    processingFiles.current += 1;
    setLoading(true);

    const finishFile = () => {
      processingFiles.current = Math.max(0, processingFiles.current - 1);
      if (processingFiles.current === 0) {
        if (shouldSkipLoad) {
          setLoading(false);
        } else {
          loadData(true);
        }
      }
    };

    readFileAsText(file)
      .then(async (text) => {
        const json = JSON.parse(text);
        if (json.id && json.id !== targetRecord.id) {
          throw new Error(
            `ID trong file ("${json.id}") không khớp với bài học đang chọn ("${targetRecord.id}").`
          );
        }
        json.id = targetRecord.id;
        if (!json.grade && targetRecord.grade) {
          json.grade = targetRecord.grade;
        }

        const result = await importLearningSet(json, { overwriteExistingModes });
        if (result.success) {
          message.success(result.message);
          setImportFeedback({ type: 'success', text: result.message });
        } else {
          message.warning(result.message);
          setImportFeedback({ type: 'warning', text: result.message });
        }
      })
      .catch((err) => {
        const errMsg = `Lỗi file ${file.name}: ${err.message}`;
        message.error(errMsg);
        setImportFeedback({ type: 'error', text: errMsg });
      })
      .finally(finishFile);

    return false;
  };

  const handleDelete = async (id) => {
    try {
      setLoading(true);
      await deleteLearningSet(id);
      message.success('Đã xóa bài học.');
      loadData(true);
    } catch {
      message.error('Không thể xóa bài học.');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRowKeys.length === 0) return;
    setLoading(true);
    try {
      await Promise.all(selectedRowKeys.map((id) => deleteLearningSet(id)));
      message.success(`Đã xóa ${selectedRowKeys.length} bài học.`);
      setSelectedRowKeys([]);
      loadData(true);
    } catch {
      message.error('Xóa một số bài học thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (record) => {
    const blob = new Blob([JSON.stringify(record, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${record.id || 'learning'}.json`;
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
      if (!parsedJson.id) throw new Error('JSON phải có trường "id".');

      setLoading(true);
      const result = await updateLearningSet(parsedJson.id, parsedJson);
      if (result.success) {
        message.success('Đã lưu thay đổi bài học!');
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
      title: 'Bài Học',
      dataIndex: 'title',
      key: 'title',
      render: (text, record) => {
        const stats = getLearnStats(record);
        const practiceStats = getPracticeStats(record);
        return (
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ marginRight: 12 }}>{icon}</span>
            <div>
              <div style={{ fontWeight: 600 }}>{text || record.id}</div>
              <Text type="secondary" style={{ fontSize: '0.8em' }}>
                ID: <code>{record.id}</code>
                {stats
                  ? ` • Học: ${stats.stages} trạm (${stats.questions} câu)`
                  : ''}
                {practiceStats
                  ? ` • Thực hành: ${practiceStats.questions} câu`
                  : ''}
              </Text>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Chế độ dữ liệu',
      key: 'modes',
      width: 260,
      render: (_, record) => {
        const { hasLearn, hasPractice, missingModes } = detectLearningModes(record);
        return (
          <Space wrap size={[6, 6]}>
            <AntTag
              color={hasLearn ? 'success' : 'default'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                borderStyle: hasLearn ? 'solid' : 'dashed',
              }}
            >
              {hasLearn ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
              <BookOpen size={12} />
              <span>Học{hasLearn ? '' : ' (Thiếu)'}</span>
            </AntTag>

            <AntTag
              color={hasPractice ? 'processing' : 'default'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                borderStyle: hasPractice ? 'solid' : 'dashed',
              }}
            >
              {hasPractice ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
              <Dumbbell size={12} />
              <span>Thực hành{hasPractice ? '' : ' (Thiếu)'}</span>
            </AntTag>

            {missingModes.length > 0 && (
              <Upload
                accept=".json"
                showUploadList={false}
                beforeUpload={(file) => processSupplementFile(file, record)}
              >
                <Tooltip
                  title={`Bổ sung file JSON cho chế độ còn thiếu (${missingModes
                    .map((m) => MODE_LABELS[m])
                    .join(', ')})`}
                >
                  <Button
                    size="small"
                    type="dashed"
                    icon={<FilePlus2 size={13} />}
                    style={{ fontSize: 12 }}
                  >
                    Bổ sung
                  </Button>
                </Tooltip>
              </Upload>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Khối & Tag',
      key: 'info',
      width: 210,
      render: (_, record) => (
        <Space wrap size={[4, 4]}>
          {record.grade ? (
            <AntTag color="geekblue">{record.grade}</AntTag>
          ) : (
            <AntTag color="default" style={{ borderStyle: 'dashed' }}>
              Chưa gán khối
            </AntTag>
          )}
          {record.subject ? (
            <AntTag color={color}>{record.subject}</AntTag>
          ) : (
            <AntTag color="warning" style={{ borderStyle: 'dashed' }}>
              Chưa gắn môn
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
      width: 130,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="text"
            title="Xem / Sửa JSON"
            icon={<Eye size={16} />}
            onClick={() => handleView(record)}
          />
          <Button
            type="text"
            title="Tải xuống JSON"
            icon={<Download size={16} />}
            onClick={() => handleDownload(record)}
          />
          <Popconfirm
            title="Xóa bài học này?"
            onConfirm={() => handleDelete(record.id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button danger type="text" title="Xóa" icon={<Trash2 size={16} />} />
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
            background: '#f6ffed',
            border: '1px solid #b7eb8f',
            borderRadius: 6,
          }}
        >
          <Switch
            size="small"
            checked={overwriteExistingModes}
            onChange={setOverwriteExistingModes}
          />
          <Text style={{ fontSize: 13 }}>
            Cho phép ghi đè chế độ đã có (chỉ ghi đè chế độ có trong file)
          </Text>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {selectedRowKeys.length > 0 && (
            <Popconfirm
              title={`Xóa ${selectedRowKeys.length} bài học đã chọn?`}
              onConfirm={handleBulkDelete}
              okText="Xóa"
              cancelText="Hủy"
            >
              <Button danger type="primary" icon={<Trash2 size={16} />}>
                Xóa đã chọn ({selectedRowKeys.length})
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

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 14 }}
        message="Import thông minh theo từng chế độ (ID duy nhất)"
        description="Hệ thống tự động nhận dạng file JSON chứa dữ liệu chế độ Học (learn), Thực hành (practice) hoặc cả hai. Khi kéo thả file mới, bạn sẽ chọn Khối lớp và Tag phân loại trước khi lưu."
      />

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
          multiple
          showUploadList={false}
          beforeUpload={handleQueueImport}
        >
          <p className="ant-upload-drag-icon">
            <UploadCloud size={32} color={uploadColor} />
          </p>
          <p className="ant-upload-text">{uploadText}</p>
          <p className="ant-upload-hint">
            Kéo thả một hoặc nhiều file JSON — hệ thống sẽ hỏi Khối lớp và Tag phân loại trước khi lưu.
          </p>
        </Upload.Dragger>
      </div>

      {importFeedback && (
        <Alert
          type={importFeedback.type}
          showIcon
          closable
          onClose={() => setImportFeedback(null)}
          style={{ marginBottom: 14 }}
          message={importFeedback.text}
        />
      )}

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
        title={`Xem & Chỉnh sửa JSON — ${editingId}`}
        open={isModalVisible}
        onOk={handleSaveEdit}
        onCancel={() => setIsModalVisible(false)}
        okText="Lưu thay đổi"
        cancelText="Hủy"
        width={840}
        confirmLoading={loading}
      >
        <TextArea
          rows={22}
          value={jsonContent}
          onChange={(e) => setJsonContent(e.target.value)}
          spellCheck={false}
          style={{ fontFamily: 'monospace', fontSize: '13px' }}
        />
      </Modal>

      <ImportGradeTagModal
        open={importModalOpen}
        files={queuedFiles}
        dataType="quiz"
        dataTypeLabel="Bài Học"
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

export default LearningManager;
