import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api';

const Login = ({ onLogin }) => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleInputChange = (event) => {
    setFormData({
      ...formData,
      [event.target.name]: event.target.value,
    });
    setError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await api.post('/login', formData);
      localStorage.setItem('token', response.data.access_token);
      
      // Получаем информацию о пользователе
      const userResponse = await api.get('/users/me', {
        headers: { Authorization: `Bearer ${response.data.access_token}` }
      });
      
      onLogin(userResponse.data);
      navigate('/parking');
    } catch (err) {
      setError('Неверный email или пароль');
      console.error('Login error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light">
      <div className="card shadow-sm" style={{ width: '400px' }}>
        <div className="card-body p-5">
          {/* Заголовок */}
          <div className="text-center mb-4">
            <h1 className="h3 text-primary">EasyPark</h1>
            <h2 className="h4 mt-3">Вход</h2>
          </div>

          {/* Форма входа */}
          <form onSubmit={handleSubmit}>
            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}

            <div className="mb-3">
              <input
                type="email"
                className="form-control form-control-lg"
                placeholder="email@domain.com"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="mb-4">
              <input
                type="password"
                className="form-control form-control-lg"
                placeholder="Пароль"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg w-100 mb-3"
              disabled={loading}
            >
              {loading ? 'Вход...' : 'Войти'}
            </button>
          </form>

          {/* Разделитель */}
          <div className="text-center mb-3">
            <span className="text-muted">ИЛИ</span>
          </div>

          {/* Кнопка Google */}
          <button className="btn btn-outline-secondary btn-lg w-100 mb-4">
            Войти через Google
          </button>

          {/* Ссылка на регистрацию */}
          <div className="text-center">
            <span className="text-muted">Нет аккаунта? </span>
            <Link to="/register" className="text-decoration-none">
              Зарегистрироваться
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;