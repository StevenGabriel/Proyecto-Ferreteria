# Notas del Expositor — Diapositiva por Diapositiva (46 Diapositivas)

- **Proyecto:** Sistema Web para el Control de Stock y Ventas — Ferretería Casa y Construcción
- **Postulante:** Steven Gabriel Claros Tapia · **Tutora:** M.Sc. Ing. Ximena Morales Jiménez
- **Archivo de presentación (limpio, sin notas incrustadas):** `PRESENTACION_DEFENSA_FERRETERIA_CC_UNIVALLE.pptx`

---

### Diapositiva 1 · Portada — Sistema Web para el Control de Stock y Ventas

SALUDO INICIAL (30 seg):
Buenos días/tardes distinguidos miembros del tribunal, estimada tutora M.Sc. Ing. Ximena Morales Jiménez y público presente.
Mi nombre es Steven Gabriel Claros Tapia, y presento mi Proyecto de Grado titulado: 'Sistema Web para el Control de Stock y Ventas, Caso de Estudio: Ferretería Casa y Construcción', para optar al título de Licenciatura en Ingeniería de Sistemas Informáticos de la Universidad Privada del Valle.

---

### Diapositiva 2 · Agenda de la Defensa — Índice de Contenidos

GUION (25 seg):
La presentación está organizada en 11 puntos clave: desde la introducción, antecedentes, problemática, justificación, objetivos y alcances; pasando por la Ingeniería del Proyecto (análisis, diseño UML, IA y analítica predictiva), pruebas de calidad y seguridad, estimación de costos y ROI, hasta la demostración en vivo del sistema y conclusiones.

---

### Diapositiva 3 · 01 · Introducción — Contexto Tecnológico y del Negocio

GUION (45 seg):
En la actualidad, los sistemas de información han evolucionado de simples registros contables a plataformas estratégicas. Las PyMEs comerciales requieren datos precisos en tiempo real para competir.
En Bolivia, Ferretería Casa y Construcción cuenta con más de 10 años de trayectoria en Cochabamba comercializando más de 10,000 ítems de construcción, plomería y herramientas. Este proyecto propone un sistema web integral que articula ventas, control de caja, inventario por lotes FEFO, pronóstico estadístico de demanda y un asistente virtual con IA local.

---

### Diapositiva 4 · 02 · Antecedentes — Antecedentes y Estado del Arte

GUION (45 seg):
Como antecedentes y estado del arte, la literatura especializada (Laudon & Laudon; Cruz-Contreras et al.) muestra cómo los sistemas de gestión de inventarios pasaron de cuadernos y hojas aisladas a plataformas web en tiempo real.
Asimismo, estudios recientes confirman dos tendencias decisivas: la analítica predictiva para convertir el historial de ventas en planes concretos de reposición, y el uso de chatbots con IA y RAG para atender consultas técnicas en tiempo real sin saturar al personal.

---

### Diapositiva 5 · 03 · Planteamiento del Problema — Deficiencias Operativas Identificadas

GUION (55 seg):
El problema central es el deficiente proceso de ventas y control de inventario en la Ferretería Casa y Construcción. A partir del trabajo de campo se identificaron cuatro brechas críticas:
1. En ventas y caja: notas manuales lentas que generan filas, sin catálogo web ni arqueo automatizado.
2. En inventario: más de 10,000 ítems sin alertas de stock mínimo ni control de vencimientos FEFO, causando mermas.
3. En reabastecimiento: compras por intuición al no contar con pronósticos estadísticos.
4. En seguridad: ausencia de control de roles entre cajeros y administración.

---

### Diapositiva 6 · 03 · Planteamiento del Problema — Árbol del Problema (Causas y Efectos)

GUION (40 seg):
En la Figura 0.1 se sintetiza el Árbol del Problema. En la raíz tenemos el bajo control de lotes y ubicaciones, la ausencia de POS automatizado, la falta de analítica predictiva y la carencia de atención digital.
Todo esto desemboca en los efectos superiores: pérdidas de ventas, descuadres de caja, mermas por vencimiento, largas filas en mostrador e insatisfacción de los clientes.

---

### Diapositiva 7 · 03 · Formulación del Problema

GUION (20 seg):
A partir del diagnóstico anterior, se formula la pregunta central de investigación: ¿De qué manera se puede optimizar el proceso de ventas y el control de inventario en la Ferretería Casa y Construcción?

---

### Diapositiva 8 · 04 · Justificación — Justificación General del Proyecto

