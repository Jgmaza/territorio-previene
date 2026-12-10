# Navegación principal: quién ve qué (#88)

**Epic:** [#86](https://github.com/Jgmaza/territorio-previene/issues/86) · **Issue:** [#88](https://github.com/Jgmaza/territorio-previene/issues/88) · Código: `apps/web/lib/navegacion.ts`, `apps/web/components/NavPrincipal.tsx`, `apps/web/components/AppShell.tsx`

## Estructura

```
Escritorio (≥ 1024 px)                         Móvil
┌────────────┬──────────────────────────┐      ┌──────────────────────────┐
│ Territorio │                          │      │ ☰  encabezado de la vista │
│ Previene   │   vista activa           │      ├──────────────────────────┤
│            │   (landing, monitoreo    │      │   vista activa           │
│ Consulta   │    o campo)              │      │                          │
│ ciudadana  │                          │      │                          │
│            │                          │      └──────────────────────────┘
│ Equipo     │                          │       ☰ abre un drawer desde la
│ institu-   │                          │       izquierda con los mismos
│ cional     │                          │       tres destinos
│  Monitoreo🔒│                          │
│  Campo  🔒 │                          │
│            │                          │
│ estado de  │                          │
│ la sesión  │                          │
└────────────┴──────────────────────────┘
```

En móvil se usa **drawer** y no barra inferior porque Monitoreo ya tiene su propia barra inferior
(Mapa · Plan · QVAC · Alertas) y Campo sus pestañas.

## Destinos

| Destino | Quién | Entra con | Ve | No ve |
|---|---|---|---|---|
| **Consulta ciudadana** | Familias, propietarios | **Cédula dueño inmueble** (público; sin cuenta) | Landing (#87): cifras del pitch, consulta, chat QVAC `familias`; mapa anónimo de zonas | Inmuebles, hogares, cola de visitas, costos por zona; **no** usa auth/usuarios |
| **Monitoreo** | Agencia de riesgos / admin | **Login** `admin` / `admin` (BD) | Mapa, plan por zona, alertas, costos, QVAC `prevencion` | — |
| **Campo** | Funcionario de campo | **Login** `campo` / `campo` (BD) | Cola de visitas, mapa de campo, reportes, alertas, QVAC `campo` | Costos COP |

**Regla de producto (#86 / #112):** un **solo** login institucional (usuario + contraseña en BD); el usuario decide Monitoreo (`admin`) o Campo (`campo`). Las familias **no** pasan por `/app` ni por un selector de 3 roles: consultan en la landing (`/#consulta`).

La regla de permisos vive en `puedeEntrar()` y es la misma que aplica el servidor en `/api/*` (`puedeActuar()` en
`lib/acceso.ts`); un test (`tests/navegacion.test.mjs`) compara las dos para que no se separen.

## Sesión y transiciones

- Usuario/contraseña se validan en el **servidor** (`POST /api/acceso` → cookie httpOnly firmada). El navegador solo
  recuerda la última vista (`sessionStorage`), y al recargar se vuelve a confirmar con `GET /api/acceso`:
  si la sesión ya no alcanza, se cae a la consulta ciudadana.
- Un destino con candado abre el mismo diálogo de login; al validarlo se entra directo a ese destino.
- Ir a **Consulta ciudadana** no cierra la sesión institucional: un funcionario puede ver lo mismo que ve la
  ciudadanía y volver. Para salir hay **Cerrar sesión institucional** al pie del menú.
- "Acceso institucional" en la landing **redirige a login** (monitoreo / campo). No es la puerta de familias.
- En desarrollo sin BD el acceso institucional puede quedar abierto (usuarios demo en memoria); el pie del menú lo dice.

## Pendiente de decisión

- La landing muestra el **total** del territorio de costo del plan vs. no actuar (pedido en #87). La #88 pide no
  mezclar costos de la alcaldía en la vista ciudadana: el resultado por zona no muestra costos, pero el bloque
  del pitch sí muestra el agregado. Confirmar con @turriago / @Drave18.
