# =========================================================
# IoT Akvárium – Makefile
# Funguje na Windows aj Linuxe: všetky ciele volajú Node.js
# skripty zo scripts/, žiadne rm, cp ani mkdir.
# =========================================================

NODE ?= node
PORT ?= 8080

.PHONY: help run check test build clean
.DEFAULT_GOAL := help

help: ## vypíše tento zoznam príkazov
	$(NODE) scripts/help.js

run: ## spustí lokálny web server (port: make run PORT=3000)
	$(NODE) scripts/serve.js $(PORT)

check: ## skontroluje syntax JS, HTML a povinné súbory
	$(NODE) scripts/check.js

test: ## spustí testy logiky (node:test)
	$(NODE) --test tests/logic.test.js

build: ## skopíruje web súbory z data/ do dist/
	$(NODE) scripts/build.js

clean: ## zmaže priečinok dist/
	$(NODE) scripts/clean.js
