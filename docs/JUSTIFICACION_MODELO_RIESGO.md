# Justificación técnica del modelo de riesgo `ponderado-v1`

Este documento explica la fórmula del puntaje de riesgo y por qué tiene esa forma: dentro de cada dimensión se suman indicadores con pesos, y las dimensiones se multiplican. También explica de dónde sale cada peso, cómo se lee cada puntaje y qué tan estable es el resultado. El plan por zona, los costos y las columnas de salida están en [`MODELO_RIESGO.md`](MODELO_RIESGO.md).

- **Código:** [`packages/risk-engine/score.py`](../packages/risk-engine/score.py)
- **Validación:** [`packages/risk-engine/scripts/validar_score.py`](../packages/risk-engine/scripts/validar_score.py)
- **Datos:** `data/clean/`, los 910 inmuebles del sample ya limpio.

Las cifras salen de correr ese código sobre el sample. La excepción es la evaluación de aprendizaje automático de la sección 9: fue exploratoria y su código no está en el repo.

## Resumen

- **Fórmula.** $R_i = 100 \cdot A_i \cdot V_i \cdot E_i$, con $V_i = 0.5 \cdot V^{F}_i + 0.5 \cdot V^{S}_i$. Es la base que propone el reto, con los pesos fijados y cada factor construido a partir de los datos.
- **Producto entre dimensiones.** Sin amenaza o sin exposición no hay riesgo, y reubicar deja el riesgo en cero, como pide el reto.
- **Suma ponderada dentro de cada dimensión.** Cada indicador aporta una parte fija y visible. Se usan 16 variables del sample más el tipo de amenaza, todas llevadas a 0–1.
- **Explicable.** Cada puntaje se descompone en puntos por variable, y esos puntos suman exactamente lo que el inmueble tiene por encima de su mínimo.
- **Estable.** Si se mueve cualquier peso un 20 % en cualquier dirección, se mantiene al menos el 89 % del top 100 y cambia de nivel como máximo el 8 % de los inmuebles.
- **El aprendizaje automático no mejora el resultado.** No hay una etiqueta de riesgo con la cual entrenar. El mejor clasificador logra AUC 0.687, frente a 0.685 del nivel de amenaza solo.

## 1. Qué exige el reto

El enunciado deja el método abierto, pero exige explicabilidad:

> El modelo puede ser una fórmula ponderada o un modelo de aprendizaje automático; lo que se exige es que sea explicable. Una base posible para arrancar: Riesgo = Amenaza × (w1 · Vulnerabilidad física + w2 · Vulnerabilidad social) × Exposición

> Para estimar la meta de reducción, basta con recalcular el puntaje suponiendo aplicada cada medida: por ejemplo, un muro de contención baja la amenaza, un mejoramiento baja la vulnerabilidad física y la reubicación lleva la exposición a cero.

El criterio "Uso de datos y calidad técnica" vale el 25 % y da la máxima nota cuando "el modelo está justificado y cada puntaje se explica". El marco del reto es la Ley 1523 de 2012, que entiende el riesgo como la combinación de amenaza, exposición y vulnerabilidad.

De ahí salen cinco requisitos de diseño:

| # | Requisito | Cómo lo cumple el modelo |
|---|---|---|
| R1 | Combinar amenaza, vulnerabilidad física, vulnerabilidad social y exposición | Un factor por cada uno (sección 2) |
| R2 | Puntaje de 0 a 100 y un nivel | Cada factor va de 0 a 1 y el producto se multiplica por 100 (sección 5) |
| R3 | Cada puntaje se explica | Puntos por variable que suman el puntaje (sección 6) |
| R4 | Recalcular el puntaje con la medida aplicada | Mitigar cambia $V^{F}$ y reubicar pone $E = 0$ (sección 7) |
| R5 | Que lo pueda operar una entidad pública | Unas 400 líneas de Python con pandas, sin entrenamiento y con resultados deterministas. Los pesos son constantes editables y la fórmula cabe en una hoja de cálculo |

## 2. El modelo

Para cada inmueble $i$:

$$
R_i = 100 \cdot A_i \cdot \Big( w_F \cdot V^{F}_i + w_S \cdot V^{S}_i \Big) \cdot E_i \qquad \text{con} \qquad w_F = w_S = 0.5
$$

| Símbolo | Qué mide | Rango | Variables del sample |
|---|---|---|---|
| $A_i$ | Amenaza: qué tan probable e intenso es el fenómeno en el sitio | 0–1 | `nivel_amenaza`, `tipo_amenaza`, `distancia_cauce_m`, `pendiente_terreno_pct`, `tiene_muro_contencion`, `distancia_vegetacion_m` |
| $V^{F}_i$ | Vulnerabilidad física: qué tan frágil es la construcción | 0–1 | `material_predominante`, `estado_estructural`, `tipo_ocupacion`, `eventos_previos`, `nueva_sin_visita` |
| $V^{S}_i$ | Vulnerabilidad social: qué tan frágiles son los hogares | 0–1 | `grupo_sisben`, `tenencia`, `menores_5`, `adultos_mayores`, `personas_discapacidad` |
| $E_i$ | Exposición: cuántas personas y bienes hay en el lugar | 0.5–1 | `num_personas` |
| $R_i$ | Riesgo | 0–100 | |

