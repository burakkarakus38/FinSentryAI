FROM python:3.11-slim

WORKDIR /app

# Install system dependencies (build-essential for scientific package compilation if needed)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    g++ \
    python3-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy and install python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy worker tasks source code
COPY . .

# Run Celery worker process
CMD ["celery", "-A", "tasks.celery_app", "worker", "--loglevel=info"]
