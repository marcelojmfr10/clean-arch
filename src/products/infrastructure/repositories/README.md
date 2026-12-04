# Repositorios de Infrastructure

Aquí se implementa el contrato ProductRepository definido en el dominio.
Hoy conviven dos implementaciones: `in-memory.product-repository.ts` (útil para pruebas) y `sqlite.product-repository.ts`, que persiste los productos en SQLite con `better-sqlite3` (las imágenes se guardan como JSON), en la misma base que los usuarios. La app usa la de SQLite; cuál se usa se decide solo en `src/products/products.composition.ts`, sin tocar las reglas ni los casos de uso.
