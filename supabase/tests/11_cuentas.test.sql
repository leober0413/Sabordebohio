-- Finanzas F1 · Cuentas y saldos (FR-090 a FR-095, BR-014, BR-015, DEC-010).
begin;
select plan(50);

create function pg_temp.lineas(variadic args text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object(
    'producto_id', (select id from public.productos where nombre = args[i]),
    'cantidad', args[i + 1]::int))
  from generate_subscripts(args, 1) i where i % 2 = 1
$$;
create function pg_temp.saldo(text) returns numeric language sql as
  $$ select saldo from public.v_saldos_cuentas where nombre = $1 $$;
create function pg_temp.cuenta(text) returns uuid language sql as
  $$ select id from public.cuentas where nombre = $1 $$;
grant execute on all functions in schema pg_temp to authenticated;
create temp table t (clave text primary key, id uuid);
grant all on t to authenticated;

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- ---------- cuentas de inicio (FR-090) ----------
select results_eq(
  $$select nombre, tipo::text from public.cuentas where nombre in ('Efectivo', 'Banreservas', 'Popular') order by orden$$,
  $$values ('Efectivo', 'efectivo'), ('Banreservas', 'banco'), ('Popular', 'banco')$$,
  'FR-090: Efectivo, Banreservas y Popular vienen creadas'
);
select is(pg_temp.saldo('Efectivo'), null, 'sin saldo inicial, la cuenta no tiene saldo todavía');

-- Cuentas propias de la prueba, para no depender del seed.
insert into public.cuentas (nombre, tipo, orden) values ('T-Caja', 'efectivo', -2), ('T-Banco', 'banco', -1), ('T-Otro banco', 'banco', 50);
select lives_ok(
  $$update public.cuentas set saldo_inicial = 1000, inicio = public.hoy() - 1 where nombre = 'T-Caja'$$,
  'FR-091: el dueño pone el saldo inicial y la fecha'
);
update public.cuentas set saldo_inicial = 5000, inicio = public.hoy() - 1 where nombre = 'T-Banco';
update public.cuentas set saldo_inicial = 0, inicio = public.hoy() - 1 where nombre = 'T-Otro banco';
select is(pg_temp.saldo('T-Caja'), 1000.00::numeric, 'saldo = saldo inicial sin movimientos');
select throws_ok(
  $$update public.cuentas set saldo_inicial = 50, inicio = null where nombre = 'T-Otro banco'$$,
  '23514', null, 'un saldo inicial sin fecha: rechazado'
);
select throws_ok(
  $$update public.cuentas set tipo = 'banco' where nombre = 'T-Caja'$$,
  '42501', null, 'el tipo de una cuenta no se cambia'
);

-- ---------- cobros a la cuenta (FR-090, BR-014) ----------
insert into public.productos (nombre) values ('C-Pollo');
with c as (insert into public.clientes (nombre) values ('Cliente Cuentas') returning id) insert into t select 'cli', id from c;
-- Lista de precios del seed: 6 uds = 275.
insert into t select 'ped', id from public.crear_pedido((select id from t where clave = 'cli'), pg_temp.lineas('C-Pollo', '6'));

-- T-Caja y T-Banco son las primeras de su tipo: son las de por defecto.
insert into t select 'pago_ef', id from public.registrar_pago((select id from t where clave = 'ped'), 75, 'efectivo');
select is(
  (select cuenta_id from public.pagos where id = (select id from t where clave = 'pago_ef')), pg_temp.cuenta('T-Caja'),
  'sin cuenta, el efectivo va a la primera cuenta de efectivo'
);
insert into t select 'pago_tr', id from public.registrar_pago((select id from t where clave = 'ped'), 50, 'transferencia');
select is(
  (select cuenta_id from public.pagos where id = (select id from t where clave = 'pago_tr')), pg_temp.cuenta('T-Banco'),
  'sin cuenta, la transferencia va al primer banco'
);
insert into t select 'pago_ob', id from public.registrar_pago(
  (select id from t where clave = 'ped'), 25, 'efectivo', null, pg_temp.cuenta('T-Otro banco'));
select results_eq(
  $$select cuenta_id, metodo::text from public.pagos where id = (select id from t where clave = 'pago_ob')$$,
  $$select pg_temp.cuenta('T-Otro banco'), 'transferencia'$$,
  'con cuenta de banco, el pago queda como transferencia aunque digan efectivo'
);
select is(pg_temp.saldo('T-Caja'), 1075.00::numeric, 'el cobro en efectivo sube la caja');
select is(pg_temp.saldo('T-Banco'), 5050.00::numeric, 'la transferencia sube el banco');
select is(pg_temp.saldo('T-Otro banco'), 25.00::numeric, 'el pago con cuenta sube esa cuenta');

