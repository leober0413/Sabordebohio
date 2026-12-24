# UI/UX — "Sabor de Bohío"

**Última actualización:** 2026-10-06
**Status:** PROVISIONALLY SELECTED — principios y estructura de pantallas; se validan con un prototipo antes de construir.

> Meta: que registrar un pedido sea más rápido que acordarse de él (NFR-U-001: < 30 s).

## 1. Principios

1. **Velocidad sobre todo.** Las acciones frecuentes (nuevo pedido, marcar entregado, cobrar) están a un toque. Valores por defecto inteligentes: fecha = hoy, cantidad +1, pago = efectivo.
2. **Una mano en el celular.** Navegación y botones principales en la mitad inferior de la pantalla, al alcance del pulgar. Áreas táctiles de al menos 44 × 44 px.
3. **Números, no texto.** Cantidades con botones **− / +** grandes en vez de teclear; en pedidos y tandas, **+12** suma una docena de un toque y debajo del sabor se lee "2 docenas y 4". Montos con teclado numérico.
4. **Lo urgente arriba.** Pedidos atrasados y alertas de stock bajo aparecen primero, con color, sin que haya que buscarlos.
5. **Feedback inmediato.** Cada acción responde al instante (actualización optimista) y confirma con un aviso breve; errores claros en español, sin jerga.
6. **Confirmar lo importante y poder deshacer.** Marcar listo, entregar y registrar un pago abren una ventana que dice qué va a pasar (de quién es el pedido, cuánto se cobra y en qué cuenta, o cuánto queda debiendo) con "Volver" y el botón de la acción (DEC-011). Después, el aviso sigue ofreciendo "Deshacer" unos segundos. Las demás acciones reversibles solo muestran "Deshacer", sin diálogo "¿Está seguro?". El pago que se elige al crear un pedido no pide confirmación, para no frenar el registro (NFR-U-001).
7. **Estados vacíos útiles.** Una lista vacía explica qué hacer ("Aún no hay pedidos hoy — toca + para crear uno").
8. **Responsive real (NFR-U-005).** Celular: barra de navegación inferior. PC: menú lateral, tablas y resumen en columnas.
9. **Accesible.** Contraste suficiente, tamaños de texto legibles, no depender solo del color (la alerta lleva icono y texto).
10. **Modo claro y oscuro**, siguiendo la configuración del dispositivo.

## 2. Identidad visual (propuesta)

- **Concepto:** "bohío" — cálido, artesanal, casero. Tonos tierra (madera, palma, fritura dorada) sobre fondos claros y limpios, sin caer en lo rústico recargado.
- **Paleta base:** un primario cálido (ámbar/terracota) para acciones principales; neutros cálidos para fondos; verde para éxito/pagado, ámbar para alerta de stock, rojo para atrasado/negativo.
- **Tipografía:** una sans-serif legible y redondeada para la interfaz; números tabulares en montos y cantidades para que se alineen.
- **Logo/nombre:** "Sabor de Bohío" en la barra superior; ícono de la PWA con la inicial o un motivo de bohío.

## 3. Herramientas de UI

| Elemento | Elección | Por qué |
|---|---|---|
| Componentes | **shadcn/ui** (Radix UI + Tailwind) | Componentes accesibles que viven como código en el repo (Claude Code los lee y adapta), sin pelear con una librería cerrada. |
| Estilos | Tailwind CSS | Mobile-first y theming con variables (claro/oscuro). |
| Íconos | Lucide | Consistentes, ligeros. |
| Avisos | Sonner (toasts) | Confirmaciones breves y "Deshacer". |
| Paneles móviles | Drawer (vaul) en celular / Dialog en PC | Formularios que suben desde abajo en el celular. |
| Gráficos (resumen) | Recharts, uso mínimo | Solo donde un número no basta. |

## 4. Mapa de pantallas

### Navegación

| Celular (barra inferior) | PC (menú lateral) |
|---|---|
| Inicio · Pedidos · **[+]** · Inventario · Más | Inicio · Pedidos · Clientes / Fiado · Inventario · Gastos · Finanzas · Cuentas · Ajustes |

"Más" agrupa en el celular: Finanzas, Cuentas, Clientes / Fiado, Gastos, Actividad, Ajustes (productos, precios, categorías, mínimos, cuenta).

El botón **[+]** central abre un menú rápido: *Nuevo pedido* (principal) · *Registrar tanda* · *Registrar compra* · *Registrar gasto*.

### Pantallas clave

**Actividad** (Más → Actividad en el celular; menú lateral en PC) · FR-083
- Lista por día (Hoy, Ayer, fecha), lo más reciente arriba. Cada entrada: icono del tipo, qué se hizo en una frase ("Editó el pedido de Ana"), detalle, cambios **antes → después** (el antes tachado) y "Leo · 3:45 p. m.".
- Filtros de un toque: Todo · Pedidos · Dinero · Inventario · Catálogo (en la URL, `?ver=`). "Ver más" carga 40 más.
- Tocar una entrada abre el pedido o el cliente cuando aplica. Revertir una entrega se dice así ("Revirtió la entrega"), no como "marcó listo".

**Primer inicio** (solo cuentas con contraseña temporal)
- Guía de 3 pasos a pantalla completa: bienvenida con el nombre → contraseña nueva (con consejos) → "¡Listo!" con el correo para entrar. "Ahora no" deja usar la app y la guía vuelve al abrirla otra vez.
- La marca `clave_temporal` la pone `crear-dueno.yml` y se quita al cambiar la contraseña (también desde Ajustes). Solo guía; los permisos siguen en RLS.

