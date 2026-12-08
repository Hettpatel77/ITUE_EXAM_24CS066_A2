import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

export default function DoctorPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let ignore = false;

    async function loadDoctorTools() {
      setLoading(true);
      try {
        const [docRes, apptRes] = await Promise.all([
          apiRequest('/doctors'),
          apiRequest('/appointments', { token }),
        ]);
        if (!ignore) {
          setDoctors(docRes.doctors || []);
          setAppointments(apptRes.appointments || []);
        }
      } catch (err) {
        if (err.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        if (!ignore) {
          setFeedback(err.message || 'Could not load doctor tools.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadDoctorTools();
    return () => {
      ignore = true;
    };
  }, [token, logout, navigate]);

  const handleToggleAvailability = async (doctor) => {
    setFeedback('');
    try {
      const data = await apiRequest(`/doctors/${doctor._id}`, {
        method: 'PATCH',
        token,
        body: { isAvailable: !doctor.isAvailable },
      });
      setDoctors((prev) =>
        prev.map((d) => (d._id === doctor._id ? data.doctor : d))
      );
      setFeedback(`${doctor.name} availability updated.`);
    } catch (err) {
      setFeedback(err.message || 'Failed to update doctor availability.');
    }
  };

  const handleAdvanceStatus = async (appointment) => {
    const nextStatus = NEXT_STATUS[appointment.status];
    if (!nextStatus) return;

    setFeedback('');
    try {
      const data = await apiRequest(`/appointments/${appointment._id}/status`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus },
      });
      setAppointments((prev) =>
        prev.map((a) => (a._id === appointment._id ? data.appointment : a))
      );
      setFeedback(
        `${appointment.appointmentNo} moved to "${data.appointment.status}".`
      );
    } catch (err) {
      setFeedback(err.message || 'Failed to update appointment status.');
    }
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <h1>Doctor Panel</h1>
        <p>
          Manage patient visit status transitions (booked → checked-in →
          in-consultation → completed) and doctor availability.
        </p>
      </div>

      {feedback && <div className="alert alert-info">{feedback}</div>}

      {loading ? (
        <div className="card loading-text">Loading clinic queue...</div>
      ) : (
        <div className="doctor-panel-grid">
          <div className="card">
            <h2>Doctor Availability</h2>
            <div className="list-stack">
              {doctors.map((doc) => (
                <div key={doc._id} className="panel-row">
                  <div>
                    <strong>{doc.name}</strong>
                    <div className="muted">
                      {doc.specialization} · ₹{doc.consultationFee}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`btn ${doc.isAvailable ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => handleToggleAvailability(doc)}
                  >
                    {doc.isAvailable ? 'Available' : 'Unavailable'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>Patient Status Updates</h2>
            {appointments.length === 0 ? (
              <p className="muted">
                No appointments scheduled yet. Status transition controls appear
                here as patients book slots.
              </p>
            ) : (
              <div className="list-stack">
                {appointments.map((appt) => {
                  const nextStatus = NEXT_STATUS[appt.status];
                  return (
                    <div key={appt._id} className="panel-row">
                      <div>
                        <strong>{appt.appointmentNo}</strong> —{' '}
                        {appt.patientId?.name || 'Patient'}
                        <div className="muted">
                          {appt.doctorId?.name} · {appt.timeSlot} · Status:{' '}
                          <strong>{appt.status}</strong>
                        </div>
                      </div>
                      {nextStatus ? (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => handleAdvanceStatus(appt)}
                        >
                          Move to {nextStatus}
                        </button>
                      ) : (
                        <span className="muted">No further transitions</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
