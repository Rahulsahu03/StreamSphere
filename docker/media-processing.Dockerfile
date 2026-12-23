FROM python:3.11-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
RUN groupadd -r appgroup && useradd -r -g appgroup appuser
COPY services/media-processing/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY services/media-processing ./
RUN mkdir -p /var/streamsphere/storage && chown -R appuser:appgroup /app /var/streamsphere/storage
USER appuser
EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
