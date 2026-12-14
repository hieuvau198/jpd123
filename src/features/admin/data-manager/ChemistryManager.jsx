import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Upload, Button, message, Popconfirm, Tag as AntTag, Typography, Select, Modal, Alert, Flex } from 'antd';
// Add Download to the imports
import { UploadCloud, Trash2, RefreshCw, Filter, Eye, CheckCircle, Brain, Download } from 'lucide-react';
import tagsData from '@/shared/data/chem_tags.json';
import { sortDataItems } from './dataSortUtils';

import 'katex/dist/katex.min.css';
import { BlockMath, InlineMath } from 'react-katex';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text, Title } = Typography;
const { Option } = Select;

const compareNaturalById = (a, b) => {
  const keyA = String(a?.id || a?.title || '');
  const keyB = String(b?.id || b?.title || '');
  return keyA.localeCompare(keyB, undefined, { numeric: true, sensitivity: 'base' });
};

const ChemistryManager = ({ icon, color, uploadText, uploadColor, fetchFn, fetchByTagFn, saveFn, deleteFn, externalTag, externalSort }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [internalTag, setInternalTag] = useState('none');
  const selectedTag = externalTag !== undefined ? externalTag : internalTag;
  const activeSort = externalSort || 'id_asc';
  const processingFiles = useRef(0);

  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  useEffect(() => { loadData(); }, [selectedTag]);

  const loadData = async () => {
    if (selectedTag === 'none') { setData([]); return; }
    setLoading(true);
    const result = selectedTag !== 'all' ? await fetchByTagFn(selectedTag) : await fetchFn();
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
        if (result.success) message.success(`Imported: ${json.title || file.name}`);
        else message.warning(`Skipped ${file.name}: ${result.message}`);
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
    } catch (err) { message.error("Failed to delete"); }
    finally { setLoading(false); }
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

  const renderMixedText = (text) => {
    if (!text || typeof text !== 'string') return text;
    if (!text.includes('$')) return <span>{text}</span>;
    const parts = text.split(/\$(.*?)\$/g);
    return parts.map((part, index) => (
      index % 2 === 1 ? <InlineMath key={index} math={part} /> : <span key={index}>{part}</span>
    ));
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
            <Text type="secondary" style={{fontSize:'0.8em'}}>
              {record.id}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      width: 140, // Increased width to fit the 3 buttons safely
      render: (_, record) => (
        <div style={{ display: 'flex', gap: 8 }}>
          <Button type="text" icon={<Eye size={16} />} onClick={() => { setPreviewData(record); setPreviewVisible(true); }} />
          {/* NEW DOWNLOAD BUTTON */}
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
      <div
        className={`flex flex-wrap items-center gap-2.5 mb-4 ${
          externalTag !== undefined ? 'justify-end' : 'justify-between'
        }`}
      >
        {externalTag === undefined && (
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <Filter size={16} color="#888" className="shrink-0" />
            <Select value={internalTag} onChange={setInternalTag} className="w-full sm:w-[200px]">
              <Option value="none">None</Option>
              <Option value="all">All</Option>
              {tagsData.map(tag => <Option key={tag.id} value={tag.id}>{tag.name}</Option>)}
            </Select>
          </div>
        )}
        <Button icon={<RefreshCw size={16}/>} onClick={loadData} loading={loading} disabled={selectedTag === 'none'}>
          Refresh
        </Button>
      </div>
      
      <div style={{ marginBottom: 20, padding: 16, border: '1px dashed #d9d9d9', borderRadius: 8, background: '#fafafa' }}>
        <Upload.Dragger accept=".json,.txt" multiple={true} showUploadList={false} beforeUpload={handleImport}>
          <p className="ant-upload-drag-icon"><UploadCloud size={32} color={uploadColor} /></p>
          <p className="ant-upload-text">{uploadText}</p>
          <p className="ant-upload-hint">Ignores if ID already exists.</p>
        </Upload.Dragger>
      </div>

      <AdminResponsiveTable columns={columns} dataSource={sortedData} rowKey="id" loading={loading} pagination={{ pageSize: 10, size: 'small' }} size="small" scroll={{ x: 'max-content' }} />

      <Modal
        title={`Preview: ${previewData?.title}`} open={previewVisible} onCancel={() => setPreviewVisible(false)}
        footer={null} width={800} styles={{ body: { maxHeight: '75vh', overflowY: 'auto', padding: '20px' } }}
      >
        {previewData && (() => {
          const rawQuestions = Array.isArray(previewData) ? previewData.flatMap(d => d.questions) : (previewData.questions || []);
          return rawQuestions.map((q, index) => {
            const correctAnswer = q.correctAnswer || q.answer;
            return (
              <div key={index} style={{ marginBottom: 40, padding: '20px', border: '1px solid #f0f0f0', borderRadius: 8 }}>
                <Title level={4} style={{ marginTop: 0 }}>{index + 1}. {renderMixedText(q.text || q.question)}</Title>
                {q.formula && (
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
                           <span>{renderMixedText(opt)}</span>
                           {isCorrect && <CheckCircle size={20} />}
                        </Flex>
                      </Button>
                    );
                  })}
                </Flex>
              </div>
            );
          });
        })()}
      </Modal>
    </div>
  );
};
export default ChemistryManager;