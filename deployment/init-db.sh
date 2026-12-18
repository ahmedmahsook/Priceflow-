
#!/bin/bash
set -e

echo "Creating PriceFlow databases..."

for db in priceflow_auth priceflow_wallet priceflow_notification priceflow_escrow priceflow_payment; do
  echo "Creating database: $db"
  psql -v ON_ERROR_STOP=1 \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" \
    -c "CREATE DATABASE $db;"
done

run_migrations() {
  db="$1"
  folder="$2"

  echo "Running migrations for $db..."

  for migration in "$folder"/*.up.sql; do
    [ -f "$migration" ] || continue
    echo "Applying $(basename "$migration")"
    psql -v ON_ERROR_STOP=1 \
      --username "$POSTGRES_USER" \
      --dbname "$db" \
      --file="$migration"
  done
}

run_migrations priceflow_auth /migrations/auth
run_migrations priceflow_wallet /migrations/wallet
run_migrations priceflow_notification /migrations/notification
run_migrations priceflow_escrow /migrations/escrow
run_migrations priceflow_payment /migrations/payment
run_migrations priceflow /migrations/persistence

echo "All PriceFlow database migrations completed."
