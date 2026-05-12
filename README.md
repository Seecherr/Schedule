# 📅 UniSchedule — Розклад ЛНУ

A full-stack web application for viewing and managing university timetables at **Lviv National University (LNU)**. Students and teachers can look up their weekly schedule by group or by name, and there's also a room availability view built from cached data.

---

## ✨ Features

- **Student schedule** — search by group name and view a week-by-week timetable
- **Teacher schedule** — search by teacher name and view their teaching timetable
- **Room schedule** — cached room occupancy lookup with fuzzy matching (Cyrillic/Latin normalization)
- **University search** — searchable university directory synced from the EDBO registry
- **User accounts** — registration, login, and profile management (student / teacher role)
- **Week navigation** — browse past and future weeks with `week_offset`
- **Modern UI** — React + Tailwind CSS v4 with animated components (aurora background, gradient text, blur text)

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 6, Tailwind CSS 4, React Router 7, Motion (Framer Motion), Lucide Icons, React Aria Components |
| **Backend** | Django 5+, Django REST Framework, Token Authentication |
| **Database** | SQLite (dev) |
| **Data Sources** | LNU Dekanat (`dekanat.lnu.edu.ua`), EDBO Registry (`registry.edbo.gov.ua`) |

---

## 📁 Project Structure

```
sched/
├── backend/                    # Django backend
│   ├── manage.py
│   ├── requirements.txt
│   ├── core/                   # Django project settings
│   │   ├── settings.py
│   │   ├── urls.py
│   │   └── wsgi.py
│   └── api/                    # Main API app
│       ├── models.py           # Profile, University, RoomLesson
│       ├── views.py            # REST API endpoints
│       ├── serializers.py      # DRF serializers
│       ├── services.py         # LNUService — scraping & parsing
│       ├── urls.py             # API route definitions
│       ├── admin.py
│       └── management/
│           └── commands/
│               ├── sync_universities.py   # Import universities from EDBO
│               └── preload_rooms.py       # Bulk-fetch room data
│
├── frontend/                   # React frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx             # Routes & layout
│       ├── App.css
│       ├── index.css
│       ├── config.js           # API base URL
│       ├── pages/
│       │   ├── LandingPage.jsx
│       │   ├── LoginPage.jsx
│       │   ├── RegisterPage.jsx
│       │   └── TimetablePage.jsx
│       ├── components/
│       │   ├── Navbar.jsx
│       │   ├── Combobox.jsx
│       │   ├── ProtectedRoute.jsx
│       │   └── ui/
│       │       ├── AuroraBackground.jsx
│       │       ├── BlurText.jsx
│       │       ├── GradientText.jsx
│       │       └── GradientText.css
│       └── context/
│           ├── AuthContext.jsx
│           └── NotificationContext.jsx
│
└── .gitignore
```

---

## 🚀 Getting Started

### Prerequisites

- **Python** 3.10+
- **Node.js** 18+
- **npm** 9+

### Backend Setup

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS / Linux

# Install dependencies
pip install -r requirements.txt

# Run migrations
python manage.py migrate

# (Optional) Sync universities from EDBO registry
python manage.py sync_universities

# (Optional) Preload room schedule cache
python manage.py preload_rooms

# Start the development server
python manage.py runserver 8001
```

> The backend runs on **port 8001** by default (the frontend expects `http://localhost:8001`).

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

The frontend starts at **http://localhost:5173** by default.

---

## 🔌 API Endpoints

All endpoints are prefixed with `/api/`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/register/` | — | Register a new user (username, password, role, university, group, etc.) |
| `POST` | `/api/login/` | — | Login and receive an auth token |
| `GET` | `/api/profile/` | 🔒 | Get the current user's profile |
| `PUT` | `/api/profile/update/` | 🔒 | Update the current user's profile |
| `GET` | `/api/universities/search/?q=` | — | Search universities by name |
| `GET` | `/api/lnu/faculties/` | — | List LNU faculties |
| `GET` | `/api/lnu/groups/?q=` | — | Search LNU groups |
| `GET` | `/api/lnu/teachers/?q=` | — | Search LNU teachers |
| `GET` | `/api/timetable/?group=&week_offset=` | — | Get group timetable |
| `GET` | `/api/timetable/?teacher=&week_offset=` | — | Get teacher timetable |
| `GET` | `/api/timetable/room/?room=&week_offset=` | — | Get cached room timetable |

---

## 🗃️ Data Models

### Profile
One-to-one extension of Django's `User` model. Stores university, faculty, group, full name, role (`student` / `teacher`), and teacher name.

### University
Ukrainian universities imported from the EDBO registry. Fields: `edbo_id`, `name`, `name_en`, `short_name`, `region`, `city`.

### RoomLesson
Cache table for room schedules. Populated automatically whenever a group or teacher timetable is fetched, and can be bulk-loaded via the `preload_rooms` management command.

---

## ⚙️ Management Commands

| Command | Description |
|---|---|
| `python manage.py sync_universities` | Fetches all universities from the EDBO registry API and upserts them into the local database |
| `python manage.py preload_rooms` | Fetches timetables for **all** LNU groups (current + next week) and caches room lesson data. Uses 10 threads for speed |

---

## 🔧 Configuration

### Backend

- **`SECRET_KEY`** — Change the insecure dev key in `core/settings.py` before deploying
- **`CORS_ALLOWED_ORIGINS`** — Configured for `localhost:5173` and `localhost:4173`
- **`DATABASES`** — SQLite by default; swap for PostgreSQL in production
- **Authentication** — Token-based via `rest_framework.authtoken`

### Frontend

- **`VITE_API_URL`** — Environment variable to override the backend URL (defaults to `http://localhost:8001`)

---

## 📝 License

This project is for personal / educational use.
