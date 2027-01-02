.DEFAULT_GOAL := help
.PHONY: help up down logs psql test test-rules test-web lint format build demo build-demo backup restore

IN = docker compose run --rm -T

help: ## List the commands
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-12s %s\n", $$1, $$2}'

up: ## Start Foldborn: http://localhost:4301
	@mkdir -p backups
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

test-web: ## Test the interface, two files at a time: more would need too much memory
	$(IN) --no-deps -e VITEST_MAX_WORKERS=2 web ng test web --watch=false

lint: ## Check types and formatting
	$(IN) --no-deps server sh -c "tsc -p . && prettier --check ."

format: ## Fix the formatting
	$(IN) --no-deps server prettier --write .

build: ## Build the interface for real, with the strictest checks
	$(IN) --no-deps web sh -c "ng build web && ng build table"

demo: build-demo ## Try the online demo on this computer: http://localhost:4302/foldborn/ (Ctrl+C to stop)
	@echo "The demo: http://localhost:4302/foldborn/ (Ctrl+C to stop)"
	@docker compose run --rm --no-deps -p 127.0.0.1:4302:4302 web node ../demo/tools/serve.ts dist/demo/browser 4302

build-demo: ## Build the online demo into web/dist/demo/browser; nothing is sent anywhere
	$(IN) --no-deps web sh -c "ng build demo && node ../demo/tools/pages.ts dist/demo/browser"

backup: ## Copy every campaign into backups/
	@mkdir -p backups
	@file=backups/foldborn-$$(date +%Y-%m-%d-%H%M%S).dump; \
	docker compose exec -T db pg_dump -U foldborn -Fc foldborn > $$file.partial && mv $$file.partial $$file && echo "Saved: $$file"

restore: ## Go back to one of the copies of backups/
	@mkdir -p backups
	@docker compose run --rm -e LANG -e TZ="$$(readlink /etc/localtime | sed 's|.*zoneinfo/||')" server node server/src/restore.ts
