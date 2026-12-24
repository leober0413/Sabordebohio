# Decision Log — "Sabor de Bohío"

> Registro cronológico de decisiones. Cada decisión tiene un estado explícito del Decision Lifecycle.

## Decision Lifecycle

HYPOTHESIS → UNDER EVALUATION → PROVISIONALLY SELECTED → VALIDATED → ADOPTED

Estados alternativos: REJECTED, DEFERRED, SUPERSEDED

---

## DEC-001 — Supabase como backend (base de datos + auth), gestionado "como código" vía Supabase CLI

- **Status:** ADOPTED (2026-10-06 — confirmado por el dueño junto con DEC-002)
- **Date:** 2026-10-05
- **Domain:** stack
- **Related decisions:** DEC-002

### Decision

Usar Supabase (Postgres + Auth) como backend. Toda la configuración se gestiona desde el repositorio mediante la Supabase CLI, operada por Claude Code. No se hacen cambios de esquema ni de seguridad desde el dashboard web.

### Context

- Datos claramente relacionales: pedidos → líneas → productos, pagos, clientes, movimientos de stock (`requirements.md`, BR-001 a BR-011).
- El resumen financiero es puro agregado por período, método y producto (FR-070 a FR-072), donde SQL es la herramienta natural.
- Necesidad de autenticación para dos usuarios sin registro público (FR-080).
- Operaciones atómicas obligatorias (NFR-R-001), costo cercano a cero (NFR-C-001) y un solo desarrollador (NFR-M-001).
- El desarrollo lo hará Claude Code, que trabaja mejor cuando todo el backend es código versionado.

### Evidence

- **Known:** el dueño eligió explícitamente Supabase manejado desde la CLI.
- **Known:** el desarrollador ya tiene experiencia previa con Supabase.

### Alternatives

| Alternativa | Estado | Razón |
|---|---|---|
| Convex | REJECTED | No es SQL (finanzas más trabajosas), mayor dependencia del proveedor, curva de aprendizaje nueva. Su ventaja de tiempo real no es crítica para 2 usuarios. |
| Postgres (Neon) + Drizzle + Better Auth | REJECTED | Más piezas que integrar (auth propia) sin beneficio claro para el MVP. |
| PocketBase | REJECTED | Requiere hosting propio y es menos orientado a "configuración como código". |
| Supabase gestionado desde el dashboard | REJECTED | Los cambios hechos a clics no quedan versionados, no son reproducibles y Claude Code no los ve. |

### Reason

Cumple todos los requisitos relevantes con la menor cantidad de piezas, aprovecha la experiencia existente y, usado vía CLI, deja todo el backend versionado y manejable por Claude Code.

### Reglas de trabajo derivadas

1. **Todo cambio de esquema es una migración SQL** en `supabase/migrations/`, creada con `supabase migration new <nombre>`. Esto incluye tablas, índices, funciones, triggers, políticas RLS y grants.
2. **Prohibido cambiar esquema, RLS o auth desde el dashboard.** Si alguna vez se hace por emergencia, se captura de inmediato con `supabase db diff` como migración.
3. **Desarrollo local primero:** `supabase start` (Docker) y `supabase db reset` para aplicar migraciones y `supabase/seed.sql` desde cero.
4. **Tipos generados:** `supabase gen types typescript --local` después de cada migración. El frontend usa esos tipos.
5. **Despliegue de esquema:** `supabase db push` hacia el proyecto remoto, ejecutado por **GitHub Actions** al hacer merge a `main` (ver DEC-005). Las sesiones de desarrollo no tienen credenciales de producción.
6. **Configuración de auth** (registro público desactivado, URLs de redirección) en `supabase/config.toml`, versionada.
7. **Operaciones atómicas** (entregar pedido, registrar pago o abono) como funciones SQL (`rpc`) dentro de migraciones, no como varias llamadas sueltas desde el cliente (NFR-R-001).
8. **Secretos fuera del repo:** la `service_role` key nunca va al frontend ni a git.