GUION (35 seg):
El propósito de este proyecto es dotar a la Ferretería Casa y Construcción de un sistema web integral que unifique el punto de venta, el control de caja, el inventario trazable por lotes FEFO, la analítica predictiva y la atención virtual por IA, respondiendo a tres dimensiones clave: económica, social y técnica.

---

### Diapositiva 9 · 04 · Justificación — Justificación Económica

GUION (35 seg):
En el plano económico, el sistema ataca directamente las tres fugas de dinero identificadas en los 211 registros diarios de caja de 2024: reduce mermas por productos vencidos mediante FEFO, elimina errores de suma y cobro en caja, y optimiza el capital de compras gracias a las proyecciones de demanda y clasificación ABC.

---

### Diapositiva 10 · 04 · Justificación — Justificación Social

GUION (30 seg):
Socialmente, el sistema mejora la experiencia de compra de arquitectos, contratistas, técnicos y vecinos de Cochabamba. Reduce tiempos de espera en mostrador, habilita reservas online con pago QR para retiro rápido, y ofrece un asesor virtual 24/7 que orienta sobre compatibilidad y uso correcto de materiales de obra.

---

### Diapositiva 11 · 04 · Justificación — Justificación Técnica

GUION (40 seg):
Técnicamente, la solución adopta un stack consolidado y escalable: ReactJS con Vite y Tailwind CSS en el frontend para una interfaz rápida y responsiva; Node.js, Express y Sequelize en el backend; Microsoft SQL Server con transacciones ACID; algoritmos de series temporales (SMA, WMA, SES) para pronóstico; y Ollama con LLaMA 3.2 afinado mediante QLoRA y conectado por RAG.

---

### Diapositiva 12 · 05 · Objetivos — Objetivo General

GUION (25 seg):
El objetivo general del proyecto es: Desarrollar un sistema web de ventas para la Ferretería Casa y Construcción con el fin de apoyar el proceso de las ventas y el control de stock de los productos.

---

### Diapositiva 13 · 05 · Objetivos — Objetivos Específicos

GUION (55 seg):
Para alcanzar el objetivo general se definieron cinco objetivos específicos:
1. Desarrollar el módulo de ventas, pedidos en línea y control de caja automatizado.
2. Diseñar el subsistema de control de inventario con alertas de stock mínimo y caducidad por lotes (FEFO).
3. Implementar el módulo de reportes y análisis predictivo de demanda.
4. Construir el módulo de gestión de usuarios con control de acceso basado en roles (RBAC).
5. Integrar un chatbot de asistencia virtual mediante fine-tuning de un modelo de lenguaje natural.

---

### Diapositiva 14 · 06 · Alcances y Límites — Alcance Funcional (Parte 1)

GUION (40 seg):
En cuanto al alcance, el módulo de Ventas cubre POS con lector de código de barras y búsqueda difusa, comprobantes y cotizaciones en PDF, fidelización en 4 niveles (Bronce a Diamante), pedidos online con reserva temporal de stock y arqueo de caja diaria.
El módulo de Inventario controla múltiples lotes por producto con salida automática FEFO, Kardex trazable, ubicaciones por ambiente/estante y alertas visuales de stock mínimo y caducidad.

---

### Diapositiva 15 · 06 · Alcances y Límites — Alcance Funcional (Parte 2) y Límites del Proyecto

GUION (45 seg):
El alcance se completa con la analítica predictiva (SMA, WMA, SES, selección por menor MAD/RMSE/MAPE, días de cobertura y clasificación ABC), la gestión segura de usuarios RBAC y el chatbot LLaMA 3.2 con Fine-Tuning QLoRA, RAG y Guardrails.
Respecto a los límites: no incluye homologación tributaria fiscal SIAT/SIN, pasarela bancaria automática, envío telemático de órdenes a proveedores, cartera de créditos, nómina ni seguimiento GPS.

---

### Diapositiva 16 · CAPÍTULO II · BLOQUE 07 — INGENIERÍA DEL PROYECTO

GUION (15 seg):
Pasamos ahora al núcleo técnico del proyecto: la Ingeniería del Software, donde detallaré la metodología, el trabajo de campo, requerimientos, diseño UML, base de datos, entrenamiento de IA, modelado predictivo y pantallas implementadas.

---

### Diapositiva 17 · 07 · Ingeniería del Proyecto — Metodología Ágil Kanban y Trabajo de Campo

