# Modelo de riesgo — `ponderado-v1`

Suma ponderada explicable, como pide el reto (Ley 1523: riesgo = amenaza × exposición × vulnerabilidad).
Código: [`packages/risk-engine/score.py`](../packages/risk-engine/score.py). Validación: [`packages/risk-engine/scripts/validar_score.py`](../packages/risk-engine/scripts/validar_score.py). Justificación técnica detallada, con las fórmulas: [`JUSTIFICACION_MODELO_RIESGO.md`](JUSTIFICACION_MODELO_RIESGO.md).

```text
Riesgo = 100 · Amenaza × (0.5 · Vul_física + 0.5 · Vul_social) × Exposición
```

Cada componente va de 0 a 1, así que el puntaje va de 0 a 100. Datos de entrada: `data/clean/` (salida de `clean_sample.py`).

## 1. Componentes

### Amenaza = nivel del sitio × modificador por tipo ÷ 1.2

| Variable | Valor | Por qué |
|---|---|---|
| `nivel_amenaza` | alta 1.0 · media 0.65 · baja 0.35 | Nivel del polígono de amenaza. El 88 % de los inmuebles en amenaza alta tiene eventos previos, frente al 57–62 % en media/baja. |
| Inundación: `distancia_cauce_m` | 0 m → ×1.2 · ≥200 m → ×0.8 (lineal) | El desbordamiento afecta primero a lo más cercano al cauce. 200 m ≈ p90 del sample. |
| Deslizamiento: `pendiente_terreno_pct` | 0 % → ×0.8 · ≥40 % → ×1.2 (lineal) | Ladera más empinada, terreno más inestable. 40 % ≈ p90. |
| Deslizamiento: `tiene_muro_contencion` | con muro ×0.85 | El muro reduce la amenaza (ejemplo del propio reto). |
| Incendio: `distancia_vegetacion_m` | 0 m → ×1.2 · ≥200 m → ×0.8 (lineal) | El fuego alcanza primero las viviendas pegadas a la cobertura vegetal. |

Dividir por 1.2 deja la amenaza en 0–1 sin recortar: el modificador cuenta en todos los niveles.

### Vulnerabilidad física (pesos suman 1)

| Variable | Peso | Valor |
|---|---|---|
| `material_predominante` | 0.30 | Materiales recuperados 1.0 · Madera 0.85 · Bahareque 0.75 · Mixto 0.55 · Bloque/concreto 0.35 · Sin dato 0.6 |
| `estado_estructural` | 0.30 | Malo 1.0 · Regular 0.6 · Bueno 0.25 · Sin dato 0.55 |
| Ocupación informal | 0.15 | 1 si `tipo_ocupacion = Informal` |
| `eventos_previos` | 0.15 | eventos / 3, tope 1 (daño recurrente) |
| Construcción 2026 sin visita | 0.10 | 1 si `nueva_sin_visita` (estado desconocido en zona de amenaza) |

"Sin dato" recibe un valor medio-alto: en prevención, no saber el estado no puede abaratar el riesgo.

### Vulnerabilidad social (pesos suman 1)

| Variable | Peso | Valor |
|---|---|---|
| Población vulnerable | 0.50 | (menores de 5 + adultos mayores + discapacidad) / personas; tope en 50 % |
| `grupo_sisben` (promedio de hogares) | 0.35 | A 1.0 · B 0.75 · C 0.5 · D 0.3 · Sin encuesta 0.55 |
| Posesión sin título (proporción de hogares) | 0.15 | Menor capacidad de recuperarse y de acceder a subsidios |

La población vulnerable pesa la mitad porque es lo que el reto y el jurado priorizan (criterio de impacto, 25 %).

### Exposición

`0.5 + 0.5 · log(1 + personas) / log(1 + 10)`, tope en 10 personas. Crece rápido con las primeras personas y luego satura: un inmueble grande no se vuelve crítico solo por tamaño. Con exposición lineal (stub anterior) los críticos eran inmuebles con mediana de 12 personas.

## 2. Niveles