En las fórmulas, $\operatorname{sat}(x) = \min(1, \max(0, x))$ recorta un valor al intervalo $[0, 1]$, y $\mathbf{1}[\cdot]$ vale 1 si la condición se cumple y 0 si no.

## 3. Por qué esta forma funcional

### 3.1 Entre las dimensiones se multiplica

**El riesgo necesita amenaza y exposición a la vez.** Si $A_i = 0$ o $E_i = 0$, entonces $R_i = 0$, sin importar qué tan frágil sea la casa. Así lo entienden la Ley 1523 ("combinación de la amenaza y la vulnerabilidad"), UNDRR y el IPCC: el riesgo nace de la interacción entre amenaza, exposición y vulnerabilidad, no de su suma. Con una suma, una familia muy vulnerable en un sitio sin amenaza tendría un puntaje alto.

**Reubicar lleva el riesgo a cero.** El reto pide modelar la reubicación como "exposición a cero". Con el producto da $R_i = 0$. Con una suma $\frac{100}{3}(A + V + E)$, reubicar una familia en amenaza alta todavía la dejaría en 54.2 puntos, y la meta de reducción perdería sentido.

**La misma obra rinde más donde la amenaza es más alta.** El efecto marginal de la vulnerabilidad física es

$$
\frac{\partial R_i}{\partial V^{F}_i} = 100 \cdot w_F \cdot A_i \cdot E_i
$$

Bajar $V^{F}$ con un mejoramiento resta más puntos cuanto mayor sean la amenaza y la exposición. Es el comportamiento que necesita un plan de prevención.

Ejemplo con el mismo hogar puesto en los tres niveles de amenaza. Son 4 personas (1 menor de 5 años y 1 adulto mayor), SISBÉN A, en una casa de madera en estado regular, de ocupación informal, con 1 evento previo y a 70 m del cauce:

| Escenario | Multiplicativa (este modelo) | Aditiva $\frac{100}{3}(A+V+E)$ |
|---|---|---|
| Mejoramiento estructural en amenaza **alta** | 54.8 → 45.4 (**−9.4**) | 82.0 → 77.8 (−4.2) |
| Mejoramiento estructural en amenaza **media** | 35.6 → 29.5 (−6.1) | 71.7 → 67.5 (−4.2) |
| Mejoramiento estructural en amenaza **baja** | 19.2 → 15.9 (−3.3) | 62.9 → 58.7 (−4.2) |
| Reubicación ($E = 0$) en amenaza alta | 54.8 → **0** | 82.0 → 54.2 |

Con la suma, el mismo mejoramiento resta 4.2 puntos en cualquier nivel de amenaza, así que el plan no puede distinguir dónde rinde más la inversión.

**Una dimensión no compensa a otra.** Con amenaza baja, $A_i \leq 0.35$, así que $R_i \leq 35$ aunque la vulnerabilidad y la exposición estén al máximo. En el sample, el puntaje más alto con amenaza baja es 21.2, que es nivel bajo. Con la suma, ese techo sería $\frac{100}{3}(0.35 + 1 + 1) = 78$.

En este sample las dos formas ordenan parecido (Spearman 0.98) y los 64 primeros están en amenaza alta en ambas. La diferencia aparece en el plan: qué medida reduce cuánto y qué pasa al reubicar.

**El orden es el mismo que con la media geométrica.** El índice INFORM (JRC) agrega sus dimensiones con media geométrica. Como

$$
G_i = \left( A_i \cdot V_i \cdot E_i \right)^{1/3} = \left( \frac{R_i}{100} \right)^{1/3}
$$

es una transformación creciente de $R_i$, el ranking es idéntico: Spearman 0.99999, y la diferencia viene solo del redondeo. Usamos el producto sin raíz porque sus cortes se leen directamente como producto de factores (sección 5).

### 3.2 Dentro de cada dimensión se suma

Material, estado, informalidad, eventos y falta de visita describen una misma cosa, la fragilidad de la construcción. Cada uno la empeora en parte y ninguno es condición necesaria. Para indicadores así, la agregación lineal es la recomendación estándar de la guía OECD/JRC de indicadores compuestos:

- **Cada peso es un porcentaje fijo.** $\partial V^{F}_i / \partial x_k = w_k$, así que el material vale el 30 % de la vulnerabilidad física en todos los inmuebles.
- **Un indicador favorable no anula a los demás.** Si se multiplicaran, el estado "Bueno" (0.25) reduciría a la cuarta parte el efecto del material, la informalidad y los eventos.
- **Los pesos suman 1 en cada grupo.** Por eso $V^{F}_i, V^{S}_i \in [0, 1]$ sin tener que normalizar después.
- **Es auditable.** Cualquiera puede rehacer la cuenta con una tabla, y cambiar un peso es cambiar una constante.