GUION (45 seg):
El desarrollo se gestionó mediante metodología ágil Kanban en Trello, dividida en 4 columnas (Por Hacer, En Progreso con WIP máximo de 3, En Pruebas y Completado) para asegurar entregas incrementales sin cuellos de botella.
El diagnóstico se respaldó en un censo poblacional del 100% del personal (4 integrantes) combinando entrevistas semiestructuradas, observación directa en horarios pico y revisión documental de 211 registros diarios de caja de 2024.

---

### Diapositiva 18 · 07 · Ingeniería del Proyecto — Caracterización del Proceso Actual y Hallazgos

GUION (45 seg):
Este cuadro contrasta las herramientas tradicionales usadas hasta hoy con los hallazgos medidos en campo: una atención de 5 artículos tomaba entre 4 y 7 minutos acumulando filas de hasta 6 personas; al menos 2 clientes por semana desistían de comprar; las mermas en químicos alcanzaban 16 a 20 unidades mensuales; y el cierre manual tardaba 30 a 45 minutos con descuadres promedio de Bs. 50 por día.

---

### Diapositiva 19 · 07 · Ingeniería del Proyecto — Herramientas y Stack Tecnológico

GUION (40 seg):
El sistema se construye sobre cuatro pilares tecnológicos: ReactJS con Vite, Tailwind CSS y jsPDF en el frontend; Node.js, Express y ORM Sequelize en el backend; Microsoft SQL Server para persistencia relacional ACID; y en la capa inteligente, modelos estadísticos propios (SMA, WMA, SES) junto a Ollama ejecutando LLaMA 3.2 afinado con QLoRA y conectado por RAG.

---

### Diapositiva 20 · 07 · Ingeniería del Proyecto — Herramientas de Gestión, Modelado y Desarrollo

GUION (25 seg):
Como soporte de ingeniería se utilizaron Trello para la gestión visual Kanban, UML 2.5 para el modelado estructural y dinámico, Visual Studio Code como entorno de desarrollo, SQL Server Management Studio para la administración de datos y Git/GitHub para el control de versiones.

---

### Diapositiva 21 · 07 · Ingeniería del Proyecto — Requerimientos Funcionales (28 RF · 5 Épicas)

GUION (45 seg):
Se especificaron 28 requerimientos funcionales organizados en 5 épicas: 7 en Ventas y Caja (POS, escáner, PDF, caja, cotizaciones, pedidos online y lealtad); 8 en Inventario y Almacén (stock real, alertas, FEFO, CRUD, ubicaciones y Kardex); 6 en Reportes y Analítica Predictiva; 3 en Asistencia Virtual IA; y 4 en Usuarios y Seguridad.

---

### Diapositiva 22 · 07 · Ingeniería del Proyecto — Requerimientos No Funcionales (12 RNF)

GUION (35 seg):
En cuanto a los 12 requerimientos no funcionales, destacamos los umbrales de rendimiento (<2s para registrar una venta, <1s para consultar stock, <3.5s para el primer token de IA), seguridad con RBAC y sesiones de 8 horas, fiabilidad con transacciones ACID y borrado lógico, y disponibilidad 24/7 del 99% para el catálogo web.

---

### Diapositiva 23 · 07 · Diseño del Software (UML) — Casos de Uso: Ventas, Pedidos y Caja

GUION (40 seg):
Pasando al diseño UML, el sistema contempla tres actores principales: Administrador, Empleado y Cliente. En la Figura 2.2 se observa el módulo de Ventas, Pedidos y Caja: el empleado registra ventas POS, controla apertura y cierre de caja, emite cotizaciones y valida entregas de pedidos online; el cliente realiza pedidos con reserva temporal desde el catálogo web.

---

### Diapositiva 24 · 07 · Diseño del Software (UML) — Casos de Uso: Inventario y Análisis Predictivo

GUION (35 seg):
A la izquierda (Fig. 2.3), el módulo de Inventario: el administrador gestiona catálogo, ambientes/estantes, entradas de nuevos lotes y bajas por vencimiento; tanto administrador como empleado consultan stock en tiempo real y reciben alertas preventivas.
A la derecha (Fig. 2.4), el módulo de Reportes y Análisis Predictivo, exclusivo del Administrador, para informes periódicos, clasificación ABC y pronóstico de reabastecimiento.

---

### Diapositiva 25 · 07 · Diseño del Software (UML) — Casos de Uso: Asistencia Virtual IA y Usuarios

