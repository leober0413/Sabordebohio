-- FR-074, BR-016 · Ventas del período por fecha de entrega (entregados y por entregar).
-- Usa marzo de 2030 para no mezclarse con los datos del seed.
begin;
select plan(7);

create function pg_temp.lineas(variadic args text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object(
    'producto_id', (select id from public.productos where nombre = args[i]),
    'cantidad', args[i + 1]::int))
  from generate_subscripts(args, 1) i where i % 2 = 1
$$;
create function pg_temp.ventas() returns jsonb language sql as
  $$ select public.resumen_financiero('2030-03-01', '2030-03-31') -> 'ventas' $$;
create temp table t (clave text primary key, id uuid);
grant execute on all functions in schema pg_temp to authenticated;
grant all on t to authenticated;

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- Lista del seed: 4 uds = 200, 6 uds = 275.
update public.config_precios set precio_suelta = 50, precio_docena = 550, minimo_docena = 6, redondeo = 1 where grupo = 'cruda';
insert into public.productos (nombre, orden) values ('V-Pollo', 99);
with c as (insert into public.clientes (nombre) values ('Cliente Ventas') returning id) insert into t select 'cli', id from c;

select is(
  pg_temp.ventas(),
  '{"total": 0, "pedidos": 0, "pagado": 0, "por_cobrar": 0, "entregado": 0, "entregado_pedidos": 0,
    "entregado_por_cobrar": 0, "por_entregar": 0, "por_entregar_pedidos": 0, "por_entregar_por_cobrar": 0}'::jsonb,
  'sin pedidos en el período, todo en 0'
);

-- A: 275, entregado y pagado completo.
select public.cambiar_estado(
  (public.crear_pedido((select id from t where clave = 'cli'), pg_temp.lineas('V-Pollo', '6'), '2030-03-05')).id,
  'entregado', false, '{"metodo":"efectivo"}');
-- B: 200, entregado; pagó 50 → debe 150.
insert into t select 'b', id from public.crear_pedido((select id from t where clave = 'cli'), pg_temp.lineas('V-Pollo', '4'), '2030-03-10');
select public.cambiar_estado((select id from t where clave = 'b'), 'entregado');
select public.registrar_pago((select id from t where clave = 'b'), 50, 'efectivo');
-- C: 275 + delivery 100 = 375, pendiente; adelantó 100 → debe 275.
select public.crear_pedido(
  (select id from t where clave = 'cli'), pg_temp.lineas('V-Pollo', '6'), '2030-03-20', null, 'delivery', 100, null,
  '{"metodo":"transferencia","monto":100}');
-- D: 200, listo, sin pagar.
select public.cambiar_estado(
  (public.crear_pedido((select id from t where clave = 'cli'), pg_temp.lineas('V-Pollo', '4'), '2030-03-25')).id,
  'listo');
-- E: cancelado (no cuenta). F: de abril (no cuenta).
select public.cambiar_estado(
  (public.crear_pedido((select id from t where clave = 'cli'), pg_temp.lineas('V-Pollo', '4'), '2030-03-12')).id,
  'cancelado');
select public.crear_pedido((select id from t where clave = 'cli'), pg_temp.lineas('V-Pollo', '4'), '2030-04-01');

select results_eq(
  $$select (pg_temp.ventas() ->> 'total')::numeric, (pg_temp.ventas() ->> 'pedidos')::int$$,
  $$values (1050::numeric, 4)$$,
  'BR-016: total = entregados + por entregar (275 + 200 + 375 + 200), sin cancelados ni otros meses'
);
select results_eq(
  $$select (pg_temp.ventas() ->> 'pagado')::numeric, (pg_temp.ventas() ->> 'por_cobrar')::numeric$$,
  $$values (425::numeric, 625::numeric)$$,
  'ya pagado (incluye adelantos) y lo que falta por cobrar'
);
select results_eq(
  $$select (pg_temp.ventas() ->> 'entregado')::numeric, (pg_temp.ventas() ->> 'entregado_pedidos')::int,
           (pg_temp.ventas() ->> 'entregado_por_cobrar')::numeric$$,
  $$values (475::numeric, 2, 150::numeric)$$,
  'entregados: RD$475 en 2 pedidos, deben RD$150'
);
select results_eq(
  $$select (pg_temp.ventas() ->> 'por_entregar')::numeric, (pg_temp.ventas() ->> 'por_entregar_pedidos')::int,
           (pg_temp.ventas() ->> 'por_entregar_por_cobrar')::numeric$$,
  $$values (575::numeric, 2, 475::numeric)$$,
  'por entregar (pendientes y listos): RD$575 en 2 pedidos, deben RD$475'
);
select is(
  (public.resumen_financiero('2030-03-01', '2030-03-31') ->> 'vendido')::numeric, 0::numeric,
  '"Vendido" sigue contando por el día real de entrega (hoy, no marzo)'
);
select is(
  (public.resumen_financiero('2030-04-01', '2030-04-30') -> 'ventas' ->> 'por_entregar')::numeric, 200::numeric,
  'el pedido de abril cuenta en abril'
);

select * from finish();
rollback;
