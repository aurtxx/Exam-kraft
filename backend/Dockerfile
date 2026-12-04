FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
RUN groupadd --system examkraft && useradd --system --gid examkraft examkraft
RUN mkdir -p /app/staticfiles /app/media && chown -R examkraft:examkraft /app
COPY --chown=examkraft:examkraft . .
USER examkraft
RUN SECRET_KEY=build-dummy-key DEBUG=True python manage.py collectstatic --noinput

EXPOSE 8000
CMD ["daphne", "-b", "0.0.0.0", "-p", "8000", "config.asgi:application"]
