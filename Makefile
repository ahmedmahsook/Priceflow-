.PHONY: proto db-up db-down migrate-up psql run-persistence run-bidbook run-matching test

proto:
	protoc --proto_path=proto \
		--go_out=proto/gen --go_opt=paths=source_relative \
		--go-grpc_out=proto/gen --go-grpc_opt=paths=source_relative \
		proto/common.proto proto/bidbook.proto proto/persistence.proto proto/matching.proto

db-up:
	docker-compose up -d

db-down:
	docker-compose down

migrate-up:
	docker run --rm -v "$(CURDIR)/services/persistence-service/migrations:/migrations" --network host migrate/migrate \
	  -path=/migrations -database "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable" up

psql:
	docker exec -it priceflow-postgres-1 psql -U priceflow -d priceflow

run-persistence:
	go run ./services/persistence-service/cmd

run-bidbook:
	go run ./services/bid-book-engine/cmd
run-matching:
	go run ./services/matching-service/cmd

test:
	go test ./...