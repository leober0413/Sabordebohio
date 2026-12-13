-- Hojuelas y catibías fritas (BR-013, FR-005, FR-006): precios por grupo,
-- pedidos mixtos, stock y tandas. Los casos de precio son los de
-- docs/testing.md y src/lib/precio.test.ts.
begin;
select plan(31);

create function pg_temp.prod(text) returns uuid language sql as
  $$ select id from public.productos where nombre = $1 $$;
create function pg_temp.stock(text) returns int language sql as
  $$ select stock from public.v_stock_productos where nombre = $1 $$;
-- Línea: (nombre, cantidad, frita)
create function pg_temp.l(text, int, boolean default false) returns jsonb language sql as
  $$ select jsonb_build_object('producto_id', pg_temp.prod($1), 'cantidad', $2, 'frita', $3) $$;

grant execute on all functions in schema pg_temp to authenticated;
create temp table t (clave text primary key, id uuid, version int);
grant all on t to authenticated;
insert into t (clave, id) select 'cliente', id from public.clientes where nombre = 'María Pérez';

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- Listas de la tabla de casos.
update public.config_precios set precio_suelta = 50, precio_docena = 550, minimo_docena = 6, redondeo = 1 where grupo = 'cruda';
update public.config_precios set precio_suelta = 65, precio_docena = 750, minimo_docena = 6, redondeo = 1 where grupo = 'frita';
update public.config_precios set precio_suelta = null, precio_docena = 450, minimo_docena = 6, redondeo = 1 where grupo = 'hojuela';

-- ---------- listas iniciales ----------
reset role;
select results_eq(
  $$select grupo::text, precio_suelta, precio_docena, minimo_docena, multiplo from public.config_precios order by id$$,
  $$values ('cruda', 50.00::numeric, 550.00::numeric, 6, 1),
           ('frita', 65.00::numeric, 750.00::numeric, 6, 1),
           ('hojuela', null::numeric, 450.00::numeric, 6, 6)$$,
  'tres listas: crudas, fritas (65 / 750) y hojuelas (450, de 6 en 6)'
);
select is(
  (select tipo::text from public.productos where nombre = 'Hojuelas'), 'hojuela',
  'la migración crea el producto Hojuelas'
);
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
set local role authenticated;

-- ---------- calcular_precio: fritas ----------
select is((select subtotal from public.calcular_precio(1, 'frita')), 65.00::numeric, 'fritas: 1 → 65');
select is((select subtotal from public.calcular_precio(5, 'frita')), 325.00::numeric, 'fritas: 5 → 325');
select is((select subtotal from public.calcular_precio(6, 'frita')), 375.00::numeric, 'fritas: 6 → 375 (media docena)');
select is((select subtotal from public.calcular_precio(7, 'frita')), 438.00::numeric, 'fritas: 7 → 438 (437.5 redondea hacia arriba)');
select is((select subtotal from public.calcular_precio(12, 'frita')), 750.00::numeric, 'fritas: 12 → 750');

-- ---------- calcular_precio: hojuelas ----------
select is((select subtotal from public.calcular_precio(6, 'hojuela')), 225.00::numeric, 'hojuelas: 6 → 225');
select is((select subtotal from public.calcular_precio(12, 'hojuela')), 450.00::numeric, 'hojuelas: 12 → 450');
select is((select subtotal from public.calcular_precio(18, 'hojuela')), 675.00::numeric, 'hojuelas: 18 → 675');
select throws_ok(
  $$select * from public.calcular_precio(3, 'hojuela')$$, '22023',
  'Las hojuelas se venden de 6 en 6: 3 no se puede.', 'hojuelas: 3 → error'
);
select throws_ok(
  $$select * from public.calcular_precio(8, 'hojuela')$$, '22023',
  'Las hojuelas se venden de 6 en 6: 8 no se puede.', 'hojuelas: 8 → error'
);
select is((select subtotal from public.calcular_precio(6)), 275.00::numeric, 'sin grupo sigue siendo crudas: 6 → 275');

-- ---------- pedidos mixtos ----------
insert into public.productos (nombre, orden) values ('T-Pollo', 91), ('T-Res', 92);

-- 6 crudas + 6 fritas + 6 hojuelas: cada grupo por separado → 275 + 375 + 225.
insert into t (clave, id, version)
select 'mixto', id, version from public.crear_pedido(
  (select id from t where clave = 'cliente'),
  jsonb_build_array(pg_temp.l('T-Pollo', 6), pg_temp.l('T-Pollo', 6, true), pg_temp.l('Hojuelas', 6))
);
select results_eq(
  $$select unidades, subtotal, tarifa::text, precio_docena_aplicado from public.pedidos where id = (select id from t where clave = 'mixto')$$,
  $$values (18, 875.00::numeric, 'docena', 550.00::numeric)$$,
  '6 crudas + 6 fritas + 6 hojuelas → 875; la tarifa de antes es la de las crudas'
);
select results_eq(
  $$select e ->> 'grupo', (e ->> 'unidades')::int, e ->> 'tarifa', (e ->> 'subtotal')::numeric
    from public.pedidos, jsonb_array_elements(precios) e where id = (select id from t where clave = 'mixto')$$,
  $$values ('cruda', 6, 'docena', 275.00::numeric), ('frita', 6, 'docena', 375.00::numeric),
           ('hojuela', 6, 'docena', 225.00::numeric)$$,
  'guarda el precio aplicado por grupo (BR-001)'
);
select results_eq(
  $$select l ->> 'nombre', (l ->> 'cantidad')::int, (l ->> 'frita')::boolean
    from public.v_pedidos, jsonb_array_elements(lineas) l where id = (select id from t where clave = 'mixto')$$,
  $$values ('T-Pollo', 6, false), ('T-Pollo', 6, true), ('Hojuelas', 6, false)$$,
  'el mismo sabor va en dos líneas: cruda y frita'
);

