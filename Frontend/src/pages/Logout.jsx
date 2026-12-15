
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API_URL, { apiFetch } from '../utils/api';

export default function Logout() {
  const [showPopup, setShowPopup] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      // Call backend logout API before removing the token
      const response = await apiFetch(`${API_URL}/auth/logout`, {
        method: 'POST',
      });

      const result = await response.json();

      if (!response.ok) {
        console.error('Logout tracking failed:', result.message);
      }
    } catch (error) {
      console.error('Logout API error:', error);
    } finally {
      // Always clear local authentication data
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');

      navigate('/login', { replace: true });
    }
  };

  const handleCancel = () => {
    setShowPopup(false);
    navigate(-1);
  };

  return (
    <>
      {showPopup && (
        <div
          className="logout-overlay"
          role="presentation"
        >
          <div
            className="logout-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-title"
          >
            <div className="logout-icon">
              <i className="bi bi-box-arrow-right"></i>
            </div>

            <h5 id="logout-title">Confirm Logout</h5>

            <p>Are you sure you want to log out of your account?</p>

            <div className="logout-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCancel}
                disabled={loggingOut}
              >
                Cancel
              </button>

              <button
                type="button"
                className="btn btn-danger"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? 'Logging out...' : 'Yes, Logout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