### 3.3 Cómo se llevan los datos a 0–1

| Tipo de variable | Transformación | Ejemplo |
|---|---|---|
| Categórica ordinal | Escala de experto de 0 a 1, del valor más favorable al menos favorable | Material: bloque/concreto 0.35, madera 0.85 |
| Continua | Lineal entre 0 y un tope cercano al percentil 90 del sample; por encima del tope se recorta | Distancia al cauce: tope en 200 m (p90 = 201 m) |
| Conteo | Dividido por un tope y recortado | Eventos previos: $\operatorname{sat}(k/3)$ |
| Binaria | 0 o 1 | Ocupación informal |

Los topes en el percentil 90 evitan que unos pocos valores extremos aplasten la escala del resto.

**Dato faltante.** Una categoría "Sin dato" recibe un valor medio-alto. En prevención, no conocer el estado de una casa no puede bajar su riesgo. Una distancia o pendiente faltante deja el modificador de amenaza en 1.0, el valor neutro. En el sample limpio no falta ninguna distancia ni pendiente, pero sí hay 15 materiales y 22 estados "Sin dato".

## 4. Componentes, variables y pesos

### 4.1 Amenaza $A_i$

$$
A_i = \frac{n(\ell_i) \cdot m_i}{1.2}
$$

Aquí $n(\ell_i)$ es el valor del nivel de amenaza del polígono y $m_i \in [0.8, 1.2]$ es un modificador que depende del tipo de amenaza.

| `nivel_amenaza` $\ell_i$ | $n(\ell_i)$ |
|---|---|
| alta | 1.00 |
| media | 0.65 |
| baja | 0.35 |

Los modificadores son lineales y se recortan en el tope:

$$
m^{\text{inundación}}_i = 0.8 + 0.4 \cdot \left( 1 - \operatorname{sat}\left( \frac{d^{\text{cauce}}_i}{200} \right) \right)
$$

$$
m^{\text{deslizamiento}}_i = \left( 0.8 + 0.4 \cdot \operatorname{sat}\left( \frac{p_i}{40} \right) \right) \cdot 0.85^{\mathbf{1}[\text{muro}_i]}
$$

$$
m^{\text{incendio}}_i = 0.8 + 0.4 \cdot \left( 1 - \operatorname{sat}\left( \frac{d^{\text{veg}}_i}{200} \right) \right)
$$

En estas fórmulas, $d^{\text{cauce}}_i$ es la distancia al cauce en metros, $p_i$ la pendiente del terreno en porcentaje y $d^{\text{veg}}_i$ la distancia a la cobertura vegetal en metros.

**Por qué los niveles valen 1.0, 0.65 y 0.35.** Son tres pasos casi iguales (0.30 y 0.35) sobre una escala ordinal oficial. La amenaza baja no vale cero porque sigue siendo una zona de amenaza delimitada. En el sample, el 88 % de los inmuebles en amenaza alta tiene eventos previos, frente al 57 % en media y el 62 % en baja. Media y baja salen invertidas en los datos sintéticos, así que se respeta el orden oficial y no el del sample.

**Por qué el modificador va de 0.8 a 1.2.** El nivel del polígono es la fuente principal; el modificador solo reordena los inmuebles dentro de él según su cercanía a la fuente. Su amplitud está elegida para que un nivel no salte por encima del siguiente: alta en su peor caso ($1.0 \cdot 0.8 / 1.2 = 0.667$) queda apenas por encima de media en su mejor caso ($0.65 \cdot 1.2 / 1.2 = 0.65$).

**De dónde sale cada modificador:**

- **Inundación.** El desbordamiento llega primero a lo que está más cerca del cauce.
- **Deslizamiento.** A más pendiente, más inestable la ladera. El muro de contención baja la amenaza un 15 %, el ejemplo que da el propio reto.
- **Incendio.** El fuego alcanza primero las viviendas pegadas a la cobertura vegetal.

**Por qué se divide por 1.2.** Así $A_i$ queda en $[0, 1]$ sin recortar, y el modificador cuenta también en amenaza alta. El mínimo teórico es $0.35 \cdot 0.8 \cdot 0.85 / 1.2 = 0.198$ y el observado es 0.224.

### 4.2 Vulnerabilidad física $V^{F}_i$

$$
V^{F}_i = 0.30 \cdot \mu_i + 0.30 \cdot \varepsilon_i + 0.15 \cdot \mathbf{1}[\text{informal}_i] + 0.15 \cdot \operatorname{sat}\left( \frac{k_i}{3} \right) + 0.10 \cdot \mathbf{1}[\text{nueva sin visita}_i]
$$

