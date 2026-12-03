# Domain Services

Aquí se definen las interfaces de los servicios que el dominio necesita pero que no le corresponde implementar, como el generador de identificadores. Existe para que el dominio y los casos de uso dependan de una abstracción y no de una herramienta concreta; la implementación vive en `infrastructure`.
