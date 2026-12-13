-- Hojuelas y catibías fritas (FR-005, FR-006, BR-013, DEC-009).
--
-- Hasta ahora todo producto era un sabor de catibía y había una sola lista de
-- precios (BR-012). Ahora hay tres grupos de precio que se cobran por separado
-- dentro de un mismo pedido:
--   cruda   → catibías crudas (la lista de siempre, fila 1 de config_precios).
--   frita   → catibías fritas de cualquier sabor: RD$65 la unidad, RD$750 la
--             docena desde 6. Salen del stock del sabor (se fríen las hechas).
--   hojuela → la masa sin relleno: RD$450 la docena, solo de 6 en 6. Es un
--             producto propio con tandas y stock.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.tipo_producto as enum ('catibia', 'hojuela');
create type public.grupo_precio as enum ('cruda', 'frita', 'hojuela');

-- ---------------------------------------------------------------------------
-- productos.tipo
-- ---------------------------------------------------------------------------
alter table public.productos
  add column tipo public.tipo_producto not null default 'catibia';

comment on column public.productos.tipo is
  'catibia: sabor que se vende crudo o frito. hojuela: masa sin relleno, con su propia lista.';

-- Producto "Hojuelas". Si los dueños ya habían creado uno con ese nombre como
-- sabor, pasa a ser hojuela (sus pedidos viejos guardan el precio que tenían).
update public.productos set tipo = 'hojuela'
where lower(trim(nombre)) in ('hojuela', 'hojuelas');

insert into public.productos (nombre, tipo, orden)
select 'Hojuelas', 'hojuela', coalesce(max(orden), 0) + 1 from public.productos
where not exists (select 1 from public.productos where tipo = 'hojuela');

-- El tipo se elige al crear y no se cambia: cambiarlo alteraría cómo se leen
-- los pedidos y el stock pasados.
grant insert (tipo) on table public.productos to authenticated;

create function privado.productos_tipo_fijo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.tipo is distinct from old.tipo then
    raise exception 'El tipo de un producto no se puede cambiar.' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger productos_tipo_fijo
  before update on public.productos
  for each row execute function privado.productos_tipo_fijo();

-- ---------------------------------------------------------------------------
-- config_precios: una fila por grupo.
-- ---------------------------------------------------------------------------
alter table public.config_precios drop constraint config_precios_id_check;
alter table public.config_precios
  add column grupo public.grupo_precio,
  -- Solo se vende en múltiplos de este número (hojuelas: 6). No se edita desde la app.
  add column multiplo int not null default 1 check (multiplo between 1 and 12);

update public.config_precios set grupo = 'cruda' where id = 1;

insert into public.config_precios
  (id, grupo, precio_suelta, precio_docena, minimo_docena, redondeo, multiplo, actualizado_por)
values
  (2, 'frita', 65, 750, 6, 1, 1, null),
  (3, 'hojuela', null, 450, 6, 1, 6, null);

alter table public.config_precios
  alter column grupo set not null,
  add constraint config_precios_grupo_unico unique (grupo),
  add constraint config_precios_id_grupo check (
    (id = 1 and grupo = 'cruda') or (id = 2 and grupo = 'frita') or (id = 3 and grupo = 'hojuela')
  );

comment on table public.config_precios is
  'Una fila por grupo de precio (cruda, frita, hojuela): FR-002, BR-012, BR-013.';

-- ---------------------------------------------------------------------------
-- calcular_precio(unidades, grupo) · BR-012, BR-013
-- Misma regla para cada grupo, con su propia lista:
--   n no múltiplo de `multiplo` → error
--   n < minimo_docena → n × precio_suelta
--   n ≥ minimo_docena → round((n × precio_docena / 12) / redondeo) × redondeo
-- src/lib/precio.ts la replica para mostrarla en vivo (docs/testing.md).
-- ---------------------------------------------------------------------------
drop function public.calcular_precio(int);

