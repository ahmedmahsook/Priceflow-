FROM golang:1.26 AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -o escrow-service ./services/escrow-service/cmd

FROM alpine:3.22

WORKDIR /app

COPY --from=builder /app/escrow-service .

EXPOSE 50055

CMD ["./escrow-service"]