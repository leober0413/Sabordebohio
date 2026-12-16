-- Finanzas · Fase 1: cuentas y saldos. FR-090 a FR-095, BR-014, BR-015, DEC-010.
--
-- Cada peso que entra o sale va a una cuenta (Efectivo, Banreservas, Popular).
-- El saldo no se guarda: es el saldo inicial más lo que entró y menos lo que
-- salió desde la fecha de inicio (BR-014), igual que el stock (BR-007).
--
-- Entra: cobros (pagos de pedidos y abonos), entradas y aportes de dueños.
-- Sale: gastos (incluidas las compras), salidas y retiros de dueños.
-- Las transferencias entre cuentas y los ajustes de cuadre mueven sin ser
-- venta ni gasto. Un retiro de dueño no es gasto: no baja la ganancia (BR-015).

create type public.tipo_cuenta as enum ('efectivo', 'banco');
create type public.tipo_mov_cuenta as enum (
  'entrada', 'salida', 'transferencia', 'ajuste', 'retiro', 'aporte'
);

-- ---------------------------------------------------------------------------
-- Cuentas
-- ---------------------------------------------------------------------------
create table public.cuentas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 1 and 40),
  tipo public.tipo_cuenta not null,
  activo boolean not null default true,
  orden int not null default 0,
  -- Lo que había al empezar el día `inicio`. Sin `inicio`, la cuenta no tiene
  -- saldo todavía (se configura desde la app).
  saldo_inicial numeric(12, 2) not null default 0 check (saldo_inicial >= 0),
  inicio date,
  creado_en timestamptz not null default now(),
  constraint cuentas_saldo_con_inicio check (inicio is not null or saldo_inicial = 0)
);

comment on table public.cuentas is
  'FR-090: dónde está el dinero. La primera cuenta activa de cada tipo (por orden) es la de por defecto.';

create unique index cuentas_nombre_unico on public.cuentas (lower(trim(nombre)));

insert into public.cuentas (nombre, tipo, orden) values
  ('Efectivo', 'efectivo', 1),
  ('Banreservas', 'banco', 2),
  ('Popular', 'banco', 3);

alter table public.cuentas enable row level security;

revoke all on table public.cuentas from anon, authenticated;
grant select on table public.cuentas to authenticated;
-- El tipo no se cambia después: decide si los cobros son efectivo o transferencia.
grant insert (nombre, tipo, orden, saldo_inicial, inicio) on table public.cuentas to authenticated;
grant update (nombre, activo, orden, saldo_inicial, inicio) on table public.cuentas to authenticated;

create policy cuentas_select on public.cuentas
  for select to authenticated using (public.es_dueno());
create policy cuentas_insert on public.cuentas
  for insert to authenticated with check (public.es_dueno());
create policy cuentas_update on public.cuentas
  for update to authenticated using (public.es_dueno()) with check (public.es_dueno());

-- La primera cuenta activa del tipo que corresponde al método.
create function privado.cuenta_por_defecto(p_metodo public.metodo_pago)
returns uuid
language sql
stable
set search_path = ''
as $$
  select c.id from public.cuentas c
  where c.activo
    and c.tipo = case when p_metodo = 'efectivo' then 'efectivo' else 'banco' end::public.tipo_cuenta
  order by c.orden, c.creado_en
  limit 1;
$$;

create function privado.metodo_de_cuenta(p_cuenta_id uuid)
returns public.metodo_pago
language sql
stable
set search_path = ''
as $$
  select case c.tipo when 'efectivo' then 'efectivo' else 'transferencia' end::public.metodo_pago
  from public.cuentas c where c.id = p_cuenta_id;
$$;

-- Valida que la cuenta exista y esté activa.
create function privado.exigir_cuenta_activa(p_cuenta_id uuid)
returns public.cuentas
language plpgsql
stable
set search_path = ''
as $$
declare
  v_cuenta public.cuentas;
begin
  select * into v_cuenta from public.cuentas where id = p_cuenta_id;
  if not found then
    raise exception 'Esa cuenta no existe.' using errcode = '22023';
  end if;
  if not v_cuenta.activo then
    raise exception 'La cuenta % está desactivada.', v_cuenta.nombre using errcode = '22023';
  end if;
  return v_cuenta;