-- 4 crudas + 2 fritas: no se juntan para llegar a la docena → 200 + 130.
select is(
  (select subtotal from public.crear_pedido(
    (select id from t where clave = 'cliente'),
    jsonb_build_array(pg_temp.l('T-Pollo', 4), pg_temp.l('T-Res', 2, true)))),
  330.00::numeric, '4 crudas + 2 fritas → 200 + 130: cada grupo con su tarifa'
);

-- Solo fritas de dos sabores: se suman entre sabores → 12 fritas = 750.
insert into t (clave, id, version)
select 'fritas', id, version from public.crear_pedido(
  (select id from t where clave = 'cliente'),
  jsonb_build_array(pg_temp.l('T-Pollo', 8, true), pg_temp.l('T-Res', 4, true))
);
select results_eq(
  $$select subtotal, tarifa::text from public.pedidos where id = (select id from t where clave = 'fritas')$$,
  $$values (750.00::numeric, null::text)$$,
  '8 + 4 fritas de dos sabores → 750; sin crudas, la tarifa de antes queda vacía'
);

select throws_ok(
  format($$select public.crear_pedido(%L, %L::jsonb)$$, (select id from t where clave = 'cliente'),
    jsonb_build_array(pg_temp.l('Hojuelas', 6, true))),
  '22023', 'Solo las catibías se venden fritas.', 'hojuelas fritas: error'
);
select throws_ok(
  format($$select public.crear_pedido(%L, %L::jsonb)$$, (select id from t where clave = 'cliente'),
    jsonb_build_array(pg_temp.l('Hojuelas', 9))),
  '22023', 'Las hojuelas se venden de 6 en 6: 9 no se puede.', 'pedido con 9 hojuelas: error'
);
select throws_ok(
  format($$select public.crear_pedido(%L, '[{"producto_id":%s,"cantidad":2,"frita":"si"}]'::jsonb)$$,
    (select id from t where clave = 'cliente'), to_jsonb(pg_temp.prod('T-Pollo'))),
  '22023', 'El campo "frita" debe ser verdadero o falso.', 'frita que no es booleano: error'
);

-- actualizar_pedido recalcula por grupos.
update t set version = (select version from public.pedidos where id = t.id) where clave = 'mixto';
select is(
  (select subtotal from public.actualizar_pedido(
    (select id from t where clave = 'mixto'), (select version from t where clave = 'mixto'),
    (select id from t where clave = 'cliente'),
    jsonb_build_array(pg_temp.l('T-Pollo', 12, true), pg_temp.l('Hojuelas', 12)),
    public.hoy())),
  1200.00::numeric, 'editar: 12 fritas + 12 hojuelas → 750 + 450'
);

-- ---------- stock ----------
-- Tanda de hojuelas y de pollo; las fritas no van en tandas. El stock de
-- Hojuelas puede no estar en 0 (lo usan otras pruebas): se mide la diferencia.
insert into t (clave, version) values ('hojuelas_antes', pg_temp.stock('Hojuelas'));
select lives_ok(
  format($$select public.registrar_tanda(%L::jsonb)$$,
    jsonb_build_array(pg_temp.l('T-Pollo', 30), pg_temp.l('Hojuelas', 24))),
  'tanda con hojuelas'
);
select is(
  pg_temp.stock('Hojuelas') - (select version from t where clave = 'hojuelas_antes'), 24,
  'las hojuelas llevan stock'
);
select throws_ok(
  format($$select public.registrar_tanda(%L::jsonb)$$, jsonb_build_array(pg_temp.l('T-Pollo', 6, true))),
  '22023', 'Las fritas no se registran en tandas: se fríen de las catibías hechas.', 'tanda de fritas: error'
);

-- Entregar el mixto editado (12 fritas de pollo + 12 hojuelas).
select lives_ok(
  format($$select public.cambiar_estado(%L, 'entregado')$$, (select id from t where clave = 'mixto')),
  'entregar pedido con fritas y hojuelas'
);
select is(pg_temp.stock('T-Pollo'), 18, 'las fritas salen del stock de su sabor: 30 − 12');
select is(
  pg_temp.stock('Hojuelas') - (select version from t where clave = 'hojuelas_antes'), 12,
  'las hojuelas se descuentan: 24 − 12'
);

-- Revertir devuelve todo.
select lives_ok(
  format($$select public.cambiar_estado(%L, 'listo')$$, (select id from t where clave = 'mixto')),
  'revertir la entrega'
);
select is(pg_temp.stock('T-Pollo'), 30, 'revertir reintegra las fritas al sabor');

-- ---------- tipo fijo ----------
-- La app no tiene permiso de update sobre tipo; el trigger protege además al resto.
reset role;
select throws_ok(
  $$update public.productos set tipo = 'catibia' where nombre = 'Hojuelas'$$,
  '22023', 'El tipo de un producto no se puede cambiar.', 'el tipo no se cambia'
);

select * from finish();
rollback;
