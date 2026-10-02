FROM golang:1.26-alpine AS build
WORKDIR /src
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ .
RUN CGO_ENABLED=0 go build -o /out/server ./cmd/server

FROM alpine:3.20
RUN apk add --no-cache ca-certificates
COPY --from=build /out/server /server
COPY backend/migrations /migrations
COPY 01 /curriculum
ENV MIGRATIONS_PATH=/migrations
ENV CURRICULUM_ROOT=/curriculum
EXPOSE 8080
ENTRYPOINT ["/server"]
