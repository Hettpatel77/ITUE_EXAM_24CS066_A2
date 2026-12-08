# MediSlot Clinic Appointment Booking System

**Course:** ITUE301 — Advanced Web Development Frameworks (Set B)  
**Stack:** React (Vite) + Express.js + MongoDB (Mongoose) · `jsonwebtoken`, `bcrypt`, `node-cache`, Node.js `events`

---

## Project Structure

```text
├── backend/
│   ├── config/          # MongoDB connection (db.js) & shared node-cache (cache.js)
│   ├── controllers/     # Auth, Doctor, and Appointment route handlers
│   ├── events/          # Custom EventEmitter subclass (appointmentEvents.js)
│   ├── listeners/       # Async SMS reminder listener (reminderListener.js)
│   ├── middleware/      # requestLogger, authGuard, authorize, validateAppointment, errorHandler
│   ├── models/          # Mongoose schemas: User, Doctor, Appointment
│   ├── routes/          # Express v1 routers (/api/v1/auth, /doctors, /appointments)
│   ├── .env.example     # Sample backend environment variables
│   ├── package.json
│   ├── seed.js          # Seeds doctors + sample doctor & patient accounts
│   └── server.js        # Express entry point
├── frontend/
│   ├── src/
│   │   ├── components/  # AppointmentCard, NavBar, ProtectedRoute
│   │   ├── context/     # AuthContext (user, token, role, login, logout)
│   │   ├── pages/       # LoginPage, BookAppointmentPage, MyAppointmentsPage, DoctorPanel
│   │   ├── services/    # Fetch API client (api.js)
│   │   ├── App.jsx      # Router + React.lazy/Suspense for DoctorPanel
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example     # Sample frontend environment variables
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
└── README.md
```

---

## MongoDB Setup Steps

1. Start MongoDB locally on port `27017` (or use a MongoDB Atlas connection string).
2. Create `backend/.env` from `backend/.env.example`:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/medislot
   JWT_SECRET=your_super_secret_jwt_key_change_in_production
   ```
3. Seed initial doctors (4 doctors, including 1 with `isAvailable: false`) and demo accounts:
   ```bash
   cd backend
   npm install
   npm run seed
   ```
   **Seeded Accounts:**
   - **Doctor (`role: 'doctor'`):** `doctor@medislot.com` / `Doctor@123`
   - **Patient (`role: 'patient'`):** `patient@medislot.com` / `Patient@123`

---

## Run Instructions

### Backend
```bash
cd backend
npm install
npm start        # or: node server.js
```
The API listens on `http://localhost:5000` with base path `/api/v1`.

### Frontend
1. Create `frontend/.env` from `frontend/.env.example`:
   ```env
   VITE_API_URL=http://localhost:5000/api/v1
   ```
2. Install dependencies and start the Vite dev server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

---

## REST API Endpoints (`/api/v1`)

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | Register a new patient (`role` forced to `patient`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and issue 1h JWT (`{ id, role }`) |
| `GET` | `/api/v1/doctors` | Public | List all doctors with fees (60s `node-cache`, `X-Cache: MISS/HIT`) |
| `PATCH` | `/api/v1/doctors/:id` | Doctor | Toggle `isAvailable` and invalidate `doctors:all` cache |
| `POST` | `/api/v1/appointments` | Patient | Book appointment (server fee calculation, clash check, async reminder event) |
| `GET` | `/api/v1/appointments/my` | Patient | List logged-in patient's appointments (newest first, populated doctor) |
| `GET` | `/api/v1/appointments` | Doctor | List clinic appointments for the Doctor Panel |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Owner | Cancel own `booked` appointment (`403` if non-owner) |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor | Advance status forward: `booked -> checked-in -> in-consultation -> completed` |

---

## Richardson Maturity Model (Task 3)

This API reaches **Level 2** of the Richardson Maturity Model. Endpoints are structured around distinct domain resources (`/api/v1/doctors`, `/api/v1/appointments`), use semantically accurate HTTP verbs (`GET`, `POST`, `PATCH`), and return standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`), without embedding HATEOAS hypermedia control links required for Level 3.

---

## Lazy Loading Bundle Measurement (Task 2)

Measured using `npm run build` (`vite build`) in `/frontend` before and after splitting `DoctorPanel` with `React.lazy` + `Suspense`:

| Build Configuration | Main JS Bundle File | Main JS Size (Raw) | Main JS Size (Gzip) | Separate `DoctorPanel` Chunk |
| --- | --- | --- | --- | --- |
| **Before** `React.lazy` (static import) | `dist/assets/index-BDOUJuMP.js` | `181.74 kB` | `58.49 kB` | None (bundled in main JS) |
| **After** `React.lazy` + `Suspense` | `dist/assets/index-jABi-Oq8.js` | `180.16 kB` | `58.42 kB` | `dist/assets/DoctorPanel-a8MwwOMs.js` (`3.07 kB` / `1.25 kB` gzip) |

---

## Cache Response-Time Evidence (Task 5b)

Measured for `GET /api/v1/doctors` across 3 `MISS` requests (after cache invalidation via `PATCH /api/v1/doctors/:id`) and 3 `HIT` requests (`node-cache`, TTL 60s):

| Request # | `X-Cache: MISS` (ms) | `X-Cache: HIT` (ms) |
| --- | --- | --- |
| Run 1 | 41.04 ms | 1.78 ms |
| Run 2 | 2.15 ms | 0.84 ms |
| Run 3 | 1.93 ms | 0.71 ms |
| **Average** | **15.04 ms** | **1.11 ms** |

**Interpretation:** Serving the doctor listing from in-memory `node-cache` bypasses MongoDB query execution, network round-trip, and document serialization, reducing the average response time by more than 13x (`15.04 ms` to `1.11 ms`).

---

## Scaling Analysis (Task 5d)

Running 3 backend instances behind a load balancer breaks in-process state in three ways: (1) each instance's `node-cache` becomes inconsistent when `PATCH /doctors/:id` invalidates only one instance's memory—replace it with a shared **Redis** cache; (2) the in-process `EventEmitter` executes reminders only in the instance that handled `POST /appointments` and loses pending jobs on crash—replace it with a durable external message queue such as **BullMQ (Redis) or RabbitMQ**; and (3) the `findOne` + `create` slot-clash check has a race condition when two patients book the same slot concurrently on different instances—enforce atomicity with a **MongoDB partial unique index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` where `status != 'cancelled'` (or a distributed lock/transaction). Moving cache, background queues, and concurrency locks into shared external infrastructure keeps every Node instance **stateless**, enabling horizontal scaling behind any load balancer.
