# StoreMesh Web Application — Docker Infrastructure Environment

Containerized multi-tier web application environment built for the **Digital Storemesh Co., Ltd. — IT Infrastructure Engineer** qualification test (Application ID: `1697`).

## Component Versions

| Component | Technology / Image | Internal Port | Host Port | Network(s) |
| :--- | :--- | :---: | :---: | :--- |
| Reverse Proxy | `nginx:1.27-alpine` | `80` | `${NGINX_PORT:-80}` | `frontend_net` |
| Frontend | React.js 18 (Vite build served by `nginxinc/nginx-unprivileged:1.27-alpine`) | `3000` | — | `frontend_net` |
| Backend | Django `4.2.17` + Gunicorn `23.0.0` (`python:3.11-slim-bookworm`) | `8000` | — | `frontend_net`, `backend_net` |
| Database | `postgres:15.2-alpine` | `5432` | — | `backend_net` (`internal: true`) |

---

## System Architecture

![Web Application System Architecture](docs/architecture.png)

Editable draw.io diagram sources are included in [`docs/`](docs/):
- [`docs/architecture-minimal.drawio`](docs/architecture-minimal.drawio) — Minimal overview diagram (Calm palette, exported as [`docs/architecture.png`](docs/architecture.png))
- [`docs/architecture.drawio`](docs/architecture.drawio) — C4 Container diagram

### Request & Data Flow
1. **① Entry (`Client → Nginx`):** All public traffic enters the Docker host through a single exposed port (`${NGINX_PORT:-80}` mapped to container port `80`; commented TLS `:443` reference block is provided in `nginx/nginx.conf`).
2. **② Frontend (`Nginx → React.js`):** Requests to `/` are reverse-proxied over `frontend_net` to the React.js SPA container on internal port `3000`.
3. **③ Backend API & Admin (`Nginx → Django 4.2`):** Requests to `/api/*` and `/admin/*` are reverse-proxied over `frontend_net` to Django served by Gunicorn on internal port `8000` with `Host`, `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto` headers.
4. **④ Database (`Django 4.2 → PostgreSQL 15.2`):** Django communicates with PostgreSQL over the isolated `backend_net` (`internal: true`) on TCP port `5432`. Neither Nginx nor the host can reach PostgreSQL directly.
5. **Static & Media Files:** Django writes collected static assets (`collectstatic`) and media files into `static_volume` and `media_volume`, while Nginx mounts both read-only (`:ro`) and serves `/static/` and `/media/` directly without hitting Gunicorn.
6. **External Services (Optional):** Any outbound calls from Django (3rd-party APIs, SMTP, OAuth) use HTTPS (`:443`) via `frontend_net`.

### Network Isolation & Best Practices
- **Dual-network segmentation:** `backend_net` is marked `internal: true`, preventing direct external access to PostgreSQL. Only `backend` bridges `frontend_net` and `backend_net`.
- **Single public entry point:** Only `nginx` publishes a host port; `postgres`, `backend`, and `frontend` use `expose` only.
- **Multi-stage builds & non-root users:**
  - `backend/Dockerfile` builds Python wheels in a builder stage and runs Gunicorn as non-root `appuser`.
  - `frontend/Dockerfile` builds static assets in `node:20-alpine` and serves them using `nginxinc/nginx-unprivileged:1.27-alpine` on port `3000`.
- **Startup ordering & healthchecks:** `backend` waits for `postgres` (`pg_isready`), and `nginx` waits for both `backend` (`/api/health/`) and `frontend` to report healthy.
- **Configuration via environment variables:** Credentials and Django secrets are supplied through `.env` (git-ignored) with `.env.example` committed as a template.
- **Nginx hardening:** `server_tokens off`, gzip compression, client body limit (`20M`), security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `X-XSS-Protection`), and read-only mounts for config and static/media volumes.

---

## Project Structure

