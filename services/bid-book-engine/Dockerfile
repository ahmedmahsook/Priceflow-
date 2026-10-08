FROM golang:1.26 AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -o bid-book-engine ./services/bid-book-engine/cmd

FROM alpine:3.22

WORKDIR /app

COPY --from=builder /app/bid-book-engine .

EXPOSE 50051

CMD ["./bid-book-engine"]