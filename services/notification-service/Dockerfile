FROM golang:1.26 AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -o notification-service ./services/notification-service/cmd

FROM alpine:3.22

WORKDIR /app

COPY --from=builder /app/notification-service .

EXPOSE 50057

CMD ["./notification-service"]