import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Spin, Result, Button } from 'antd';
import WordSession from '@/features/practice/flashcards/components/WordSession';
import { flattenWordStudyingToQuestions } from '@/features/practice/flashcards/components/studying/wordStudyingUtils';
import { getFlashcardById } from '@/features/practice/flashcards/services/flashcardService';
import { useSmartBack } from '@/shared/hooks/useSmartBack';

const WordDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  
  // Explicitly fallback to null if not found
  const grade = searchParams.get('grade') || null;
  const tag = searchParams.get('tag') || null;

  const fallbackPath = useMemo(() => {
    const qs = new URLSearchParams();
    if (grade) qs.set('grade', grade);
    if (tag) qs.set('tag', tag);
    const queryStr = qs.toString();
    return queryStr ? `/flashcards?${queryStr}` : '/flashcards';
  }, [grade, tag]);

  const handleBackToList = useSmartBack(fallbackPath);
  
  // Extract the "numbers" parameter if it exists safely
  const numbersParam = searchParams.get('numbers');
  const initialNumbers = numbersParam && !isNaN(parseInt(numbersParam, 10)) 
    ? parseInt(numbersParam, 10) 
    : null;

  const rawModeParam = String(searchParams.get('mode') || '').trim().toLowerCase();
  const initialMode =
    rawModeParam === 'study' || rawModeParam === 'studying'
      ? 'studying'
      : rawModeParam === 'test'
        ? 'test'
        : rawModeParam === 'view' || rawModeParam === 'flashcard'
          ? 'view'
          : null;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        setLoading(true);
        const res = await getFlashcardById(id);
        
        // --- DATA NORMALIZATION FOR TYPE 'flashcard-b' ---
        if (res && res.type === 'flashcard-b' && res.words) {
          // Map the 'words' array into the standard 'questions' format 
          // so WordSession doesn't break.
          res.questions = res.words.map((item, index) => ({
            id: index + 1,
            question: item.word,
            speak: item.word,
            // Combine definitions into a single readable answer string
            answer: item.defs ? item.defs.map(d => d.m).join(', ') : '',
            // Spread the original item so components can access phrases/sentences if needed
            ...item 
          }));
        } else if (res && res.type === 'word-studying-mode' && res.words) {
          // Flatten grouped words into standard 'questions' so Flashcard & MC also work
          res.questions = flattenWordStudyingToQuestions(res);
        }

        setData(res);
      } catch (error) {
        console.error("Error fetching flashcard:", error);
        setData(null);
      } finally {
        setLoading(false);
      }
    };
    if (id) {
        fetch();
    }
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }
  
  if (!data) return (
    <div className="max-w-xl mx-auto my-20 px-4">
      <div className="bg-white/95 rounded-2xl shadow-lg p-6">
        <Result
          status="404"
          title="Flashcard Not Found"
          subTitle="Sorry, the set you visited does not exist."
          extra={<Button type="primary" onClick={handleBackToList}>Back to List</Button>}
        />
      </div>
    </div>
  );

  return (
    <WordSession 
      data={data} 
      onHome={handleBackToList}
      initialNumbers={initialNumbers}
      initialMode={initialMode}
    />
  );
};

export default WordDetail;