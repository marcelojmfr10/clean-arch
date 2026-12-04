# Repositorios de Infrastructure

Aquí es donde se implementan los contratos del repositorio definidos en el dominio.
Existe para resolver, por ejemplo, el almacenamiento. Actualmente lo vamos a hacer con memoria, pero después puede ser que lo tengamos en local storage y después lo vamos a tener en una base de datos. Pero estos cambios no deberían impactar las reglas de uso ni las implementaciones restantes.

Hoy conviven dos implementaciones: `in-memory.user-repository.ts` (útil para pruebas) y `sqlite.user-repository.ts`, que persiste los usuarios en SQLite con `better-sqlite3`. La app usa la de SQLite; cuál se usa se decide solo en `src/users/users.composition.ts`.