create function public.calcular_precio(unidades int, grupo public.grupo_precio default 'cruda')
returns table (
  subtotal numeric(12, 2),
  tarifa public.tarifa_aplicada,
  precio_suelta numeric(12, 2),
  precio_docena numeric(12, 2),
  redondeo int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  cfg public.config_precios;
  v_que text := case grupo when 'frita' then 'fritas' when 'hojuela' then 'hojuelas' else 'catibías' end;
begin
  perform public.exigir_dueno();

  if unidades is null or unidades < 1 then
    raise exception 'El pedido debe tener al menos una catibía.' using errcode = '22023';
  end if;

  select * into strict cfg from public.config_precios c where c.grupo = calcular_precio.grupo;

  if unidades % cfg.multiplo <> 0 then
    raise exception 'Las % se venden de % en %: % no se puede.', v_que, cfg.multiplo, cfg.multiplo, unidades
      using errcode = '22023';
  end if;

  if unidades < cfg.minimo_docena then
    if cfg.precio_suelta is null then
      raise exception 'Configura el precio suelta en Ajustes para vender menos de % %.', cfg.minimo_docena, v_que
        using errcode = '22023';
    end if;
    return query select
      (unidades * cfg.precio_suelta)::numeric(12, 2),
      'suelta'::public.tarifa_aplicada,
      cfg.precio_suelta, cfg.precio_docena, cfg.redondeo;
  else
    return query select
      (round((unidades * cfg.precio_docena / 12) / cfg.redondeo) * cfg.redondeo)::numeric(12, 2),
      'docena'::public.tarifa_aplicada,
      cfg.precio_suelta, cfg.precio_docena, cfg.redondeo;
  end if;
end;
$$;

grant execute on function public.calcular_precio(int, public.grupo_precio) to authenticated;

-- ---------------------------------------------------------------------------
-- pedido_lineas.frita: un sabor puede ir crudo y frito en el mismo pedido.
-- ---------------------------------------------------------------------------
alter table public.pedido_lineas
  add column frita boolean not null default false,
  drop constraint pedido_lineas_pedido_id_producto_id_key,
  add constraint pedido_lineas_unica unique (pedido_id, producto_id, frita);

-- pedidos.precios: lo que se cobró por grupo (BR-001). Las columnas de tarifa
-- de antes quedan con la tarifa de las crudas, o vacías si el pedido no lleva.
alter table public.pedidos
  add column precios jsonb not null default '[]'::jsonb,
  alter column tarifa drop not null,
  alter column precio_docena_aplicado drop not null,
  alter column redondeo_aplicado drop not null;

comment on column public.pedidos.precios is
  '[{grupo, unidades, tarifa, precio_suelta, precio_docena, redondeo, subtotal}] por grupo (BR-013).';
comment on column public.pedidos.tarifa is 'Tarifa de las crudas; null si el pedido no lleva crudas.';

update public.pedidos set precios = jsonb_build_array(jsonb_build_object(
  'grupo', 'cruda',
  'unidades', unidades,
  'tarifa', tarifa,
  'precio_suelta', precio_suelta_aplicado,
  'precio_docena', precio_docena_aplicado,
  'redondeo', redondeo_aplicado,
  'subtotal', subtotal
));

-- ---------------------------------------------------------------------------
-- Interno: valida y normaliza líneas [{producto_id, cantidad, frita?}, ...].
-- ---------------------------------------------------------------------------
drop function privado.leer_lineas(jsonb, boolean);

create function privado.leer_lineas(p_lineas jsonb, p_solo_activos boolean)
returns table (producto_id uuid, cantidad int, frita boolean)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_inactivo text;
begin
  if p_lineas is null or jsonb_typeof(p_lineas) <> 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'Agrega al menos una catibía.' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_lineas) e
    where (e ->> 'producto_id') is null
       or (e ->> 'cantidad') is null
       or (e ->> 'cantidad') !~ '^\d+$'
  ) then
    raise exception 'Las cantidades deben ser números enteros.' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_lineas) e
    where e ? 'frita' and jsonb_typeof(e -> 'frita') not in ('boolean', 'null')
  ) then
    raise exception 'El campo "frita" debe ser verdadero o falso.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_lineas) e
    left join public.productos p on p.id = (e ->> 'producto_id')::uuid
    where p.id is null
  ) then
    raise exception 'Uno de los sabores no existe.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_lineas) e
    join public.productos p on p.id = (e ->> 'producto_id')::uuid
    where coalesce((e ->> 'frita')::boolean, false) and p.tipo <> 'catibia'
  ) then
    raise exception 'Solo las catibías se venden fritas.' using errcode = '22023';
  end if;

  if p_solo_activos then
    select p.nombre into v_inactivo
    from jsonb_array_elements(p_lineas) e
    join public.productos p on p.id = (e ->> 'producto_id')::uuid
    where not p.activo
    limit 1;
    if v_inactivo is not null then
      raise exception 'El sabor "%" está desactivado.', v_inactivo using errcode = '22023';
    end if;
  end if;

  -- Suma repetidos (mismo sabor y misma forma) y descarta cantidades en 0.
  return query
    select
      (e ->> 'producto_id')::uuid,
      sum((e ->> 'cantidad')::int)::int,
      coalesce((e ->> 'frita')::boolean, false)
    from jsonb_array_elements(p_lineas) e
    group by 1, 3
    having sum((e ->> 'cantidad')::int) > 0;

  if not found then
    raise exception 'Agrega al menos una catibía.' using errcode = '22023';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Interno: precio de un pedido por grupos (BR-002, BR-013).
