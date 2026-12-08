import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, token, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to={token ? '/my-appointments' : '/'} className="brand">
          <span className="brand-dot" />
          MediSlot
        </Link>

        <nav className="nav-links">
          {!token && (
            <Link to="/" className="nav-link">
              Login
            </Link>
          )}

          {token && role === 'patient' && (
            <>
              <Link to="/book" className="nav-link">
                Book Appointment
              </Link>
              <Link to="/my-appointments" className="nav-link">
                My Appointments
              </Link>
            </>
          )}

          {token && role === 'doctor' && (
            <>
              <Link to="/doctor" className="nav-link">
                Doctor Panel
              </Link>
              <Link to="/my-appointments" className="nav-link">
                My Appointments
              </Link>
            </>
          )}

          {token && role !== 'patient' && role !== 'doctor' && (
            <Link to="/my-appointments" className="nav-link">
              My Appointments
            </Link>
          )}
        </nav>

        {token && (
          <div className="nav-user">
            <span className="user-badge">
              {user?.name || 'User'} ({role})
            </span>
            <button type="button" className="btn btn-outline" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
