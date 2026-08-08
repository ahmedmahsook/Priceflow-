.PHONY: proto

proto:
	protoc --proto_path=proto \
		--go_out=proto/gen --go_opt=paths=source_relative \
		--go-grpc_out=proto/gen --go-grpc_opt=paths=source_relative \
		proto/common.proto proto/bidbook.proto proto/persistence.proto proto/matching.proto