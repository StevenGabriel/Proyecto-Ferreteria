# Guion Cronometrado de Defensa Oral — PowerPoint (40 Diapositivas)

**Postulante:** Steven Gabriel Claros Tapia  
**Proyecto:** Sistema Web para el Control de Stock y Ventas — Caso de Estudio: Ferretería Casa y Construcción  
**Meta de tiempo del PowerPoint:** **17 a 18 minutos** *(margen de seguridad de 2 min respecto al tope de 20 min)*  
**Demostración en vivo del sistema:** **27 a 30 minutos** *(después de la Diap. 36, antes de pasar a Conclusiones)*  
**Duración total estimada:** **45 a 48 minutos** *(dentro del rango exigido de 45–50 min)*

---

## Mapa Rápido de Tiempos (Control de Ritmo)

| Bloque | Diapositivas | Duración | Reloj Acumulado |
|---|---:|---:|---:|
| Portada e Índice | 1 – 2 | 0:45 | `00:45` |
| Introducción, Antecedentes y Problema | 3 – 7 | 2:30 | `03:15` |
| Justificación, Objetivos, Alcances, Límites y Metodología | 8 – 13 | 3:15 | `06:30` |
| Cap. II · Kanban, Diagnóstico, Stack y Requerimientos | 14 – 20 | 3:15 | `09:45` |
| Cap. II · Diagramas UML y Base de Datos | 21 – 27 | 2:45 | `12:30` |
| Cap. II · Entrenamiento IA (QLoRA + Guardrails) | 28 – 29 | 1:15 | `13:45` |
| Cap. III · Pruebas de Software y Seguridad | 30 – 32 | 1:30 | `15:15` |
| Cap. IV · Estimación de Costos y Factibilidad (ROI) | 33 – 35 | 1:15 | `16:30` |
| **PAUSA → DEMOSTRACIÓN DEL SISTEMA EN VIVO** | **36** | *(27–30 min)* | *(Demo)* |
| Conclusiones, Recomendaciones y Cierre | 37 – 40 | 1:30 | **`18:00` (solo PPT)** |

> **Regla de oro:** Si al llegar a la **Diap. 20** ves que ya pasaron más de **10 minutos**, acelera ligeramente en los diagramas UML (Diaps. 21–26) diciendo solo la idea central de cada diagrama. Los diagramas son visuales: no hace falta leer cada flecha.

---

## Guion Diapositiva por Diapositiva

### BLOQUE 1 · PORTADA E ÍNDICE (`00:00 – 00:45`)

**Diap. 1 — Portada (`0:25`)**
> *"Buenos días estimados miembros del tribunal y estimada tutora, Ingeniera Ximena Morales. Mi nombre es Steven Gabriel Claros Tapia y hoy presento mi proyecto de grado titulado: **Sistema Web para el Control de Stock y Ventas, Caso de Estudio: Ferretería Casa y Construcción**, para optar al título de Licenciatura en Ingeniería de Sistemas Informáticos."*

**Diap. 2 — Índice de Contenidos (`0:20`)**
> *"La defensa está estructurada en once puntos: partiremos por el contexto, problemática, objetivos, alcances y metodología; luego veremos la ingeniería del proyecto, las pruebas de calidad y la evaluación económica; pasaremos a la demostración en vivo del sistema; y cerraremos con las conclusiones y recomendaciones."*

---

### BLOQUE 2 · INTRODUCCIÓN, ANTECEDENTES Y PROBLEMA (`00:45 – 03:15`)

**Diap. 3 — Contexto Tecnológico y del Negocio (`0:30`)**
> *"Hoy en día, la sistematización es clave para las PyMEs comerciales porque permite centralizar datos y tomar decisiones oportunas. La Ferretería Casa y Construcción lleva más de 10 años en Cochabamba con un catálogo superior a 10,000 ítems, incluidos productos químicos perecederos. Este proyecto reemplaza sus registros manuales por una plataforma web unificada con POS, control FEFO, analítica predictiva y un asistente virtual local con LLaMA 3.2 y RAG sin costo de APIs externas."*

