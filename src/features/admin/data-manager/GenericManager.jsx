import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Upload, Button, Table, message, Popconfirm, Tag as AntTag, Typography, Select } from 'antd';
import { UploadCloud, Trash2, RefreshCw, Filter, Eye, Download, Eraser } from 'lucide-react';
import tagsData from '@/shared/data/tags.json';
import { compareNatural } from '@/shared/utils/textUtils';
import { sortDataItems } from './dataSortUtils';
import DataPreviewModal from './DataPreviewModal';
import QuizQuickCleanupModal from './QuizQuickCleanupModal';

const { Text } = Typography;
const { Option } = Select;

const compareNaturalById = (a, b) => compareNatural(a?.id || a?.title, b?.id || b?.title);

const GenericManager = ({
  type,
  icon,
  color,
  uploadText,
  uploadColor,
  fetchFn,
  fetchByTagFn,
  saveFn,
  deleteFn,
  externalTag,
  externalSort,
}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [internalTag, setInternalTag] = useState(fetchByTagFn ? 'none' : 'all');
  const selectedTag = externalTag !== undefined ? externalTag : internalTag;
  const activeSort = externalSort || 'id_asc';
  const processingFiles = useRef(0);

  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [cleanupVisible, setCleanupVisible] = useState(false);

  useEffect(() => {
    loadData();
  }, [selectedTag]);

  const loadData = async () => {
    if (fetchByTagFn && selectedTag === 'none') {
      setData([]);
      return;
    }
    setLoading(true);
    let result = [];
    if (fetchByTagFn && selectedTag !== 'all') {
      result = await fetchByTagFn(selectedTag);
    } else {
      result = await fetchFn();
    }
    setData([...(result || [])].sort(compareNaturalById));
    setLoading(false);
  };

  const handleImport = (file) => {
    processingFiles.current += 1;
    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const json = JSON.parse(e.target.result);
        if (!json.id) throw new Error('Missing ID');
        const result = await saveFn(json);
        if (result.success) {
          message.success(`Imported: ${json.title || file.name}`);
        } else {
          message.warning(`Skipped ${file.name}: ${result.message}`);
        }
      } catch (err) {
        message.error(`Error processing ${file.name}: ${err.message}`);
      } finally {
        processingFiles.current -= 1;
        if (processingFiles.current === 0) loadData();
      }
    };
    reader.readAsText(file);
    return false;
  };

  const handleDelete = async (id) => {
    try {
      setLoading(true);
      await deleteFn(id);
      message.success('Item deleted');
      loadData();
    } catch {
      message.error('Failed to delete');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRowKeys.length === 0) return;
    setLoading(true);
    try {
      await Promise.all(selectedRowKeys.map((id) => deleteFn(id)));
      message.success(`Deleted ${selectedRowKeys.length} items`);
      setSelectedRowKeys([]);
      loadData();
    } catch {
      message.error('Failed to delete some items');
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = (record) => {
    setPreviewData(record);
    setPreviewVisible(true);
  };

  const handleDownload = (record) => {
    const blob = new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${record.id || 'source'}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const columns = [
    {
      title: 'Title',
      dataIndex: 'title',
      key: 'title',
      sorter: compareNaturalById,
      render: (text, record) => (
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <span style={{ marginRight: 12 }}>{icon}</span>
          <div>
            <div style={{ fontWeight: 500 }}>{text}</div>
            <Text type="secondary" style={{ fontSize: '0.8em' }}>
              {record.id} {record.type && `(Source: ${record.type.toUpperCase()})`}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Info',
      key: 'info',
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
      width: 140,
      render: (_, record) => (
        <div style={{ display: 'flex', gap: 8 }}>
          {(type === 'quiz' || type === 'chemistry' || type === 'document') && (
            <Button type="text" icon={<Eye size={16} />} onClick={() => handlePreview(record)} />
          )}
          <Button type="text" icon={<Download size={16} />} onClick={() => handleDownload(record)} />
          <Popconfirm
            title="Delete?"
            onConfirm={() => handleDelete(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button danger type="text" icon={<Trash2 size={16} />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  const sortedData = useMemo(() => sortDataItems(data, activeSort), [data, activeSort]);

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: externalTag !== undefined ? 'flex-end' : 'space-between',
          alignItems: 'center',
          marginBottom: 15,
        }}
      >
        {externalTag === undefined &&
          (fetchByTagFn ? (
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
          ) : (
            <div />
          ))}

        <div style={{ display: 'flex', gap: 10 }}>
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
          {type === 'quiz' && (
            <Button danger icon={<Eraser size={16} />} onClick={() => setCleanupVisible(true)}>
              Dọn dẹp nhanh
            </Button>
          )}
          <Button
            icon={<RefreshCw size={16} />}
            onClick={loadData}
            loading={loading}
            disabled={fetchByTagFn && selectedTag === 'none'}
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
          accept=".json,.txt"
          multiple
          showUploadList={false}
          beforeUpload={handleImport}
        >
          <p className="ant-upload-drag-icon">
            <UploadCloud size={32} color={uploadColor} />
          </p>
          <p className="ant-upload-text">{uploadText}</p>
          <p className="ant-upload-hint">Ignores if ID already exists.</p>
        </Upload.Dragger>
      </div>

      <Table
        rowSelection={{ selectedRowKeys, onChange: setSelectedRowKeys }}
        columns={columns}
        dataSource={sortedData}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
        size="small"
      />

      <DataPreviewModal
        open={previewVisible}
        onClose={() => setPreviewVisible(false)}
        previewData={previewData}
        type={type}
      />

      {type === 'quiz' && (
        <QuizQuickCleanupModal
          open={cleanupVisible}
          onClose={() => setCleanupVisible(false)}
          fetchFn={fetchFn}
          deleteFn={deleteFn}
          onCompleted={() => {
            setSelectedRowKeys([]);
            loadData();
          }}
        />
      )}
    </div>
  );
};

export default GenericManager;