-- Pago inicial por JSON con cuenta.
insert into t select 'ped2', id from public.crear_pedido(
  (select id from t where clave = 'cli'), pg_temp.lineas('C-Pollo', '2'), null, null, 'recoge', 0, null,
  jsonb_build_object('cuenta_id', pg_temp.cuenta('T-Otro banco'))
);
select results_eq(
  $$select cuenta_id, metodo::text, monto from public.pagos where pedido_id = (select id from t where clave = 'ped2')$$,
  $$select pg_temp.cuenta('T-Otro banco'), 'transferencia', 100.00::numeric$$,
  'FR-041: "pagado" al crear con cuenta (sin método) cobra el total a esa cuenta'
);
select is(pg_temp.saldo('T-Otro banco'), 125.00::numeric, 'el pago inicial cuenta en el saldo');

select lives_ok(
  format('select public.anular_pago(%L)', (select id from t where clave = 'pago_ef')),
  'anular un cobro'
);
select is(pg_temp.saldo('T-Caja'), 1000.00::numeric, 'un cobro anulado ya no cuenta');

-- Un movimiento de antes del inicio no cuenta: ya estaba en el saldo inicial.
insert into t select 'viejo', id from public.registrar_pago(
  (select id from t where clave = 'ped'), 10, null, public.hoy() - 5, pg_temp.cuenta('T-Caja'));
select is(pg_temp.saldo('T-Caja'), 1000.00::numeric, 'BR-014: lo anterior a la fecha de inicio no cuenta');

-- ---------- abonos (FR-043) ----------
insert into t select 'ped3', id from public.crear_pedido((select id from t where clave = 'cli'), pg_temp.lineas('C-Pollo', '4'));
insert into t select 'abono', id from public.registrar_abono(
  (select id from t where clave = 'cli'), 120, null, null, null, pg_temp.cuenta('T-Otro banco'));
select results_eq(
  $$select distinct cuenta_id, metodo::text from public.pagos where abono_id = (select id from t where clave = 'abono')$$,
  $$select pg_temp.cuenta('T-Otro banco'), 'transferencia'$$,
  'los pagos que reparte un abono van a la cuenta del abono'
);
select is(pg_temp.saldo('T-Otro banco'), 245.00::numeric, 'el abono cuenta una vez en el saldo');
select is(
  (select count(*)::int from public.v_movimientos_cuentas where origen = 'abono' and id = (select id from t where clave = 'abono')),
  1, 'el abono es una sola fila en los movimientos'
);

-- ---------- gastos y compras ----------
select lives_ok(
  $$insert into public.gastos (categoria_id, monto, fecha, descripcion)
    select id, 200, public.hoy(), 'G-Gas' from public.categorias_gasto where nombre = 'Gas'$$,
  'un gasto sin cuenta se puede registrar'
);
select is(
  (select cuenta_id from public.gastos where descripcion = 'G-Gas'), pg_temp.cuenta('T-Caja'),
  'sin cuenta, el gasto sale del efectivo'
);
select lives_ok(
  format($$insert into public.gastos (categoria_id, monto, fecha, descripcion, cuenta_id)
    select id, 300, public.hoy(), 'G-Empaques', %L from public.categorias_gasto where nombre = 'Empaques'$$,
    pg_temp.cuenta('T-Banco')),
  'un gasto pagado desde el banco'
);
select is(pg_temp.saldo('T-Caja'), 800.00::numeric, 'el gasto baja la caja');
select is(pg_temp.saldo('T-Banco'), 4750.00::numeric, 'el gasto con cuenta baja esa cuenta');
select lives_ok(
  format($$update public.gastos set cuenta_id = %L where descripcion = 'G-Gas'$$, pg_temp.cuenta('T-Banco')),
  'la cuenta de un gasto se puede corregir'
);
select is(pg_temp.saldo('T-Caja'), 1000.00::numeric, 'al corregir, sale de la caja...');
select is(pg_temp.saldo('T-Banco'), 4550.00::numeric, '...y entra en el banco');

insert into public.ingredientes (nombre, unidad) values ('C-Harina', 'lb');
select lives_ok(
  format('select public.registrar_compra(%L, 10, 400, null, %L)',
    (select id from public.ingredientes where nombre = 'C-Harina'), pg_temp.cuenta('T-Banco')),
  'una compra pagada desde el banco'
);
select is(pg_temp.saldo('T-Banco'), 4150.00::numeric, 'el gasto de la compra sale de la cuenta elegida');

-- ---------- entradas, salidas, retiros y aportes (FR-092, FR-093, BR-015) ----------
select lives_ok(
  format($$select public.registrar_movimiento_cuenta(%L, 'entrada', 500, null, 'Préstamo')$$, pg_temp.cuenta('T-Caja')),
  'FR-092: registrar una entrada'
);
select lives_ok(
  format($$select public.registrar_movimiento_cuenta(%L, 'salida', 150)$$, pg_temp.cuenta('T-Caja')),
  'FR-092: registrar una salida'
);
insert into t select 'retiro', id from public.registrar_movimiento_cuenta(
  pg_temp.cuenta('T-Caja'), 'retiro', 300, null, null, '22222222-2222-4222-8222-222222222222');