**Diap. 4 — Antecedentes y Estado del Arte (`0:25`)**
> *"En la evolución de los sistemas de gestión de inventarios, pasar de registros manuales a plataformas en tiempo real reduce drásticamente errores y pérdidas. En el rubro ferretero esto es aún más crítico por la combinación de artículos a granel, productos con código de barras e insumos perecederos. Por eso el proyecto articula tres tendencias: control de inventario por lotes, pronóstico estadístico de demanda y asistencia técnica con IA."*

**Diap. 5 — Planteamiento del Problema: Deficiencias Operativas (`0:45`)**
> *"Mediante entrevistas, observación directa y revisión documental detectamos cuatro pilares críticos:*
> *1. En ventas y caja: notas manuscritas que demoran entre 4 y 7 minutos por cliente en hora pico y descuadres promedio de Bs. 50 diarios.*
> *2. En inventario: más de 10,000 ítems en cuadernos y hojas aisladas, generando entre 16 y 20 unidades vencidas al mes en adhesivos, siliconas y pinturas.*
> *3. En compras: reabastecimiento empírico por intuición, sin histórico consolidado.*
> *4. En seguridad: ausencia de control de accesos por roles entre mostrador y administración."*

**Diap. 6 — Árbol del Problema (`0:30`)**
> *"En el árbol del problema se resume esta relación causa-efecto: el problema central es el deficiente control de ventas e inventario, originado por procesos manuales, falta de trazabilidad de lotes y ausencia de análisis de demanda, lo que deriva en pérdidas económicas por merma, filas en mostrador y decisiones sin respaldo de datos."*

**Diap. 7 — Formulación del Problema (`0:20`)**
> *"De esto surge nuestra formulación del problema: **¿De qué manera se puede optimizar el proceso de ventas y el control de inventario en la Ferretería Casa y Construcción?**"*

---

### BLOQUE 3 · JUSTIFICACIÓN, OBJETIVOS, ALCANCES, LÍMITES Y METODOLOGÍA (`03:15 – 06:30`)

**Diap. 8 — Justificación Económica, Social y Técnica (`0:35`)**
> *"El proyecto se justifica en tres dimensiones: en lo **económico**, mitiga fugas por vencimientos, descuadres y ventas perdidas sin costos de licenciamiento; en lo **social**, agiliza la atención a constructores y vecinos mediante un catálogo web 24/7 con reservas QR y orientación técnica; y en lo **técnico**, centraliza la operación en una arquitectura cliente-servidor relacional con analítica predictiva e IA local."*

**Diap. 9 — Objetivo General (`0:20`)**
> *"El objetivo general fue: **Desarrollar un sistema web de ventas para la Ferretería Casa y Construcción con el fin de apoyar el proceso de las ventas y el control de stock de los productos.**"*

**Diap. 10 — Objetivos Específicos (`0:40`)**
> *"Este objetivo se concretó en cinco objetivos específicos correspondientes a los cinco módulos del sistema: primero, ventas, pedidos en línea y control de caja; segundo, control de inventario por lotes FEFO y alertas; tercero, reportes y analítica predictiva de demanda; cuarto, gestión de usuarios con roles RBAC; y quinto, un asistente virtual con IA entrenado mediante fine-tuning."*

**Diap. 11 — Alcances Funcionales del Sistema (`0:45`)**
> *"En cuanto al alcance funcional, cubrimos los cinco módulos en su totalidad: en Ventas tenemos POS con lector de barras y búsqueda manual, comprobantes y cotizaciones PDF, fidelización en cuatro niveles, catálogo web con reserva QR y arqueo de caja. En Inventario manejamos stock en tiempo real con ubicación, múltiples lotes con descargo automático FEFO, Kardex auditable y alertas preventivas. Y en los módulos 3, 4 y 5 integramos pronóstico SMA/WMA/SES, plan de compras con clasificación ABC, control por roles y el chatbot LLaMA 3.2 local con RAG y Guardrails."*

**Diap. 12 — Límites (`0:30`)**
> *"Para delimitar claramente la solución, el sistema no realiza facturación fiscal integrada al SIAT/SIN, no incluye pasarela bancaria automática —los pagos QR se validan en mostrador—, no se integra con ERPs externos ni gestiona proveedores, créditos a plazo, nómina de RR. HH. ni rastreo GPS de entregas."*