end;
$$;

-- ---------------------------------------------------------------------------
-- cuenta_id en pagos, abonos y gastos. Lo anterior se asigna según el método
-- (efectivo → Efectivo, transferencia → Banreservas; los gastos → Efectivo).
-- Sin disparar la actividad: no es una acción de los dueños.
-- ---------------------------------------------------------------------------
alter table public.pagos add column cuenta_id uuid references public.cuentas (id) on delete restrict;
alter table public.abonos add column cuenta_id uuid references public.cuentas (id) on delete restrict;
alter table public.gastos add column cuenta_id uuid references public.cuentas (id) on delete restrict;

alter table public.pagos disable trigger actividad;
alter table public.abonos disable trigger actividad;
alter table public.gastos disable trigger actividad;

update public.pagos set cuenta_id = privado.cuenta_por_defecto(metodo);
update public.abonos set cuenta_id = privado.cuenta_por_defecto(metodo);
update public.gastos set cuenta_id = privado.cuenta_por_defecto('efectivo');

alter table public.pagos enable trigger actividad;
alter table public.abonos enable trigger actividad;
alter table public.gastos enable trigger actividad;

alter table public.pagos alter column cuenta_id set not null;
alter table public.abonos alter column cuenta_id set not null;
alter table public.gastos alter column cuenta_id set not null;

create index pagos_cuenta on public.pagos (cuenta_id, fecha);
create index abonos_cuenta on public.abonos (cuenta_id, fecha);
create index gastos_cuenta on public.gastos (cuenta_id, fecha);

-- Pagos y abonos: sin cuenta, la de por defecto del método; con cuenta, el
-- método sale de la cuenta (efectivo o transferencia), así nunca se cruzan.
-- Solo los insertan las RPC, que ya verificaron al dueño.
create function privado.asignar_cuenta_pago()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cuenta public.cuentas;
begin
  if new.cuenta_id is null then
    if new.metodo is null then
      raise exception 'Elige dónde entró el pago.' using errcode = '22023';
    end if;
    new.cuenta_id := privado.cuenta_por_defecto(new.metodo);
    if new.cuenta_id is null then
      raise exception 'No hay una cuenta activa de %. Actívala en Cuentas.',
        case when new.metodo = 'efectivo' then 'efectivo' else 'banco' end
        using errcode = '22023';
    end if;
  end if;
  v_cuenta := privado.exigir_cuenta_activa(new.cuenta_id);
  new.metodo := case v_cuenta.tipo when 'efectivo' then 'efectivo' else 'transferencia' end;
  return new;
end;
$$;

create trigger asignar_cuenta before insert on public.pagos
  for each row execute function privado.asignar_cuenta_pago();
create trigger asignar_cuenta before insert on public.abonos
  for each row execute function privado.asignar_cuenta_pago();

-- Gastos: sin cuenta, la de efectivo. Al cambiar de cuenta, la nueva debe estar activa.
-- La app los inserta directo: a quien no es dueño no se le valida nada (así no
-- ve nombres de cuentas) y RLS rechaza la fila después.
create function privado.asignar_cuenta_gasto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.es_dueno() then
    return new;
  end if;
  if new.cuenta_id is null and tg_op = 'UPDATE' then
    new.cuenta_id := old.cuenta_id;
  end if;
  if new.cuenta_id is null then
    new.cuenta_id := privado.cuenta_por_defecto('efectivo');
    if new.cuenta_id is null then
      raise exception 'No hay una cuenta activa de efectivo. Elige de qué cuenta salió.'
        using errcode = '22023';
    end if;
  end if;
  if tg_op = 'INSERT' or new.cuenta_id is distinct from old.cuenta_id then
    perform privado.exigir_cuenta_activa(new.cuenta_id);
  end if;
  return new;
end;
$$;

create trigger asignar_cuenta before insert or update on public.gastos
  for each row execute function privado.asignar_cuenta_gasto();

