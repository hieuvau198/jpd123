import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Upload, Button, Table, message, Popconfirm, Tag as AntTag, Typography, Select, Modal, Alert, Flex, Radio, Space } from 'antd';
// Added Download
import { UploadCloud, Trash2, RefreshCw, Filter, Eye, CheckCircle, Brain, Download, Eraser } from 'lucide-react';
import tagsData from '../../../data/system/tags.json';
import { sortDataItems } from './dataSortUtils';

// --- ADDED FOR CHEMISTRY RENDERING ---
import 'katex/dist/katex.min.css';
import { BlockMath, InlineMath } from 'react-katex';

const { Text, Title } = Typography;
const { Option } = Select;

const compareNaturalById = (a, b) => {
  const keyA = String(a?.id || a?.title || '');
  const keyB = String(b?.id || b?.title || '');
  return keyA.localeCompare(keyB, undefined, { numeric: true, sensitivity: 'base' });
};

const GenericManager = ({ type, icon, color, uploadText, uploadColor, fetchFn, fetchByTagFn, saveFn, deleteFn, externalTag, externalSort }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [internalTag, setInternalTag] = useState(fetchByTagFn ? 'none' : 'all');
  const selectedTag = externalTag !== undefined ? externalTag : internalTag;
  const activeSort = externalSort || 'id_asc';
  const processingFiles = useRef(0);

  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  // Quick cleanup state (for quiz)
  const [cleanupVisible, setCleanupVisible] = useState(false);
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [cleanupDeleting, setCleanupDeleting] = useState(false);
  const [allCleanupItems, setAllCleanupItems] = useState([]);
  const [cleanupMode, setCleanupMode] = useState('by_tag');
  const [cleanupTags, setCleanupTags] = useState([]);

  const normalizeTagText = (val) => String(val || '').trim().toLowerCase();

  const validTagValueSet = useMemo(() => {
    const set = new Set();
    tagsData.forEach((t) => {
      if (t.id) set.add(normalizeTagText(t.id));
      if (t.name) set.add(normalizeTagText(t.name));
      (t.values || []).forEach((v) => set.add(normalizeTagText(v)));
    });
    return set;
  }, []);

  const cleanupTargets = useMemo(() => {
    if (!allCleanupItems.length) return [];
    if (cleanupMode === 'all') {
      return allCleanupItems;
    }
    if (cleanupMode === 'by_tag') {
      if (!cleanupTags.length) return [];
      const selectedValueSet = new Set();
      cleanupTags.forEach((tagId) => {
        selectedValueSet.add(normalizeTagText(tagId));
        const cfg = tagsData.find((t) => normalizeTagText(t.id) === normalizeTagText(tagId));
        if (cfg) {
          if (cfg.name) selectedValueSet.add(normalizeTagText(cfg.name));
          (cfg.values || []).forEach((v) => selectedValueSet.add(normalizeTagText(v)));
        }
      });
      return allCleanupItems.filter(
        (item) =>
          Array.isArray(item.tags) &&
          item.tags.some((t) => selectedValueSet.has(normalizeTagText(t)))
      );
    }
    if (cleanupMode === 'incompatible_tags') {
      return allCleanupItems.filter((item) => {
        if (!Array.isArray(item.tags) || item.tags.length === 0) return true;
        return item.tags.every((t) => !validTagValueSet.has(normalizeTagText(t)));
      });
    }
    return [];
  }, [allCleanupItems, cleanupMode, cleanupTags, validTagValueSet]);

  const openCleanupModal = async () => {
    setCleanupVisible(true);
    setCleanupLoading(true);
    try {
      const allItems = await fetchFn();
      setAllCleanupItems(allItems || []);
    } catch (err) {
      console.error('Failed to load items for quick cleanup:', err);
      message.error('Không thể tải danh sách bài tập để dọn dẹp.');
      setAllCleanupItems([]);
    } finally {
      setCleanupLoading(false);
    }
  };

  const handleQuickCleanup = async () => {
    if (cleanupTargets.length === 0) return;
    setCleanupDeleting(true);
    try {
      const chunkSize = 20;
      for (let i = 0; i < cleanupTargets.length; i += chunkSize) {
        const chunk = cleanupTargets.slice(i, i + chunkSize);
        await Promise.all(chunk.map((item) => deleteFn(item.id)));
      }
      message.success(`Đã xóa ${cleanupTargets.length} bài tập.`);
      setCleanupVisible(false);
      setCleanupTags([]);
      setSelectedRowKeys([]);
      loadData();
    } catch (err) {
      console.error('Quick cleanup failed:', err);
      message.error('Có lỗi xảy ra khi xóa dữ liệu bài tập.');
    } finally {
      setCleanupDeleting(false);
    }
  };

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
    const sortedResult = [...(result || [])].sort(compareNaturalById);
    setData(sortedResult);
    setLoading(false);
  };

  const handleImport = (file) => {
    processingFiles.current += 1;
    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const json = JSON.parse(e.target.result);
        if (!json.id) throw new Error("Missing ID");
        
        const result = await saveFn(json);
        if (result.success) {
          message.success(`Imported: ${json.title || file.name}`);
        } else {
          message.warning(`Skipped ${file.name}: ${result.message}`);
        }
      } catch (err) {
        message.error(`Error processing ${file.name}: ` + err.message);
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
      message.success("Item deleted");
      loadData();
    } catch (err) {
      message.error("Failed to delete");
    } finally {
      setLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRowKeys.length === 0) return;
    setLoading(true);
    try {
      await Promise.all(selectedRowKeys.map(id => deleteFn(id)));
      message.success(`Deleted ${selectedRowKeys.length} items`);
      setSelectedRowKeys([]);
      loadData();
    } catch (error) {
      message.error("Failed to delete some items");
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = (record) => {
    setPreviewData(record);
    setPreviewVisible(true);
  };

  // --- NEW DOWNLOAD FUNCTION ---
  const handleDownload = (record) => {
    const jsonString = JSON.stringify(record, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement("a");
    link.href = url;
    link.download = `${record.id || 'source'}.json`;
    document.body.appendChild(link);
    link.click();
    
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Helper to safely mix regular text and KaTeX formulas
  const renderMixedText = (text) => {
    if (!text || typeof text !== 'string') return text;
    
    if (!text.includes('$')) return <span>{text}</span>;

    const parts = text.split(/\$(.*?)\$/g);
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        return <InlineMath key={index} math={part} />;
      }
      return <span key={index}>{part}</span>;
    });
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
            <Text type="secondary" style={{fontSize:'0.8em'}}>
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
          {record.tags && record.tags.map((tag, i) => (
            <AntTag key={i} style={{ marginTop: 4 }}>{tag}</AntTag>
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
          {/* UPDATED CONDITION HERE */}
          {(type === 'quiz' || type === 'chemistry' || type === 'document') && (
            <Button type="text" icon={<Eye size={16} />} onClick={() => handlePreview(record)} />
          )}
          <Button type="text" icon={<Download size={16} />} onClick={() => handleDownload(record)} />
          <Popconfirm title="Delete?" onConfirm={() => handleDelete(record.id)} okText="Yes" cancelText="No">
            <Button danger type="text" icon={<Trash2 size={16} />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  const sortedData = useMemo(() => sortDataItems(data, activeSort), [data, activeSort]);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: externalTag !== undefined ? 'flex-end' : 'space-between', alignItems: 'center', marginBottom: 15 }}>
        {externalTag === undefined && (fetchByTagFn ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Filter size={16} color="#888" />
            <Select value={internalTag} onChange={setInternalTag} style={{ width: 200 }}>
              <Option value="none">None</Option>
              <Option value="all">All</Option>
              {tagsData.map(tag => (
                <Option key={tag.id} value={tag.id}>{tag.name}</Option>
              ))}
            </Select>
          </div>
        ) : <div />)}

        <div style={{ display: 'flex', gap: 10 }}>
          {selectedRowKeys.length > 0 && (
            <Popconfirm title={`Delete ${selectedRowKeys.length} items?`} onConfirm={handleBulkDelete} okText="Yes" cancelText="No">
               <Button danger type="primary" icon={<Trash2 size={16}/>}>
                 Delete Selected ({selectedRowKeys.length})
               </Button>
            </Popconfirm>
          )}
          {type === 'quiz' && (
            <Button danger icon={<Eraser size={16} />} onClick={openCleanupModal}>
              Dọn dẹp nhanh
            </Button>
          )}
          <Button icon={<RefreshCw size={16}/>} onClick={loadData} loading={loading} disabled={fetchByTagFn && selectedTag === 'none'}>
            Refresh
          </Button>
        </div>
      </div>
      
      <div style={{ marginBottom: 20, padding: 20, border: '1px dashed #d9d9d9', borderRadius: 8, background: '#fafafa' }}>
        <Upload.Dragger accept=".json,.txt" multiple={true} showUploadList={false} beforeUpload={handleImport}>
          <p className="ant-upload-drag-icon"><UploadCloud size={32} color={uploadColor} /></p>
          <p className="ant-upload-text">{uploadText}</p>
          <p className="ant-upload-hint">Ignores if ID already exists.</p>
        </Upload.Dragger>
      </div>

      <Table rowSelection={{ selectedRowKeys, onChange: setSelectedRowKeys }} columns={columns} dataSource={sortedData} rowKey="id" loading={loading} pagination={{ pageSize: 10 }} size="small" />

      <Modal
        title={`Preview: ${previewData?.title}`}
        open={previewVisible}
        onCancel={() => setPreviewVisible(false)}
        footer={null}
        width={800}
        styles={{ body: { maxHeight: '75vh', overflowY: 'auto', padding: '20px', background: '#fff' } }}
      >
        {/* NEW RENDER BLOCK FOR DOCUMENTS */}
        {previewData && type === 'document' && (
          <div>
            <div style={{ marginBottom: 20 }}>
               {previewData.subject && <AntTag color="blue" style={{ fontSize: '1.1em', padding: '4px 10px' }}>{previewData.subject}</AntTag>}
            </div>
            {previewData.content && previewData.content.map((part, index) => (
              <div key={index} style={{ marginBottom: 20, padding: '20px', border: '1px solid #f0f0f0', borderRadius: 8, background: '#fafafa' }}>
                <Title level={5} style={{ marginTop: 0, color: '#1890ff' }}>{part.name}</Title>
                <div style={{ marginBottom: 10 }}>
                  <Text strong>Purpose:</Text> <Text>{part.purpose}</Text>
                </div>
                <div>
                  <Text strong>Description:</Text>
                  <p style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{part.description}</p>
                </div>
              </div>
            ))}
          </div>
        )}
        {previewData && (type === 'quiz' || type === 'chemistry') && (() => {
          const rawQuestions = Array.isArray(previewData) ? previewData.flatMap(d => d.questions) : (previewData.questions || []);
          if (!rawQuestions || rawQuestions.length === 0) return <p>No questions found in this source.</p>;

          return rawQuestions.map((q, index) => {
            const correctAnswer = q.correctAnswer || q.answer;
            return (
              <div key={index} style={{ marginBottom: 40, padding: '20px', border: '1px solid #f0f0f0', borderRadius: 8 }}>
                <Title level={4} style={{ marginTop: 0 }}>
                  {index + 1}. {type === 'chemistry' ? renderMixedText(q.text || q.question) : (q.text || q.question)}
                </Title>
                
                {type === 'chemistry' && q.formula && (
                  <div style={{ margin: '20px 0', padding: '15px', background: '#e6f7ff', borderLeft: '4px solid #1890ff', borderRadius: '4px', textAlign: 'center', fontSize: '1.2rem' }}>
                    <BlockMath math={q.formula} />
                  </div>
                )}

                <Flex vertical gap="middle" style={{ marginTop: 20 }}>
                  {q.options?.map((opt, idx) => {
                    const isCorrect = String(opt).trim() === String(correctAnswer).trim();
                    const customStyle = isCorrect ? { backgroundColor: 'black', color: 'white', borderColor: 'black' } : {};

                    return (
                      <Button key={idx} size="large" block style={{ height: 'auto', padding: '20px', textAlign: 'left', justifyContent: 'flex-start', fontSize: '1.1rem', ...customStyle }}>
                        <Flex justify="space-between" align="center" style={{ width: '100%' }}>
                           <span>{type === 'chemistry' ? renderMixedText(opt) : opt}</span>
                           {isCorrect && <CheckCircle size={20} />}
                        </Flex>
                      </Button>
                    );
                  })}
                </Flex>

                {q.explanation && (
                  <Alert
                    message={<span style={{ fontWeight: 'bold' }}>INSIGHT</span>}
                    description={type === 'chemistry' ? renderMixedText(q.explanation) : q.explanation}
                    type="info"
                    showIcon
                    icon={<Brain size={24} />}
                    style={{ marginTop: 20, borderColor: 'black', background: '#f8f9fa' }}
                  />
                )}
              </div>
            );
          });
        })()}
      </Modal>

      {type === 'quiz' && (
        <Modal
          title="Dọn dẹp nhanh dữ liệu Bài tập (Quiz, Quiz-B, ...)"
          open={cleanupVisible}
          onCancel={() => !cleanupDeleting && setCleanupVisible(false)}
          width={640}
          footer={[
            <Button key="cancel" onClick={() => setCleanupVisible(false)} disabled={cleanupDeleting}>
              Hủy
            </Button>,
            <Popconfirm
              key="confirm"
              title={`Xác nhận xóa vĩnh viễn ${cleanupTargets.length} bài tập?`}
              description="Hành động này không thể hoàn tác."
              onConfirm={handleQuickCleanup}
              okText="Xóa ngay"
              cancelText="Hủy"
              okButtonProps={{ danger: true, loading: cleanupDeleting }}
              disabled={cleanupLoading || cleanupDeleting || cleanupTargets.length === 0}
            >
              <Button
                danger
                type="primary"
                icon={<Trash2 size={16} />}
                loading={cleanupDeleting}
                disabled={cleanupLoading || cleanupTargets.length === 0}
              >
                Xóa ({cleanupTargets.length} mục)
              </Button>
            </Popconfirm>,
          ]}
        >
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Alert
              type="warning"
              showIcon
              message={`Tổng số bài tập hiện có trong hệ thống: ${allCleanupItems.length} (bao gồm tất cả các dạng quiz, quiz-b...)`}
            />

            <div>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                Chọn chế độ dọn dẹp:
              </Text>
              <Radio.Group
                value={cleanupMode}
                onChange={(e) => setCleanupMode(e.target.value)}
                style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                <Radio value="by_tag">Xóa theo tag được chọn</Radio>
                <Radio value="incompatible_tags">
                  Xóa dữ liệu có tag không tương thích (không có tag hoặc tất cả tag đều không khớp với hệ thống)
                </Radio>
                <Radio value="all">Xóa tất cả dữ liệu bài tập</Radio>
              </Radio.Group>
            </div>

            {cleanupMode === 'by_tag' && (
              <div>
                <Text strong style={{ display: 'block', marginBottom: 6 }}>
                  Chọn tag cần xóa:
                </Text>
                <Select
                  mode="multiple"
                  allowClear
                  placeholder="Chọn một hoặc nhiều tag..."
                  value={cleanupTags}
                  onChange={setCleanupTags}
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
                Kết quả khớp: {cleanupLoading ? 'Đang tải...' : `${cleanupTargets.length} / ${allCleanupItems.length} bài tập sẽ bị xóa`}
              </Text>
              {!cleanupLoading && cleanupTargets.length > 0 && (
                <div style={{ marginTop: 8, maxHeight: 180, overflowY: 'auto' }}>
                  {cleanupTargets.slice(0, 30).map((item) => (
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
                        {item.typeChildren ? ` [${item.typeChildren}]` : ''}
                      </Text>
                      <div>
                        {Array.isArray(item.tags) && item.tags.length > 0 ? (
                          item.tags.map((t, idx) => (
                            <AntTag
                              key={`${item.id}-${idx}`}
                              color={validTagValueSet.has(normalizeTagText(t)) ? 'green' : 'red'}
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
                  {cleanupTargets.length > 30 && (
                    <Text type="secondary" style={{ display: 'block', marginTop: 6 }}>
                      ...và {cleanupTargets.length - 30} mục khác.
                    </Text>
                  )}
                </div>
              )}
            </div>
          </Space>
        </Modal>
      )}
    </div>
  );
};

export default GenericManager;