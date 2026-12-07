# Frontend

El frontend usa **los mismos módulos, las mismas cuatro capas, las mismas carpetas y los mismos nombres** que el backend. La guía es agnóstica del framework (React, Vue, Angular, Svelte…): lo que depende del framework queda confinado en `presentation` y en el punto de entrada.

## Qué es igual y qué cambia

| Capa | Igual que en backend | Lo propio del frontend |
|---|---|---|
| `domain/entities` | Entidad inmutable, `static create`, `ValidationError`, `Create<Entidad>Data`. | Es **el dominio del frontend**: se escribe en este proyecto, no se importa código del backend. Puede tener menos reglas, pero las que tenga siguen la misma forma. |
| `domain/repositories` | Solo interfaces, métodos del negocio. | Igual. El frontend no sabe si los datos vienen de HTTP, memoria o localStorage. |
| `application/use-cases` | Una clase por acción, `async execute`, dependencias en un único objeto por constructor, con `import type`. | Igual. Un caso de uso no conoce el framework ni el estado de la UI. |
| `infrastructure/repositories` | `implements` la interfaz del dominio. | Implementaciones **HTTP contra el backend** (`http.<entidad>-repository.ts`) y en memoria para tests y desarrollo sin backend. |
| `presentation` | Recibe datos, llama a casos de uso, no tiene reglas del negocio. | Componentes, páginas/vistas, hooks/composables, según el framework. **No importa de `infrastructure`**. |
| `shared/domain` | `errors/domain.errors.ts`, `services/`. | Igual. |
| `shared/infrastructure` | `services/`. | Además `http/` con la traducción de respuestas HTTP a errores de dominio. |
| `src/server/` | — | No existe en frontend. El equivalente para lo que es de toda la app (router, layout, providers) es el **shell de la app**: usa el que ya tenga el proyecto; si se empieza de cero, `src/app/presentation/`. |

## Árbol

```
src/
  <punto de entrada>            # el del framework (main.ts, main.tsx, …): solo monta la app
  <composition root>            # DETECTADO en el Paso 0; si no existe, se pregunta dónde va
  <modulo>/                     # mismo nombre que en el backend (payments)
    README.md
    domain/
      entities/<entidad>.entity.ts
      repositories/<entidad>.repository.ts
    application/
      use-cases/<accion>.use-case.ts
    infrastructure/
      repositories/
        http.<entidad>-repository.ts
        in-memory.<entidad>-repository.ts
    presentation/
      <subcarpetas por rol, en plural>/   # ej. components/, pages/, hooks/ — las que use el proyecto
  shared/
    domain/
      errors/domain.errors.ts
      services/
    infrastructure/
      http/to-domain-error.ts
      services/
    presentation/                # componentes de UI reutilizados por varios módulos (botones, formularios genéricos)
      <subcarpetas por rol>/
tests/                           # espejo de src/
```

Cada carpeta lleva su `README.md` en español, igual que en backend.

## Interfaz del repositorio en el frontend

Se escribe según lo que **el frontend** necesita, no copiando la del backend. Ejemplo para el módulo `payments` del frontend:

```ts
import type { Payment } from "../entities/payment.entity.ts";

export interface PaymentRepository {
  findById(id: string): Promise<Payment | undefined>;
  findAll(): Promise<Payment[]>;
  save(payment: Payment): Promise<void>;
}
```

## Repositorio HTTP — `infrastructure/repositories/http.<entidad>-repository.ts`

- `implements <Entidad>Repository`.
- Recibe por constructor la **URL base** y la **función `fetch`**; ambas se pasan en el composition root (así se prueba con un doble y no se toca la red).
- Convierte el JSON de respuesta en entidades con `Entidad.create(...)` (las fechas llegan como texto: `new Date(...)`). El tipo del JSON (`<Entidad>Response`) es privado del archivo: no sale de `infrastructure`.
- `404` en una búsqueda → `undefined` (como dicta la interfaz); cualquier otro error → `toDomainError`.
- Nunca devuelve objetos `Response` ni JSON crudo a `application`.

```ts
import { toDomainError } from "../../../shared/infrastructure/http/to-domain-error.ts";
import { Payment, type PaymentStatus } from "../../domain/entities/payment.entity.ts";
import type { PaymentRepository } from "../../domain/repositories/payment.repository.ts";

interface PaymentResponse {
  id: string;
  reference: string;
  amount: number;
  customerId: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export class HttpPaymentRepository implements PaymentRepository {
  private readonly baseUrl: string;
  private readonly fetcher: typeof fetch;

  constructor(baseUrl: string, fetcher: typeof fetch) {
    this.baseUrl = baseUrl;
    this.fetcher = fetcher;
  }

  async findById(id: string): Promise<Payment | undefined> {
    const response = await this.fetcher(`${this.baseUrl}/payments/${encodeURIComponent(id)}`);
    if (response.status === 404) return undefined;
    if (!response.ok) throw await toDomainError(response);

    return HttpPaymentRepository.toEntity(await response.json());
  }

  async findAll(): Promise<Payment[]> {
    const response = await this.fetcher(`${this.baseUrl}/payments`);
    if (!response.ok) throw await toDomainError(response);

    const body: PaymentResponse[] = await response.json();
    return body.map(HttpPaymentRepository.toEntity);
  }

  async save(payment: Payment): Promise<void> {
    const response = await this.fetcher(`${this.baseUrl}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reference: payment.reference,
        amount: payment.amount,
        customerId: payment.customerId,
      }),
    });
    if (!response.ok) throw await toDomainError(response);
  }

  private static toEntity(body: PaymentResponse): Payment {
    return Payment.create({
      ...body,
      createdAt: new Date(body.createdAt),
      updatedAt: new Date(body.updatedAt),
    });
  }
}
```

Si el backend genera el id, la interfaz del repositorio del frontend puede declarar `create(data): Promise<Payment>` en lugar de `save(payment)`. Decide la interfaz según el negocio del frontend y mantenla en `domain`.

## Traducción de errores — `shared/infrastructure/http/to-domain-error.ts`

Es el espejo del `error-handler` del backend: allí error de dominio → código HTTP; aquí código HTTP → error de dominio. El backend responde siempre `{ "error": "<mensaje>" }`.

```ts
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../domain/errors/domain.errors.ts";

