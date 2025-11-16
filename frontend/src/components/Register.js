import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api';

const Register = ({ onLogin }) => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const validateForm = () => {
    const newErrors = {};

    if (!formData.email) {
      newErrors.email = 'Email обязателен';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Некорректный email';
    }

    if (!formData.password) {
      newErrors.password = 'Пароль обязателен';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Пароль должен быть не менее 6 символов';
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Пароли не совпадают';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (event) => {
    setFormData({
      ...formData,
      [event.target.name]: event.target.value,
    });
    // Очищаем ошибку при изменении поля
    if (errors[event.target.name]) {
      setErrors({
        ...errors,
        [event.target.name]: ''
      });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      // Регистрация
      await api.post('/register', {
        email: formData.email,
        password: formData.password,
        role: 'user'
      });

      // Автоматический вход после регистрации
      const loginResponse = await api.post('/login', {
        email: formData.email,
        password: formData.password
      });

      localStorage.setItem('token', loginResponse.data.access_token);
      
      const userResponse = await api.get('/users/me', {
        headers: { Authorization: `Bearer ${loginResponse.data.access_token}` }
      });
      
      onLogin(userResponse.data);
      navigate('/parking');
    } catch (err) {
      if (err.response?.status === 400) {
        setErrors({ general: 'Пользователь с таким email уже существует' });
      } else {
        setErrors({ general: 'Ошибка при регистрации' });
      }
      console.error('Registration error:', err);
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
            <h2 className="h4 mt-3">Создайте аккаунт</h2>
          </div>

          {/* Форма регистрации */}
          <form onSubmit={handleSubmit}>
            {errors.general && (
              <div className="alert alert-danger" role="alert">
                {errors.general}
              </div>
            )}

            <div className="mb-3">
              <input
                type="email"
                className={`form-control form-control-lg ${errors.email ? 'is-invalid' : ''}`}
                placeholder="email@domain.com"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
              {errors.email && <div className="invalid-feedback">{errors.email}</div>}
            </div>

            <div className="mb-3">
              <input
                type="password"
                className={`form-control form-control-lg ${errors.password ? 'is-invalid' : ''}`}
                placeholder="Придумайте пароль"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                required
              />
              {errors.password && <div className="invalid-feedback">{errors.password}</div>}
            </div>

            <div className="mb-4">
              <input
                type="password"
                className={`form-control form-control-lg ${errors.confirmPassword ? 'is-invalid' : ''}`}
                placeholder="Подтверждение пароля"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                required
              />
              {errors.confirmPassword && <div className="invalid-feedback">{errors.confirmPassword}</div>}
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg w-100 mb-3"
              disabled={loading}
            >
              {loading ? 'Регистрация...' : 'Продолжить'}
            </button>
          </form>

          {/* Разделитель */}
          <div className="text-center mb-3">
            <span className="text-muted">или</span>
          </div>

          {/* Кнопка Google */}
          <button className="btn btn-outline-secondary btn-lg w-100 mb-4">
            Войти через Google
          </button>

          {/* Условия и ссылка на вход */}
          <div className="text-center small text-muted mb-3">
            Нажав продолжить, вы соглашаетесь с нашими условиями предоставления услуг и Политикой конфиденциальности
          </div>

          <div className="text-center">
            <span className="text-muted">Уже авторизованы? </span>
            <Link to="/login" className="text-decoration-none">
              Войти
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;