grant insert (cuenta_id) on table public.gastos to authenticated;
grant update (cuenta_id) on table public.gastos to authenticated;

-- ---------------------------------------------------------------------------
-- Movimientos de cuenta (FR-092 a FR-094). Solo se insertan, por RPC.
-- monto con signo: + entra, − sale.
-- ---------------------------------------------------------------------------
create table public.movimientos_cuenta (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.cuentas (id) on delete restrict,
  tipo public.tipo_mov_cuenta not null,
  monto numeric(12, 2) not null check (monto <> 0),
  fecha date not null,
  descripcion text check (descripcion is null or length(descripcion) <= 200),
  -- El dueño que retira o aporta.
  dueno_id uuid references public.perfiles (id) on delete restrict,
  -- Une las dos patas de una transferencia.
  transferencia_id uuid,
  anulado_en timestamptz,
  creado_en timestamptz not null default now(),
  creado_por uuid not null default auth.uid() references public.perfiles (id) on delete restrict,
  constraint movimientos_cuenta_signo check (
    (tipo in ('entrada', 'aporte') and monto > 0)
    or (tipo in ('salida', 'retiro') and monto < 0)
    or tipo in ('transferencia', 'ajuste')
  ),
  constraint movimientos_cuenta_dueno check ((tipo in ('retiro', 'aporte')) = (dueno_id is not null)),
  constraint movimientos_cuenta_transferencia check (
    (tipo = 'transferencia') = (transferencia_id is not null)
  )
);

create index movimientos_cuenta_cuenta on public.movimientos_cuenta (cuenta_id, fecha);
create index movimientos_cuenta_transferencia on public.movimientos_cuenta (transferencia_id);

alter table public.movimientos_cuenta enable row level security;

revoke all on table public.movimientos_cuenta from anon, authenticated;
grant select on table public.movimientos_cuenta to authenticated;

create policy movimientos_cuenta_select on public.movimientos_cuenta
  for select to authenticated using (public.es_dueno());

-- ---------------------------------------------------------------------------
-- Vistas
-- ---------------------------------------------------------------------------

-- Todo lo que entra o sale de una cuenta, con signo. Un abono es una sola
-- fila (sus pagos repartidos no se repiten); las transferencias, dos.
create view public.v_movimientos_cuentas
with (security_invoker = true)
as
select
  'cobro'::text as origen,
  p.id,
  p.cuenta_id,
  p.fecha,
  p.monto,
  c.nombre as detalle,
  p.pedido_id,
  pe.cliente_id,
  null::uuid as dueno_id,
  null::uuid as transferencia_id,
  p.anulado_en,
  p.creado_en,
  p.creado_por
from public.pagos p
join public.pedidos pe on pe.id = p.pedido_id
join public.clientes c on c.id = pe.cliente_id
where p.abono_id is null
union all
select
  'abono', a.id, a.cuenta_id, a.fecha, a.monto, c.nombre, null, a.cliente_id, null, null,
  a.anulado_en, a.creado_en, a.creado_por
from public.abonos a
join public.clientes c on c.id = a.cliente_id
union all
select
  'gasto', g.id, g.cuenta_id, g.fecha, -g.monto,
  cg.nombre || coalesce(' · ' || nullif(trim(g.descripcion), ''), ''),
  null, null, null, null, g.anulado_en, g.creado_en, g.creado_por
from public.gastos g
join public.categorias_gasto cg on cg.id = g.categoria_id
union all
select
  m.tipo::text, m.id, m.cuenta_id, m.fecha, m.monto, m.descripcion, null, null,
  m.dueno_id, m.transferencia_id, m.anulado_en, m.creado_en, m.creado_por
from public.movimientos_cuenta m;

revoke all on table public.v_movimientos_cuentas from anon, authenticated;
grant select on table public.v_movimientos_cuentas to authenticated;

-- BR-014: saldo = saldo inicial + movimientos no anulados desde `inicio`.
-- null si la cuenta no tiene saldo inicial todavía.
create view public.v_saldos_cuentas
with (security_invoker = true)
as
select
  c.id,
  c.nombre,
  c.tipo,
  c.activo,
  c.orden,
  c.saldo_inicial,
  c.inicio,
  case when c.inicio is null then null else c.saldo_inicial + m.neto end::numeric(12, 2) as saldo,
  m.entradas::numeric(12, 2) as entradas,
  m.salidas::numeric(12, 2) as salidas
