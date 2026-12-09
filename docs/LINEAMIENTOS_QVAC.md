# QVAC by Tether — Challenge (Tether Caribe Hack 2026)

> Fuente original: `[Tether Caribe Hack 2026] QVAC challenge_final_….pdf`  
> Convertido a Markdown para trabajo en el repo.

## Sé tu propio Centro de Datos

La vida digital moderna está cada vez más centralizada. Tus datos, cómputo y herramientas diarias están bloqueados tras (y sujetos a) suscripciones a la nube, servidores externos e intermediarios que desconoces. En **QVAC by Tether**, creemos que la verdadera autonomía comienza con tu propio hardware.

## Tu misión

Construir una solución que aborde un problema inmediato para la comunidad de **Barranquilla** y que se integre lo máximo posible con la experiencia de los **servicios públicos digitales del Ayuntamiento**.

- Utiliza IA **100% localmente** — sin dependencias de API externas de inferencia.
- Puedes ubicar la inferencia:
  - en el propio dispositivo (en tu máquina) vía la **QVAC SDK**, o
  - en un dispositivo que controles (inferencia delegada) vía **QVAC Fabric** expuesto vía API.

## Cómo funciona el desafío

### 1. Identifica un problema de gran impacto

Encuentra un problema inmediato que afecte a tu comunidad local. Preferencialmente elige una solución que el Ayuntamiento de Barranquilla pueda implementar a posteriori.

### 2. Inferencia local obligatoria con QVAC

Está **estrictamente prohibido** utilizar nubes de inferencia externas o APIs de pago (p. ej. OpenAI, Anthropic, OpenRouter, …). Toda la inferencia de IA debe ejecutarse utilizando QVAC. Esto se puede lograr:

1. Directamente a través de **QVAC Fabric** ejecutándose en tu portátil/máquina y expuesto mediante un servidor local.
2. Ejecutando inferencia directamente en el dispositivo vía la **QVAC SDK**.

### 3. Topología de hardware flexible

Si tu dispositivo carece del poder de cómputo para inferencia local, puedes utilizar el **servidor de inferencia** que pone a disposición el evento, con acceso gratuito al modelo **Qwen3.8-27B-Q4_K_M** (modelo con buenos benchmarks ejecutable en hardware retail).

El endpoint requiere autenticación: solicitar el token de acceso a la organización del evento.

#### Ejemplo de inferencia

```bash
curl -N "https://64.226.114.64/v1/chat/completions" \
  -H "Authorization: Bearer <your_token>" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"How many r are in strawberry?"}]}'
```

#### Ejemplo de tool call

```bash
curl -N "https://64.226.114.64/v1/chat/completions" \
  -H "Authorization: Bearer <your_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "swift-1.5",
    "messages": [
      {"role": "user", "content": "What is the weather in Lisbon right now?"}
    ],
    "tools": [
      {
        "type": "function",
        "function": {
          "name": "get_weather",
          "description": "Get the current weather for a city",
          "parameters": {
            "type": "object",
            "properties": {
              "city": {"type": "string", "description": "City name"},
              "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]}
            },
            "required": ["city"]
          }
        }
      }
    ],
    "tool_choice": "auto"
  }'
```

### 4. Demostración y entrega

Envía:

- Repositorio abierto
- Desglose arquitectónico (ruta de datos e inferencia)
- Pasos de configuración
- Demostración en vivo funcionando en hardware local

## Criterios de evaluación

| Criterio | Ponderación | Descripción |
|----------|-------------|-------------|
| Problema e Impacto | 25 % | Relevancia, urgencia e impacto tangible para universidad o comunidad local. |
| Implementación de QVAC | 25 % | IA local vía QVAC (dispositivo o Fabric). Cero dependencias de IA en la nube. |
| Diseño y Experiencia | 15 % | Usabilidad, calidad de interfaz, flujo de trabajo y accesibilidad. |
| Creatividad y Originalidad | 15 % | Originalidad del concepto dentro de restricciones locales/P2P. |
| Presentación | 15 % | Claridad de la demo en vivo, presentación y explicación de ejecución local. |
| Arquitectura Técnica | 5 % | Calidad de código, documentación de instalación y topología de red limpia (p. ej. tunelización con Holesail). |

## Premios (ganador del track)

- **750 USDT** — proyecto con más impacto y/o potencial de implementación real (elegido por la institución)
- **750 USDT** — proyecto con mejor implementación tecnológica (elegido por el equipo de Tether)

## Regla de verificación y juego limpio

Las soluciones que sean observadas enrutando cargas de inferencia a API en la nube cerradas serán **descalificadas**.

## Aplicación en este repo

Producto: **Territorio Previene** — ver [`RETO.md`](RETO.md) y [`QVAC_TOPOLOGY.md`](QVAC_TOPOLOGY.md).

QVAC **no reemplaza** el modelo de riesgo. Asiste a:

1. Gestión de riesgo (conversación sobre el mapa)
2. Campo (cómo atender una visita)
3. Familias (explicación en lenguaje claro)