| Nivel | Puntaje | Lectura |
|---|---|---|
| Crítico | ≥ 55 | Amenaza alta a unos 70 m del cauce (≈0.88), vulnerabilidad alta (≈0.75) y un hogar típico de 4 personas (≈0.84): 0.88 × 0.75 × 0.84 ≈ 0.55 |
| Alto | 40–55 | Amenaza alta con vulnerabilidad media (0.88 × 0.55 × 0.84 ≈ 0.41), o amenaza media pegada a la fuente con vulnerabilidad alta |
| Medio | 25–40 | Amenaza media con vulnerabilidad media y un hogar típico (0.54 × 0.55 × 0.84 ≈ 0.25) |
| Bajo | < 25 | Amenaza baja, o amenaza media con vulnerabilidad baja |

## 3. Explicación por inmueble (`factores_top`)

Para cada variable se calcula cuánto bajaría el puntaje si solo ella pasara a su valor favorable (amenaza baja, lejos de la fuente, bloque/concreto, estado bueno, formal, sin eventos, SISBÉN D, con título, sin vulnerables, 1 persona). Como la fórmula multiplica, esos impactos se reparten en proporción para que sumen lo que el inmueble tiene por encima de su mínimo. Se muestran los 4 mayores, por ejemplo:

```text
INM-00045 · 73.6 crítico · amenaza alta +22 | a 5 m del cauce +11 | 3 menores/mayores/discapacidad +10 | 5 personas +9
```

`riesgo_inmuebles.csv` también trae `amenaza`, `vul_fisica`, `vul_social` y `exposicion` (0–1) para auditar cada puntaje.

## 4. Plan por zona

### Medida por inmueble

| Regla | Medida |
|---|---|
| Crítico que **sigue crítico** aun con mejoramiento estructural | **Reubicar** |
| Crítico que sale de crítico con mejoramiento, o alto | **Mitigar** (mejoramiento estructural; muro/drenaje/cortafuego según tipo) |
| Medio, o construcción 2026 sin visita | **Vigilar y controlar la ocupación** (visita técnica) |
| Bajo | **Comunicar** (alertas y preparación) |

### Medida de la zona

La más intensa que necesita algún crítico (reubicar si hay al menos uno que no se puede mitigar; si no, mitigar). Sin críticos: mitigar si ≥ 10 % de la zona está en alto, vigilar si hay medios o construcciones nuevas sin visita, comunicar en otro caso. La `justificacion` de cada zona lista la mezcla de medidas por inmueble.

### Orden de intervención

1. Más críticos. 2. Desempate: más menores de 5, adultos mayores y personas con discapacidad en crítico. 3. Más altos. 4. Mayor puntaje promedio.

### Meta de reducción

Se recalcula el puntaje con la medida aplicada, como sugiere el reto:

- **Mitigar** → material bloque/concreto y estado bueno (baja la vulnerabilidad física).
- **Reubicar** → exposición cero (puntaje 0).
- Vigilar y comunicar no cambian el puntaje.

`meta_reduccion_criticos`, `meta_reduccion_personas` y `meta_reduccion_vulnerables` cuentan lo que sale de crítico. `inmuebles_bajan_nivel` y `personas_bajan_nivel` cuentan todo lo que baja al menos un nivel, incluidos los altos que pasan a medio. `reduccion_riesgo_pct` es la caída del riesgo total de la zona.

`personas_reubicar`, `personas_mitigar`, `personas_vigilar` y `personas_comunicar` dicen a cuántas personas cubre cada medida. La `medida` de la zona es la más intensa que necesita, no la que recibe cada inmueble: en ZI-01 ("reubicar") se reubican 3 inmuebles con 19 personas y se mitigan 31 con 207.

### Costos (`costos_referencia.csv`, ficticios)

| Columna | Cálculo |
|---|---|
| `costo_reubicar_cop` | inmuebles a reubicar × 135 M |
| `costo_mitigar_cop` | inmuebles a mitigar × 28 M (mejoramiento estructural) |
| `costo_visitas_cop` | inmuebles a vigilar × 350 mil |
| `costo_no_actuar_cop` | críticos + altos × 135 M: escenario de pérdida total y reposición. Es una cota superior, no una predicción |
| `costo_oportunidad_estimado_cop` | no actuar − (reubicar + mitigar): lo que se ahorra previniendo |