**Diap. 13 — Metodología de la Investigación (`0:25`)**
> *"Metodológicamente, fue una investigación aplicada de enfoque mixto. Se emplearon los métodos analítico-sintético, sistémico, modelación y observación científica; y como técnicas, entrevista semiestructurada, observación directa en horas pico y revisión de 211 planillas diarias de caja de 2026 sobre un censo poblacional del 100% del personal (4 personas)."*

---

### BLOQUE 4 · CAPÍTULO II: KANBAN, DIAGNÓSTICO, STACK Y REQUERIMIENTOS (`06:30 – 09:45`)

**Diap. 14 — Separador Capítulo II (`0:05`)**
> *"Pasamos ahora al Capítulo II: Ingeniería del Proyecto."*

**Diap. 15 — Metodología Ágil Kanban y Trabajo de Campo (`0:25`)**
> *"Para el desarrollo se aplicó la metodología ágil Kanban en Trello, organizando las tareas en flujo continuo con un límite WIP máximo de 3 tareas en progreso simultáneas para evitar cuellos de botella y asegurar entregas incrementales verificadas."*

**Diap. 16 — Caracterización del Proceso Actual y Hallazgos (`0:35`)**
> *"El diagnóstico en campo confirmó la fragmentación operativa y cuantificó las brechas: 4 a 7 minutos por venta en hora pico con al menos 2 clientes perdidos por semana, 16 a 20 unidades vencidas por mes y entre 30 y 45 minutos para cuadrar caja al cierre con descuadres promedio de Bs. 50 diarios."*

**Diap. 17 — Herramientas y Stack Tecnológico (`0:45`)**
> *"La arquitectura es cliente-servidor API REST 100% Open Source y costo cero en licencias: en Frontend usamos ReactJS, Vite, Tailwind CSS, jsPDF y gráficos SVG nativos; en Backend, Node.js, Express, Sequelize ORM con transacciones ACID, JWT, Bcryptjs y Helmet; en Base de Datos, Microsoft SQL Server con 17 tablas en tercera forma normal; y en IA, Ollama ejecutando localmente LLaMA 3.2 afinado con QLoRA y conectado por RAG a SQL Server."*

**Diap. 18 — Herramientas de Gestión, Modelado y Desarrollo (`0:20`)**
> *"Como ecosistema de soporte se emplearon Trello para Kanban, UML estándar para el modelado, Visual Studio Code junto a SQL Server Management Studio para desarrollo y base de datos, y GitHub para control de versiones."*

**Diap. 19 — Requerimientos Funcionales (28 RF · 5 Épicas) (`0:35`)**
> *"Los requerimientos se estructuraron en 28 requerimientos funcionales distribuidos en 5 épicas: 7 para Ventas y Caja, 8 para Inventario y Almacén, 6 para Reportes y Analítica Predictiva, 3 para Asistencia Técnica IA y 4 para Usuarios y Seguridad."*

**Diap. 20 — Requerimientos No Funcionales (12 RNF) (`0:30`)**
> *"Complementariamente, se definieron 12 requerimientos no funcionales en tres ejes: rendimiento (POS en ≤ 2 s, búsquedas en < 1 s y primer token del chatbot en < 3.5 s), seguridad y usabilidad (tokens de 8 horas, RBAC e interfaz responsiva), y fiabilidad (transacciones ACID, borrado lógico en Kardex y disponibilidad del 99%)."*

---

### BLOQUE 5 · DIAGRAMAS UML Y BASE DE DATOS (`09:45 – 12:30`)

**Diap. 21 — Casos de Uso: Ventas, Pedidos y Caja (`0:25`)**
> *"En el diseño UML, el primer diagrama de casos de uso representa la interacción de los tres actores —Administrador, Empleado y Cliente— sobre el flujo de POS, comprobantes, cotizaciones, apertura/cierre de caja y pedidos online."*

