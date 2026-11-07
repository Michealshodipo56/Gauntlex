FROM python:3.13-alpine
RUN pip install --no-cache-dir pytest==8.4.2
RUN adduser -D -u 10001 runner
USER runner
WORKDIR /workspace/submission
