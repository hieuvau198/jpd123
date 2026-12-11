import React, { useState, useEffect } from 'react';
import { Card, Button, Typography, Flex } from 'antd';
import { Layers, ClipboardCheck, ArrowLeft, BookOpenCheck } from 'lucide-react'; 
import FlashcardSession from './FlashcardSession';
import WordStudyingSession from './WordStudyingSession';
import WordTestSession from './WordTestSession';
import { isWordStudyingModeData } from './studying/wordStudyingUtils';
import { requestFullscreenSafe } from './studying/useStudyingExitGuard';

const { Title } = Typography;

const shuffleArray = (array) => {
  const newArr = [...array];
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
  }
  return newArr;
};

// Accept initialNumbers as a prop
const WordSession = ({ data, onHome, initialNumbers }) => {
  const [mode, setMode] = useState(null); 
  const [sessionData, setSessionData] = useState(null);

  useEffect(() => {
    if (data && data.questions) {
      if (initialNumbers && !isNaN(initialNumbers) && initialNumbers > 0) {
        // Automatically choose random words if initialNumbers is valid
        const limit = Math.min(initialNumbers, data.questions.length);
        const shuffled = shuffleArray([...data.questions]);
        const selectedQuestions = shuffled.slice(0, limit);
        setSessionData({ ...data, questions: selectedQuestions });
      } else {
        // Use all words directly
        setSessionData(data); 
      }
    } else if (isWordStudyingModeData(data)) {
      setSessionData(data);
    } else if (data) {
      setSessionData(data);
    }
  }, [data, initialNumbers]);

  if (!data) return null;
  if (!sessionData) return null;

  const canUseStudyingMode = isWordStudyingModeData(data);

  const handleEnterGuardedMode = (targetMode) => {
    requestFullscreenSafe();
    setMode(targetMode);
  };

  if (mode === 'studying') return <WordStudyingSession data={data} onHome={onHome} onBack={() => setMode(null)} />;
  if (mode === 'view') return <FlashcardSession data={sessionData} onHome={onHome} onBack={() => setMode(null)} />;
  if (mode === 'test') return <WordTestSession data={data} onHome={onHome} onBack={() => setMode(null)} />;

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', padding: 20, marginTop: 12 }}>
              
      <Flex justify="flex-start" style={{ marginBottom: 4, marginTop: 16 }}>
        <Button icon={<ArrowLeft size={20} />} onClick={onHome} />
      </Flex>
      
      <Flex vertical align="center" justify="center" style={{ minHeight: '60vh' }}>
        <Title level={2} style={{ marginBottom: 40, color: '#ffffff', textAlign: 'center' }}>{sessionData.title}</Title>
        
        <Flex wrap="wrap" gap="large" justify="center">
          {canUseStudyingMode && (
            <Card hoverable onClick={() => handleEnterGuardedMode('studying')} style={{ width: 240, textAlign: 'center' }}>
              <BookOpenCheck size={48} style={{ marginBottom: 16, color: '#4f46e5' }} />
              <Title level={4} style={{ marginBottom: 0 }}>Học Từ</Title>
            </Card>
          )}

          <Card hoverable onClick={() => setMode('view')} style={{ width: 240, textAlign: 'center' }}>
            <Layers size={48} style={{ marginBottom: 16, color: '#1890ff' }} />
            <Title level={4} style={{ marginBottom: 0 }}>Flashcard</Title>
          </Card>

          {canUseStudyingMode && (
            <Card hoverable onClick={() => handleEnterGuardedMode('test')} style={{ width: 240, textAlign: 'center' }}>
              <ClipboardCheck size={48} style={{ marginBottom: 16, color: '#13c2c2' }} />
              <Title level={4} style={{ marginBottom: 0 }}>Kiểm tra</Title>
            </Card>
          )}
        </Flex>
      </Flex>
    </div>
  );
};

export default WordSession;