**Inicio** (tablero, DEC-008; antes "Hoy")
- Franja de alertas: atrasados (rojo) y stock bajo (ámbar), cada una toca para ver detalle.
- Indicadores: pedidos pendientes (con cuántos listos quedan sin entregar), catibías pendientes, faltan por producir y por cobrar de los pendientes y listos (FR-034, DEC-008).
- **Producción**: por sabor, requeridas en los pedidos pendientes frente a hechas (stock libre, sin lo apartado para pedidos listos), con barra, "Faltan N" o "Cubierto", el % y cuántas hay apartadas en listos.
- **Por cliente**: tabla con catibías por sabor, unidades, total y por cobrar de lo pendiente; cada nombre lleva a su ficha.
- En PC: lo de hoy a la izquierda, Producción a la derecha y Por cliente a todo el ancho debajo.
- "A preparar hoy": Pollo 7 · Res 4 · Queso 3 (FR-032).
- Lista de pedidos del día por hora: cliente, productos, total, estado de pago. Botón de acción según estado (*Listo* → *Entregar*). Deslizar para cobrar.

**Nuevo pedido** (drawer en celular)
1. Cliente: buscador con sugerencias (el teléfono se encuentra escrito de cualquier forma); "Nuevo cliente" en línea. Si el teléfono ya es de otro cliente, avisa de quién es y ofrece "Usar a …" en vez de crear otro (FR-013).
2. Productos: una fila por sabor con **− cantidad + +12**; total en vivo.
3. Entrega: *Hoy* preseleccionado, hora opcional, *Recoge / Delivery* (+ costo de envío).
4. Pago: *Pagado* · *Fiado* · *Parcial*, y dónde entró: un botón por cuenta (*Efectivo · Banreservas · Popular*), con el efectivo marcado por defecto (FR-090).
5. Botón grande "Guardar pedido" fijo abajo.

**Entregar pedido**: confirma, permite cobrar en el mismo paso y ofrece "Hecho al momento" (FR-026).

**Detalle del pedido**: en el celular, el pedido, las acciones (entregar, listo, cancelar) y los pagos, uno debajo del otro. En PC (≥ 1024 px), dos columnas: el pedido y sus acciones a la izquierda, los pagos a la derecha (fijos al bajar).

**Inventario**: pestañas *Catibías* / *Ingredientes*. Cada fila: nombre, stock, mínimo, barra o indicador de nivel. Las que están bajo mínimo van arriba. Tocar → historial de movimientos, ajustar, editar mínimo (FR-065).

**Fiado**: clientes con saldo, ordenados por antigüedad; "Registrar abono".

**Finanzas**: selector Día / Semana / Mes (abre en Mes); arriba, la tarjeta **Ventas del mes** (BR-016): total de los pedidos con entrega en el período, barra de lo entregado, y Entregado · Por entregar · Ya pagado · Falta por cobrar; luego las tarjetas: Vendido · Cobrado · Por cobrar · Gastos · Ganancia aprox.; desglose por producto y por método de pago.

**Cuentas** (FR-090 a FR-096, DEC-010)
- Arriba tres accesos de un toque: *Entrada* · *Salida* · *Mover*. Debajo, el **total disponible** y una fila por cuenta con su saldo; las que no tienen saldo inicial dicen "Falta el saldo inicial" con la etiqueta *Configurar*, y las que están en negativo lo dicen con texto, no solo en rojo.
- Debajo de las cuentas, el **registro de movimientos** de todas las cuentas (FR-096), lo más nuevo arriba, con un filtro por acción: *Todas* · *Entradas* · *Salidas* · *Mover* · *Cuadres*. Cada fila dice la acción y la nota, la cuenta (en *Mover*, "Origen → Destino" en una sola fila), la fecha, quién lo registró y si está anulado (tachado). Arriba de la lista, cuántos son y cuánto entró y salió (sin anulados ni lo movido entre cuentas). Tocar una fila abre la cuenta, donde se puede anular. Cobros y gastos no van aquí: tienen su pantalla.
- Ficha de la cuenta: si falta, el formulario del saldo inicial ("Había RD$ … al empezar el día …"). Si no, el saldo con lo inicial, lo que entró y lo que salió, y los botones *Cuadrar* (escribe cuánto hay de verdad y la app dice "Faltan RD$50" o "Sobran…" antes de guardar) y *Editar* (nombre, saldo inicial, desactivar).
- Movimientos de la cuenta, lo más nuevo arriba: cobros y abonos llevan al pedido o al cliente, los gastos a Gastos; las entradas, salidas, retiros, aportes, transferencias y cuadres se anulan ahí mismo.
- *Mover dinero*: Entrada (otra entrada o aporte de dueño) · Salida (otra salida o retiro de dueño, con un enlace a Gastos para lo que es gasto del negocio) · Mover (de qué cuenta a cuál). El dueño que retira o aporta se elige con un toque; por defecto, quien registra.
- Cobrar, abonar, registrar un gasto o una compra muestran las cuentas activas como botones; los cobros rápidos del pedido son un botón por cuenta.

## 5. Validación antes de construir

- Prototipo navegable de **Hoy** y **Nuevo pedido** para probar en el celular de los dueños.
- Prueba: registrar 5 pedidos reales de WhatsApp cronometrando; objetivo < 30 s cada uno.
- Ajustar el flujo antes de escribir el backend definitivo.
