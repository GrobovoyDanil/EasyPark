import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

const Parking = ({ user, onLogout }) => {
  const [spots, setSpots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    number: '',
    status: 'free',
    row: '',
  });
  const navigate = useNavigate();

  // Функция для получения токена
  const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchSpots = async () => {
    try {
      setError(null);
      const response = await api.get('/parking-spots/');
      setSpots(response.data);
    } catch (err) {
      setError('Не удалось загрузить данные парковки');
      console.error('Error fetching spots:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSpots();
  }, []);

  const handleInputChange = (event) => {
    setFormData({
      ...formData,
      [event.target.name]: event.target.value,
    });
  };

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    try {
      setError(null);
      await api.post('/parking-spots/', formData, {
        headers: getAuthHeaders(),
      });
      fetchSpots();
      setFormData({
        number: '',
        status: 'free',
        row: '',
      });
    } catch (err) {
      setError('Не удалось добавить место');
      console.error('Error adding spot:', err);
    }
  };

  const handleStatusChange = async (spotId, newStatus) => {
    try {
      setError(null);

      // ВАЖНО: Используем PATCH, а не PUT! И отправляем ТОЛЬКО status
      await api.patch(
        `/parking-spots/${spotId}`,
        {
          status: newStatus === 'free' ? 'free' : 'occupied',
        },
        {
          headers: getAuthHeaders(), // <--- Добавлена эта строка
        },
      );

      // Обновляем локально — мгновенно!
      setSpots((prevSpots) =>
        prevSpots.map((spot) =>
          spot.id === spotId
            ? {
                ...spot,
                status: newStatus,
                occupied_by: newStatus === 'occupied' ? user.email : null,
              }
            : spot,
        ),
      );
    } catch (err) {
      setError('Ошибка при изменении статуса');
      console.error(err);
      if (err.response && err.response.data && err.response.data.detail) {
        setError(err.response.data.detail);
      } else {
        setError('Ошибка при изменении статуса');
      }
      fetchSpots();
    }
  };

  const handleLogout = () => {
    onLogout();
    navigate('/login');
  };

  const groupSpotsByRow = (spots) => {
    const grouped = {};
    spots.forEach((spot) => {
      if (!grouped[spot.row]) {
        grouped[spot.row] = [];
      }
      grouped[spot.row].push(spot);
    });
    return grouped;
  };

  if (loading) {
    return (
      <div className="container mt-4">
        <div className="alert alert-info">Загрузка данных парковки...</div>
      </div>
    );
  }

  const groupedSpots = groupSpotsByRow(spots);
  const freeSpots = spots.filter((spot) => spot.status === 'free').length;
  const totalSpots = spots.length;

  return (
    <div>
      {/* Header с кнопкой выхода */}
      <nav className="navbar navbar-dark bg-primary">
        <div className="container-fluid">
          <span className="navbar-brand">EasyPark</span>
          <div className="d-flex align-items-center">
            <span className="text-light me-3">{user?.email}</span>
            <button
              className="btn btn-outline-light btn-sm"
              onClick={handleLogout}
            >
              Выйти
            </button>
          </div>
        </div>
      </nav>

      {/* Остальной код парковки без изменений */}
      <div className="container mt-4">
        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        {/* Статистика */}
        <div className="row mb-4">
          <div className="col-md-4">
            <div className="card text-center">
              <div className="card-body">
                <h5 className="card-title">{totalSpots}</h5>
                <p className="card-text">Всего мест</p>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card text-center bg-success text-white">
              <div className="card-body">
                <h5 className="card-title">{freeSpots}</h5>
                <p className="card-text">Свободно</p>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card text-center bg-danger text-white">
              <div className="card-body">
                <h5 className="card-title">{totalSpots - freeSpots}</h5>
                <p className="card-text">Занято</p>
              </div>
            </div>
          </div>
        </div>

        {/* Форма для добавления новых мест (только для админа) */}
        {user?.role === 'admin' && (
          <div className="card mb-4">
            <div className="card-header">
              <h5>Добавить парковочное место (Админ)</h5>
            </div>
            <div className="card-body">
              <form onSubmit={handleFormSubmit}>
                <div className="row">
                  <div className="col-md-3 mb-3">
                    <label htmlFor="number" className="form-label">
                      Номер
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="number"
                      name="number"
                      onChange={handleInputChange}
                      value={formData.number}
                      required
                    />
                  </div>
                  <div className="col-md-3 mb-3">
                    <label htmlFor="row" className="form-label">
                      Ряд
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      id="row"
                      name="row"
                      onChange={handleInputChange}
                      value={formData.row}
                      required
                    />
                  </div>
                  <div className="col-md-3 mb-3">
                    <label htmlFor="status" className="form-label">
                      Статус
                    </label>
                    <select
                      className="form-select"
                      id="status"
                      name="status"
                      onChange={handleInputChange}
                      value={formData.status}
                    >
                      <option value="free">Свободно</option>
                      <option value="occupied">Занято</option>
                    </select>
                  </div>
                  <div className="col-md-3 mb-3 d-flex align-items-end">
                    <button type="submit" className="btn btn-primary w-100">
                      Добавить
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Парковочные места */}
        {Object.entries(groupedSpots).map(([row, rowSpots]) => (
          <div key={row} className="card mb-3">
            <div className="card-header">
              <h5>Ряд {row}</h5>
            </div>
            <div className="card-body">
              <div className="row">
                {rowSpots.map((spot) => (
                  <div key={spot.id} className="col-md-3 mb-3">
                    <div
                      key={spot.id}
                      className={`card text-white shadow-sm transition-all ${
                        spot.status === 'free' ? 'bg-success' : 'bg-danger'
                      }`}
                      style={{
                        cursor:
                          spot.status === 'free' ||
                          user?.role === 'admin' ||
                          spot.occupied_by === user?.email
                            ? 'pointer'
                            : 'not-allowed',
                        opacity:
                          spot.status === 'occupied' &&
                          spot.occupied_by !== user?.email &&
                          user?.role !== 'admin'
                            ? 0.6
                            : 1,
                        transform: 'scale(1)',
                        transition: 'all 0.2s ease',
                      }}
                      onClick={() => {
                        if (spot.status === 'free') {
                          // Любой может занять свободное
                          handleStatusChange(spot.id, 'occupied');
                        } else if (
                          user.role === 'admin' ||
                          spot.occupied_by === user.email
                        ) {
                          // Только админ или владелец может освободить
                          handleStatusChange(spot.id, 'free');
                        }
                      }}
                      title={
                        spot.status === 'free'
                          ? 'Клик — занять место'
                          : spot.occupied_by === user?.email
                          ? 'Ваше место — клик чтобы освободить'
                          : user?.role === 'admin'
                          ? 'Админ: клик чтобы освободить'
                          : 'Занято другим пользователем'
                      }
                    >
                      <div className="card-body text-center py-4">
                        <h5 className="card-title mb-2">{spot.number}</h5>
                        <p className="card-text mb-1">
                          {spot.status === 'free' ? 'Свободно' : 'Занято'}
                        </p>
                        {spot.status === 'occupied' && spot.occupied_by && (
                          <small className="d-block opacity-75">
                            {spot.occupied_by === user?.email
                              ? 'Вы'
                              : spot.occupied_by.split('@')[0]}
                          </small>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Parking;