from public.cuentas c
cross join lateral (
  select
    coalesce(sum(v.monto), 0) as neto,
    coalesce(sum(v.monto) filter (where v.monto > 0), 0) as entradas,
    coalesce(-sum(v.monto) filter (where v.monto < 0), 0) as salidas
  from public.v_movimientos_cuentas v
  where v.cuenta_id = c.id and v.anulado_en is null and c.inicio is not null and v.fecha >= c.inicio
) m;

revoke all on table public.v_saldos_cuentas from anon, authenticated;
grant select on table public.v_saldos_cuentas to authenticated;

create function privado.saldo_cuenta(p_cuenta_id uuid)
returns numeric
language sql
stable
set search_path = ''
as $$
  select s.saldo from public.v_saldos_cuentas s where s.id = p_cuenta_id;
$$;

-- ---------------------------------------------------------------------------
-- Pagos y abonos con cuenta. Las firmas cambian: se reemplazan (drop + create).
-- crear_pedido y cambiar_estado no cambian: el JSON del pago acepta
-- {"cuenta_id": ...} además de {"metodo": ...}.
-- ---------------------------------------------------------------------------
drop function public.registrar_pago(uuid, numeric, public.metodo_pago, date);
drop function public.registrar_abono(uuid, numeric, public.metodo_pago, date, uuid);
drop function privado.insertar_pago(uuid, numeric, public.metodo_pago, date, uuid);

-- Inserta un pago validando el saldo. Quien llama ya bloqueó el pedido.
create function privado.insertar_pago(
  p_pedido_id uuid,
  p_monto numeric,
  p_metodo public.metodo_pago,
  p_fecha date,
  p_abono_id uuid default null,
  p_cuenta_id uuid default null
)
returns public.pagos
language plpgsql
set search_path = ''
as $$
declare
  v_saldo numeric(12, 2);
  v_pago public.pagos;
begin
  if p_metodo is null and p_cuenta_id is null then
    raise exception 'Elige cómo pagó: efectivo o transferencia.' using errcode = '22023';
  end if;
  if p_monto is null or p_monto <= 0 then
    raise exception 'El monto debe ser mayor que cero.' using errcode = '22023';
  end if;
  if (select estado from public.pedidos where id = p_pedido_id) = 'cancelado' then
    raise exception 'Un pedido cancelado no recibe pagos.' using errcode = '22023';
  end if;
  v_saldo := privado.saldo_pedido(p_pedido_id);
  if p_monto > v_saldo then
    raise exception 'El pago (%) supera el saldo del pedido (%).', privado.rd(p_monto), privado.rd(v_saldo)
      using errcode = '22023';
  end if;

  -- El trigger asignar_cuenta completa la cuenta o el método.
  insert into public.pagos (pedido_id, abono_id, monto, metodo, fecha, cuenta_id)
  values (p_pedido_id, p_abono_id, p_monto, p_metodo, coalesce(p_fecha, public.hoy()), p_cuenta_id)
  returning * into v_pago;
  return v_pago;
end;
$$;

-- Pago desde JSON: {"cuenta_id": ..., "metodo": "efectivo", "monto": null = todo
-- el saldo, "fecha": null = hoy}. Con cuenta_id, el método sale de la cuenta.
create or replace function privado.pagar_desde_json(p_pedido_id uuid, p_pago jsonb)
returns public.pagos
language plpgsql
set search_path = ''
as $$
declare
  v_cuenta uuid := nullif(p_pago ->> 'cuenta_id', '')::uuid;
  v_metodo public.metodo_pago;
