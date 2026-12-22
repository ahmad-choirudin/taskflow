# TaskFlow

Aplikasi project management multi-user. Dibangun per phase.

## Menjalankan (Phase 1: backend)

Butuh Node 22+ dan PostgreSQL 15+.

```bash
createdb taskflow
cp .env.example .env            # sesuaikan DATABASE_URL
psql -d taskflow -v ON_ERROR_STOP=1 -f database/001_init.sql
psql -d taskflow -v ON_ERROR_STOP=1 -f database/002_projects.sql
psql -d taskflow -v ON_ERROR_STOP=1 -f database/003_collab.sql
psql -d taskflow -v ON_ERROR_STOP=1 -f database/004_analytics.sql
cd backend && npm install && npm run dev
```

## Frontend

Saat backend jalan, di terminal lain: `cd frontend && npm install && npm run dev`, lalu buka port 5173.

## API

Endpoint selain register/login memakai header `Authorization: Bearer <token>`.

| Method | Path | Akses |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | publik |
| POST / GET | /api/auth/logout, /api/auth/me | login |
| GET / POST | /api/workspaces | login |
| PATCH / DELETE | /api/workspaces/:id | admin / owner |
| GET / POST | /api/workspaces/:id/members | member / admin |
| PATCH | /api/workspaces/:id/members/:userId | owner |
| DELETE | /api/workspaces/:id/members/:userId | diri sendiri, admin, owner |

### Project (awali dengan /api/workspaces/:id/projects)

| Method | Path | Akses |
|---|---|---|
| GET / POST | / | member |
| GET / PATCH / DELETE | /:projectId | member (hapus: admin) |
| POST | /:projectId/columns | member |
| PATCH / DELETE | /:projectId/columns/:columnId | member (hapus: admin) |
| POST | /:projectId/tasks | member |
| PATCH / DELETE | /:projectId/tasks/:taskId | member |
| POST | /:projectId/tasks/:taskId/move | member |

## Tes

Saat server berjalan: `cd backend && node test/api.test.mjs`

## Deployment (Docker)

```bash
printf '\nDB_PASSWORD=%s\n' "$(openssl rand -hex 16)" >> .env
docker compose up -d --build     # aplikasi di port 8080
```

- Skema hanya dibuat otomatis saat volume database masih kosong. Migrasi baru dijalankan manual dengan `psql`.
- Untuk publik, pasang di belakang HTTPS lalu set `TRUST_PROXY=true`.
- Backup: `docker compose exec db pg_dump -U taskflow taskflow > backup.sql`

## Batasan

Belum ada reset password, undangan lewat email, reminder email/push, dan update real-time antar pengguna.

## Roadmap

1. Fondasi: database, auth, workspace, access control (selesai)
2. API project, board, task, drag-and-drop, assignment, prioritas (selesai)
3. Frontend: Vue, login, layout + sidebar, workspace (selesai)
4. Kanban UI, drag-and-drop, task drawer, mobile (selesai)
5. Komentar, attachment (maks 5 MB, disimpan di PostgreSQL), due date, reminder dalam aplikasi, activity timeline (selesai)
6. Analytics, hardening, deployment (selesai)