| Variable | Peso | Escala | Justificación |
|---|---|---|---|
| Material $\mu_i$ | 0.30 | Materiales recuperados 1.0 · Madera 0.85 · Bahareque 0.75 · Mixto 0.55 · Bloque/concreto 0.35 · Sin dato 0.6 | Orden de resistencia a agua, fuego y empuje del terreno. Junto con el estado, es lo que más determina el daño |
| Estado estructural $\varepsilon_i$ | 0.30 | Malo 1.0 · Regular 0.6 · Bueno 0.25 · Sin dato 0.55 | Una estructura deteriorada falla antes con el mismo material. "Bueno" no vale cero porque la casa sigue expuesta |
| Ocupación informal | 0.15 | 1 si `tipo_ocupacion = Informal` (380 inmuebles) | Construida sin licencia ni supervisión técnica |
| Eventos previos $k_i$ | 0.15 | $k_i / 3$, tope en 3 | Cada evento sufrido deja daño acumulado; desde 3, el daño se considera recurrente |
| Construcción 2026 sin visita | 0.10 | 1 si `nueva_sin_visita` (30 inmuebles) | Construcción nueva en zona de amenaza con estado desconocido |

Material y estado pesan juntos el 60 % porque describen la construcción en sí y son lo que cambia un mejoramiento (sección 7). Las otras tres variables son indicios indirectos de fragilidad y pesan menos.

### 4.3 Vulnerabilidad social $V^{S}_i$

$$
V^{S}_i = 0.35 \cdot \bar{s}_i + 0.15 \cdot \bar{t}_i + 0.50 \cdot \operatorname{sat}\left( \frac{\rho_i}{0.5} \right)
\qquad \text{con} \qquad
\rho_i = \frac{\text{menores 5}_i + \text{adultos mayores}_i + \text{discapacidad}_i}{P_i}
$$

| Variable | Peso | Escala | Justificación |
|---|---|---|---|
| Población vulnerable $\rho_i$ | 0.50 | Proporción de menores de 5 años, adultos mayores y personas con discapacidad; tope en 50 % | Son quienes más ayuda necesitan para evacuar y quienes más sufren el daño. El reto les dedica el criterio de mayor peso (impacto, 25 %) |
| SISBÉN $\bar{s}_i$ (promedio de los hogares) | 0.35 | A 1.0 · B 0.75 · C 0.5 · D 0.3 · Sin encuesta 0.55 | Grupos del SISBÉN IV: A pobreza extrema, B pobreza moderada, C vulnerable, D no pobre. A menos ingreso, menos capacidad de prepararse y recuperarse |
| Posesión sin título $\bar{t}_i$ (proporción de hogares) | 0.15 | 0 a 1 | Sin título se accede menos a subsidios y a reconstrucción |

**Por qué el tope en 50 %.** Cuando la mitad del hogar es vulnerable, cada adulto que puede evacuar ya tiene a cargo a una persona que necesita ayuda, y una proporción mayor no cambia mucho la situación. El tope también hace la escala más sensible donde está la mayoría de los hogares: en un hogar de 4 personas, una sola persona vulnerable ya suma la mitad del máximo, en vez de la cuarta parte.

### 4.4 Exposición $E_i$

$$
E_i = 0.5 + 0.5 \cdot \operatorname{sat}\left( \frac{\ln(1 + P_i)}{\ln 11} \right)
$$

| Personas $P_i$ | 0 | 1 | 2 | 3 | 4 | 6 | 8 | 10 o más |
|---|---|---|---|---|---|---|---|---|
| $E_i$ | 0.50 | 0.65 | 0.73 | 0.79 | 0.84 | 0.91 | 0.96 | 1.00 |

- **Piso de 0.5.** El reto define la exposición como "cuántas personas y bienes hay en el lugar": una vivienda vacía también está expuesta. En el sample hay 23 inmuebles sin personas.
- **Crecimiento logarítmico.** Las primeras personas suben mucho la exposición y las siguientes cada vez menos. Con la exposición lineal del primer prototipo, los críticos eran simplemente los inmuebles más grandes, con una mediana de 12 personas. Con esta escala la mediana baja a 6, y lo que sube el puntaje es la fragilidad, no el tamaño.
- **Tope en 10 personas.** Un inmueble con 10 personas ya está en el máximo de exposición. Más allá de eso, el tamaño del grupo se refleja en el plan por zona, que suma personas, y no en el puntaje del inmueble.

### 4.5 Por qué la vulnerabilidad física y la social pesan lo mismo

El reto propone $w_1$ y $w_2$ sin preferir ninguno, y el sample no trae datos de daño con los que calibrarlos. Sin evidencia, el reparto simétrico es la opción neutral. Es el parámetro más influyente del modelo (sección 8.3), así que conviene validarlo con el mentor experto.

## 5. Escala y niveles

Como cada factor está en $[0, 1]$:

$$
0 \leq A_i, \ V_i, \ E_i \leq 1 \quad \Longrightarrow \quad 0 \leq R_i \leq 100
$$

