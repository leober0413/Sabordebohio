
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "abonos": {
                  Row: {
                    "anulado_en": string | null,"cliente_id": string,"creado_en": string,"creado_por": string,"cuenta_id": string,"fecha": string,"id": string,"metodo": Database["public"]['Enums']["metodo_pago"],"monto": number
                  }
                  Insert: {
                    "anulado_en"?: string | null,"cliente_id": string,"creado_en"?: string,"creado_por"?: string,"cuenta_id": string,"fecha": string,"id"?: string,"metodo": Database["public"]['Enums']["metodo_pago"],"monto": number
                  }
                  Update: {
                    "anulado_en"?: string | null,"cliente_id"?: string,"creado_en"?: string,"creado_por"?: string,"cuenta_id"?: string,"fecha"?: string,"id"?: string,"metodo"?: Database["public"]['Enums']["metodo_pago"],"monto"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "abonos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "abonos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_saldos_clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "abonos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "abonos_cuenta_id_fkey"
      columns: ["cuenta_id"]
isOneToOne: false
      referencedRelation: "cuentas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "abonos_cuenta_id_fkey"
      columns: ["cuenta_id"]
isOneToOne: false
      referencedRelation: "v_saldos_cuentas"
      referencedColumns: ["id"]
    }
                  ]
                },"actividad": {
                  Row: {
                    "accion": string,"antes": Json | null,"creado_en": string,"creado_por": string | null,"despues": Json | null,"entidad": string,"entidad_id": string,"id": string,"transaccion": number
                  }
                  Insert: {
                    "accion": string,"antes"?: Json | null,"creado_en"?: string,"creado_por"?: string | null,"despues"?: Json | null,"entidad": string,"entidad_id": string,"id"?: string,"transaccion"?: number
                  }
                  Update: {
                    "accion"?: string,"antes"?: Json | null,"creado_en"?: string,"creado_por"?: string | null,"despues"?: Json | null,"entidad"?: string,"entidad_id"?: string,"id"?: string,"transaccion"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "actividad_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categorias_gasto": {
                  Row: {
                    "activo": boolean,"creado_en": string,"es_sistema": boolean,"id": string,"nombre": string
                  }
                  Insert: {
                    "activo"?: boolean,"creado_en"?: string,"es_sistema"?: boolean,"id"?: string,"nombre": string
                  }
                  Update: {
                    "activo"?: boolean,"creado_en"?: string,"es_sistema"?: boolean,"id"?: string,"nombre"?: string
                  }
                  Relationships: [
                    
                  ]
                },"clientes": {
                  Row: {
                    "activo": boolean,"creado_en": string,"id": string,"nombre": string,"notas": string | null,"telefono": string | null,"telefono_digitos": string | null
                  }
                  Insert: {
                    "activo"?: boolean,"creado_en"?: string,"id"?: string,"nombre": string,"notas"?: string | null,"telefono"?: string | null,"telefono_digitos"?: never
                  }
                  Update: {
                    "activo"?: boolean,"creado_en"?: string,"id"?: string,"nombre"?: string,"notas"?: string | null,"telefono"?: string | null,"telefono_digitos"?: never
                  }
                  Relationships: [
                    
                  ]
                },"compras": {
                  Row: {
                    "anulado_en": string | null,"cantidad": number,"costo_total": number,"creado_en": string,"creado_por": string,"fecha": string,"id": string,"ingrediente_id": string
                  }
                  Insert: {
                    "anulado_en"?: string | null,"cantidad": number,"costo_total": number,"creado_en"?: string,"creado_por"?: string,"fecha": string,"id"?: string,"ingrediente_id": string
                  }
                  Update: {
                    "anulado_en"?: string | null,"cantidad"?: number,"costo_total"?: number,"creado_en"?: string,"creado_por"?: string,"fecha"?: string,"id"?: string,"ingrediente_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "compras_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "compras_ingrediente_id_fkey"
      columns: ["ingrediente_id"]
isOneToOne: false
      referencedRelation: "ingredientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "compras_ingrediente_id_fkey"
      columns: ["ingrediente_id"]
isOneToOne: false
      referencedRelation: "v_stock_ingredientes"
      referencedColumns: ["id"]
    }
                  ]
                },"config_precios": {
                  Row: {
                    "actualizado_en": string,"actualizado_por": string | null,"grupo": Database["public"]['Enums']["grupo_precio"],"id": number,"minimo_docena": number,"multiplo": number,"precio_docena": number,"precio_suelta": number | null,"redondeo": number
                  }
                  Insert: {
                    "actualizado_en"?: string,"actualizado_por"?: string | null,"grupo": Database["public"]['Enums']["grupo_precio"],"id"?: number,"minimo_docena"?: number,"multiplo"?: number,"precio_docena": number,"precio_suelta"?: number | null,"redondeo"?: number
                  }
                  Update: {
                    "actualizado_en"?: string,"actualizado_por"?: string | null,"grupo"?: Database["public"]['Enums']["grupo_precio"],"id"?: number,"minimo_docena"?: number,"multiplo"?: number,"precio_docena"?: number,"precio_suelta"?: number | null,"redondeo"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "config_precios_actualizado_por_fkey"
      columns: ["actualizado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"cuentas": {
                  Row: {
                    "activo": boolean,"creado_en": string,"id": string,"inicio": string | null,"nombre": string,"orden": number,"saldo_inicial": number,"tipo": Database["public"]['Enums']["tipo_cuenta"]
                  }
                  Insert: {
                    "activo"?: boolean,"creado_en"?: string,"id"?: string,"inicio"?: string | null,"nombre": string,"orden"?: number,"saldo_inicial"?: number,"tipo": Database["public"]['Enums']["tipo_cuenta"]
                  }
                  Update: {
                    "activo"?: boolean,"creado_en"?: string,"id"?: string,"inicio"?: string | null,"nombre"?: string,"orden"?: number,"saldo_inicial"?: number,"tipo"?: Database["public"]['Enums']["tipo_cuenta"]
                  }
                  Relationships: [
                    
                  ]
                },"gastos": {
                  Row: {
                    "anulado_en": string | null,"cantidad": number | null,"categoria_id": string,"compra_id": string | null,"creado_en": string,"creado_por": string,"cuenta_id": string,"descripcion": string | null,"fecha": string,"id": string,"monto": number
                  }
                  Insert: {
                    "anulado_en"?: string | null,"cantidad"?: number | null,"categoria_id": string,"compra_id"?: string | null,"creado_en"?: string,"creado_por"?: string,"cuenta_id": string,"descripcion"?: string | null,"fecha": string,"id"?: string,"monto": number
                  }
                  Update: {
                    "anulado_en"?: string | null,"cantidad"?: number | null,"categoria_id"?: string,"compra_id"?: string | null,"creado_en"?: string,"creado_por"?: string,"cuenta_id"?: string,"descripcion"?: string | null,"fecha"?: string,"id"?: string,"monto"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "gastos_categoria_id_fkey"
      columns: ["categoria_id"]
isOneToOne: false
      referencedRelation: "categorias_gasto"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gastos_compra_id_fkey"
      columns: ["compra_id"]
isOneToOne: true
      referencedRelation: "compras"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gastos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gastos_cuenta_id_fkey"
      columns: ["cuenta_id"]
isOneToOne: false
      referencedRelation: "cuentas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gastos_cuenta_id_fkey"
      columns: ["cuenta_id"]
isOneToOne: false
      referencedRelation: "v_saldos_cuentas"
      referencedColumns: ["id"]
    }
                  ]
                },"ingredientes": {
                  Row: {
                    "activo": boolean,"creado_en": string,"id": string,"nombre": string,"stock_minimo": number | null,"unidad": string
                  }
                  Insert: {
                    "activo"?: boolean,"creado_en"?: string,"id"?: string,"nombre": string,"stock_minimo"?: number | null,"unidad": string
                  }
                  Update: {
                    "activo"?: boolean,"creado_en"?: string,"id"?: string,"nombre"?: string,"stock_minimo"?: number | null,"unidad"?: string
                  }
                  Relationships: [
                    
                  ]
                },"movimientos_cuenta": {
                  Row: {
                    "anulado_en": string | null,"creado_en": string,"creado_por": string,"cuenta_id": string,"descripcion": string | null,"dueno_id": string | null,"fecha": string,"id": string,"monto": number,"tipo": Database["public"]['Enums']["tipo_mov_cuenta"],"transferencia_id": string | null
                  }
                  Insert: {
                    "anulado_en"?: string | null,"creado_en"?: string,"creado_por"?: string,"cuenta_id": string,"descripcion"?: string | null,"dueno_id"?: string | null,"fecha": string,"id"?: string,"monto": number,"tipo": Database["public"]['Enums']["tipo_mov_cuenta"],"transferencia_id"?: string | null
                  }
                  Update: {
                    "anulado_en"?: string | null,"creado_en"?: string,"creado_por"?: string,"cuenta_id"?: string,"descripcion"?: string | null,"dueno_id"?: string | null,"fecha"?: string,"id"?: string,"monto"?: number,"tipo"?: Database["public"]['Enums']["tipo_mov_cuenta"],"transferencia_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "movimientos_cuenta_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_cuenta_cuenta_id_fkey"
      columns: ["cuenta_id"]
isOneToOne: false
      referencedRelation: "cuentas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_cuenta_cuenta_id_fkey"
      columns: ["cuenta_id"]
isOneToOne: false
      referencedRelation: "v_saldos_cuentas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_cuenta_dueno_id_fkey"
      columns: ["dueno_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"movimientos_ingrediente": {
                  Row: {
                    "cantidad": number,"compra_id": string | null,"creado_en": string,"creado_por": string,"id": string,"ingrediente_id": string,"motivo": string | null,"tipo": Database["public"]['Enums']["tipo_mov_ingrediente"]
                  }
                  Insert: {
                    "cantidad": number,"compra_id"?: string | null,"creado_en"?: string,"creado_por"?: string,"id"?: string,"ingrediente_id": string,"motivo"?: string | null,"tipo": Database["public"]['Enums']["tipo_mov_ingrediente"]
                  }
                  Update: {
                    "cantidad"?: number,"compra_id"?: string | null,"creado_en"?: string,"creado_por"?: string,"id"?: string,"ingrediente_id"?: string,"motivo"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_mov_ingrediente"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "movimientos_ingrediente_compra_id_fkey"
      columns: ["compra_id"]
isOneToOne: false
      referencedRelation: "compras"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_ingrediente_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_ingrediente_ingrediente_id_fkey"
      columns: ["ingrediente_id"]
isOneToOne: false
      referencedRelation: "ingredientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_ingrediente_ingrediente_id_fkey"
      columns: ["ingrediente_id"]
isOneToOne: false
      referencedRelation: "v_stock_ingredientes"
      referencedColumns: ["id"]
    }
                  ]
                },"movimientos_producto": {
                  Row: {
                    "cantidad": number,"creado_en": string,"creado_por": string,"id": string,"motivo": string | null,"pedido_id": string | null,"producto_id": string,"tanda_id": string | null,"tipo": Database["public"]['Enums']["tipo_mov_producto"]
                  }
                  Insert: {
                    "cantidad": number,"creado_en"?: string,"creado_por"?: string,"id"?: string,"motivo"?: string | null,"pedido_id"?: string | null,"producto_id": string,"tanda_id"?: string | null,"tipo": Database["public"]['Enums']["tipo_mov_producto"]
                  }
                  Update: {
                    "cantidad"?: number,"creado_en"?: string,"creado_por"?: string,"id"?: string,"motivo"?: string | null,"pedido_id"?: string | null,"producto_id"?: string,"tanda_id"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_mov_producto"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "movimientos_producto_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_producto_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_producto_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "v_pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_producto_producto_id_fkey"
      columns: ["producto_id"]
isOneToOne: false
      referencedRelation: "productos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_producto_producto_id_fkey"
      columns: ["producto_id"]
isOneToOne: false
      referencedRelation: "v_stock_productos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimientos_producto_tanda_id_fkey"
      columns: ["tanda_id"]
isOneToOne: false
      referencedRelation: "tandas"
      referencedColumns: ["id"]
    }
                  ]
                },"pagos": {
                  Row: {
                    "abono_id": string | null,"anulado_en": string | null,"creado_en": string,"creado_por": string,"cuenta_id": string,"fecha": string,"id": string,"metodo": Database["public"]['Enums']["metodo_pago"],"monto": number,"pedido_id": string
                  }
                  Insert: {
                    "abono_id"?: string | null,"anulado_en"?: string | null,"creado_en"?: string,"creado_por"?: string,"cuenta_id": string,"fecha": string,"id"?: string,"metodo": Database["public"]['Enums']["metodo_pago"],"monto": number,"pedido_id": string
                  }
                  Update: {
                    "abono_id"?: string | null,"anulado_en"?: string | null,"creado_en"?: string,"creado_por"?: string,"cuenta_id"?: string,"fecha"?: string,"id"?: string,"metodo"?: Database["public"]['Enums']["metodo_pago"],"monto"?: number,"pedido_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pagos_abono_id_fkey"
      columns: ["abono_id"]
isOneToOne: false
      referencedRelation: "abonos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pagos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pagos_cuenta_id_fkey"
      columns: ["cuenta_id"]
isOneToOne: false
      referencedRelation: "cuentas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pagos_cuenta_id_fkey"
      columns: ["cuenta_id"]
isOneToOne: false
      referencedRelation: "v_saldos_cuentas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pagos_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pagos_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "v_pedidos"
      referencedColumns: ["id"]
    }
                  ]
                },"pedido_lineas": {
                  Row: {
                    "cantidad": number,"creado_en": string,"frita": boolean,"id": string,"pedido_id": string,"producto_id": string
                  }
                  Insert: {
                    "cantidad": number,"creado_en"?: string,"frita"?: boolean,"id"?: string,"pedido_id": string,"producto_id": string
                  }
                  Update: {
                    "cantidad"?: number,"creado_en"?: string,"frita"?: boolean,"id"?: string,"pedido_id"?: string,"producto_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pedido_lineas_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedido_lineas_pedido_id_fkey"
      columns: ["pedido_id"]
isOneToOne: false
      referencedRelation: "v_pedidos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedido_lineas_producto_id_fkey"
      columns: ["producto_id"]
isOneToOne: false
      referencedRelation: "productos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedido_lineas_producto_id_fkey"
      columns: ["producto_id"]
isOneToOne: false
      referencedRelation: "v_stock_productos"
      referencedColumns: ["id"]
    }
                  ]
                },"pedidos": {
                  Row: {
                    "actualizado_en": string,"cliente_id": string,"costo_envio": number,"creado_en": string,"creado_por": string,"entregado_en": string | null,"estado": Database["public"]['Enums']["estado_pedido"],"fecha_entrega": string,"hora_entrega": string | null,"id": string,"notas": string | null,"precio_docena_aplicado": number | null,"precio_suelta_aplicado": number | null,"precios": NonNullable<Json>,"redondeo_aplicado": number | null,"subtotal": number,"tarifa": Database["public"]['Enums']["tarifa_aplicada"] | null,"tipo_entrega": Database["public"]['Enums']["tipo_entrega"],"total": number,"unidades": number,"version": number
                  }
                  Insert: {
                    "actualizado_en"?: string,"cliente_id": string,"costo_envio"?: number,"creado_en"?: string,"creado_por"?: string,"entregado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_pedido"],"fecha_entrega": string,"hora_entrega"?: string | null,"id"?: string,"notas"?: string | null,"precio_docena_aplicado"?: number | null,"precio_suelta_aplicado"?: number | null,"precios"?: NonNullable<Json>,"redondeo_aplicado"?: number | null,"subtotal": number,"tarifa"?: Database["public"]['Enums']["tarifa_aplicada"] | null,"tipo_entrega"?: Database["public"]['Enums']["tipo_entrega"],"total": number,"unidades": number,"version"?: number
                  }
                  Update: {
                    "actualizado_en"?: string,"cliente_id"?: string,"costo_envio"?: number,"creado_en"?: string,"creado_por"?: string,"entregado_en"?: string | null,"estado"?: Database["public"]['Enums']["estado_pedido"],"fecha_entrega"?: string,"hora_entrega"?: string | null,"id"?: string,"notas"?: string | null,"precio_docena_aplicado"?: number | null,"precio_suelta_aplicado"?: number | null,"precios"?: NonNullable<Json>,"redondeo_aplicado"?: number | null,"subtotal"?: number,"tarifa"?: Database["public"]['Enums']["tarifa_aplicada"] | null,"tipo_entrega"?: Database["public"]['Enums']["tipo_entrega"],"total"?: number,"unidades"?: number,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "pedidos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedidos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_saldos_clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedidos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"perfiles": {
                  Row: {
                    "creado_en": string,"id": string,"nombre": string
                  }
                  Insert: {
                    "creado_en"?: string,"id": string,"nombre": string
                  }
                  Update: {
                    "creado_en"?: string,"id"?: string,"nombre"?: string
                  }
                  Relationships: [
                    
                  ]
                },"productos": {
                  Row: {
                    "activo": boolean,"creado_en": string,"id": string,"nombre": string,"orden": number,"stock_minimo": number | null,"tipo": Database["public"]['Enums']["tipo_producto"]
                  }
                  Insert: {
                    "activo"?: boolean,"creado_en"?: string,"id"?: string,"nombre": string,"orden"?: number,"stock_minimo"?: number | null,"tipo"?: Database["public"]['Enums']["tipo_producto"]
                  }
                  Update: {
                    "activo"?: boolean,"creado_en"?: string,"id"?: string,"nombre"?: string,"orden"?: number,"stock_minimo"?: number | null,"tipo"?: Database["public"]['Enums']["tipo_producto"]
                  }
                  Relationships: [
                    
                  ]
                },"tandas": {
                  Row: {
                    "creado_en": string,"creado_por": string,"fecha": string,"id": string,"notas": string | null
                  }
                  Insert: {
                    "creado_en"?: string,"creado_por"?: string,"fecha": string,"id"?: string,"notas"?: string | null
                  }
                  Update: {
                    "creado_en"?: string,"creado_por"?: string,"fecha"?: string,"id"?: string,"notas"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tandas_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "v_alertas_stock": {
                  Row: {
                    "id": string | null,"negativo": boolean | null,"nombre": string | null,"stock": number | null,"stock_minimo": number | null,"tipo": string | null,"unidad": string | null
                  }
                  Relationships: [
                    
                  ]
                },"v_movimientos_cuentas": {
                  Row: {
                    "anulado_en": string | null,"cliente_id": string | null,"creado_en": string | null,"creado_por": string | null,"cuenta_id": string | null,"detalle": string | null,"dueno_id": string | null,"fecha": string | null,"id": string | null,"monto": number | null,"origen": string | null,"pedido_id": string | null,"transferencia_id": string | null
                  }
                  Relationships: [
                    
                  ]
                },"v_pedidos": {
                  Row: {
                    "actualizado_en": string | null,"atrasado": boolean | null,"cliente_id": string | null,"cliente_nombre": string | null,"cliente_telefono": string | null,"costo_envio": number | null,"creado_en": string | null,"creado_por": string | null,"entregado_en": string | null,"estado": Database["public"]['Enums']["estado_pedido"] | null,"estado_pago": Database["public"]['Enums']["estado_pago"] | null,"fecha_entrega": string | null,"hora_entrega": string | null,"id": string | null,"lineas": Json | null,"notas": string | null,"pagado": number | null,"precio_docena_aplicado": number | null,"precio_suelta_aplicado": number | null,"precios": Json | null,"redondeo_aplicado": number | null,"saldo": number | null,"subtotal": number | null,"tarifa": Database["public"]['Enums']["tarifa_aplicada"] | null,"tipo_entrega": Database["public"]['Enums']["tipo_entrega"] | null,"total": number | null,"unidades": number | null,"version": number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pedidos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedidos_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "v_saldos_clientes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pedidos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"v_saldos_clientes": {
                  Row: {
                    "activo": boolean | null,"fiado_desde": string | null,"id": string | null,"nombre": string | null,"pedidos_fiados": number | null,"saldo_fiado": number | null,"saldo_total": number | null,"telefono": string | null
                  }
                  Relationships: [
                    
                  ]
                },"v_saldos_cuentas": {
                  Row: {
                    "activo": boolean | null,"entradas": number | null,"id": string | null,"inicio": string | null,"nombre": string | null,"orden": number | null,"saldo": number | null,"saldo_inicial": number | null,"salidas": number | null,"tipo": Database["public"]['Enums']["tipo_cuenta"] | null
                  }
                  Relationships: [
                    
                  ]
                },"v_stock_ingredientes": {
                  Row: {
                    "activo": boolean | null,"bajo_minimo": boolean | null,"id": string | null,"nombre": string | null,"stock": number | null,"stock_minimo": number | null,"unidad": string | null
                  }
                  Relationships: [
                    
                  ]
                },"v_stock_productos": {
                  Row: {
                    "activo": boolean | null,"bajo_minimo": boolean | null,"id": string | null,"negativo": boolean | null,"nombre": string | null,"orden": number | null,"stock": number | null,"stock_minimo": number | null,"tipo": Database["public"]['Enums']["tipo_producto"] | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "actualizar_pedido":
{ Args: { "p_cliente_id": string,"p_costo_envio"?: number,"p_fecha_entrega": string,"p_hora_entrega"?: string,"p_id": string,"p_lineas": Json,"p_notas"?: string,"p_tipo_entrega"?: Database["public"]['Enums']["tipo_entrega"],"p_version": number }; Returns: {
              "actualizado_en": string,
"cliente_id": string,
"costo_envio": number,
"creado_en": string,
"creado_por": string,
"entregado_en": string | null,
"estado": Database["public"]['Enums']["estado_pedido"],
"fecha_entrega": string,
"hora_entrega": string | null,
"id": string,
"notas": string | null,
"precio_docena_aplicado": number | null,
"precio_suelta_aplicado": number | null,
"precios": NonNullable<Json>,
"redondeo_aplicado": number | null,
"subtotal": number,
"tarifa": Database["public"]['Enums']["tarifa_aplicada"] | null,
"tipo_entrega": Database["public"]['Enums']["tipo_entrega"],
"total": number,
"unidades": number,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "pedidos"
        isOneToOne: true
        isSetofReturn: false
      } },
"ajustar_stock_producto":
{ Args: { "p_cantidad": number,"p_motivo": string,"p_producto_id": string }; Returns: {
              "cantidad": number,
"creado_en": string,
"creado_por": string,
"id": string,
"motivo": string | null,
"pedido_id": string | null,
"producto_id": string,
"tanda_id": string | null,
"tipo": Database["public"]['Enums']["tipo_mov_producto"]
            }
                          SetofOptions: {
        from: "*"
        to: "movimientos_producto"
        isOneToOne: true
        isSetofReturn: false
      } },
"anular_abono":
{ Args: { "p_abono_id": string }; Returns: {
              "anulado_en": string | null,
"cliente_id": string,
"creado_en": string,
"creado_por": string,
"cuenta_id": string,
"fecha": string,
"id": string,
"metodo": Database["public"]['Enums']["metodo_pago"],
"monto": number
            }
                          SetofOptions: {
        from: "*"
        to: "abonos"
        isOneToOne: true
        isSetofReturn: false
      } },
"anular_movimiento_cuenta":
{ Args: { "p_id": string }; Returns: {
              "anulado_en": string | null,
"creado_en": string,
"creado_por": string,
"cuenta_id": string,
"descripcion": string | null,
"dueno_id": string | null,
"fecha": string,
"id": string,
"monto": number,
"tipo": Database["public"]['Enums']["tipo_mov_cuenta"],
"transferencia_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "movimientos_cuenta"
        isOneToOne: true
        isSetofReturn: false
      } },
"anular_pago":
{ Args: { "p_pago_id": string }; Returns: {
              "abono_id": string | null,
"anulado_en": string | null,
"creado_en": string,
"creado_por": string,
"cuenta_id": string,
"fecha": string,
"id": string,
"metodo": Database["public"]['Enums']["metodo_pago"],
"monto": number,
"pedido_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "pagos"
        isOneToOne: true
        isSetofReturn: false
      } },
"calcular_precio":
{ Args: { "grupo"?: Database["public"]['Enums']["grupo_precio"],"unidades": number }; Returns: {
              "precio_docena": number,"precio_suelta": number,"redondeo": number,"subtotal": number,"tarifa": Database["public"]['Enums']["tarifa_aplicada"]
            }[]
                           },
"cambiar_estado":
{ Args: { "p_estado": Database["public"]['Enums']["estado_pedido"],"p_hecho_al_momento"?: boolean,"p_id": string,"p_pago"?: Json }; Returns: {
              "actualizado_en": string,
"cliente_id": string,
"costo_envio": number,
"creado_en": string,
"creado_por": string,
"entregado_en": string | null,
"estado": Database["public"]['Enums']["estado_pedido"],
"fecha_entrega": string,
"hora_entrega": string | null,
"id": string,
"notas": string | null,
"precio_docena_aplicado": number | null,
"precio_suelta_aplicado": number | null,
"precios": NonNullable<Json>,
"redondeo_aplicado": number | null,
"subtotal": number,
"tarifa": Database["public"]['Enums']["tarifa_aplicada"] | null,
"tipo_entrega": Database["public"]['Enums']["tipo_entrega"],
"total": number,
"unidades": number,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "pedidos"
        isOneToOne: true
        isSetofReturn: false
      } },
"crear_pedido":
{ Args: { "p_cliente_id": string,"p_costo_envio"?: number,"p_fecha_entrega"?: string,"p_hora_entrega"?: string,"p_lineas": Json,"p_notas"?: string,"p_pago"?: Json,"p_tipo_entrega"?: Database["public"]['Enums']["tipo_entrega"] }; Returns: {
              "actualizado_en": string,
"cliente_id": string,
"costo_envio": number,
"creado_en": string,
"creado_por": string,
"entregado_en": string | null,
"estado": Database["public"]['Enums']["estado_pedido"],
"fecha_entrega": string,
"hora_entrega": string | null,
"id": string,
"notas": string | null,
"precio_docena_aplicado": number | null,
"precio_suelta_aplicado": number | null,
"precios": NonNullable<Json>,
"redondeo_aplicado": number | null,
"subtotal": number,
"tarifa": Database["public"]['Enums']["tarifa_aplicada"] | null,
"tipo_entrega": Database["public"]['Enums']["tipo_entrega"],
"total": number,
"unidades": number,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "pedidos"
        isOneToOne: true
        isSetofReturn: false
      } },
"cuadrar_cuenta":
{ Args: { "p_cuenta_id": string,"p_descripcion"?: string,"p_saldo_real": number }; Returns: number
                           },
"es_dueno":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"exigir_dueno":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"hoy":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"registrar_abono":
{ Args: { "p_cliente_id": string,"p_cuenta_id"?: string,"p_fecha"?: string,"p_metodo": Database["public"]['Enums']["metodo_pago"],"p_monto": number,"p_pedido_id"?: string }; Returns: {
              "anulado_en": string | null,
"cliente_id": string,
"creado_en": string,
"creado_por": string,
"cuenta_id": string,
"fecha": string,
"id": string,
"metodo": Database["public"]['Enums']["metodo_pago"],
"monto": number
            }
                          SetofOptions: {
        from: "*"
        to: "abonos"
        isOneToOne: true
        isSetofReturn: false
      } },
"registrar_compra":
{ Args: { "p_cantidad": number,"p_costo_total": number,"p_cuenta_id"?: string,"p_fecha"?: string,"p_ingrediente_id": string }; Returns: {
              "anulado_en": string | null,
"cantidad": number,
"costo_total": number,
"creado_en": string,
"creado_por": string,
"fecha": string,
"id": string,
"ingrediente_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "compras"
        isOneToOne: true
        isSetofReturn: false
      } },
"registrar_conteo":
{ Args: { "p_cantidad_contada": number,"p_ingrediente_id": string }; Returns: number
                           },
"registrar_movimiento_cuenta":
{ Args: { "p_cuenta_id": string,"p_descripcion"?: string,"p_dueno_id"?: string,"p_fecha"?: string,"p_monto": number,"p_tipo": Database["public"]['Enums']["tipo_mov_cuenta"] }; Returns: {
              "anulado_en": string | null,
"creado_en": string,
"creado_por": string,
"cuenta_id": string,
"descripcion": string | null,
"dueno_id": string | null,
"fecha": string,
"id": string,
"monto": number,
"tipo": Database["public"]['Enums']["tipo_mov_cuenta"],
"transferencia_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "movimientos_cuenta"
        isOneToOne: true
        isSetofReturn: false
      } },
"registrar_pago":
{ Args: { "p_cuenta_id"?: string,"p_fecha"?: string,"p_metodo": Database["public"]['Enums']["metodo_pago"],"p_monto": number,"p_pedido_id": string }; Returns: {
              "abono_id": string | null,
"anulado_en": string | null,
"creado_en": string,
"creado_por": string,
"cuenta_id": string,
"fecha": string,
"id": string,
"metodo": Database["public"]['Enums']["metodo_pago"],
"monto": number,
"pedido_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "pagos"
        isOneToOne: true
        isSetofReturn: false
      } },
"registrar_tanda":
{ Args: { "p_fecha"?: string,"p_lineas": Json,"p_notas"?: string }; Returns: {
              "creado_en": string,
"creado_por": string,
"fecha": string,
"id": string,
"notas": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "tandas"
        isOneToOne: true
        isSetofReturn: false
      } },
"resumen_financiero":
{ Args: { "p_desde": string,"p_hasta": string }; Returns: Json
                           },
"transferir_entre_cuentas":
{ Args: { "p_descripcion"?: string,"p_destino": string,"p_fecha"?: string,"p_monto": number,"p_origen": string }; Returns: string
                           }
          }
          Enums: {
            "estado_pago": "pendiente"|"parcial"|"pagado","estado_pedido": "pendiente"|"listo"|"entregado"|"cancelado","grupo_precio": "cruda"|"frita"|"hojuela","metodo_pago": "efectivo"|"transferencia","tarifa_aplicada": "suelta"|"docena","tipo_cuenta": "efectivo"|"banco","tipo_entrega": "recoge"|"delivery","tipo_mov_cuenta": "entrada"|"salida"|"transferencia"|"ajuste"|"retiro"|"aporte","tipo_mov_ingrediente": "compra"|"ajuste"|"conteo","tipo_mov_producto": "tanda"|"entrega"|"reverso_entrega"|"hecho_al_momento"|"ajuste","tipo_producto": "catibia"|"hojuela"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "estado_pago": ["pendiente", "parcial", "pagado"],"estado_pedido": ["pendiente", "listo", "entregado", "cancelado"],"grupo_precio": ["cruda", "frita", "hojuela"],"metodo_pago": ["efectivo", "transferencia"],"tarifa_aplicada": ["suelta", "docena"],"tipo_cuenta": ["efectivo", "banco"],"tipo_entrega": ["recoge", "delivery"],"tipo_mov_cuenta": ["entrada", "salida", "transferencia", "ajuste", "retiro", "aporte"],"tipo_mov_ingrediente": ["compra", "ajuste", "conteo"],"tipo_mov_producto": ["tanda", "entrega", "reverso_entrega", "hecho_al_momento", "ajuste"],"tipo_producto": ["catibia", "hojuela"]
          }
        }
} as const
