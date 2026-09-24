FROM alpine:3.21
RUN apk add --no-cache sqlite && adduser -D -u 10001 runner
USER runner
WORKDIR /workspace/submission