### Trade-offs

- **Mejora:** reproducibilidad, historial de cambios y que Claude Code pueda leer y modificar todo el backend.
- **Más difícil:** requiere Docker en la máquina de desarrollo y disciplina para no "arreglar rápido" en el dashboard.

### Risks

- **Deriva entre local y remoto** si alguien toca el dashboard. Mitigación: regla 2 y `supabase db diff` periódico.
- **Pausa del proyecto en el plan gratuito por inactividad.** Mitigación: el uso diario lo evita; verificar las condiciones vigentes del plan al desplegar.
- **Lógica sensible en RLS mal escrita** expone datos. Mitigación: pruebas de políticas (se define en `testing.md`).

### Assumptions

- El plan gratuito de Supabase alcanza para el volumen esperado (A-01).
- Docker está disponible en la máquina de desarrollo.

### Confidence

**Alta** para la base de datos y auth. El frontend y el hosting se deciden en DEC-002.

### Trigger for Reconsideration

- Necesidad real de modo offline completo (A-02), que podría pedir otra estrategia de datos.
- Que el plan gratuito deje de cubrir el uso y el costo supere lo razonable (NFR-C-001).

---

## DEC-002 — Frontend: SPA React + Vite como PWA, con hosting estático

- **Status:** ADOPTED (2026-10-06 — el dueño acepta la recomendación sobre Next.js)
- **Date:** 2026-10-05
- **Domain:** stack
- **Related decisions:** DEC-001

### Decision

Construir el frontend como una **single-page app** con React + TypeScript + Vite, instalable como PWA (`vite-plugin-pwa`). Habla directo con Supabase mediante `supabase-js`. Se publica como sitio estático en **Vercel**, desplegado desde GitHub Actions (`deploy.yml`) con la CLI de Vercel.

Librerías propuestas: Tailwind CSS (estilos mobile-first), TanStack Query (caché y refresco de datos), React Router (navegación), React Hook Form + Zod (formularios rápidos y validados).

### Context

- Uso desde el celular, instalable y rápido (NFR-U-001 a NFR-U-003, NFR-P-001).
- Uso también desde la PC en el navegador (NFR-U-005): una SPA responsive cubre celular y PC con una sola base de código.
- App privada detrás de login: no necesita SEO ni renderizado en servidor.
- La lógica de negocio crítica vive en Postgres (funciones RPC + RLS, DEC-001), así que no se necesita un servidor propio.
- Sin modo offline (A-02 confirmado).
- Costo cercano a cero (NFR-C-001) y un solo desarrollador (NFR-M-001).

### Evidence

- **Known:** el dueño confirmó que no necesita trabajar sin internet.
- **Known:** el desarrollador tiene experiencia con React y Next.js.

### Alternatives

| Alternativa | Estado | Razón |
|---|---|---|
| Next.js (App Router) | UNDER EVALUATION (alternativa válida) | Conocido por el desarrollador, pero agrega servidor, server components y más decisiones de caché sin beneficio: no hay SEO ni lógica de servidor que justificarlo. Sería la opción si en el futuro se agregan páginas públicas (catálogo en línea). |
| App nativa (React Native / Expo) | REJECTED | Publicación en tiendas y mantenimiento extra; además obligaría a mantener una versión web aparte para la PC (NFR-U-005). Una PWA cubre ambos. |
| Flutter | REJECTED | Tecnología nueva para el desarrollador, sin ventaja para este caso. |
| Streamlit | REJECTED | Mala experiencia móvil y en formularios rápidos; no instalable como app. |

### Reason

Es la opción con menos piezas que cumple todos los requisitos: archivos estáticos + Supabase. Sin servidor que mantener, despliegue gratuito, y el stack (React + TS) es conocido y muy bien manejado por Claude Code.

### Trade-offs