begin
  if v_cuenta is null and coalesce(p_pago ->> 'metodo', '') not in ('efectivo', 'transferencia') then
    raise exception 'Elige cómo pagó: efectivo o transferencia.' using errcode = '22023';
  end if;
  if (p_pago ->> 'metodo') in ('efectivo', 'transferencia') then
    v_metodo := (p_pago ->> 'metodo')::public.metodo_pago;
  end if;
  return privado.insertar_pago(
    p_pedido_id,
    coalesce((p_pago ->> 'monto')::numeric, privado.saldo_pedido(p_pedido_id)),
    v_metodo,
    (p_pago ->> 'fecha')::date,
    null,
    v_cuenta
  );
end;
$$;

create function public.registrar_pago(
  p_pedido_id uuid,
  p_monto numeric,
  p_metodo public.metodo_pago,
  p_fecha date default null,
  p_cuenta_id uuid default null
)
returns public.pagos
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir_dueno();
  perform 1 from public.pedidos where id = p_pedido_id for update;
  if not found then
    raise exception 'El pedido no existe.' using errcode = '22023';
  end if;
  return privado.insertar_pago(p_pedido_id, p_monto, p_metodo, p_fecha, null, p_cuenta_id);
end;
$$;

create function public.registrar_abono(
  p_cliente_id uuid,
  p_monto numeric,
  p_metodo public.metodo_pago,
  p_fecha date default null,
  p_pedido_id uuid default null,
  p_cuenta_id uuid default null
)
returns public.abonos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_abono public.abonos;
  v_debe numeric(12, 2);
  v_resto numeric(12, 2);
  v_aplicar numeric(12, 2);
  v_pedido record;
begin
  perform public.exigir_dueno();

  if p_monto is null or p_monto <= 0 then
    raise exception 'El monto debe ser mayor que cero.' using errcode = '22023';
  end if;
  if p_metodo is null and p_cuenta_id is null then
    raise exception 'Elige cómo pagó: efectivo o transferencia.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.clientes where id = p_cliente_id) then
    raise exception 'El cliente no existe.' using errcode = '22023';
  end if;

  -- Bloquea los pedidos del cliente para que dos abonos no se crucen.
  perform 1 from public.pedidos
  where cliente_id = p_cliente_id and estado <> 'cancelado'
  for update;

  if p_pedido_id is not null then
    if not exists (
      select 1 from public.pedidos
      where id = p_pedido_id and cliente_id = p_cliente_id and estado <> 'cancelado'
    ) then
      raise exception 'Ese pedido no es de este cliente o está cancelado.' using errcode = '22023';
    end if;
    v_debe := privado.saldo_pedido(p_pedido_id);
    if p_monto > v_debe then
      raise exception 'El abono (%) supera el saldo de ese pedido (%).', privado.rd(p_monto), privado.rd(v_debe)
        using errcode = '22023';
    end if;
  else
    select coalesce(sum(greatest(privado.saldo_pedido(id), 0)), 0) into v_debe
    from public.pedidos where cliente_id = p_cliente_id and estado <> 'cancelado';
    if v_debe = 0 then
      raise exception 'Este cliente no debe nada.' using errcode = '22023';
    end if;
    if p_monto > v_debe then
      raise exception 'El abono (%) supera lo que debe el cliente (%).', privado.rd(p_monto), privado.rd(v_debe)
        using errcode = '22023';
    end if;
  end if;

  insert into public.abonos (cliente_id, monto, metodo, fecha, cuenta_id)
  values (p_cliente_id, p_monto, p_metodo, coalesce(p_fecha, public.hoy()), p_cuenta_id)
  returning * into v_abono;

  -- Los pagos repartidos van a la misma cuenta que el abono.
  if p_pedido_id is not null then
    perform privado.insertar_pago(
      p_pedido_id, p_monto, v_abono.metodo, v_abono.fecha, v_abono.id, v_abono.cuenta_id
    );
  else
    v_resto := p_monto;
    for v_pedido in
      select pe.id, privado.saldo_pedido(pe.id) as saldo
      from public.pedidos pe
      where pe.cliente_id = p_cliente_id and pe.estado <> 'cancelado'
        and privado.saldo_pedido(pe.id) > 0
      order by pe.fecha_entrega, pe.creado_en
    loop
      exit when v_resto <= 0;
      v_aplicar := least(v_resto, v_pedido.saldo);
      perform privado.insertar_pago(
        v_pedido.id, v_aplicar, v_abono.metodo, v_abono.fecha, v_abono.id, v_abono.cuenta_id
      );
      v_resto := v_resto - v_aplicar;
    end loop;
  end if;

  return v_abono;
