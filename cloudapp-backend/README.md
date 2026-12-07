# CloudApp Backend (FastAPI + PostgreSQL)

Auth is **JWT Bearer** (`Authorization: Bearer <token>`), signed HS256 with PyJWT. 

## Run

```bash
cd cloudapp-backend
 PostgreSQL 16 on :5432 (user/pass/db = cloudapp)
python3 -m venv venv && source venv/bin/activate     # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                 # set SECRET_KEY (openssl rand -hex 32)
uvicorn app.main:app --reload --port 8000
```

Already have Postgres? Create a database and set `DATABASE_URL` in `.env`:
`postgresql+psycopg://USER:PASSWORD@HOST:5432/DBNAME`

Tables are created on startup and the admin user is seeded from `ADMIN_EMAIL` / `ADMIN_PASSWORD`
(default `admin@1234` / `admin123`, change before deploying). Docs: http://localhost:8000/docs

## API

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/auth/register` | public | `{full_name,email,password,confirm_password}` → creates a student |
| POST | `/auth/login` | public | `{email,password}` → `{access_token,token_type,user}` |
| GET | `/auth/me` | any | current user (used to restore a session) |
| GET | `/assignments` | any | admin: each assignment with all submissions; student: only their own |
| POST | `/assignments` | admin | `{title,language,description,deadline(ISO)}` |
| POST | `/assignments/{id}/submit` | student | `{code}`; `late` is computed server-side; resubmitting clears the rating |
| PATCH | `/submissions/{id}/evaluate` | admin | `{rating 1-5, feedback?}` (feedback is appended to the thread) |
| GET/POST | `/announcements` | any / admin | `{title,message,priority: low\|medium\|urgent}` |
| DELETE | `/announcements/{id}` | admin | |
| GET | `/students` | admin | for completion and at-risk analytics |
| GET | `/leaderboard` | any | name, completed count, ratings (no emails) |
| POST | `/run` | any | simulated output only; no code is executed |

## Tables
`users`, `assignments` (deadline is `timestamptz`), `submissions` (unique per assignment+student,
rating CHECK 1-5), `feedback`, `announcements`.