-- Recibe las líneas ya normalizadas y devuelve unidades, subtotal, el detalle
-- por grupo y la tarifa de las crudas (para las columnas de antes).
-- ---------------------------------------------------------------------------
create function privado.cotizar(p_lineas jsonb)
returns table (
  unidades int,
  subtotal numeric(12, 2),
  precios jsonb,
  cruda_tarifa public.tarifa_aplicada,
  cruda_precio_suelta numeric(12, 2),
  cruda_precio_docena numeric(12, 2),
  cruda_redondeo int
)
language plpgsql
stable
set search_path = ''
as $$
declare
  g record;
  p record;
begin
  unidades := 0;
  subtotal := 0;
  precios := '[]'::jsonb;

  for g in
    select
      (case
        when pr.tipo = 'hojuela' then 'hojuela'
        when l.frita then 'frita'
        else 'cruda'
      end)::public.grupo_precio as grupo,
      sum(l.cantidad)::int as n
    from jsonb_to_recordset(p_lineas) as l(producto_id uuid, cantidad int, frita boolean)
    join public.productos pr on pr.id = l.producto_id
    group by 1
    order by 1
  loop
    select * into p from public.calcular_precio(g.n, g.grupo);
    unidades := unidades + g.n;
    subtotal := subtotal + p.subtotal;
    precios := precios || jsonb_build_object(
      'grupo', g.grupo,
      'unidades', g.n,
      'tarifa', p.tarifa,
      'precio_suelta', p.precio_suelta,
      'precio_docena', p.precio_docena,
      'redondeo', p.redondeo,
      'subtotal', p.subtotal
    );
    if g.grupo = 'cruda' then
      cruda_tarifa := p.tarifa;
      cruda_precio_suelta := p.precio_suelta;
      cruda_precio_docena := p.precio_docena;
      cruda_redondeo := p.redondeo;
    end if;
  end loop;

  return next;
end;
$$;

-- ---------------------------------------------------------------------------
-- crear_pedido y actualizar_pedido: mismas firmas, ahora con grupos.
-- ---------------------------------------------------------------------------
create or replace function public.crear_pedido(
  p_cliente_id uuid,
  p_lineas jsonb,
  p_fecha_entrega date default null,
  p_hora_entrega time default null,
  p_tipo_entrega public.tipo_entrega default 'recoge',
  p_costo_envio numeric default 0,
  p_notas text default null,
  p_pago jsonb default null
)
returns public.pedidos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido public.pedidos;
  v_lineas jsonb;
  v_precio record;
  v_envio numeric(12, 2);
