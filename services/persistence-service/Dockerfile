FROM golang:1.26 AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -o persistence-service ./services/persistence-service/cmd

FROM alpine:3.22

RUN apk add --no-cache netcat-openbsd

WORKDIR /app

COPY --from=builder /app/persistence-service .

EXPOSE 50052

CMD ["./persistence-service"]