**Diap. 22 — Casos de Uso: Reportes y Análisis Predictivo (`0:20`)**
> *"El segundo caso de uso muestra el módulo gerencial exclusivo del Administrador: generación de informes, comparación automática de modelos SMA, WMA y SES por menor error, plan de reabastecimiento y clasificación ABC."*

**Diap. 23 — Diagrama de Secuencia: Registro de Venta (POS) (`0:25`)**
> *"En el diagrama de secuencia de venta POS se aprecia el flujo transaccional ACID: al confirmar el cobro, el backend valida la caja abierta, descuenta automáticamente el lote con vencimiento más próximo bajo regla FEFO, registra el movimiento en Kardex y retorna el comprobante."*

**Diap. 24 — Diagrama de Secuencia: Asistente Virtual (IA + RAG) (`0:25`)**
> *"En la secuencia del asistente virtual, cada consulta pasa primero por los filtros Guardrails; si corresponde al rubro, el servidor consulta precios y stock reales en SQL Server mediante RAG y envía ese contexto a Ollama para responder con precisión sin inventar datos."*

**Diap. 25 — Diagrama de Despliegue (`0:20`)**
> *"El diagrama de despliegue ilustra la distribución física: clientes accediendo desde escritorio o móvil hacia el servidor web y API REST en Node.js, conectado directamente al motor Microsoft SQL Server y al servicio local de inferencia Ollama."*

**Diap. 26 — Diagrama de Componentes (`0:20`)**
> *"El diagrama de componentes refleja la arquitectura desacoplada en tres capas: presentación SPA en React, lógica de negocio modular en controladores Express, y capa de persistencia e inferencia en SQL Server y Ollama."*

**Diap. 27 — Base de Datos Relacional (17 Tablas en 3FN) (`0:30`)**
> *"La base de datos fue diseñada en Microsoft SQL Server con 17 tablas normalizadas en tercera forma normal, aplicando herencia 1:1 hacia Personas, control de stock reservado por lote, vinculación directa de Cajas Diarias con Ventas y borrado lógico para preservar siempre la trazabilidad contable."*

---

### BLOQUE 6 · INTELIGENCIA ARTIFICIAL (`12:30 – 13:45`)

**Diap. 28 — Entrenamiento del Asistente Virtual (LLaMA 3.2 + QLoRA) (`0:40`)**
> *"Para el asistente virtual se realizó un ajuste fino supervisado con QLoRA en 4 bits sobre LLaMA 3.2 3B con un dataset técnico ferretero de Cochabamba. En la curva izquierda se observa una convergencia limpia de la pérdida de 1.82 a 0.34 en 40 pasos sin sobreajuste; y a la derecha, mejoras sustanciales frente al modelo base: ROUGE-1 subió a 86%, BLEU-4 a 78% y la precisión técnica ferretera alcanzó el 96%."*

**Diap. 29 — Validación de Guardrails y Chatbot en Producción (`0:35`)**
> *"Adicionalmente, se evaluó la matriz de confusión sobre 145 consultas reales divididas en asesoría técnica, consulta RAG de catálogo/precios y preguntas fuera de tema, logrando una precisión global del 97.9% y un 98% de bloqueo efectivo ante consultas ajenas al rubro, todo ejecutándose localmente sin costos mensuales."*

---

### BLOQUE 7 · CAPÍTULO III: PRUEBAS DE SOFTWARE Y SEGURIDAD (`13:45 – 15:15`)

**Diap. 30 — Separador Capítulo III (`0:05`)**
> *"En el Capítulo III verificamos la calidad y seguridad del sistema."*

**Diap. 31 — Pruebas de Software (Caja Negra y Caja Blanca) (`0:40`)**
> *"Se diseñaron y ejecutaron 34 casos de prueba distribuidos en 7 categorías, todos aprobados al 100%: 5 tipos de Caja Negra —unitarias, integración, transición de estado, compatibilidad multidispositivo y usabilidad con usuarios finales— y 2 de Caja Blanca —validación de formularios con expresiones regulares y cifrado Bcrypt. A la derecha se muestran evidencias reales de transición de estados en Pedidos QR y pruebas de la API del chatbot en Postman."*