- **Mejora:** simplicidad, costo cero, despliegue trivial.
- **Más difícil:** toda la seguridad depende de que RLS y las funciones SQL estén bien escritas, porque el cliente habla directo con la base de datos.

### Risks

- RLS mal configurada expone datos. Mitigación: pruebas de políticas en `testing.md`.
- PWA en iOS tiene limitaciones (notificaciones, instalación manual desde Safari). No afecta al MVP.

### Assumptions

- Los dos celulares tienen un navegador moderno.

### Confidence

**Media-alta.** Next.js también sería razonable; la diferencia es de simplicidad, no de capacidad.

### Hosting (cerrado en la Fase 0, 2026-10-06 — elección del dueño)

| Opción | Estado | Razón |
|---|---|---|
| **Vercel** | SELECTED | Elegido por el dueño. Se publica con `vercel build` + `vercel deploy --prebuilt` desde GitHub Actions, después de `supabase db push`; `vercel.json` desactiva los despliegues automáticos desde Git y redirige las rutas de la SPA a `index.html`. El token vive solo en Actions Secrets. Pasos en `docs/despliegue.md`. |
| Cloudflare Pages | REJECTED | Era la recomendación técnica (plan gratuito con uso comercial), pero el dueño prefiere Vercel. |

**Riesgo conocido:** los términos del plan Hobby de Vercel lo limitan a uso personal y no comercial. Sabor de Bohío es un negocio, así que puede requerir el plan Pro (afecta NFR-C-001). Verificar las condiciones vigentes al crear la cuenta en la Fase 2. Cambiar de hosting solo toca el último paso de `deploy.yml` y `vercel.json`.

### Trigger for Reconsideration

- Necesidad de páginas públicas, SEO o lógica de servidor (por ejemplo, un catálogo en línea o integración con WhatsApp) → reconsiderar Next.js o agregar Edge Functions de Supabase.

---

## DEC-003 — Aplicación de abonos de fiado: más viejo primero, con opción de elegir pedido

- **Status:** PROVISIONALLY SELECTED
- **Date:** 2026-10-05
- **Domain:** requirements
- **Related decisions:** FR-043, BR-004

### Decision

Un abono sin pedido indicado se aplica a los pedidos pendientes del cliente, del más viejo al más nuevo. El dueño puede elegir un pedido específico si el cliente lo indica.

### Context

Los dueños no tienen una regla definida para esto.

### Alternatives

- Abono a cuenta general sin ligarlo a pedidos: REJECTED. Pierde la trazabilidad de qué pedido quedó pagado.
- Elegir siempre el pedido manualmente: REJECTED. Más lento (NFR-U-001).

### Reason

Es como la mayoría de la gente piensa una deuda ("primero se paga lo más viejo"), y deja una vía manual para excepciones.

### Confidence

**Media.** Regla razonable sin evidencia de uso real.

### Trigger for Reconsideration

Si en las primeras semanas los dueños eligen pedido manualmente en la mayoría de los abonos.

---

## DEC-004 — Sistema de UI: shadcn/ui + Tailwind, con principios de UX documentados

- **Status:** PROVISIONALLY SELECTED (se valida con un prototipo de "Hoy" y "Nuevo pedido")
- **Date:** 2026-10-06
- **Domain:** product / stack
- **Related decisions:** DEC-002, `ui-ux.md`

### Decision

Usar shadcn/ui (Radix + Tailwind) como base de componentes y seguir los principios, identidad y mapa de pantallas de `ui-ux.md`.

### Context

El dueño pide explícitamente "un buen UI/UX". La usabilidad es el requisito que decide si el MVP funciona (NFR-U-001).

### Alternatives

- MUI / Ant Design: REJECTED. Estética genérica de panel administrativo y más pesados en móvil.
- CSS a mano: REJECTED. Más lento y menos consistente/accesible.

### Reason

Componentes accesibles, personalizables y que viven en el repo, por lo que Claude Code puede adaptarlos a la identidad de la marca.

### Confidence

**Media-alta.**