GUION (35 seg):
A la izquierda (Fig. 2.5), el cliente interactúa con el asistente virtual técnico, que valida contexto ferretero, consulta precios reales en BD (RAG) y responde con LLaMA 3.2.
A la derecha (Fig. 2.6), el módulo de Usuarios y Seguridad: los tres actores inician sesión y recuperan clave por correo; el cliente se autorregistra y consulta su nivel de fidelización; y el administrador gestiona cuentas y roles internos.

---

### Diapositiva 26 · 07 · Diseño del Software (UML) — Diagrama de Secuencia: Registro de Venta (POS)

GUION (35 seg):
Para ilustrar la dimensión dinámica seleccioné los dos flujos más representativos del sistema. El primero es el Registro de Venta en Mostrador (Fig. 2.8): el cajero escanea o busca el producto, el backend valida existencias en SQL Server, aplica el descuento de fidelización si corresponde y, al confirmar el cobro, ejecuta una transacción atómica ACID que descuenta el lote más próximo a vencer (FEFO), actualiza la caja diaria y emite el comprobante en PDF.

---

### Diapositiva 27 · 07 · Diseño del Software (UML) — Diagrama de Secuencia: Asistente Virtual (IA + RAG)

GUION (35 seg):
El segundo flujo clave es la Consulta Técnica al Asistente Virtual (Fig. 2.12): cuando el cliente escribe una duda, el backend aplica primero el filtro de seguridad (Guardrails) para bloquear temas ajenos a la ferretería; luego realiza una consulta RAG de mínimo privilegio en SQL Server para obtener nombres y precios vigentes; y finalmente invoca a LLaMA 3.2 en Ollama local para devolver una recomendación técnica precisa.

---

### Diapositiva 28 · 07 · Diseño del Software (UML) — Diagrama de Componentes (Arquitectura en 3 Capas)

GUION (35 seg):
En la Figura 2.15 se observa la arquitectura modular en tres capas:
- Presentación (React SPA): módulos UI para Administración, Mostrador POS y Catálogo Cliente.
- Lógica de Negocio (Node.js/Express): controladores REST, middleware de seguridad (JWT/RBAC/Rate Limit), motor predictivo y ORM Sequelize.
- Datos y Servicios: Microsoft SQL Server y el servidor de inferencia local Ollama con LLaMA 3.2.

---

### Diapositiva 29 · 07 · Diseño del Software (UML) — Diagrama de Despliegue Físico

GUION (35 seg):
La Figura 2.14 representa el despliegue físico en la ferretería: el equipo de mostrador se conecta vía USB al lector de código de barras y a la impresora térmica de 80 mm; el administrador y los clientes acceden desde navegador web por HTTP/HTTPS; el servidor de aplicaciones aloja la API REST y Ollama, comunicándose por TCP/IP (puerto 1433) con SQL Server.

---

### Diapositiva 30 · 07 · Fase de Construcción — Base de Datos Relacional (SQL Server · 17 Tablas en 3FN)

GUION (40 seg):
La base de datos materializa nuestro diagrama de clases en Microsoft SQL Server con 17 tablas en Tercera Forma Normal, agrupadas en tres dominios: Seguridad/Usuarios (herencia 1:1 desde Personas hacia Empleados y Clientes, más CuentasUsuario), Catálogo/Inventario por Lotes (Almacenes, Ubicaciones, Productos, Lotes con StockReservado y MovimientosInventario) y Operaciones Comerciales (CajasDiarias, Ventas, DetalleVentas y PedidosOnline).

---

### Diapositiva 31 · 07 · Fase de Construcción · Inteligencia Artificial — Entrenamiento del Asistente Virtual (LLaMA 3.2 + QLoRA)

GUION (45 seg):
Uno de los diferenciales técnicos del proyecto es el asistente virtual entrenado mediante Fine-Tuning QLoRA (4 bits, r=16, α=16) sobre Llama-3.2-3B-Instruct con un dataset propio del rubro ferretero (Monopol, Truper, Akfix, dosificaciones y plomería).
Como muestra la Fig. 2.18, la pérdida cayó de 1.82 a 0.34 sin sobreajuste. En la Fig. 2.19, la precisión en consultas ferreteras subió del 52% al 96%, ROUGE-1 al 86% y BLEU-4 al 78%.

---

### Diapositiva 32 · 07 · Fase de Construcción · Inteligencia Artificial — Validación de Seguridad (Guardrails) y Chatbot en Producción

