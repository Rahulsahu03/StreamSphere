FROM python:3.11-slim
WORKDIR /app
RUN groupadd -r appgroup && useradd -r -g appgroup appuser
COPY services/recommendations/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY services/recommendations ./
USER appuser
EXPOSE 8002
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8002"]