En el sample, $R_i$ va de 3.0 a 77.1, con mediana 26.9. Con todas sus variables en el valor favorable, un inmueble quedaría entre 1.8 y 2.1.

### Cortes

Cada corte se ancla en un perfil de referencia, escrito como producto de factores:

| Nivel | Puntaje | Perfil de referencia | $A \cdot V \cdot E$ |
|---|---|---|---|
| **Crítico** | $R \geq 55$ | Amenaza alta a unos 70 m de la fuente, vulnerabilidad alta (top 8 % del sample) y un hogar típico de 4 personas | $0.88 \cdot 0.75 \cdot 0.84 = 0.55$ |
| **Alto** | $40 \leq R \lt 55$ | Amenaza alta con vulnerabilidad media, o amenaza media pegada a la fuente con vulnerabilidad alta | $0.88 \cdot 0.55 \cdot 0.84 = 0.41$ o $0.65 \cdot 0.75 \cdot 0.84 = 0.41$ |
| **Medio** | $25 \leq R \lt 40$ | Amenaza media con vulnerabilidad media y hogar típico | $0.54 \cdot 0.55 \cdot 0.84 = 0.25$ |
| **Bajo** | $R \lt 25$ | Amenaza baja ($A \leq 0.35$), o amenaza media con vulnerabilidad baja | |

Una vulnerabilidad de 0.55 está cerca de la mediana del sample (0.53). Una de 0.75 o más la tiene solo el 8 % de los inmuebles.

### Distribución resultante

| Nivel | Inmuebles | % | Personas |
|---|---|---|---|
| Crítico | 64 | 7.0 % | 443 |
| Alto | 153 | 16.8 % | 825 |
| Medio | 280 | 30.8 % | 1 470 |
| Bajo | 413 | 45.4 % | 1 822 |

El nivel crítico equivale aproximadamente al top 7 % (el percentil 93 del puntaje es 54.9). Así queda un grupo lo bastante pequeño para intervenir primero, y no la mitad del territorio.

| `nivel_amenaza` | Crítico | Alto | Medio | Bajo |
|---|---|---|---|---|
| alta | 64 | 147 | 119 | 32 |
| media | 0 | 6 | 161 | 230 |
| baja | 0 | 0 | 0 | 151 |

Todos los críticos están en amenaza alta, pero solo 64 de los 362 inmuebles en amenaza alta son críticos. Dentro del mismo nivel de amenaza, lo que separa un caso de otro son la vulnerabilidad y la exposición.

## 6. Explicación por inmueble (`factores_top`)

El reto pide que "al abrir un inmueble se vea qué variables subieron su puntaje". Para cada inmueble $i$ y cada variable $k$ se compara el puntaje real con el que tendría si solo esa variable pasara a su valor favorable $x^{\star}_k$: amenaza baja, lejos de la fuente, bloque/concreto, estado bueno, formal, sin eventos, SISBÉN D, con título, sin personas vulnerables y una sola persona.

$$
\Delta_{ik} = \max\left( 0, \ R_i - R_i\left( x_{ik} \leftarrow x^{\star}_k \right) \right)
\qquad
R^{\min}_i = R_i\left( x_i \leftarrow x^{\star} \right)
$$

Como la fórmula multiplica, la suma de los $\Delta_{ik}$ es mayor que el puntaje: cada variable "cobra" también la interacción con las demás. Por eso se reparten en proporción:

$$
\pi_{ik} = \Delta_{ik} \cdot \frac{R_i - R^{\min}_i}{\sum_j \Delta_{ij}}
\qquad \Longrightarrow \qquad
\sum_k \pi_{ik} = R_i - R^{\min}_i
$$

**Propiedades de los puntos:**

- **Suman.** Los puntos de todas las variables suman exactamente lo que el inmueble tiene por encima de su mínimo. Es la propiedad de eficiencia de los valores de Shapley (SHAP).
- **Son baratos de calcular.** Hacen falta 12 evaluaciones de la fórmula por inmueble, frente a las $2^{11}$ coaliciones de un Shapley exacto.
- **Respetan el orden.** La variable que más bajaría el puntaje por sí sola es la que más puntos recibe.

La PWA muestra las cuatro variables con más puntos (las de al menos 0.5 puntos).

### Ejemplo completo: `INM-00045` (puesto 2 de 910)

El inmueble está en amenaza alta de inundación, a 5 m del cauce. Es de materiales recuperados, en estado malo, de ocupación formal y con 2 eventos previos. Su hogar es SISBÉN A, en posesión sin título, y tiene 5 personas: 2 menores de 5 años y 1 adulto mayor.

**Amenaza:**

$$
m = 0.8 + 0.4 \cdot \left( 1 - \frac{5}{200} \right) = 1.19
\qquad
A = \frac{1.00 \cdot 1.19}{1.2} = 0.992
$$

**Vulnerabilidad física y social:**

$$
V^{F} = 0.30 \cdot 1.0 + 0.30 \cdot 1.0 + 0.15 \cdot 0 + 0.15 \cdot \frac{2}{3} + 0.10 \cdot 0 = 0.70
$$

