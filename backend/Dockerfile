FROM php:8.4-cli

# Extensiones PHP necesarias para Laravel + PostgreSQL
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq-dev libzip-dev unzip git \
    && docker-php-ext-install pdo pdo_pgsql pgsql zip bcmath \
    && rm -rf /var/lib/apt/lists/*

# Composer (desde la imagen oficial)
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

COPY . .

# Instala dependencias si no están presentes (vendor se monta como volumen en dev)
RUN composer install --no-interaction --prefer-dist --no-progress || true

EXPOSE 8000

# El arranque (migraciones + serve) lo controla docker-compose vía command
CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000"]
