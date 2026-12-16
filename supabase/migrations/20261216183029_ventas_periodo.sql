-- FR-074, BR-016 · Ventas del período por fecha de entrega: los pedidos no
-- cancelados que se entregan (o se deben entregar) en el período, entregados o
-- no, con lo ya pagado y lo que falta por cobrar de cada parte.
--
-- resumen_financiero conserva todo lo de antes y suma el objeto `ventas`.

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
  ),
  -- BR-016: pedidos del período por fecha de entrega, entregados o no.
  ventas as (
    select v.estado = 'entregado' as entregado, v.total, v.pagado, v.saldo
    from public.v_pedidos v
    where v.estado <> 'cancelado' and v.fecha_entrega between p_desde and p_hasta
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
      '[]'::jsonb),
    'ventas', (
      select jsonb_build_object(
        'total', coalesce(sum(total), 0),
        'pedidos', count(*),
        'pagado', coalesce(sum(pagado), 0),
        'por_cobrar', coalesce(sum(saldo), 0),
        'entregado', coalesce(sum(total) filter (where entregado), 0),
        'entregado_pedidos', count(*) filter (where entregado),
        'entregado_por_cobrar', coalesce(sum(saldo) filter (where entregado), 0),
        'por_entregar', coalesce(sum(total) filter (where not entregado), 0),
        'por_entregar_pedidos', count(*) filter (where not entregado),
        'por_entregar_por_cobrar', coalesce(sum(saldo) filter (where not entregado), 0)
      )
      from ventas
    )
  ) into v_resultado;

  return v_resultado || jsonb_build_object(
    'ganancia_aprox', (v_resultado ->> 'vendido')::numeric - (v_resultado ->> 'gastos')::numeric
  );
end;
$$;
