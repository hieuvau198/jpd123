import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import { getChemistryById } from '@/features/practice/chemistry/quiz/services/chemistryService';
import ChemQuizSession from '@/features/practice/chemistry/quiz/components/ChemQuizSession';
import { useSmartBack } from '@/shared/hooks/useSmartBack';

const ChemQuizDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  
  const tag = searchParams.get('tag') || null;
  const numbersParam = searchParams.get('numbers');
  const initialNumbers = numbersParam ? parseInt(numbersParam, 10) : null;
  const handleBack = useSmartBack(tag ? `/chem-quiz?tag=${tag}` : '/chem-quiz');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const res = await getChemistryById(id);
      setData(res);
      setLoading(false);
    };
    fetch();
  }, [id]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />;

  if (!data) return (
    <Result
      status="404"
      title="Chemistry Quiz Not Found"
      extra={<Button type="primary" onClick={handleBack}>Quay lại</Button>}
    />
  );

  return (
    <ChemQuizSession 
      data={data} 
      onHome={handleBack} 
      initialNumbers={initialNumbers} 
      practiceId={id} // Add this prop
    />
  );
};

export default ChemQuizDetail;