# QVAC — topología (decisión pendiente)

**Owner:** @Jgmaza  
**Regla:** toda IA del producto es QVAC. Sin nubes de inferencia externas.

## Opciones

| ID | Modo | Pros | Contras | Cuándo |
|----|------|------|---------|--------|
| A | SDK local (on-device / laptop) | Cumple “sé tu propio centro de datos”; demo soberana | Hardware del equipo / jueces | Si hay GPU/RAM suficiente |
| B | Fabric server (endpoint evento) | Estable para demo; token del org | Dependes del server del hack | Default seguro día 1–2 |
| C | P2P / inferencia delegada | Flexible si el teléfono no corre el modelo | Más ops (túnel, peers) | Si A no alcanza y B no basta |

Endpoint de referencia del brief: `https://64.226.114.64/v1/chat/completions` (Bearer token del evento).

## Decisión

- [ ] Elegida: A / B / C / híbrido (especificar)
- [ ] Fecha:
- [ ] Justificación (1 párrafo):
- [ ] Variables `.env` acordadas:
  - `QVAC_MODE=local|fabric|p2p`
  - `QVAC_API_URL=`
  - `QVAC_API_TOKEN=`

## Implicaciones para el equipo

- @danelmott implementa el cliente contra esta decisión
- La PWA nunca habla a OpenAI/Anthropic; solo al cliente QVAC del backend