$$
V^{S} = 0.35 \cdot 1.0 + 0.15 \cdot 1.0 + 0.50 \cdot \operatorname{sat}\left( \frac{3/5}{0.5} \right) = 0.35 + 0.15 + 0.50 = 1.00
$$

**Exposición y riesgo:**

$$
V = 0.5 \cdot 0.70 + 0.5 \cdot 1.00 = 0.85
\qquad
E = 0.5 + 0.5 \cdot \frac{\ln 6}{\ln 11} = 0.874
$$

$$
R = 100 \cdot 0.992 \cdot 0.85 \cdot 0.874 = 73.6 \quad \Longrightarrow \quad \text{crítico}
$$

**Atribución.** El mínimo del inmueble es $R^{\min} = 2.1$, así que hay $73.6 - 2.1 = 71.5$ puntos que repartir.

| Variable | $\Delta_{ik}$ (si solo ella mejora) | $\pi_{ik}$ (puntos asignados) |
|---|---|---|
| Amenaza alta | 47.8 | **22.4** |
| A 5 m del cauce | 24.1 | **11.3** |
| 3 menores, mayores o con discapacidad | 21.6 | **10.1** |
| 5 personas | 19.3 | **9.1** |
| SISBÉN A | 10.6 | 5.0 |
| Estado malo | 9.7 | 4.5 |
| Materiales recuperados | 8.4 | 3.9 |
| Posesión sin título | 6.5 | 3.0 |
| 2 eventos previos | 4.3 | 2.0 |
| Ocupación informal, construcción nueva sin visita | 0 | 0 |
| **Total** | 152.3 | **71.5** |

Lo que muestra la PWA:

```text
amenaza alta +22 | a 5 m del cauce +11 | 3 menores/mayores/discapacidad +10 | 5 personas +9
```

## 7. Meta de reducción: recálculo con la medida aplicada

Siguiendo el reto, se recalcula el puntaje cambiando solo lo que cambia cada medida:

| Medida | Qué cambia en la fórmula | $R^{\text{después}}_i$ |
|---|---|---|
| Mitigar (mejoramiento estructural) | $\mu_i \leftarrow 0.35$ (bloque/concreto), $\varepsilon_i \leftarrow 0.25$ (bueno) | $R_i(\text{mejorado})$ |
| Reubicar | $E_i \leftarrow 0$ | 0 |
| Vigilar o comunicar | Nada: no cambian la construcción ni la exposición | $R_i$ |

Una casa se reubica cuando ni siquiera el mejoramiento la saca de crítico:

$$
\text{reubicar}_i \iff R_i \geq 55 \ \wedge \ R_i(\text{mejorado}) \geq 55
$$

Para `INM-00045` el mejoramiento da $V^{F} = 0.30 \cdot 0.35 + 0.30 \cdot 0.25 + 0.15 \cdot \frac{2}{3} = 0.28$. Con eso, $R = 100 \cdot 0.992 \cdot 0.64 \cdot 0.874 = 55.4$: sigue en crítico, así que se reubica. En cambio, `INM-00098` (70.8 puntos, a 12 m del cauce) baja a 52.2 con el mejoramiento y pasa a alto: se mitiga.

**Resultado sobre el sample:**

- **Críticos:** los 64 salen de crítico. 54 pasan a alto con mejoramiento y 10 se reubican.
- **Personas:** 443 dejan de vivir en riesgo crítico.
- **Riesgo total:** la suma de los puntajes baja un 9.5 %.