**Diap. 32 — Evidencia de Ejecución y Defensa en Profundidad (`0:45`)**
> *"Aquí se presenta una matriz con un caso representativo de cada categoría. Por ejemplo, en CP-UNI-01 comprobamos el descargo automático FEFO y cálculo de cambio en mostrador; en CP-CB-03 el bloqueo de teléfonos que no cumplen el formato boliviano de 8 dígitos; y en CP-CB-06 que dos contraseñas iguales generan hashes Bcrypt distintos de 10 rondas. Debajo se resume la defensa en profundidad aplicada en tres niveles: Aplicación, Datos y Cliente."*

---

### BLOQUE 8 · CAPÍTULO IV: COSTOS Y FACTIBILIDAD (`15:15 – 16:30`)

**Diap. 33 — Separador Capítulo IV (`0:05`)**
> *"En el Capítulo IV analizamos los costos y la viabilidad económica."*

**Diap. 34 — Presupuesto Consolidado (`0:35`)**
> *"Bajo el Modelo Pragmático, el proyecto demandó 4.5 meses equivalentes a 720 horas-hombre a Bs. 28.125 por hora según referencia salarial de Paylab, sumando Bs. 20,250 en desarrollo. Gracias al stack Open Source el licenciamiento es costo cero, y sumando Bs. 2,710 de puesta en marcha, dominio, VPS y capacitación, la inversión total es de **Bs. 22,960**."*

**Diap. 35 — Factibilidad Económica, ROI y Payback (`0:35`)**
> *"Frente a esa inversión, cuantificamos los ahorros anuales en base a los 211 registros diarios de caja de 2026: Bs. 9,600 evitando mermas por caducidad, Bs. 15,000 reduciendo descuadres de caja y Bs. 8,000 reteniendo ventas que antes se perdían por lentitud, totalizando **Bs. 32,600 anuales** (Bs. 2,716.67/mes). Esto arroja un **ROI del 41.99%** en el primer año y una recuperación de la inversión en **8.45 meses**."*

---

### PAUSA · PASE A DEMOSTRACIÓN EN VIVO (`16:30`)

**Diap. 36 — Presentación del Sistema (`0:10`)**
> *"Con esto concluye la exposición teórica y técnica. A continuación, pasaré a demostrar el funcionamiento en vivo del sistema web."*

*(Aquí realizas tu demostración en vivo de ~27–30 minutos. Al terminar, vuelves al PowerPoint para las últimas 4 diapositivas.)*

---

### BLOQUE 9 · CONCLUSIONES, RECOMENDACIONES Y CIERRE (`+1:30` → Total PPT `~18:00`)

**Diap. 37 — Conclusiones (OE 1, OE 2 y OE 3) (`0:35`)**
> *"Para concluir, se verificó el cumplimiento de cada objetivo específico: en Ventas y Pedidos se agilizó el mostrador con POS, PDF, fidelización y reservas QR; en Inventario se aseguró trazabilidad total con Kardex, transacciones ACID y rotación FEFO; y en Analítica Predictiva el motor compara SMA, WMA y SES eligiendo el menor MAD para generar planes de compra y clasificación ABC."*

**Diap. 38 — Conclusiones (OE 4, OE 5 y Objetivo General) (`0:30`)**
> *"En Seguridad se consolidó el acceso por roles RBAC, Bcrypt y validaciones Regex; en IA, el asistente local LLaMA 3.2 con RAG y Guardrails alcanzó 97.9% de precisión sin costos de APIs; cumpliendo así el objetivo general con un retorno de inversión del 41.99% y recuperación en 8.45 meses."*

**Diap. 39 — Recomendaciones (`0:20`)**
> *"Como líneas de evolución futura se recomiendan cinco mejoras: integración con facturación fiscal SIAT/SIN, webhooks bancarios para verificación automática de QR, submódulo de proveedores y órdenes de compra, aplicación móvil de almacén y escalamiento de la IA a servidor con GPU y soporte multimodal."*

**Diap. 40 — Cierre (`0:10`)**
> *"Muchas gracias por su atención. Quedo a disposición del tribunal para sus consultas y observaciones."*
