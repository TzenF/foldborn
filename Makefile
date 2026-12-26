.DEFAULT_GOAL := help
.PHONY: help up down logs psql test test-rules test-web lint format build backup restore

IN = docker compose run --rm -T

help: ## List the commands
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-12s %s\n", $$1, $$2}'

up: ## Start Foldborn: http://localhost:4301
	@scripts/addresses.sh > .wifi-address
	@docker compose build --quiet || echo "The image could not be rebuilt (no internet?): starting with the one already there."
	$(IN) --no-deps web ng build table
	docker compose up -d --wait
	@echo "Foldborn: http://localhost:4301"

down: ## Stop Foldborn; the campaigns stay in the database
	docker compose down

logs: ## Follow what the containers say
	docker compose logs -f

psql: ## Open the database
	docker compose exec db psql -U foldborn foldborn

test: test-rules test-web ## Run every test

test-rules: ## Test the rules, the server and its SQL, on a separate database
	$(IN) server vitest run

test-web: ## Test the interface
	$(IN) --no-deps web ng test web --watch=false

lint: ## Check types and formatting
	$(IN) --no-deps server sh -c "tsc -p . && prettier --check ."

format: ## Fix the formatting
	$(IN) --no-deps server prettier --write .

build: ## Build the interface for real, with the strictest checks
	$(IN) --no-deps web sh -c "ng build web && ng build table"

backup: ## Copy every campaign into backups/
	@mkdir -p backups
	@file=backups/foldborn-$$(date +%Y-%m-%d-%H%M%S).dump; \
	docker compose exec -T db pg_dump -U foldborn -Fc foldborn > $$file.partial && mv $$file.partial $$file && echo "Saved: $$file"

restore: ## Go back to one of the copies of backups/
	@mkdir -p backups
	@docker compose run --rm -e LANG -e TZ="$$(readlink /etc/localtime | sed 's|.*zoneinfo/||')" server node server/src/restore.ts