La medida por zona, el orden de intervención y los costos están en [`MODELO_RIESGO.md`](MODELO_RIESGO.md#4-plan-por-zona).

## 8. Validación

Comando: `python packages/risk-engine/scripts/validar_score.py`.

### 8.1 Dirección de cada variable de amenaza

Sin etiqueta de riesgo, la prueba más honesta es revisar que cada variable, sola, se asocie con los eventos previos en el sentido físico esperado. Se usa la correlación de Spearman dentro de cada tipo de amenaza:

| Tipo | Variable | Esperado | $\rho$ | ¿Cumple? |
|---|---|---|---|---|
| Inundación | Distancia al cauce | − | −0.24 | Sí |
| Deslizamiento | Pendiente | + | +0.15 | Sí |
| Deslizamiento | Muro de contención | − | −0.09 | Sí |
| Incendio | Distancia a la vegetación | − | −0.13 | Sí |

Al combinar nivel y modificador, la capacidad de separar inmuebles con y sin eventos (AUC dentro de cada tipo) cambia así:

| Tipo | Inmuebles | AUC solo `nivel_amenaza` | AUC de $A_i$ (nivel × modificador) |
|---|---|---|---|
| Inundación | 480 | 0.706 | 0.675 |
| Deslizamiento | 340 | 0.573 | 0.597 |
| Incendio | 90 | 0.541 | 0.593 |

El modificador mejora la separación en deslizamiento e incendio y la empeora en inundación. Se conserva porque su dirección es correcta y tiene sentido físico, pero su amplitud en inundación es un punto para revisar con el mentor (sección 10).

### 8.2 Prueba automática en cada corrida

Al generar los CSV, `score.py` verifica:

- que no se pierda ni se duplique ningún inmueble;
- que el puntaje esté en 0–100 y cada componente en 0–1;
- que el ranking vaya de 1 a n;
- que ninguna medida suba el puntaje;
- que toda zona tenga plan.

Si algo falla, no escribe nada. Además, la misma entrada produce los mismos archivos byte a byte.

### 8.3 Sensibilidad a los pesos

Cada peso se multiplicó por 0.8 y por 1.2, volviendo a normalizar su grupo para que siga sumando 1. Para $w_F$ se probaron 0.40 y 0.60. En cada caso se midió qué parte del top 100 se mantiene y qué porcentaje de inmuebles cambia de nivel:

| Peso movido | × 0.8: top 100 / cambian de nivel | × 1.2: top 100 / cambian de nivel |
|---|---|---|
| $w_F$ (0.40 y 0.60) | 94 % / 8.0 % | 89 % / 6.6 % |
| Material | 99 % / 0.7 % | 99 % / 1.6 % |
| Estado | 99 % / 2.4 % | 97 % / 1.6 % |
| Informal | 98 % / 2.0 % | 98 % / 1.5 % |
| Eventos previos | 98 % / 1.9 % | 99 % / 1.2 % |
| Nueva sin visita | 99 % / 1.4 % | 99 % / 0.8 % |
| SISBÉN | 99 % / 1.9 % | 96 % / 2.3 % |
| Sin título | 98 % / 1.5 % | 97 % / 1.3 % |
| Población vulnerable | 96 % / 3.2 % | 98 % / 2.1 % |

Ningún peso individual decide el resultado: fuera de $w_F$, ningún cambio mueve más del 3.2 % de los niveles. El reparto entre vulnerabilidad física y social es lo único que se nota, y aun así conserva el 89 % del top 100.

### 8.4 Qué componente mueve el ranking

Como $\ln R_i = \ln 100 + \ln A_i + \ln V_i + \ln E_i$, la varianza del logaritmo del riesgo se reparte exactamente entre los tres factores:

$$
\operatorname{Var}(\ln R) = \operatorname{Cov}(\ln A, \ln R) + \operatorname{Cov}(\ln V, \ln R) + \operatorname{Cov}(\ln E, \ln R)
$$

| Factor | Parte de la varianza de $\ln R$ |
|---|---|
| Amenaza $A$ | 62 % |
| Vulnerabilidad $V$ | 29 % |
| Exposición $E$ | 9 % |

La amenaza manda, como corresponde a la condición necesaria del riesgo. La vulnerabilidad decide dentro de cada nivel de amenaza, y la exposición, gracias al logaritmo, ya no domina como en el primer prototipo.

### 8.5 Sobre el AUC frente a eventos previos

El puntaje separa los inmuebles con y sin eventos previos con AUC 0.672, frente a 0.657 del nivel de amenaza solo. Esa cifra no es una medida de calidad del modelo, por dos razones:

1. **Es circular.** `eventos_previos` es una de las variables de entrada (7.5 % del peso de la vulnerabilidad). Sin ella, el AUC es 0.622.
2. **Mide otra cosa.** Que haya habido un evento depende de la amenaza, no del SISBÉN ni de cuántos niños viven en la casa. Un buen puntaje de riesgo no tiene por qué predecir eventos; tiene que ordenar el daño esperado, y para eso el sample no trae datos.

Por eso la validación descansa en la dirección de cada variable (8.1) y en la estabilidad frente a los pesos (8.3), no en el AUC.

## 9. Por qué no aprendizaje automático

Durante el desarrollo se probaron cinco enfoques sobre el sample limpio. Esa evaluación fue exploratoria y su código no está en el repo:

| Enfoque | Resultado | Conclusión |
|---|---|---|
| Clasificador supervisado (regresión logística, gradient boosting) con 22 variables, objetivo `eventos_previos > 0` | AUC 0.687, frente a 0.685 del nivel de amenaza solo | No aporta |
| Calibrar los pesos de amenaza con regresión logística | Signos al revés: en inundación, más lejos del cauce da más riesgo | No se puede defender |
| Boosting monotónico (signos forzados), por tipo de amenaza | AUC −0.015 en inundación, +0.050 en deslizamiento, +0.005 en incendio, frente al nivel solo | Ganancia pequeña y mixta |
| PCA sobre la vulnerabilidad, al estilo SoVI (Cutter et al., 2003) | El primer componente explica el 21 %; los menores de 5 y los adultos mayores quedan con signos opuestos | No sirve para fijar pesos |
| Lluvia → evento (para alertas) | Solo 5 eventos con lluvia horaria; 4 ocurrieron con su estación en 2.4 mm/h o menos | Los datos no cuadran |

Las razones de fondo no las arregla ningún algoritmo:

1. **No hay etiqueta de riesgo.** El riesgo es una pérdida potencial: no se observa hasta que ocurre el desastre. La única etiqueta disponible, si hubo eventos previos, mide ocurrencia de la amenaza, no daño, y casi toda la explica el nivel de amenaza.
2. **Las tablas sintéticas no están conectadas entre sí.** Eventos, lluvia e inmuebles parecen generados por separado. Las zonas con más personas afectadas en la historia tienen menos inmuebles en amenaza alta (correlación −0.38). Un modelo entrenado aprendería el generador del sample, no el territorio.
3. **La decisión es de alto impacto.** Reubicar una familia es una decisión que la entidad tiene que poder justificar ante esa familia y ante los órganos de control. En decisiones así se recomienda usar modelos interpretables por diseño, en vez de explicar después una caja negra (Rudin, 2019).
4. **Operación.** La fórmula corre en cualquier equipo, sin entrenar ni reentrenar, y la puede mantener un equipo técnico pequeño, que es lo que mide el criterio de viabilidad (15 %).

**Hoja de ruta.** Con reportes reales de daño por vivienda (UNGRD, Defensa Civil) y series del IDEAM, el mismo pipeline puede calibrar estos pesos con un modelo interpretable, como boosting monotónico o EBM (InterpretML), sin cambiar el contrato de salida: `puntaje`, `nivel`, `factores_top`.

## 10. Limitaciones y supuestos

- **Pesos de experto.** Los pesos y escalas son juicio experto, no están calibrados contra daño real. Se exponen como constantes en `score.py` para que el mentor o la entidad los ajusten, y la sección 8.3 muestra que el resultado aguanta cambios del 20 %.
- **Sample sintético.** Algunas relaciones salen al revés de lo esperado: amenaza media con menos eventos que baja, y zonas con más afectados históricos y menos amenaza alta. Se respetó la lógica física y oficial antes que esos patrones.
- **Modificador de inundación.** Con una amplitud de ±20 %, la distancia al cauce baja el AUC dentro de inundación (0.706 → 0.675). Vale revisar con el mentor si conviene reducir esa amplitud o medir la distancia contra la geometría real del cauce.
- **Distancias.** La amenaza se calcula por inmueble con las distancias que trae el sample; no se recalcula contra los polígonos.
- **Eventos antes de la construcción.** 85 inmuebles tienen eventos con fecha anterior a su construcción. Se cuentan igual, porque indican amenaza del sitio.
- **Alcantarillado.** `tiene_alcantarillado` no entra al modelo: en el sample no muestra relación con los eventos.
- **Hogares.** La vulnerabilidad social promedia los hogares de cada inmueble; un hogar muy vulnerable en un inmueble compartido queda diluido.

## 11. Reproducir

```bash
python packages/risk-engine/clean_sample.py            # data/raw -> data/clean
python packages/risk-engine/score.py                   # puntaje, nivel, factores, plan
python packages/risk-engine/scripts/validar_score.py   # dirección, sensibilidad, vulnerables
```

## Referencias

1. Congreso de Colombia. *Ley 1523 de 2012*, por la cual se adopta la política nacional de gestión del riesgo de desastres. Art. 4 (definiciones de amenaza, exposición, vulnerabilidad y riesgo de desastres).
2. UNDRR (2017). *Report of the open-ended intergovernmental expert working group on indicators and terminology relating to disaster risk reduction* (A/71/644).
3. IPCC (2014). *Climate Change 2014: Impacts, Adaptation, and Vulnerability*. Contribución del Grupo de Trabajo II al Quinto Informe de Evaluación.
4. Marin-Ferrer, M., Vernaccini, L. y Poljansek, K. (2017). *INFORM Index for Risk Management: Concept and Methodology*. JRC, EUR 28655 EN.
5. OECD y JRC (2008). *Handbook on Constructing Composite Indicators: Methodology and User Guide*. OECD Publishing.
6. Cutter, S. L., Boruff, B. J. y Shirley, W. L. (2003). Social Vulnerability to Environmental Hazards. *Social Science Quarterly*, 84(2), 242–261.
7. Lundberg, S. M. y Lee, S.-I. (2017). A Unified Approach to Interpreting Model Predictions. *Advances in Neural Information Processing Systems 30*.
8. Rudin, C. (2019). Stop explaining black box machine learning models for high stakes decisions and use interpretable models instead. *Nature Machine Intelligence*, 1, 206–215.
9. Nori, H., Jenkins, S., Koch, P. y Caruana, R. (2019). InterpretML: A Unified Framework for Machine Learning Interpretability. arXiv:1909.09223.
10. DNP. *Metodología SISBÉN IV*: clasificación en grupos A (pobreza extrema), B (pobreza moderada), C (vulnerable) y D (no pobre ni vulnerable).
