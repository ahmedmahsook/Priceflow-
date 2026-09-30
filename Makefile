.PHONY: proto db-up db-down migrate-up migrate-auth-up migrate-wallet-up migrate-escrow-up migrate-payment-up migrate-notification-up psql run-persistence run-bidbook run-matching run-auth run-wallet run-escrow run-payment run-notification run-gateway test start dev

proto:
	protoc --proto_path=proto \
		--go_out=proto/gen --go_opt=paths=source_relative \
		--go-grpc_out=proto/gen --go-grpc_opt=paths=source_relative \
		proto/common.proto proto/bidbook.proto proto/persistence.proto proto/matching.proto proto/auth.proto proto/wallet.proto proto/escrow.proto proto/order.proto proto/dispute.proto proto/payment.proto proto/notification.proto

db-up:
	docker-compose up -d

db-down:
	docker-compose down

migrate-up:
	docker run --rm -v "$(CURDIR)/services/persistence-service/migrations:/migrations" --network host migrate/migrate \
		-path=/migrations -database "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable" up

migrate-auth-up:
	docker run --rm -v "$(CURDIR)/services/auth-service/migrations:/migrations" migrate/migrate \
		-path=/migrations -database "postgres://priceflow:priceflow@host.docker.internal:5433/priceflow_auth?sslmode=disable" up

migrate-wallet-up:
	docker run --rm -v "$(CURDIR)/services/wallet-service/migrations:/migrations" migrate/migrate \
		-path=/migrations -database "postgres://priceflow:priceflow@host.docker.internal:5433/priceflow_wallet?sslmode=disable" up

migrate-escrow-up:
	docker run --rm -v "$(CURDIR)/services/escrow-service/migrations:/migrations" migrate/migrate \
		-path=/migrations -database "postgres://priceflow:priceflow@host.docker.internal:5433/priceflow_escrow?sslmode=disable" up

migrate-payment-up:
	docker run --rm -v "$(CURDIR)/services/payment-service/migrations:/migrations" migrate/migrate \
		-path=/migrations -database "postgres://priceflow:priceflow@host.docker.internal:5433/priceflow_payment?sslmode=disable" up

migrate-notification-up:
	docker run --rm -v "$(CURDIR)/services/notification-service/migrations:/migrations" migrate/migrate \
		-path=/migrations -database "postgres://priceflow:priceflow@host.docker.internal:5433/priceflow_notification?sslmode=disable" up

psql:
	docker exec -it priceflow-postgres-1 psql -U priceflow -d priceflow

run-persistence:
	go run ./services/persistence-service/cmd

run-bidbook:
	go run ./services/bid-book-engine/cmd

run-matching:
	go run ./services/matching-service/cmd

run-auth:
	go run ./services/auth-service/cmd

run-wallet:
	go run ./services/wallet-service/cmd

run-escrow:
	go run ./services/escrow-service/cmd

run-payment:
	go run ./services/payment-service/cmd

run-notification:
	go run ./services/notification-service/cmd

run-gateway:
	go run ./services/bid-gateway/cmd

test:
	go test ./...

dev:
	start cmd /k "go run ./services/persistence-service/cmd"
	start cmd /k "go run ./services/bid-book-engine/cmd"
	start cmd /k "go run ./services/matching-service/cmd"
	start cmd /k "go run ./services/auth-service/cmd"
	start cmd /k "go run ./services/wallet-service/cmd"
	start cmd /k "go run ./services/escrow-service/cmd"
	start cmd /k "go run ./services/payment-service/cmd"
	start cmd /k "go run ./services/bid-gateway/cmd"
	start cmd /k "go run ./services/notification-service/cmd"