Las obras colectivas (muro por metro, canalización, cortafuego por hectárea) no se costean porque el sample no trae longitudes ni áreas.

## 5. Resultados sobre el sample

| Indicador | Valor |
|---|---|
| Inmuebles por nivel | crítico 64 · alto 153 · medio 280 · bajo 413 |
| Personas por nivel | crítico 443 · alto 825 · medio 1.470 · bajo 1.822 |
| Vulnerables en crítico | 102 menores de 5 · 62 adultos mayores · 9 con discapacidad |
| Medidas por inmueble | reubicar 10 · mitigar 207 · vigilar 285 · comunicar 408 |
| Medidas por zona | reubicar 5 · mitigar 7 · vigilar 2 |
| Meta | los 64 críticos (443 personas; 102 menores de 5, 62 adultos mayores y 9 con discapacidad) salen de crítico: 54 pasan a alto y 10 se reubican. En total bajan de nivel 135 inmuebles y 778 personas, contando 71 altos que pasan a medio |
| Costo del plan | $7,2 mil millones (reubicar + mitigar + visitas) frente a $29,3 mil millones del escenario de no actuar |

## 6. Validación

`python packages/risk-engine/scripts/validar_score.py`

**Dirección.** Cada modificador de amenaza, solo, se asocia con los eventos previos en el sentido esperado (Spearman dentro de su tipo): distancia al cauce −0.24, pendiente +0.15, muro −0.09, distancia a vegetación −0.13.

**Sensibilidad.** Moviendo cada peso ±20 % (y W_FISICA entre 0.4 y 0.6), en el peor caso el top 100 se mantiene en 89 % y cambia de nivel el 8 % de los inmuebles. El ranking no depende de un peso puesto a ojo.

**Frente al stub anterior** (`bootstrap_derived.py`, retirado):

| | Stub | `ponderado-v1` |
|---|---|---|
| Críticos | 15 | 64 |
| Mediana de personas en críticos | 12 | 6 |
| Menores 5 / mayores / discapacidad en crítico | 23 / 25 / 2 | 102 / 62 / 9 |
| AUC del puntaje frente a eventos previos | 0.611 | 0.672 (0.622 sin `eventos_previos` como entrada; solo `nivel_amenaza`: 0.657). No es la meta del modelo: ver la justificación, sección 8.5 |
| Variables del sample usadas | 6 | 16 (más `tipo_amenaza`) |

## 7. Por qué suma ponderada y no ML

Se probaron clasificadores supervisados, boosting con restricciones de signo, PCA estilo SoVI y un modelo lluvia → evento. Ninguno mejora lo suficiente:

- No hay etiqueta de riesgo ni de daño. La única disponible (`eventos_previos > 0`) mide ocurrencia y la explica casi toda el nivel de amenaza: un modelo con 22 variables logra AUC 0.687 frente a 0.685 del nivel de amenaza solo.
- Las tablas sintéticas no están conectadas entre sí: 4 de los 5 eventos de septiembre de 2026 ocurren con ≤ 2.4 mm/h en su estación, y las zonas con más afectados históricos tienen menos inmuebles en amenaza alta.

**Hoja de ruta:** con reportes reales de daño (UNGRD) y series IDEAM, el mismo pipeline puede calibrar estos pesos con un modelo explicable (boosting monotónico o EBM) sin cambiar el contrato de salida.

## 8. Supuestos y límites

- 85 inmuebles tienen eventos con fecha anterior a su construcción (`evento_antes_construccion`). Se cuentan igual: indican amenaza del sitio.
- `tiene_alcantarillado` no entra: no muestra relación con los eventos en el sample.
- La amenaza es por inmueble; los polígonos no se recortan por distancia real a la geometría del cauce.
- Costos ficticios del sample; el escenario de no actuar es una cota superior.

## Regenerar

```bash
python packages/risk-engine/clean_sample.py
python packages/risk-engine/score.py
python packages/risk-engine/scripts/validar_score.py
```
