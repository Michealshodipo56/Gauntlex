FROM alpine:3.22
RUN apk add --no-cache build-base
RUN adduser -D -u 10001 runner
USER runner
WORKDIR /workspace/submission
