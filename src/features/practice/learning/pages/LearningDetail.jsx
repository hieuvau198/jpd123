import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import LearningSession from '@/features/practice/learning/components/LearningSession';
import { getLearningById } from '@/features/practice/learning/services/learningService';
import { getChemReactionById } from '@/features/practice/chemistry/reactions/services/chemReactionService';
import { resolveSubjectModule } from '@/features/practice/learning/subjects/registry';
import { useSmartBack } from '@/shared/hooks/useSmartBack';

const LearningDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const backGrade = searchParams.get('grade');
  const backSubject = searchParams.get('subject');
  const backTag = searchParams.get('tag');
  const initialMode = searchParams.get('mode');
  const requestedSource = searchParams.get('source');

  const [rawData, setRawData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fallbackPath = useMemo(() => {
    const qs = new URLSearchParams();
    if (backGrade) qs.set('grade', backGrade);
    if (backSubject) qs.set('subject', backSubject);
    if (backTag) qs.set('tag', backTag);
    const queryStr = qs.toString();
    return queryStr ? `/learning?${queryStr}` : '/learning';
  }, [backGrade, backSubject, backTag]);

  const handleBackToList = useSmartBack(fallbackPath);

  useEffect(() => {
    let active = true;
    const fetchLearning = async () => {
      setLoading(true);
      try {
        if (requestedSource === 'chem_reaction') {
          const rxRes = await getChemReactionById(id);
          if (active) {
            setRawData(rxRes ? { ...rxRes, _source: 'chem_reaction' } : null);
          }
          return;
        }

        const learningRes = await getLearningById(id);
        if (learningRes) {
          if (active) {
            setRawData({ ...learningRes, _source: 'quizzes' });
          }
          return;
        }

        // Fallback: allow opening merged chem_reaction lessons directly via /learning/:id
        const rxFallback = await getChemReactionById(id);
        if (active) {
          setRawData(rxFallback ? { ...rxFallback, _source: 'chem_reaction' } : null);
        }
      } catch (err) {
        console.error('Error fetching learning:', err);
        if (active) {
          setRawData(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    fetchLearning();
    return () => {
      active = false;
    };
  }, [id, requestedSource]);

  const { lessonData, subjectModule } = useMemo(() => {
    if (!rawData) return { lessonData: null, subjectModule: null };
    const mod = resolveSubjectModule(rawData);
    const adapted =
      typeof mod?.adaptLegacyRecord === 'function' ? mod.adaptLegacyRecord(rawData) : rawData;
    return { lessonData: adapted, subjectModule: mod };
  }, [rawData]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  if (!lessonData) {
    return (
      <div className="max-w-xl mx-auto my-20 px-4">
        <div className="bg-white/95 rounded-2xl shadow-lg p-6">
          <Result
            status="404"
            title="Không tìm thấy bài học"
            extra={
              <Button type="primary" onClick={handleBackToList}>
                Quay lại danh sách
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <LearningSession
      data={lessonData}
      subjectModule={subjectModule}
      initialMode={initialMode}
      onHome={handleBackToList}
    />
  );
};

export default LearningDetail;