GUION (40 seg):
Para evitar respuestas fuera de contexto o alucinaciones, se evaluó el clasificador Guardrails con 145 consultas (Fig. 2.20): logró 97.9% de precisión global, bloqueando el 98% de los desvíos fuera del rubro ferretero (recetas, política, tareas).
A la derecha (Fig. 2.21) se aprecia el widget integrado al catálogo web, respondiendo dudas técnicas con precios reales en bolivianos consultados vía RAG desde SQL Server.

---

### Diapositiva 33 · 07 · Fase de Construcción · Analítica Predictiva — Pronóstico de Demanda, Reabastecimiento y Pareto ABC

GUION (45 seg):
En la capa de analítica predictiva, el motor extrae 60 días de ventas diarias de SQL Server y ejecuta en paralelo tres modelos de series temporales: Promedio Móvil Simple (SMA), Ponderado (WMA) y Suavizado Exponencial Simple (SES).
Como se ve en la Fig. 2.23, el sistema selecciona automáticamente el modelo con menor MAD para cada producto, calcula días hasta el quiebre de stock, sugiere la compra exacta en bolivianos y clasifica el catálogo bajo Pareto ABC (80/15/5).

---

### Diapositiva 34 · 07 · Desarrollo del Software · Interfaces Web — Punto de Venta (POS) y Emisión de Comprobantes PDF

GUION (35 seg):
En el módulo comercial tenemos el Punto de Venta POS (Fig. 2.28) optimizado para velocidad con lector de código de barras, búsqueda difusa y fondo de caja; la ventana de emisión de comprobante tras confirmar el cobro en efectivo o QR (Fig. 2.29); y el historial de comprobantes con reimpresión en PDF térmico de 80 mm y anulaciones (Fig. 2.30).

---

### Diapositiva 35 · 07 · Desarrollo del Software · Interfaces Web — Catálogo Virtual, Carrito de Compras y Reserva QR

GUION (35 seg):
Para los clientes externos, el portal ofrece el Catálogo Online con filtros y stock real (Fig. 2.31), el carrito lateral que valida límites de inventario y aplica descuentos de fidelidad (Fig. 2.32), y el checkout que genera el código QR Simple / Yape y el comprobante de reserva para retiro rápido en tienda (Fig. 2.33).

---

### Diapositiva 36 · CAPÍTULO III · BLOQUE 08 — SEGURIDAD Y CALIDAD DEL PROYECTO

GUION (15 seg):
A continuación presento el Capítulo III, correspondiente a las pruebas de calidad de software y la arquitectura de seguridad implementada.

---

### Diapositiva 37 · 08 · Seguridad y Calidad — Pruebas de Software (Caja Negra y Caja Blanca)

GUION (45 seg):
Para garantizar que el sistema sea estable antes de ponerlo en marcha, ejecutamos 7 tipos de pruebas divididos en dos enfoques:
En Caja Negra (probando como usuario final): pruebas unitarias de cada módulo, pruebas de integración entre el frontend, la API, SQL Server y Ollama, pruebas de cambio de estado en lotes y pedidos online (Fig. 3.5), además de compatibilidad en navegadores/móvil y usabilidad con el personal.
En Caja Blanca (revisando la lógica interna): validación de formularios con expresiones regulares y pruebas de cifrado de contraseñas con Bcrypt.

---

### Diapositiva 38 · 08 · Seguridad y Calidad — Seguridad del Sistema (Defensa en Profundidad)

GUION (45 seg):
La seguridad se diseñó bajo defensa en profundidad en tres niveles:
1. Aplicación: RBAC por middleware, contraseñas hasheadas con Bcrypt de 10 rondas (como evidencia la Fig. 3.6), Rate Limiting anti fuerza bruta, tokens de recuperación de 10 min, Helmet/CORS y Guardrails en IA.
2. Datos: Prevención de SQL Injection con consultas parametrizadas Sequelize, transacciones ACID, mínimo privilegio en RAG (ocultando costos mayoristas) y Soft Delete.
3. Cliente: Guardias de sesión/checkout y sanitización Regex en tiempo real.

---

### Diapositiva 39 · CAPÍTULO IV · BLOQUE 09 — ESTIMACIÓN DE COSTOS Y FACTIBILIDAD

GUION (15 seg):
En el Capítulo IV se presenta la estimación de costos de desarrollo bajo el Modelo Pragmático y el análisis de factibilidad económica y retorno de inversión.

---

