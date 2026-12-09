import React from 'react';
import { Button, Tag as AntTag, Typography, Modal, Alert, Flex } from 'antd';
import { CheckCircle, Brain } from 'lucide-react';
import 'katex/dist/katex.min.css';
import { BlockMath, InlineMath } from 'react-katex';

const { Text, Title } = Typography;

const renderMixedText = (text) => {
  if (!text || typeof text !== 'string') return text;
  if (!text.includes('$')) return <span>{text}</span>;

  const parts = text.split(/\$(.*?)\$/g);
  return parts.map((part, index) =>
    index % 2 === 1 ? <InlineMath key={index} math={part} /> : <span key={index}>{part}</span>
  );
};

const DataPreviewModal = ({ open, onClose, previewData, type }) => (
  <Modal
    title={`Preview: ${previewData?.title || ''}`}
    open={open}
    onCancel={onClose}
    footer={null}
    width={800}
    styles={{ body: { maxHeight: '75vh', overflowY: 'auto', padding: '20px', background: '#fff' } }}
  >
    {previewData && type === 'document' && (
      <div>
        <div style={{ marginBottom: 20 }}>
          {previewData.subject && (
            <AntTag color="blue" style={{ fontSize: '1.1em', padding: '4px 10px' }}>
              {previewData.subject}
            </AntTag>
          )}
        </div>
        {previewData.content &&
          previewData.content.map((part, index) => (
            <div
              key={index}
              style={{
                marginBottom: 20,
                padding: '20px',
                border: '1px solid #f0f0f0',
                borderRadius: 8,
                background: '#fafafa',
              }}
            >
              <Title level={5} style={{ marginTop: 0, color: '#1890ff' }}>
                {part.name}
              </Title>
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

    {previewData &&
      (type === 'quiz' || type === 'chemistry') &&
      (() => {
        const rawQuestions = Array.isArray(previewData)
          ? previewData.flatMap((d) => d.questions)
          : previewData.questions || [];
        if (!rawQuestions || rawQuestions.length === 0) {
          return <p>No questions found in this source.</p>;
        }

        return rawQuestions.map((q, index) => {
          const correctAnswer = q.correctAnswer || q.answer;
          return (
            <div
              key={index}
              style={{
                marginBottom: 40,
                padding: '20px',
                border: '1px solid #f0f0f0',
                borderRadius: 8,
              }}
            >
              <Title level={4} style={{ marginTop: 0 }}>
                {index + 1}.{' '}
                {type === 'chemistry'
                  ? renderMixedText(q.text || q.question)
                  : q.text || q.question}
              </Title>

              {type === 'chemistry' && q.formula && (
                <div
                  style={{
                    margin: '20px 0',
                    padding: '15px',
                    background: '#e6f7ff',
                    borderLeft: '4px solid #1890ff',
                    borderRadius: '4px',
                    textAlign: 'center',
                    fontSize: '1.2rem',
                  }}
                >
                  <BlockMath math={q.formula} />
                </div>
              )}

              <Flex vertical gap="middle" style={{ marginTop: 20 }}>
                {q.options?.map((opt, idx) => {
                  const isCorrect = String(opt).trim() === String(correctAnswer).trim();
                  const customStyle = isCorrect
                    ? { backgroundColor: 'black', color: 'white', borderColor: 'black' }
                    : {};

                  return (
                    <Button
                      key={idx}
                      size="large"
                      block
                      style={{
                        height: 'auto',
                        padding: '20px',
                        textAlign: 'left',
                        justifyContent: 'flex-start',
                        fontSize: '1.1rem',
                        ...customStyle,
                      }}
                    >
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
                  description={
                    type === 'chemistry' ? renderMixedText(q.explanation) : q.explanation
                  }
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
);

export default DataPreviewModal;