// Convierte una respuesta HTTP fallida en el error de dominio equivalente.
export async function toDomainError(response: Response): Promise<Error> {
  const body: { error?: string } = await response.json().catch(() => ({}));
  const message = body.error ?? "Error inesperado del servidor";

  switch (response.status) {
    case 400:
      return new ValidationError(message);
    case 404:
      return new NotFoundError(message);
    case 409:
      return new ConflictError(message);
    default:
      return new Error(message);
  }
}
```

## Presentation (agnóstico del framework)

Contrato:

1. **Recibe los casos de uso ya armados**, nunca los crea: por el mecanismo de inyección del framework (Context en React, `provide/inject` en Vue, providers en Angular, props o stores en otros). El valor inyectado viene del composition root.
2. **No importa de `infrastructure`** ni hace `fetch`. Toda E/S pasa por un caso de uso.
3. **No contiene reglas del negocio.** La validación de formularios en la UI es solo de experiencia de usuario (campo vacío, formato); la validación que cuenta la hace la entidad dentro del caso de uso. La UI muestra el `message` del `ValidationError` que llegue.
4. **Traduce errores de dominio a la pantalla** con `instanceof` (`ValidationError` → mensaje en el formulario, `NotFoundError` → estado vacío o página 404, `ConflictError` → aviso de duplicado, otro → error genérico).
5. El estado de la UI (cargando, error, datos) vive en `presentation` (hook, composable, store, componente), no en `application`.

Subcarpetas: en **plural** y por rol, las que use el framework del proyecto (ej. `components`, `pages` o `views`, `hooks` o `composables`, `stores`). Detéctalas en un módulo existente; si es el primer módulo, pregunta cuáles usar y documenta la decisión en el `README.md` de `presentation`.

Nombres: `<nombre>.<rol>.<extensión>` en kebab-case, igual que el resto (`payment-list.component.tsx`, `payments.page.tsx`, `use-payments.hook.ts`, `payment-form.component.vue`). **Excepción**: cuando el framework exige un nombre de archivo para funcionar (rutas basadas en archivos como `page.tsx`, `+page.svelte`), manda el framework en esos archivos concretos.

## Composition root en frontend

Se **detecta** en el Paso 0 (ver `SKILL.md`). Si no existe, se pregunta dónde va. Su forma, cuando exista, es la misma que en backend:

```ts
export function createDependencies(apiUrl: string) {
  // repositorios
  const paymentRepository = new HttpPaymentRepository(apiUrl, fetch.bind(globalThis));

  // casos de uso
  const findAllPaymentsUseCase = new FindAllPaymentsUseCase({ repository: paymentRepository });
  const findPaymentByIdUseCase = new FindPaymentByIdUseCase({ repository: paymentRepository });

  return { findAllPaymentsUseCase, findPaymentByIdUseCase };
}

export type Dependencies = ReturnType<typeof createDependencies>;
```

- La configuración del entorno (`import.meta.env`, `process.env`) se lee en el punto de entrada o en el composition root y se pasa como argumento; nunca en `domain` ni `application`.
- El punto de entrada llama a `createDependencies(...)` y entrega el resultado al mecanismo de inyección del framework.
- Para desarrollo sin backend o para tests de UI, el mismo composition root (o una variante en `tests/`) usa `InMemory<Entidad>Repository`.

## Tests en frontend

- Mismas reglas que en `testing.md`: `tests/` espeja `src/`, `describe` + `test`, nombres en español.
- **Obligatorios**: entidades, casos de uso (con repositorio in-memory o spy) y cada repositorio HTTP.
- Repositorio HTTP: se inyecta un `fetcher` falso con `vi.fn` que devuelve `new Response(JSON.stringify(...), { status })`; se comprueba la URL y el método llamados, la conversión a entidad, `404 → undefined` y la traducción `400/404/409 → ValidationError/NotFoundError/ConflictError`.
- Los tests de componentes dependen del framework (Testing Library, Vue Test Utils…) y van en `tests/<modulo>/presentation/<subcarpeta>/`; inyectan casos de uso armados con repositorios in-memory.