begin
  perform public.exigir_dueno();

  if not exists (select 1 from public.clientes c where c.id = p_cliente_id and c.activo) then
    raise exception 'Elige un cliente.' using errcode = '22023';
  end if;

  select jsonb_agg(to_jsonb(l)) into v_lineas from privado.leer_lineas(p_lineas, true) l;
  select * into v_precio from privado.cotizar(v_lineas);

  v_envio := case when p_tipo_entrega = 'delivery' then coalesce(p_costo_envio, 0) else 0 end;
  if v_envio < 0 then
    raise exception 'El costo de envío no puede ser negativo.' using errcode = '22023';
  end if;

  insert into public.pedidos (
    cliente_id, fecha_entrega, hora_entrega, tipo_entrega, costo_envio, notas,
    unidades, tarifa, precio_suelta_aplicado, precio_docena_aplicado, redondeo_aplicado,
    precios, subtotal, total
  ) values (
    p_cliente_id, coalesce(p_fecha_entrega, public.hoy()), p_hora_entrega,
    coalesce(p_tipo_entrega, 'recoge'), v_envio, nullif(trim(p_notas), ''),
    v_precio.unidades, v_precio.cruda_tarifa, v_precio.cruda_precio_suelta,
    v_precio.cruda_precio_docena, v_precio.cruda_redondeo,
    v_precio.precios, v_precio.subtotal, v_precio.subtotal + v_envio
  )
  returning * into v_pedido;

  insert into public.pedido_lineas (pedido_id, producto_id, cantidad, frita)
  select v_pedido.id, l.producto_id, l.cantidad, l.frita
  from jsonb_to_recordset(v_lineas) as l(producto_id uuid, cantidad int, frita boolean);

  -- Pago inicial opcional: {"metodo": ..., "monto": null = total, "fecha": ...}.
  if p_pago is not null then
    perform privado.pagar_desde_json(v_pedido.id, p_pago);
  end if;

  return v_pedido;
end;
$$;

create or replace function public.actualizar_pedido(
  p_id uuid,
  p_version int,
  p_cliente_id uuid,
  p_lineas jsonb,
  p_fecha_entrega date,
  p_hora_entrega time default null,
  p_tipo_entrega public.tipo_entrega default 'recoge',
  p_costo_envio numeric default 0,
  p_notas text default null
)
returns public.pedidos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido public.pedidos;
  v_lineas jsonb;
  v_precio record;
  v_envio numeric(12, 2);
  v_pagado numeric(12, 2);
begin
  perform public.exigir_dueno();

  select * into v_pedido from public.pedidos where id = p_id for update;
  if not found then
    raise exception 'El pedido no existe.' using errcode = '22023';
  end if;
  if v_pedido.version <> p_version then
    raise exception 'El pedido fue modificado por otra persona. Recarga para ver los cambios.'
      using errcode = '22023';
  end if;
  if v_pedido.estado not in ('pendiente', 'listo') then
    raise exception 'Un pedido entregado o cancelado no se puede editar.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.clientes c where c.id = p_cliente_id) then
    raise exception 'Elige un cliente.' using errcode = '22023';
  end if;

  -- Sabores desactivados se permiten si ya estaban en el pedido.
  select jsonb_agg(to_jsonb(l)) into v_lineas from privado.leer_lineas(p_lineas, false) l;
  if exists (
    select 1 from jsonb_to_recordset(v_lineas) as l(producto_id uuid, cantidad int)
    join public.productos p on p.id = l.producto_id
    where not p.activo
      and not exists (
        select 1 from public.pedido_lineas pl where pl.pedido_id = p_id and pl.producto_id = l.producto_id
      )
  ) then
    raise exception 'No puedes agregar un sabor desactivado.' using errcode = '22023';
  end if;

  select * into v_precio from privado.cotizar(v_lineas);

  v_envio := case when p_tipo_entrega = 'delivery' then coalesce(p_costo_envio, 0) else 0 end;
  if v_envio < 0 then
    raise exception 'El costo de envío no puede ser negativo.' using errcode = '22023';
  end if;

  v_pagado := privado.pagado_pedido(p_id);
  if v_precio.subtotal + v_envio < v_pagado then
    raise exception 'El nuevo total (%) es menor que lo ya pagado (%). Anula un pago primero.',
      privado.rd(v_precio.subtotal + v_envio), privado.rd(v_pagado) using errcode = '22023';
  end if;

  update public.pedidos set
    cliente_id = p_cliente_id,
    fecha_entrega = coalesce(p_fecha_entrega, v_pedido.fecha_entrega),
    hora_entrega = p_hora_entrega,
    tipo_entrega = coalesce(p_tipo_entrega, 'recoge'),
    costo_envio = v_envio,
    notas = nullif(trim(p_notas), ''),
    unidades = v_precio.unidades,
    tarifa = v_precio.cruda_tarifa,
    precio_suelta_aplicado = v_precio.cruda_precio_suelta,
    precio_docena_aplicado = v_precio.cruda_precio_docena,
    redondeo_aplicado = v_precio.cruda_redondeo,
    precios = v_precio.precios,
    subtotal = v_precio.subtotal,
    total = v_precio.subtotal + v_envio
  where id = p_id
  returning * into v_pedido;

  delete from public.pedido_lineas where pedido_id = p_id;
  insert into public.pedido_lineas (pedido_id, producto_id, cantidad, frita)
  select p_id, l.producto_id, l.cantidad, l.frita
  from jsonb_to_recordset(v_lineas) as l(producto_id uuid, cantidad int, frita boolean);

  return v_pedido;
