import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Upload,
  Button,
  Table,
  message,
  Popconfirm,
  Tag as AntTag,
  Typography,
  Select,
  Modal,
  Input,
  Space,
  Switch,
  Tooltip,
  Alert,
} from 'antd';
import {
  UploadCloud,
  Trash2,
  RefreshCw,
  Filter,
  Download,
  Eye,
  Eraser,
  BookOpen,
  Dumbbell,
  FilePlus2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  getAllQuizzes,
  getQuizzesByTag,
  importQuizSet,
  updateQuizSet,
  deleteQuizSet,
  detectQuizModes,
  MODE_LABELS,
} from '@/features/practice/quizzes/services/quizService';
import tagsData from '@/shared/data/tags.json';
import { sortDataItems } from './dataSortUtils';
import QuizQuickCleanupModal from './QuizQuickCleanupModal';

const { Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;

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

const QuizManager = ({
  icon,
  color = 'green',
  uploadText = 'Import Bài tập (JSON — tự động nhận dạng chế độ Học / Thực hành)',
  uploadColor = '#52c41a',
  externalTag,
  externalSort,
}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [internalTag, setInternalTag] = useState('none');
  const [overwriteExistingModes, setOverwriteExistingModes] = useState(false);
  const selectedTag = externalTag !== undefined ? externalTag : internalTag;
  const activeSort = externalSort || 'id_asc';
  const processingFiles = useRef(0);

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [jsonContent, setJsonContent] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [cleanupVisible, setCleanupVisible] = useState(false);
  const [importFeedback, setImportFeedback] = useState(null);

  useEffect(() => {
    loadData();
  }, [selectedTag]);

  const loadData = async () => {
    if (selectedTag === 'none') {
      setData([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const result =
        selectedTag === 'all' ? await getAllQuizzes() : await getQuizzesByTag(selectedTag);
      setData(result || []);
    } catch (err) {
      console.error('Failed to load exercises:', err);
      message.error('Không thể tải danh sách bài tập.');
    } finally {
      setLoading(false);
    }
  };

  const processImportedFile = (file, targetRecord = null) => {
    processingFiles.current += 1;
    setLoading(true);

    const finishFile = () => {
      processingFiles.current = Math.max(0, processingFiles.current - 1);
      if (processingFiles.current === 0) {
        if (selectedTag === 'none') {
          setLoading(false);
        } else {
          loadData();
        }
      }
    };

    const reader = new FileReader();
    reader.onerror = () => {
      const errMsg = `Không thể đọc file ${file.name}.`;
      message.error(errMsg);
      setImportFeedback({ type: 'error', text: errMsg });
      finishFile();
    };
    reader.onload = async (e) => {
      try {
        const json = JSON.parse(e.target.result);

        if (targetRecord) {
          if (json.id && json.id !== targetRecord.id) {
            throw new Error(
              `ID trong file ("${json.id}") không khớp với bài tập đang chọn ("${targetRecord.id}").`
            );
          }
          json.id = targetRecord.id;
        }

        const result = await importQuizSet(json, {
          overwriteExistingModes,
        });

        if (result.success) {
          message.success(result.message);
          setImportFeedback({ type: 'success', text: result.message });
        } else {
          message.warning(result.message);
          setImportFeedback({ type: 'warning', text: result.message });
        }
      } catch (err) {
        console.error(`Import error (${file.name}):`, err);
        const errMsg = `Lỗi file ${file.name}: ${err.message}`;
        message.error(errMsg);
        setImportFeedback({ type: 'error', text: errMsg });
      } finally {
        finishFile();
      }
    };
    reader.readAsText(file);
    return false;
  };

  const handleDelete = async (id) => {
    try {
      setLoading(true);
      await deleteQuizSet(id);
      message.success('Đã xóa bài tập.');
      loadData();
    } catch {
      message.error('Không thể xóa bài tập.');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRowKeys.length === 0) return;
    setLoading(true);
    try {
      await Promise.all(selectedRowKeys.map((id) => deleteQuizSet(id)));
      message.success(`Đã xóa ${selectedRowKeys.length} bài tập.`);
      setSelectedRowKeys([]);
      loadData();
    } catch {
      message.error('Xóa một số bài tập thất bại.');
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
    link.download = `${record.id || 'exercise'}.json`;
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
      const result = await updateQuizSet(parsedJson.id, parsedJson);
      if (result.success) {
        message.success('Đã lưu thay đổi bài tập!');
        setIsModalVisible(false);
        loadData();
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
      title: 'Bài tập',
      dataIndex: 'title',
      key: 'title',
      render: (text, record) => {
        const stats = getLearnStats(record);
        return (
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ marginRight: 12 }}>{icon}</span>
            <div>
              <div style={{ fontWeight: 600 }}>{text || record.id}</div>
              <Text type="secondary" style={{ fontSize: '0.8em' }}>
                ID: <code>{record.id}</code>
                {stats
                  ? ` • ${stats.sections} mục lý thuyết • ${stats.stages} trạm • ${stats.questions} câu hỏi`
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
        const { hasLearn, hasPractice, missingModes } = detectQuizModes(record);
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
                beforeUpload={(file) => processImportedFile(file, record)}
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
      title: 'Tag',
      key: 'info',
      width: 180,
      render: (_, record) => (
        <>
          {record.subject && <AntTag color={color}>{record.subject}</AntTag>}
          {record.tags?.map((tag, i) => (
            <AntTag key={i} style={{ marginTop: 4 }}>
              {tag}
            </AntTag>
          ))}
        </>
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
            title="Xóa bài tập này?"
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
          justifyContent: externalTag !== undefined ? 'space-between' : 'space-between',
          alignItems: 'center',
          marginBottom: 15,
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          {externalTag === undefined && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Filter size={16} color="#888" />
              <Select value={internalTag} onChange={setInternalTag} style={{ width: 200 }}>
                <Option value="none">None</Option>
                <Option value="all">All</Option>
                {tagsData.map((tag) => (
                  <Option key={tag.id} value={tag.id}>
                    {tag.name}
                  </Option>
                ))}
              </Select>
            </div>
          )}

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
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {selectedRowKeys.length > 0 && (
            <Popconfirm
              title={`Xóa ${selectedRowKeys.length} bài tập đã chọn?`}
              onConfirm={handleBulkDelete}
              okText="Xóa"
              cancelText="Hủy"
            >
              <Button danger type="primary" icon={<Trash2 size={16} />}>
                Xóa đã chọn ({selectedRowKeys.length})
              </Button>
            </Popconfirm>
          )}
          <Button danger icon={<Eraser size={16} />} onClick={() => setCleanupVisible(true)}>
            Dọn dẹp nhanh
          </Button>
          <Button
            icon={<RefreshCw size={16} />}
            onClick={loadData}
            loading={loading}
            disabled={selectedTag === 'none'}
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
        description="Hệ thống tự động nhận dạng file JSON chứa dữ liệu chế độ Học (learn), Thực hành (practice) hoặc cả hai. Nếu bài tập đã có sẵn một chế độ, bạn chỉ cần import file cùng ID chứa chế độ còn thiếu để bổ sung mà không làm mất dữ liệu cũ."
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
          beforeUpload={(file) => processImportedFile(file)}
        >
          <p className="ant-upload-drag-icon">
            <UploadCloud size={32} color={uploadColor} />
          </p>
          <p className="ant-upload-text">{uploadText}</p>
          <p className="ant-upload-hint">
            Kéo thả một hoặc nhiều file JSON. Tự động tạo mới hoặc bổ sung chế độ còn thiếu theo
            trường <code>id</code>.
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

      <Table
        rowSelection={{ selectedRowKeys, onChange: setSelectedRowKeys }}
        columns={columns}
        dataSource={sortedData}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
        size="small"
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

      <QuizQuickCleanupModal
        open={cleanupVisible}
        onClose={() => setCleanupVisible(false)}
        fetchFn={getAllQuizzes}
        deleteFn={deleteQuizSet}
        onCompleted={() => {
          setSelectedRowKeys([]);
          loadData();
        }}
      />
    </div>
  );
};

export default QuizManager;