end;
$$;

grant execute on function public.registrar_pago(uuid, numeric, public.metodo_pago, date, uuid)
  to authenticated;
grant execute on function public.registrar_abono(uuid, numeric, public.metodo_pago, date, uuid, uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Compras con cuenta (FR-061): el gasto de la compra sale de la cuenta elegida.
-- ---------------------------------------------------------------------------
drop function public.registrar_compra(uuid, numeric, numeric, date);

create function public.registrar_compra(
  p_ingrediente_id uuid,
  p_cantidad numeric,
  p_costo_total numeric,
  p_fecha date default null,
  p_cuenta_id uuid default null
)
returns public.compras
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ingrediente public.ingredientes;
  v_compra public.compras;
begin
  perform public.exigir_dueno();

  select * into v_ingrediente from public.ingredientes where id = p_ingrediente_id;
  if not found then
    raise exception 'El ingrediente no existe.' using errcode = '22023';
  end if;
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor que cero.' using errcode = '22023';
  end if;
  if p_costo_total is null or p_costo_total < 0 then
    raise exception 'Escribe cuánto costó la compra.' using errcode = '22023';
  end if;

  insert into public.compras (ingrediente_id, cantidad, costo_total, fecha)
  values (p_ingrediente_id, p_cantidad, p_costo_total, coalesce(p_fecha, public.hoy()))
  returning * into v_compra;

  insert into public.movimientos_ingrediente (ingrediente_id, cantidad, tipo, compra_id)
  values (p_ingrediente_id, p_cantidad, 'compra', v_compra.id);

  -- Una compra gratis (costo 0) no genera gasto.
  if p_costo_total > 0 then
    insert into public.gastos (categoria_id, monto, fecha, descripcion, compra_id, cuenta_id)
    select c.id, p_costo_total, v_compra.fecha,
      'Compra: ' || privado.cant(p_cantidad) || ' ' || v_ingrediente.unidad
        || ' de ' || v_ingrediente.nombre,
      v_compra.id, p_cuenta_id
    from public.categorias_gasto c
    where c.es_sistema and c.nombre = 'Ingredientes';
  end if;

  return v_compra;
end;
$$;

grant execute on function public.registrar_compra(uuid, numeric, numeric, date, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC de movimientos de cuenta
-- ---------------------------------------------------------------------------
create function privado.validar_monto(p_monto numeric)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_monto is null or p_monto <= 0 then
    raise exception 'El monto debe ser mayor que cero.' using errcode = '22023';
  end if;
  if p_monto <> round(p_monto, 2) then
    raise exception 'El monto lleva como máximo dos decimales.' using errcode = '22023';
  end if;
end;
$$;

-- FR-092, FR-093: entrada, salida, retiro o aporte de un dueño. p_monto siempre
-- positivo; el signo lo pone el tipo. Sin dueño, el retiro o aporte es de quien
-- lo registra.
create function public.registrar_movimiento_cuenta(
  p_cuenta_id uuid,
  p_tipo public.tipo_mov_cuenta,
  p_monto numeric,
  p_fecha date default null,
  p_descripcion text default null,
  p_dueno_id uuid default null
)
returns public.movimientos_cuenta
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mov public.movimientos_cuenta;
  v_dueno uuid;
begin
  perform public.exigir_dueno();

  if p_tipo is null or p_tipo not in ('entrada', 'salida', 'retiro', 'aporte') then
    raise exception 'Elige si es una entrada, una salida, un retiro o un aporte.' using errcode = '22023';
  end if;
  perform privado.validar_monto(p_monto);
  perform privado.exigir_cuenta_activa(p_cuenta_id);

  if p_tipo in ('retiro', 'aporte') then
    v_dueno := coalesce(p_dueno_id, auth.uid());
    if not exists (select 1 from public.perfiles where id = v_dueno) then
      raise exception 'Elige qué dueño %.', case when p_tipo = 'retiro' then 'retira' else 'aporta' end
        using errcode = '22023';
    end if;
  end if;

  insert into public.movimientos_cuenta (cuenta_id, tipo, monto, fecha, descripcion, dueno_id)
  values (
    p_cuenta_id,
    p_tipo,
    case when p_tipo in ('salida', 'retiro') then -p_monto else p_monto end,
    coalesce(p_fecha, public.hoy()),
    nullif(trim(p_descripcion), ''),
    v_dueno
  )
  returning * into v_mov;
  return v_mov;
end;
$$;

-- FR-094: mover dinero entre cuentas (depositar efectivo, sacar del cajero).
-- Devuelve el id que une las dos patas.
create function public.transferir_entre_cuentas(
  p_origen uuid,
  p_destino uuid,
  p_monto numeric,
  p_fecha date default null,
  p_descripcion text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
  v_fecha date := coalesce(p_fecha, public.hoy());
  v_descripcion text := nullif(trim(p_descripcion), '');
begin
  perform public.exigir_dueno();

  perform privado.validar_monto(p_monto);
  if p_origen is null or p_destino is null then
    raise exception 'Elige de qué cuenta sale y a cuál entra.' using errcode = '22023';
  end if;
  if p_origen = p_destino then
    raise exception 'Elige dos cuentas distintas.' using errcode = '22023';
  end if;
  perform privado.exigir_cuenta_activa(p_origen);
  perform privado.exigir_cuenta_activa(p_destino);

  insert into public.movimientos_cuenta (cuenta_id, tipo, monto, fecha, descripcion, transferencia_id)
  values
    (p_origen, 'transferencia', -p_monto, v_fecha, v_descripcion, v_id),
    (p_destino, 'transferencia', p_monto, v_fecha, v_descripcion, v_id);
  return v_id;
end;
$$;

-- FR-095: cuadre. Con lo que hay de verdad, registra un ajuste por la
-- diferencia. Devuelve la diferencia (0 si ya cuadraba; entonces no inserta).
create function public.cuadrar_cuenta(
  p_cuenta_id uuid,
  p_saldo_real numeric,
  p_descripcion text default null
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cuenta public.cuentas;
  v_diferencia numeric(12, 2);
begin
  perform public.exigir_dueno();

  v_cuenta := privado.exigir_cuenta_activa(p_cuenta_id);
  if v_cuenta.inicio is null then
    raise exception 'Primero pon el saldo inicial de %.', v_cuenta.nombre using errcode = '22023';
  end if;
  if p_saldo_real is null or p_saldo_real < 0 or p_saldo_real <> round(p_saldo_real, 2) then
    raise exception 'Escribe cuánto hay en la cuenta, por ejemplo 2500.' using errcode = '22023';
  end if;

  -- Un cuadre a la vez por cuenta.
  perform 1 from public.cuentas where id = p_cuenta_id for update;

  v_diferencia := p_saldo_real - privado.saldo_cuenta(p_cuenta_id);
  if v_diferencia <> 0 then
    insert into public.movimientos_cuenta (cuenta_id, tipo, monto, fecha, descripcion)
    values (
      p_cuenta_id, 'ajuste', v_diferencia, greatest(public.hoy(), v_cuenta.inicio),
      coalesce(nullif(trim(p_descripcion), ''), 'Cuadre')
    );
  end if;
  return v_diferencia;
end;
$$;

-- Anula un movimiento (las dos patas si es transferencia).
create function public.anular_movimiento_cuenta(p_id uuid)
returns public.movimientos_cuenta
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mov public.movimientos_cuenta;
begin
  perform public.exigir_dueno();
  select * into v_mov from public.movimientos_cuenta where id = p_id for update;
  if not found then
    raise exception 'El movimiento no existe.' using errcode = '22023';
  end if;
  if v_mov.anulado_en is not null then
    raise exception 'Ese movimiento ya está anulado.' using errcode = '22023';
  end if;
  update public.movimientos_cuenta set anulado_en = now()
  where (id = p_id or (v_mov.transferencia_id is not null and transferencia_id = v_mov.transferencia_id))
    and anulado_en is null;
  select * into v_mov from public.movimientos_cuenta where id = p_id;
  return v_mov;
end;
$$;

grant execute on function public.registrar_movimiento_cuenta(
  uuid, public.tipo_mov_cuenta, numeric, date, text, uuid
) to authenticated;
grant execute on function public.transferir_entre_cuentas(uuid, uuid, numeric, date, text) to authenticated;
grant execute on function public.cuadrar_cuenta(uuid, numeric, text) to authenticated;
grant execute on function public.anular_movimiento_cuenta(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Actividad (FR-083): cuentas, movimientos y la cuenta en pagos, abonos y gastos.
-- ---------------------------------------------------------------------------
create trigger actividad after insert or update on public.cuentas
  for each row execute function privado.actividad_catalogo('cuenta');

create function privado.nombre_cuenta(p_cuenta_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select c.nombre from public.cuentas c where c.id = p_cuenta_id;
$$;

create or replace function privado.actividad_pago()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_foto jsonb;
begin
  -- Los pagos que reparte un abono se ven en el abono (DEC-003).
  if new.abono_id is not null then
    return null;
  end if;
  v_foto := jsonb_build_object(
    'pedido_id', new.pedido_id,
    'cliente', (
      select c.nombre from public.pedidos p join public.clientes c on c.id = p.cliente_id
      where p.id = new.pedido_id
    ),
    'monto', new.monto,
    'metodo', new.metodo,
    'cuenta', privado.nombre_cuenta(new.cuenta_id),
    'fecha', new.fecha
  );
  perform privado.anotar(
    'pago', new.id::text,
    privado.accion_anulable(tg_op, case when tg_op = 'UPDATE' then old.anulado_en end, new.anulado_en),
    null, v_foto
  );
  return null;
end;
$$;

create or replace function privado.actividad_abono()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.anotar(
    'abono', new.id::text,
    privado.accion_anulable(tg_op, case when tg_op = 'UPDATE' then old.anulado_en end, new.anulado_en),
    null,
    jsonb_build_object(
      'cliente_id', new.cliente_id,
      'cliente', (select c.nombre from public.clientes c where c.id = new.cliente_id),
      'monto', new.monto,
      'metodo', new.metodo,
      'cuenta', privado.nombre_cuenta(new.cuenta_id),
      'fecha', new.fecha
    )
  );
  return null;
end;
$$;

create or replace function privado.foto_gasto(g public.gastos)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'categoria', (select c.nombre from public.categorias_gasto c where c.id = g.categoria_id),
    'monto', g.monto,
    'cantidad', g.cantidad,
    'fecha', g.fecha,
    'descripcion', g.descripcion,
    'cuenta', privado.nombre_cuenta(g.cuenta_id)
  );
$$;

-- Una transferencia se anota una vez, en la pata que sale.
create function privado.actividad_mov_cuenta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.tipo = 'transferencia' and new.monto > 0 then
    return null;
  end if;
  perform privado.anotar(
    'movimiento_cuenta', new.id::text,
    privado.accion_anulable(tg_op, case when tg_op = 'UPDATE' then old.anulado_en end, new.anulado_en),
    null,
    jsonb_build_object(
      'tipo', new.tipo,
      'cuenta_id', new.cuenta_id,
      'cuenta', privado.nombre_cuenta(new.cuenta_id),
      'monto', new.monto,
      'fecha', new.fecha,
      'descripcion', new.descripcion,
      'dueno', (select p.nombre from public.perfiles p where p.id = new.dueno_id),
      'destino', (
        select privado.nombre_cuenta(m.cuenta_id) from public.movimientos_cuenta m
        where new.transferencia_id is not null
          and m.transferencia_id = new.transferencia_id and m.id <> new.id
      )
    )
  );
  return null;
end;
$$;

-- Después de la sentencia: la pata que entra ya existe al anotar el destino.
create trigger actividad after insert or update on public.movimientos_cuenta
  for each row execute function privado.actividad_mov_cuenta();