end;
$$;

-- ---------------------------------------------------------------------------
-- registrar_tanda: las fritas no se producen por tanda.
-- cambiar_estado no cambia: descuenta cada línea del stock de su producto, así
-- que las fritas salen del stock de su sabor (BR-013).
-- ---------------------------------------------------------------------------
create or replace function public.registrar_tanda(
  p_lineas jsonb,
  p_fecha date default null,
  p_notas text default null
)
returns public.tandas
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tanda public.tandas;
  v_lineas jsonb;
begin
  perform public.exigir_dueno();

  select jsonb_agg(to_jsonb(l)) into v_lineas from privado.leer_lineas(p_lineas, true) l;
  if exists (select 1 from jsonb_to_recordset(v_lineas) as l(frita boolean) where l.frita) then
    raise exception 'Las fritas no se registran en tandas: se fríen de las catibías hechas.'
      using errcode = '22023';
  end if;

  insert into public.tandas (fecha, notas)
  values (coalesce(p_fecha, public.hoy()), nullif(trim(p_notas), ''))
  returning * into v_tanda;

  insert into public.movimientos_producto (producto_id, cantidad, tipo, tanda_id)
  select l.producto_id, l.cantidad, 'tanda', v_tanda.id
  from jsonb_to_recordset(v_lineas) as l(producto_id uuid, cantidad int);

  return v_tanda;
end;
$$;

-- ---------------------------------------------------------------------------
-- Vistas. v_pedidos se vuelve a crear porque pe.* ganó una columna, y con ella
-- v_saldos_clientes, que depende de ella.
-- ---------------------------------------------------------------------------
drop view public.v_saldos_clientes;
drop view public.v_pedidos;

create view public.v_pedidos
with (security_invoker = true)
as
select
  pe.*,
  c.nombre as cliente_nombre,
  c.telefono as cliente_telefono,
  (pe.estado in ('pendiente', 'listo') and pe.fecha_entrega < public.hoy()) as atrasado,
  coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'producto_id', l.producto_id,
          'nombre', pr.nombre,
          'cantidad', l.cantidad,
          'frita', l.frita,
          'tipo', pr.tipo
        )
        order by pr.tipo, l.frita, pr.orden, pr.nombre
      )
      from public.pedido_lineas l
      join public.productos pr on pr.id = l.producto_id
      where l.pedido_id = pe.id
    ),
    '[]'::jsonb
  ) as lineas,
  pg.pagado,
  (pe.total - pg.pagado)::numeric(12, 2) as saldo,
  (case
    when pg.pagado >= pe.total then 'pagado'
    when pg.pagado > 0 then 'parcial'
    else 'pendiente'
  end)::public.estado_pago as estado_pago
from public.pedidos pe
join public.clientes c on c.id = pe.cliente_id
cross join lateral (
  select coalesce(sum(p.monto), 0)::numeric(12, 2) as pagado
  from public.pagos p
  where p.pedido_id = pe.id and p.anulado_en is null
) pg;

create view public.v_saldos_clientes
with (security_invoker = true)
as
select
  c.id,
  c.nombre,
  c.telefono,
  c.activo,
  coalesce(sum(v.saldo) filter (where v.estado = 'entregado'), 0)::numeric(12, 2) as saldo_fiado,
  coalesce(sum(v.saldo) filter (where v.estado <> 'cancelado'), 0)::numeric(12, 2) as saldo_total,
  count(*) filter (where v.estado = 'entregado' and v.saldo > 0)::int as pedidos_fiados,
  min(v.fecha_entrega) filter (where v.estado = 'entregado' and v.saldo > 0) as fiado_desde
from public.clientes c
left join public.v_pedidos v on v.cliente_id = c.id
group by c.id;