```text
.
├── docker-compose.yml              # 4-service Docker stack, dual networks, volumes, healthchecks
├── .env.example                    # Environment variable template
├── .gitignore
├── README.md
├── backend/
│   ├── Dockerfile                  # Multi-stage Django 4.2 + Gunicorn image (non-root)
│   ├── .dockerignore
│   ├── entrypoint.sh               # Runs migrate + collectstatic, then exec "$@"
│   ├── requirements.txt            # Django==4.2.17, gunicorn==23.0.0, psycopg2-binary==2.9.10
│   ├── manage.py
│   └── config/
│       ├── __init__.py
│       ├── settings.py             # PostgreSQL, proxy SSL header, static/media paths
│       ├── urls.py                 # /api/health/, /api/info/, /admin/
│       └── wsgi.py
├── frontend/
│   ├── Dockerfile                  # Multi-stage React/Vite build -> unprivileged Nginx (:3000)
│   ├── .dockerignore
│   ├── nginx.conf                  # SPA server config listening on :3000
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx                 # Status dashboard calling GET /api/health/
│       └── styles.css
├── nginx/
│   └── nginx.conf                  # Reverse proxy routing, static/media serving, security headers
└── docs/
    ├── architecture.png            # Exported PNG (2x, solid white background)
    ├── architecture-minimal.drawio # Minimal architecture diagram (Calm theme)
    └── architecture.drawio         # C4 Container diagram
```

---

## Quick Start

### Prerequisites
- Docker Engine 24+ (or Docker Desktop / OrbStack)
- Docker Compose v2.24+

### 1. Clone the Repository
```bash
git clone https://github.com/jeangtpr/storemesh-infra-test.git
cd storemesh-infra-test
```

### 2. Configure Environment Variables
```bash
cp .env.example .env
```
Edit `.env` to set strong values for `POSTGRES_PASSWORD` and `DJANGO_SECRET_KEY` (and adjust `NGINX_PORT` if port `80` is already in use on your machine).

### 3. Build and Start the Stack
```bash
docker compose up --build -d
```

### 4. Verify All Services
```bash
docker compose ps
```
All four services (`postgres`, `backend`, `frontend`, `nginx`) should show `healthy`.

Test endpoints via Nginx:
```bash
curl -i http://localhost/nginx-health
curl -i http://localhost/api/health/
curl -i http://localhost/api/info/
```
Then open in your browser:
- **React.js Frontend Dashboard:** `http://localhost/`
- **Django Health API:** `http://localhost/api/health/`
- **Django Admin:** `http://localhost/admin/`

---

## Environment Variables

| Variable | Default (`.env.example`) | Description |
| :--- | :--- | :--- |
| `NGINX_PORT` | `80` | Host port mapped to Nginx container port `80` |
| `POSTGRES_DB` | `storemesh` | PostgreSQL database name |
| `POSTGRES_USER` | `storemesh` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `change_me_strong_password` | PostgreSQL password |
| `DJANGO_SECRET_KEY` | `change_me_generate_random_secret_key` | Django cryptographic secret key |
| `DJANGO_DEBUG` | `False` | Django debug mode (`True` / `False`) |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1,backend,nginx` | Comma-separated allowed hostnames |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | `http://localhost,http://127.0.0.1` | Comma-separated trusted CSRF origins |

---

## Common Commands

```bash
# Stream logs for all services (or a specific service)
docker compose logs -f
docker compose logs -f backend

# Create a Django admin superuser
docker compose exec backend python manage.py createsuperuser

# Run Django checks or migrations manually
docker compose exec backend python manage.py check
docker compose exec backend python manage.py migrate

# Stop containers (preserves postgres_data volume)
docker compose down

# Stop containers AND delete all named volumes (destructive)
docker compose down -v
```

---

## Note on Diagram Sources

[`docs/architecture.png`](docs/architecture.png) is exported from [`docs/architecture-minimal.drawio`](docs/architecture-minimal.drawio) at 2x resolution on a solid white background for clear rendering in both GitHub Light and Dark Mode. Both `.drawio` source files can be opened and edited directly in [diagrams.net](https://app.diagrams.net/) or the draw.io desktop app.