select results_eq(
  $$select monto, dueno_id from public.movimientos_cuenta where id = (select id from t where clave = 'retiro')$$,
  $$values (-300.00::numeric, '22222222-2222-4222-8222-222222222222'::uuid)$$,
  'FR-093: el retiro guarda el dueño y sale con signo negativo'
);
insert into t select 'aporte', id from public.registrar_movimiento_cuenta(pg_temp.cuenta('T-Caja'), 'aporte', 100);
select is(
  (select dueno_id from public.movimientos_cuenta where id = (select id from t where clave = 'aporte')),
  '11111111-1111-4111-8111-111111111111'::uuid, 'sin dueño, el aporte es de quien lo registra'
);
select is(pg_temp.saldo('T-Caja'), 1150.00::numeric, '1000 + 500 − 150 − 300 + 100');
select throws_ok(
  format($$select public.registrar_movimiento_cuenta(%L, 'salida', 0)$$, pg_temp.cuenta('T-Caja')),
  '22023', 'El monto debe ser mayor que cero.', 'monto 0: rechazado'
);
select throws_ok(
  format($$select public.registrar_movimiento_cuenta(%L, 'ajuste', 10)$$, pg_temp.cuenta('T-Caja')),
  '22023', 'Elige si es una entrada, una salida, un retiro o un aporte.', 'un ajuste solo sale de cuadrar'
);

-- ---------- transferencias (FR-094) ----------
insert into t select 'transf', public.transferir_entre_cuentas(pg_temp.cuenta('T-Caja'), pg_temp.cuenta('T-Banco'), 1000);
select results_eq(
  $$select pg_temp.saldo('T-Caja'), pg_temp.saldo('T-Banco')$$,
  $$values (150.00::numeric, 5150.00::numeric)$$,
  'FR-094: mover RD$1,000 de la caja al banco'
);
select throws_ok(
  format('select public.transferir_entre_cuentas(%L, %L, 10)', pg_temp.cuenta('T-Caja'), pg_temp.cuenta('T-Caja')),
  '22023', 'Elige dos cuentas distintas.', 'no se transfiere a la misma cuenta'
);
select lives_ok(
  format('select public.anular_movimiento_cuenta(%L)',
    (select id from public.movimientos_cuenta where transferencia_id = (select id from t where clave = 'transf') and monto > 0)),
  'anular una transferencia desde cualquiera de sus patas'
);
select results_eq(
  $$select pg_temp.saldo('T-Caja'), pg_temp.saldo('T-Banco')$$,
  $$values (1150.00::numeric, 4150.00::numeric)$$,
  'al anularla, se deshacen las dos patas'
);

-- ---------- cuadre (FR-095) ----------
select is(public.cuadrar_cuenta(pg_temp.cuenta('T-Caja'), 1100), -50.00::numeric, 'FR-095: faltan RD$50');
select is(pg_temp.saldo('T-Caja'), 1100.00::numeric, 'después del cuadre, el saldo es lo contado');
select is(public.cuadrar_cuenta(pg_temp.cuenta('T-Caja'), 1100), 0.00::numeric, 'si ya cuadra, devuelve 0');
select is(
  (select count(*)::int from public.movimientos_cuenta where cuenta_id = pg_temp.cuenta('T-Caja') and tipo = 'ajuste'),
  1, '...y no agrega otro ajuste'
);

-- ---------- cuentas desactivadas y actividad ----------
update public.cuentas set activo = false where nombre = 'T-Otro banco';
select throws_ok(
  format($$select public.registrar_movimiento_cuenta(%L, 'entrada', 10)$$, pg_temp.cuenta('T-Otro banco')),
  '22023', 'La cuenta T-Otro banco está desactivada.', 'una cuenta desactivada no recibe movimientos'
);
select is(
  (select despues ->> 'cuenta' from public.actividad where entidad = 'pago' and entidad_id = (select id from t where clave = 'pago_ob')::text),
  'T-Otro banco', 'Actividad: el pago dice a qué cuenta entró'
);
select is(
  (select despues ->> 'dueno' from public.actividad where entidad = 'movimiento_cuenta' and entidad_id = (select id from t where clave = 'retiro')::text),
  'María', 'Actividad: el retiro dice qué dueño retiró'
);

-- ---------- seguridad: sin perfil no se ve ni se escribe nada ----------
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
select is((select count(*)::int from public.v_saldos_cuentas), 0, 'el intruso no ve ninguna cuenta');
select throws_ok(
  format($$select public.registrar_movimiento_cuenta(%L, 'entrada', 10)$$, (select id from t where clave = 'cli')),
  '42501', null, 'el intruso no registra movimientos'
);

select * from finish();
rollback;
