# Repositorios de Infrastructure

Aquí se implementa el contrato PaymentRepository definido en el dominio.
Hoy conviven dos implementaciones: `in-memory.payment-repository.ts` (útil para pruebas) y `sqlite.payment-repository.ts`, que persiste los pagos en SQLite con `better-sqlite3`, en la misma base que los usuarios. La app usa la de SQLite; cuál se usa se decide solo en `src/payments/payments.composition.ts`, sin tocar las reglas ni los casos de uso.
