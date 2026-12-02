# CLAUDE.md

Las convenciones de este proyecto están en **[AGENTS.md](./AGENTS.md)**. Es el archivo canónico: léelo antes de crear o modificar código y actualízalo ahí (no aquí) cuando una convención cambie.

@AGENTS.md

## Recordatorios permanentes

- **Sigue la convención existente, no la que te parezca mejor.** Antes de crear un archivo, abre uno hermano del mismo tipo y copia su forma: ubicación, nombre, imports y estructura de clase.
- **Aplica siempre inversión de dependencias** en casos de uso y repositorios: la interfaz se define en `domain`, la implementación en `infrastructure`, y el caso de uso recibe la abstracción por constructor con `import type`. Nunca un `new` de una implementación concreta dentro de un caso de uso.
- Verifica con `npm test` antes de dar por terminado un cambio.
