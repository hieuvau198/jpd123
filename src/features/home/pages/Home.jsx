// src/pages/Home.jsx
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, Typography, Row, Col } from 'antd';
import {
  BookOpen,
  FileQuestion,
  Wrench,
  Mic,
  Swords,
  FlaskConical,
  Beaker,
  Puzzle,
  FileText,
  BookMarked,
  ClipboardCheck,
  Map,
} from 'lucide-react';
import HallOfFame from '@/features/home/components/HallOfFame';
import RecentPracticeRecords from '@/features/home/components/RecentPracticeRecords';
import StudentRoadmapCard from '@/features/home/components/StudentRoadmapCard';

const { Title } = Typography;

const Home = () => {
  const navigate = useNavigate();
  const [loggedInUser, setLoggedInUser] = useState(null);

  useEffect(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem('userSession'));
      if (storedUser) {
        setLoggedInUser(storedUser);
      }
    } catch (e) {
      console.error('Failed to read user from localStorage', e);
    }
  }, []);

  return (
    <div
      style={{
        maxWidth: 1200,
        margin: '0 auto',
        padding: '64px 16px 24px',
        position: 'relative',
      }}
    >
      <StudentRoadmapCard user={loggedInUser} />

      <Row gutter={[32, 32]}>
        {/* CỘT TRÁI (desktop) / DƯỚI (mobile): Hall of Fame & Hoạt động gần đây */}
        <Col xs={{ span: 24, order: 2 }} lg={{ span: 8, order: 1 }}>
          <HallOfFame />

          <div style={{ marginTop: 24 }}>
            <RecentPracticeRecords />
          </div>
        </Col>

        {/* CỘT PHẢI (desktop) / TRÊN (mobile): Danh sách tính năng */}
        <Col xs={{ span: 24, order: 1 }} lg={{ span: 16, order: 2 }}>
          <Row gutter={[20, 20]}>
            <Col xs={24} sm={12} md={8}>
              <Link to="/roadmaps" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: '2px solid #4f46e5',
                    boxShadow: '0 4px 14px rgba(79,70,229,0.18)',
                  }}
                >
                  <Map size={48} color="#4f46e5" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#4f46e5', margin: 0 }}>
                    Lộ trình
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/flashcards" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  }}
                >
                  <BookOpen size={48} color="#1890ff" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#1890ff', margin: 0 }}>
                    Từ vựng
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/practice" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  }}
                >
                  <FileQuestion size={48} color="#52c41a" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#52c41a', margin: 0 }}>
                    Bài tập
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/exams" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: '2px solid #faad14',
                    boxShadow: '0 4px 12px rgba(250,173,20,0.15)',
                  }}
                >
                  <ClipboardCheck size={48} color="#d97706" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#d97706', margin: 0 }}>
                    Thi
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/reading" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  }}
                >
                  <BookMarked size={48} color="#fa8c16" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#fa8c16', margin: 0 }}>
                    Reading
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/repairs" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  }}
                >
                  <Wrench size={48} color="#722ed1" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#722ed1', margin: 0 }}>
                    Repair
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/phonetic" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  }}
                >
                  <Mic size={48} color="#2febe2" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#2febe2', margin: 0 }}>
                    Phonetic
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/speaks" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  }}
                >
                  <Mic size={48} color="#eb2f96" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#eb2f96', margin: 0 }}>
                    Speak
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/challenge" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: '2px solid #ff4d4f',
                    boxShadow: '0 4px 12px rgba(255,77,79,0.15)',
                  }}
                >
                  <Swords size={48} color="#ff4d4f" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#ff4d4f', margin: 0 }}>
                    Challenge
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/chem-quiz" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  }}
                >
                  <FlaskConical size={48} color="#13c2c2" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#13c2c2', margin: 0 }}>
                    Chem Quiz
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/chem-reaction" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  }}
                >
                  <Beaker size={48} color="#fa8c16" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#fa8c16', margin: 0 }}>
                    Reactions
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/documents" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  }}
                >
                  <FileText size={48} color="#1cebfa" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#1cebfa', margin: 0 }}>
                    Documents
                  </Title>
                </Card>
              </Link>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Link to="/other-quizzes" style={{ textDecoration: 'none' }}>
                <Card
                  hoverable
                  style={{
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 16,
                    border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                  }}
                >
                  <Puzzle size={48} color="#fa541c" style={{ marginBottom: 16 }} />
                  <Title level={3} style={{ color: '#fa541c', margin: 0 }}>
                    Other
                  </Title>
                </Card>
              </Link>
            </Col>
          </Row>
        </Col>
      </Row>
    </div>
  );
};

export default Home;