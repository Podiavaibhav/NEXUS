FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements ./requirements
RUN pip install -r requirements/prod.txt

COPY . .

RUN mkdir -p /app/media

EXPOSE 8000

# Applies migrations, then serves with gunicorn. Local docker compose can override the
# command; production (Railway) runs this as-is.
CMD ["sh", "-c", "python manage.py migrate --noinput && gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 2 --timeout 60"]