### Trigger for Reconsideration

Si el prototipo muestra que el flujo de pedido no baja de 30 s.

---

## DEC-005 — Entorno de desarrollo: Claude Code en la nube (iniciado desde la app de escritorio), con Supabase local en Docker dentro de la sesión

- **Status:** VALIDATED (2026-10-06 — `supabase start` funcionó en la primera sesión en la nube; ver "Validación")
- **Date:** 2026-10-06
- **Domain:** infrastructure / planning
- **Related decisions:** DEC-001, DEC-002

### Decision

El desarrollo se hace con sesiones de Claude Code en la nube, iniciadas desde la app de escritorio de Claude (opción **Cloud**). El código vive en un repositorio de GitHub. Cada sesión levanta Supabase local con Docker dentro de su máquina virtual; producción se despliega solo desde GitHub Actions.

### Context

El dueño quiere trabajar con Claude Code en la nube. DEC-001 exige desarrollo local primero con `supabase start` (Docker).

### Evidence (documentación de Claude Code, consultada 2026-10-06)

- Las sesiones en la nube clonan el repo desde GitHub y abren PRs; se inician desde la web, el celular, la app de escritorio o `claude --cloud`.
- Docker y `docker compose` vienen instalados en el entorno de la nube.
- El acceso de red **Trusted** incluye npm, Docker Hub y `public.ecr.aws` (de donde la CLI de Supabase descarga sus imágenes), pero **no** los dominios de Supabase. *(Corregido en la validación: en la práctica `public.ecr.aws` y ghcr.io fallan; se usa Docker Hub.)*
- La caché del entorno guarda paquetes e imágenes descargadas, pero no contenedores en ejecución: Supabase local se arranca en cada sesión.
- Las variables de entorno del entorno las puede leer cualquiera que lo use; no son para secretos.

### Validación (Fase 0, 2026-10-06)

`npx supabase start` funcionó en la sesión en la nube: Postgres 17, GoTrue, PostgREST y Kong arriba, `supabase db reset` y `supabase test db` (pgTAP) en verde, registro público desactivado (`disable_signup: true`). Hallazgos que cambian lo que suponía la evidencia:

