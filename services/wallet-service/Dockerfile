FROM golang:1.26 AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -o wallet-service ./services/wallet-service/cmd

FROM alpine:3.22

WORKDIR /app

COPY --from=builder /app/wallet-service .

EXPOSE 50054

CMD ["./wallet-service"]