### Diapositiva 40 · 09 · Estimación de Costos — Presupuesto Consolidado (Modelo Pragmático)

GUION (45 seg):
Aplicando el Modelo Pragmático sobre 18 semanas de desarrollo (720 horas-hombre a tarifa conservadora de Bs. 4,500/mes), el desarrollo asciende a Bs. 20,250.
Gracias a nuestra arquitectura 100% Open Source e inferencia local Ollama, el licenciamiento es de Bs. 0. Sumando dominio, VPS, capacitación (20 horas) y manuales por Bs. 2,710, la inversión total requerida es de Bs. 22,960.00.

---

### Diapositiva 41 · 09 · Estimación de Costos y Viabilidad — Factibilidad Económica, Retorno de Inversión (ROI) y Payback

GUION (45 seg):
El proyecto es altamente viable y rentable. Al mitigar tres pérdidas recurrentes documentadas —Bs. 9,600/año en mermas por caducidad, Bs. 15,000/año en descuadres de caja y Bs. 8,000/año en ventas perdidas por espera— el sistema genera un beneficio operativo anual de Bs. 32,600.
Esto representa un Retorno de Inversión (ROI) del 41.99% ya en el primer año (Bs. 9,640 netos a favor) y un periodo de recuperación (Payback) de solo 8.45 meses.

---

### Diapositiva 42 · BLOQUE 10 · DEMOSTRACIÓN EN VIVO — PRESENTACIÓN DEL SISTEMA

GUION DEMO EN VIVO (3–5 min recomendados):
1. Catálogo Público (/): Mostrar búsqueda de productos, stock real y hacer 2 preguntas al Chatbot (una técnica/precio con RAG y una fuera de tema para demostrar Guardrails).
2. Pedido Online: Iniciar sesión como Cliente, agregar producto al carrito (mostrar descuento de fidelidad) y confirmar reserva con QR Simple.
3. Mostrador POS (/pos y /pedidos-online): Iniciar sesión como Empleado/Admin, despachar el pedido o registrar una venta con código de barras y emitir el Comprobante PDF.
4. Inventario FEFO y Analítica (/home): Mostrar semáforos de caducidad, pronóstico SMA/WMA/SES con diagnóstico MAD/RMSE/MAPE y clasificación ABC.

---

### Diapositiva 43 · 11 · Conclusiones — Conclusiones del Proyecto (Parte 1)

GUION (40 seg):
Como conclusiones alineadas a cada objetivo específico:
1. Se automatizó exitosamente el ciclo de ventas, caja y pedidos online con POS, escáner, comprobantes PDF, fidelización y reservas QR.
2. Se logró trazabilidad total de inventario mediante Kardex, transacciones ACID y rotación FEFO con alertas de caducidad y stock mínimo.
3. Se consolidó el módulo predictivo sobre 60 días de historial seleccionando automáticamente el mejor modelo (SMA/WMA/SES) y la clasificación ABC.

---

### Diapositiva 44 · 11 · Conclusiones — Conclusiones del Proyecto (Parte 2)

GUION (40 seg):
Continuando con las conclusiones:
4. Se garantizó la seguridad de accesos con RBAC, Bcrypt de 10 rondas, Rate Limiting y tokens temporales.
5. Se integró el chatbot LLaMA 3.2 con Fine-Tuning QLoRA, Ollama local, RAG y Guardrails logrando 97.9% de precisión global sin costos de API.
En suma, se cumplió satisfactoriamente el Objetivo General, dotando a la Ferretería Casa y Construcción de una plataforma integral, segura y rentable.

---

### Diapositiva 45 · 11 · Recomendaciones — Recomendaciones y Evolución Futura

GUION (40 seg):
Finalmente, se proponen cinco recomendaciones estratégicas para la evolución del sistema: 1) Integración con SIAT/SIN para facturación fiscal en línea; 2) Webhooks bancarios para validación automática de pagos QR Simple; 3) Submódulo de proveedores que convierta las compras sugeridas en órdenes automáticas; 4) App móvil o PWA para conteos cíclicos en almacén; y 5) Escalamiento de Ollama con aceleración GPU y capacidades multimodales para reconocer herramientas por foto.

---

### Diapositiva 46 · Cierre — Gracias por su Atención

CIERRE (15 seg):
Muchas gracias por su atención, distinguidos miembros del tribunal y estimada tutora. Quedo a su entera disposición para responder cualquier consulta u observación sobre el proyecto.

---
