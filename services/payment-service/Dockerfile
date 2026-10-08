FROM golang:1.26 AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -o payment-service ./services/payment-service/cmd

FROM alpine:3.22

WORKDIR /app

COPY --from=builder /app/payment-service .

EXPOSE 50056

CMD ["./payment-service"]