revoke all on table public.v_pedidos, public.v_saldos_clientes from anon, authenticated;
grant select on table public.v_pedidos, public.v_saldos_clientes to authenticated;

-- El tipo, para separar sabores y hojuelas en inventario.
create or replace view public.v_stock_productos
with (security_invoker = true)
as
select
  p.id,
  p.nombre,
  p.activo,
  p.orden,
  p.stock_minimo,
  coalesce(sum(m.cantidad), 0)::int as stock,
  (p.stock_minimo is not null and coalesce(sum(m.cantidad), 0) <= p.stock_minimo) as bajo_minimo,
  (coalesce(sum(m.cantidad), 0) < 0) as negativo,
  p.tipo
from public.productos p
left join public.movimientos_producto m on m.producto_id = p.id
group by p.id;

-- ---------------------------------------------------------------------------
-- Actividad: "Pollo" y "Pollo frita" son cantidades distintas.
-- ---------------------------------------------------------------------------
create or replace function privado.cantidades_pedido(p_pedido_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_object_agg(pr.nombre || case when l.frita then ' frita' else '' end, l.cantidad),
    '{}'::jsonb
  )
  from public.pedido_lineas l
  join public.productos pr on pr.id = l.producto_id
  where l.pedido_id = p_pedido_id;
$$;

-- ---------------------------------------------------------------------------
-- resumen_financiero: unidades por producto separando las fritas (FR-071).
-- ---------------------------------------------------------------------------
create or replace function public.resumen_financiero(p_desde date, p_hasta date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_resultado jsonb;
begin
  perform public.exigir_dueno();

  if p_desde is null or p_hasta is null or p_hasta < p_desde then
    raise exception 'El período no es válido.' using errcode = '22023';
  end if;

  with entregados as (
    select pe.id, pe.total, pe.costo_envio
    from public.pedidos pe
    where pe.estado = 'entregado'
      and privado.dia_sd(pe.entregado_en) between p_desde and p_hasta
  ),
  pagos as (
    select p.monto, p.metodo
    from public.pagos p
    where p.anulado_en is null and p.fecha between p_desde and p_hasta
  ),
  gastos as (
    select g.monto, c.nombre as categoria
    from public.gastos g
    join public.categorias_gasto c on c.id = g.categoria_id
    where g.anulado_en is null and g.fecha between p_desde and p_hasta
  ),
  unidades as (
    select pr.nombre, pr.tipo, pr.orden, l.frita, sum(l.cantidad)::int as cantidad
    from public.pedido_lineas l
    join entregados e on e.id = l.pedido_id
    join public.productos pr on pr.id = l.producto_id
    group by pr.nombre, pr.tipo, pr.orden, l.frita
  )
  select jsonb_build_object(
    'desde', p_desde,
    'hasta', p_hasta,
    'vendido', (select coalesce(sum(total), 0) from entregados),
    'envios', (select coalesce(sum(costo_envio), 0) from entregados),
    'pedidos_entregados', (select count(*) from entregados),
    'cobrado', (select coalesce(sum(monto), 0) from pagos),
    'cobrado_efectivo', (select coalesce(sum(monto), 0) from pagos where metodo = 'efectivo'),
    'cobrado_transferencia', (select coalesce(sum(monto), 0) from pagos where metodo = 'transferencia'),
    'por_cobrar', (select coalesce(sum(saldo), 0) from public.v_pedidos where estado = 'entregado' and saldo > 0),
    'gastos', (select coalesce(sum(monto), 0) from gastos),
    'gastos_por_categoria', coalesce(
      (select jsonb_agg(jsonb_build_object('categoria', categoria, 'monto', monto) order by monto desc)
       from (select categoria, sum(monto) as monto from gastos group by categoria) x),
      '[]'::jsonb),
    'unidades_por_sabor', coalesce(
      (select jsonb_agg(
         jsonb_build_object('nombre', nombre, 'cantidad', cantidad, 'frita', frita, 'tipo', tipo)
         order by tipo, frita, orden, nombre)
       from unidades),
      '[]'::jsonb)
  ) into v_resultado;

  return v_resultado || jsonb_build_object(
    'ganancia_aprox', (v_resultado ->> 'vendido')::numeric - (v_resultado ->> 'gastos')::numeric
  );
end;
$$;