- **El daemon de Docker no arranca solo.** Hay que lanzar `dockerd`; lo hace `scripts/session-start.sh`.
- **ghcr.io y `public.ecr.aws` están bloqueados** por la red del entorno (descarga de capas → 403 Forbidden). Docker Hub sí funciona, así que el script fija `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`.
- **Docker Hub limita las descargas anónimas** (429 Too Many Requests de vez en cuando). El CLI reintenta solo y el script reintenta `supabase start` hasta 3 veces. Con las imágenes ya en caché no se descarga nada.
- **Tiempos:** primer arranque con descarga de imágenes ≈ 1 min 25 s; arranque en frío con `npm ci` y solo una imagen por bajar ≈ 1 min.
- Se desactivaron en `config.toml` los servicios que el MVP no usa (Studio, Realtime, Storage, Edge Runtime, Analytics, SMTP local) para arrancar más rápido y bajar menos imágenes. Se reactivan si una fase los necesita.
- **`ui.shadcn.com` está bloqueado**, así que `npx shadcn add` no funciona en la sesión: los componentes se escriben a mano a partir del código de shadcn/ui.
- **Playwright:** el Chromium preinstalado no coincide con la versión de `@playwright/test`; en la nube se usa con `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (lo exporta el script). CI instala su propio navegador.

### Reglas de trabajo derivadas

1. **Repo en GitHub** con la app de Claude para GitHub instalada (necesaria para clonar y para auto-fix de PRs).
2. **Red del entorno:** Trusted es suficiente para desarrollar. No se agregan dominios de Supabase: la sesión no habla con producción.
3. **Setup script del entorno:** `npm ci` y `npx supabase start` una vez para dejar las imágenes en caché (luego `npx supabase stop`).
4. **Al iniciar cada sesión** el hook SessionStart de `.claude/settings.json` ejecuta `scripts/session-start.sh`: `npm ci` si hace falta, arranca Docker, `npx supabase start`, `npx supabase db reset` y genera `.env.local` con las llaves locales.
5. **Supabase CLI como dependencia de desarrollo** del proyecto (`npm i -D supabase`), invocada con `npx supabase`.
6. **Flujo:** sesión en la nube → rama → PR → revisión → merge a `main` → GitHub Actions ejecuta `supabase db push` y despliega el frontend.
7. **Secretos de producción** (`SUPABASE_ACCESS_TOKEN`, contraseña de la base, `project-ref`) solo en GitHub Actions Secrets. Nunca en el entorno de la nube ni en el repo.
8. **`CLAUDE.md`** en la raíz del repo con estas reglas y las de DEC-001, para que cada sesión nueva las siga sin depender de la conversación.

### Alternatives

| Alternativa | Estado | Razón |
|---|---|---|
| Desarrollo 100 % local (Claude Code en la PC) | REJECTED | El dueño prefiere la nube; además necesitaría Docker instalado en su PC. |
| Sesión en la nube apuntando a un proyecto Supabase remoto de desarrollo | REJECTED | Requiere abrir dominios de Supabase y meter credenciales en la sesión; Supabase local en Docker evita ambos. |
| `db push` desde la sesión en la nube | REJECTED | Pondría credenciales de producción dentro de la sesión. |

### Trade-offs

- **Mejora:** se puede trabajar desde cualquier dispositivo, las sesiones siguen corriendo con la laptop cerrada y producción queda aislada.
- **Más difícil:** cada sesión tarda un poco más en arrancar (levantar Supabase local) y hay que configurar GitHub Actions.

### Risks

- **Supabase local no arranca en la VM** (recursos o red). Mitigación: probarlo en la primera sesión; si falla, pasar a la alternativa de proyecto remoto de desarrollo con red Custom.

### Confidence

**Alta.** Comprobado en la sesión de la Fase 0. El punto débil es el límite de descargas anónimas de Docker Hub, que solo afecta cuando las imágenes no están en caché.

### Trigger for Reconsideration

Si `supabase start` no funciona de forma confiable en las sesiones en la nube.

---

## DEC-006 — Revertir una entrega "hecho al momento" devuelve las catibías al stock

- **Status:** ADOPTED (2026-10-06 — decidido por el dueño)
- **Date:** 2026-10-06
- **Domain:** requirements / database
- **Related decisions:** BR-006, FR-025, FR-026

### Decision

Cuando un pedido sale de *entregado* (revertir a listo/pendiente, cancelar o "Deshacer"), `cambiar_estado` inserta `reverso_entrega` por lo que descontaron las entregas del pedido. Los movimientos `hecho_al_momento` **no se revierten**: esa producción queda registrada y las catibías vuelven al stock.

### Context

BR-006 dice que "su descuento de stock se reintegra". Con una entrega normal (−N) se reintegran N. Con "hecho al momento" (FR-026) se registra +N de producción y −N de entrega; al revertir se reintegran los N de la entrega y la producción se mantiene, así que el stock sube N.

### Alternatives

| Alternativa | Estado | Razón |
|---|---|---|
| Reintegrar solo la entrega (+N) | ADOPTED | Decisión del dueño: si el pedido no se entregó, esas catibías existen y siguen disponibles. |
| Dejar en 0 el efecto neto del pedido | SUPERSEDED | Fue la propuesta inicial (migración `20261006052219`); la reemplaza `20261006112617_revertir_entrega_reintegra`. |

### Consequences

Si se marca "hecho al momento" por error y se deshace, el stock queda con N de más; se corrige con un ajuste manual (FR-052, Fase 4).

---

## DEC-007 — Actividad: registro por triggers con fotos en jsonb

- **Status:** ADOPTED (2026-10-06 — pedido del dueño)
- **Date:** 2026-10-06
- **Domain:** database / ui
- **Related decisions:** FR-082, FR-083, DEC-001, BR-011

### Decision

La tabla `actividad` la llenan triggers en las tablas del negocio, no las RPC. Cada entrada guarda una foto `antes` / `despues` en jsonb con los nombres ya resueltos (cliente, sabor, categoría) y la app arma el texto (`src/features/actividad/describir.ts`). Alcance elegido por el dueño: solo acciones de los dueños (sin inicios de sesión) y, en las ediciones, el antes → después.

### Context

El dueño pidió ver un registro de lo que pasa en el sistema. Ya existían `creado_por` y `anulado_en`, pero no las ediciones (un pedido editado o un precio cambiado no dejaban rastro del valor anterior).

### Alternatives

| Alternativa | Estado | Razón |
|---|---|---|
| Triggers + fotos jsonb | ADOPTED | No toca las RPC ya probadas; cubre también las escrituras directas (clientes, gastos, precios). Las fotos se leen igual aunque luego cambie un nombre. |
| Llamar a un `anotar()` desde cada RPC | REJECTED | Hay que reescribir todas las RPC (migraciones nuevas con su código completo) y no cubre las tablas con escritura directa. |
| Vista que une `creado_en` / `anulado_en` de las tablas | REJECTED | No ve las ediciones ni el valor anterior. |
| Incluir inicios de sesión (`auth.audit_log_entries`) | REJECTED | El dueño eligió solo acciones. |

### Consequences

- Una acción = una entrada por transacción y registro (clave única `transaccion, entidad, entidad_id`). Por eso las pruebas pgTAP, que corren en una sola transacción, "cierran" las entradas entre pasos (`pg_temp.siguiente_peticion`).
- Lo que es consecuencia de otra acción no se anota aparte (movimientos de entregas y tandas, pagos de un abono, gasto y movimiento de una compra).
- Empieza vacía en producción: no hay historial de antes de esta migración.
- Si se agrega una tabla o columna editable, hay que revisar su trigger y `describir.ts`.


## DEC-009 — Fritas y hojuelas: grupos de precio con su propia lista

- **Status:** ADOPTED (2026-12-13 — reglas confirmadas por el dueño)
- **Date:** 2026-12-13
- **Domain:** datos, precios
- **Related decisions:** BR-001, BR-002, BR-012, BR-013, FR-005, FR-006

### Decision

`config_precios` pasa de una fila a una por grupo (`cruda`, `frita`, `hojuela`), con la misma regla de BR-012 y un `multiplo` (hojuelas: 6). `productos.tipo` distingue sabores (`catibia`) de hojuelas (`hojuela`) y no se cambia después de crear. Las fritas no son productos: son una marca `frita` en la línea del pedido, así un sabor puede ir crudo y frito en el mismo pedido y las fritas se descuentan del stock de su sabor sin tocar `cambiar_estado`. `calcular_precio(unidades, grupo)` cobra cada grupo y `privado.cotizar` los suma; el pedido guarda el detalle en `pedidos.precios` (jsonb) y las columnas de tarifa de antes quedan con la de las crudas (vacías si no hay crudas).

### Context

El negocio vende hojuelas (la masa sin relleno) y catibías fritas, que tienen otro precio. La app solo tenía sabores con una lista única que sumaba todas las unidades, así que no había forma correcta de registrarlas.

### Alternatives

| Alternativa | Estado | Razón |
|---|---|---|
| Grupos de precio con lista propia; fritas como marca de la línea | ADOPTED | Refleja las reglas del dueño y no duplica sabores ni stock. |
| Fritas como productos aparte ("Pollo frita") | REJECTED | Duplica cada sabor y obliga a mover stock entre productos al freír. |
| Precio fijo por unidad para lo que no es catibía | REJECTED | Las fritas tienen precio suelta y de docena, igual que las crudas. |
| Crear hojuelas como un sabor más | REJECTED | Se cobrarían como catibías y entrarían en la docena de las crudas. |

### Consequences

- En un pedido, crudas, fritas y hojuelas no se juntan para llegar a la docena: 4 crudas + 2 fritas = 200 + 130.
- La migración crea el producto "Hojuelas"; si ya existía uno con ese nombre, pasa a ser de tipo hojuela.
- "Hoy" muestra las fritas aparte ("Pollo frita: 6"); la producción por sabor del inicio cuenta crudas y fritas juntas, porque las dos salen del mismo stock.

## DEC-008 — El inicio es un tablero con lo de hoy dentro

- **Status:** ADOPTED (2026-12-10 — pedido del dueño; revisado 2026-12-24: lo que falta producir sale solo de los pendientes)
- **Date:** 2026-12-10
- **Domain:** ui
- **Related decisions:** FR-030, FR-031, FR-032, FR-034, NFR-U-001

### Decision

La pantalla inicial pasa de "Hoy" a **Inicio**: conserva arriba las alertas y los pedidos de hoy con sus botones (*Listo* / *Entregar*), y suma un tablero con indicadores, producción por sabor y lo pendiente por cliente. Las "requeridas" son las catibías de los pedidos *pendientes* de cualquier fecha; los *listos* ya están hechos y no cuentan como requeridas (revisión del 2026-12-24, pedido del dueño). Las "hechas" son el **stock libre**: stock actual menos lo apartado en pedidos listos. Los indicadores "Pedidos pendientes" y "Catibías pendientes" cuentan solo los pendientes; "Por cobrar" y la tabla por cliente siguen mostrando todo lo que falta entregar (pendientes y listos). Se calcula en la app sobre `v_pedidos` y `v_stock_productos`, sin migración.

### Context

Los dueños llevaban en un Excel una tabla dinámica por cliente y una hoja "Requeridas · Hechas · Faltan · %" por sabor para planear la producción de diciembre. Pidieron verlo en la app como pantalla de inicio.

### Alternatives

| Alternativa | Estado | Razón |
|---|---|---|
| Tablero con lo de hoy dentro | ADOPTED | Elegido por el dueño; no se pierde el acceso de un toque a los pedidos de hoy (NFR-U-001). |
| Tablero solo, "Hoy" como pantalla aparte | REJECTED | Un paso más para la acción más frecuente. |
| Ampliar Finanzas | REJECTED | El dueño lo quiere al abrir la app; Finanzas mira lo vendido, no lo que falta entregar. |
| Contar como requeridos también los entregados del mes (como el Excel) | REJECTED | El dueño eligió solo los pendientes. |

### Consequences

- Las catibías de un pedido *listo* siguen en el stock hasta entregarlo (BR-005). Antes contaban como requeridas y como hechas, y el dueño veía "Faltan por producir" inflado con pedidos ya listos. Ahora apartan su stock: stock libre = stock − listos, y faltan = pendientes − stock libre. Al entregar un listo, el stock y lo apartado bajan juntos y lo que falta producir no cambia.
- La pantalla consulta todos los pedidos por entregar cada 30 s; si algún día son cientos, pasar el cálculo a una vista o RPC.

## DEC-010 — Cuentas: el saldo se suma desde un saldo inicial, y cada peso dice su cuenta

- **Status:** ADOPTED (2026-12-16 — respuestas del dueño: Efectivo, Banreservas y Popular; empezar lo antes posible; retiros de dueños aparte)
- **Date:** 2026-12-16
- **Domain:** datos, finanzas
- **Related decisions:** BR-007, BR-010, BR-014, BR-015, FR-090 a FR-095, DEC-003

### Decision

Se agrega `cuentas` (efectivo o banco) y `cuenta_id` obligatorio en `pagos`, `abonos` y `gastos`. El saldo de una cuenta no se guarda: es el saldo inicial que pone el dueño más lo que entró y menos lo que salió desde la fecha de inicio (`v_saldos_cuentas`). Lo que no es cobro ni gasto va en `movimientos_cuenta` (entradas, salidas, retiros y aportes de dueños, transferencias y ajustes de cuadre), que solo se inserta por RPC y se anula con `anulado_en`. En un cobro, la cuenta manda: el método (efectivo o transferencia) sale del tipo de la cuenta, así nunca se contradicen y `resumen_financiero` sigue igual. Sin cuenta, se usa la primera activa del tipo (efectivo por defecto), así la app vieja y las RPC anteriores siguen funcionando.

### Context

El dueño pidió un sistema de finanzas completo: cuánto hay en cada banco y en efectivo, entradas y salidas, pagos, deudas y un tablero por mes. Hasta ahora solo se sabía si un cobro fue en efectivo o por transferencia, no a qué banco, y no había forma de anotar retiros, depósitos ni el dinero que ya había.

### Alternatives

| Alternativa | Estado | Razón |
|---|---|---|
| Saldo inicial con fecha + movimientos sumados | ADOPTED | Igual que el stock (BR-007): auditable, se corrige anulando y no depende de reconstruir el pasado. |
| Guardar el saldo en la tabla y actualizarlo | REJECTED | Se descuadra con cualquier error y no deja rastro. |
| Contar todo desde el primer día de la app | REJECTED | Los cobros viejos no dicen a qué banco entraron y el dinero de antes de la app no está registrado. |
| Elegir método y luego banco (dos toques) | REJECTED | Un botón por cuenta es un toque (NFR-U-001) y deja claro dónde entró. |
| Retiros de dueños como una categoría de gasto | REJECTED | Bajarían la ganancia; el dueño los quiere aparte (BR-015). |

### Consequences

- Los cobros, abonos y gastos de antes de la migración quedan en Efectivo o Banreservas según su método; solo cuentan si el dueño pone una fecha de inicio anterior a hoy.
- "Cuadrar" registra la diferencia como ajuste: si algo no se anotó, el saldo se corrige sin editar nada.
- Las fases siguientes (movimientos, por cobrar, por pagar y tablero por mes, `roadmap.md`) leen de `v_movimientos_cuentas`.

## DEC-011 — Confirmar antes de marcar listo, entregar y registrar un pago

- **Status:** ADOPTED (2026-12-23 — pedido del dueño, aprobó la propuesta)
- **Date:** 2026-12-23
- **Domain:** UX
- **Related decisions:** docs/ui-ux.md §1.6, NFR-U-001, FR-022, FR-025, FR-040, FR-041

### Decision

Marcar un pedido como listo, entregarlo y registrar un pago abren una ventana de confirmación que dice qué va a pasar, con "Volver" y el botón de la acción. Aplica en el detalle del pedido, en los botones rápidos de Inicio y Pedidos, en la tabla de la PC y en los botones de cobro del pedido (también "Cobrar otro monto"). El aviso con "Deshacer" se mantiene después de confirmar.

### Context

El dueño pidió confirmar esas acciones para no hacerlas por accidente. Antes la regla era "Deshacer en vez de preguntar", pero un toque sin querer en "Entregar" descuenta stock y puede cobrar, y no siempre se ve el aviso a tiempo para deshacerlo.

### Alternatives

| Alternativa | Estado | Razón |
|---|---|---|
| Ventana de confirmación y además "Deshacer" | ADOPTED | Evita el toque sin querer y deja corregir si se confirmó mal. |
| Solo la ventana, sin "Deshacer" | REJECTED | Un error confirmado obligaría a buscar cómo revertirlo. |
| Solo "Deshacer" (regla anterior) | REJECTED | No evitaba los toques sin querer. |

### Consequences

- Esas tres acciones llevan un toque más. El pago que se elige al crear un pedido no pide confirmación, para mantener el registro en menos de 30 segundos (NFR-U-001).
- Las demás acciones (cancelar, revertir entrega, abonos, anulaciones, movimientos de cuentas) siguen igual por ahora.
