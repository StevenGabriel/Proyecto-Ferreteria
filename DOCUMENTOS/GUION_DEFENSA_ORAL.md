# Guion Cronometrado de Defensa Pública — Proyecto de Grado

**Postulante:** Steven Gabriel Claros Tapia  
**Tutora:** M.Sc. Ing. Ximena Morales Jiménez  
**Proyecto:** *Sistema Web para el Control de Stock y Ventas, Caso de Estudio: Ferretería Casa y Construcción*  
**Presentación:** `PRESENTACION_DEFENSA_FERRETERIA_CC_UNIVALLE_FINAL.pptx` (37 diapositivas)

---

## Resumen de Tiempos (Meta: 45 – 50 minutos máximo)

| Fase | Diapositivas | Duración | Acumulado |
| :--- | :---: | :---: | :---: |
| **Bloque A:** Inicio, Problema, Justificación, Objetivos y Alcances | 1 – 12 | **6 min 00 s** | 06:00 |
| **Bloque B:** Ingeniería, UML (2+2+1), BD 3FN e IA (QLoRA + RAG) | 13 – 27 | **8 min 30 s** | 14:30 |
| **Bloque C:** Pruebas de Calidad y Factibilidad Económica (ROI) | 28 – 32 | **3 min 00 s** | **17:30** ✅ *(meta: 15–20 min)* |
| **Bloque D:** Demostración en Vivo del Software (5 escenarios) | 33 | **25 min 00 s** | 42:30 |
| **Bloque E:** Conclusiones, Recomendaciones y Cierre | 34 – 37 | **3 min 00 s** | **45:30** ✅ *(meta: 45–50 min)* |

> **Regla de oro para estudiar:** No memorices palabra por palabra. Aprende la **idea clave** de cada diapositiva y usa las frases en negrita como ancla. Las diapositivas divisorias (13, 28, 30, 33) duran solo **5–10 segundos** para dar transición y tomar aire.

---

## BLOQUE A — Contexto, Problema, Justificación, Objetivos y Alcances (`00:00 – 06:00`)

### Diapositiva 1 · Carátula *(0:25)*
> «Buenos días / buenas tardes, distinguidos miembros del tribunal y estimada tutora, Ingeniera Ximena Morales. Mi nombre es **Steven Gabriel Claros Tapia** y hoy presento mi proyecto de grado titulado **Sistema Web para el Control de Stock y Ventas, Caso de Estudio: Ferretería Casa y Construcción**, desarrollado en la Universidad Privada del Valle.»

### Diapositiva 2 · Índice de Contenidos *(0:20)*
> «La exposición está organizada en dos partes equilibradas: primero recorreremos en aproximadamente **18 minutos** la problemática, los objetivos, la ingeniería del sistema, las pruebas y la viabilidad económica; y luego dedicaremos **25 minutos** a la demostración en vivo de todos los módulos funcionando, para cerrar con conclusiones y recomendaciones.»

### Diapositiva 3 · Introducción *(0:35)*
> «En el comercio ferretero actual, depender de registros manuales limita la competitividad. Este proyecto propone pasar de libretas y hojas aisladas a una **plataforma web integral** que combina tres ejes: automatización operativa en mostrador y almacén, **analítica predictiva** con series temporales para anticipar compras, y un **asistente virtual con IA ejecutado localmente** para Ferretería Casa y Construcción, una empresa cochabambina con más de 10 años y más de 10.000 ítems.»

### Diapositiva 4 · Antecedentes y Estado del Arte *(0:30)*
> «A nivel de antecedentes, los sistemas modernos de inventario (IMS) han evolucionado de simples registros contables a plataformas en tiempo real que reducen el error humano. A esto se suman el análisis predictivo de demanda para evitar quiebres de stock y los chatbots basados en modelos de lenguaje con arquitectura RAG para atención 24/7.»

### Diapositiva 5 · Planteamiento del Problema *(0:40)*
> «Mediante entrevistas, observación directa y revisión documental en la ferretería, identificamos **cuatro deficiencias críticas**: primero, **demoras en mostrador** y falta de catálogo web; segundo, **descontrol de inventarios** sin alertas de stock mínimo ni control de vencimiento en químicos y pinturas; tercero, **compras empíricas** sin datos históricos; y cuarto, **ausencia de roles de seguridad** para proteger la caja y los reportes.»

### Diapositiva 6 · Árbol del Problema *(0:30)*
> «En el árbol del problema vemos esta relación causa-efecto: el bajo control de lotes, la falta de un POS automatizado, la ausencia de pronósticos y la falta de ubicaciones físicas provocan **pérdida de ventas, descuadres diarios de caja, mermas por caducidad y largas filas** en horarios pico.»

### Diapositiva 7 · Formulación del Problema *(0:15)*
> «De allí nace nuestra pregunta de investigación: **¿De qué manera se puede optimizar el proceso de ventas y el control de inventario en la Ferretería Casa y Construcción?**»

### Diapositiva 8 · Justificación Económica, Social y Técnica *(0:45)*
> «El proyecto se justifica en tres dimensiones integradas:
> - **Económica:** mitiga mermas por caducidad y descuadres de caja —con un ahorro estimado de **Bs. 32.600 al año**— y opera con licenciamiento **Open Source a costo cero**.
> - **Social:** reduce filas en mostrador y ofrece a constructores y clientes de Cochabamba catálogo en tiempo real, reserva QR y asesoría técnica 24/7.
> - **Técnica:** integra arquitectura moderna (**React, Node.js, SQL Server**), motor predictivo propio (**SMA, WMA, SES**) e IA local (**Ollama + LLaMA 3.2 + RAG**).»

### Diapositiva 9 · Objetivo General *(0:15)*
> «Nuestro objetivo general es **desarrollar un sistema web de ventas para la Ferretería Casa y Construcción con el fin de apoyar el proceso de ventas y el control de stock de los productos**.»

### Diapositiva 10 · Objetivos Específicos *(0:40)*
> «Este objetivo se concreta en **cinco módulos**:
> 1. **Ventas, pedidos en línea y control de caja** con cotizaciones, fidelización y comprobantes PDF.
> 2. **Inventario por lotes FEFO** con alertas de stock mínimo y caducidad.
> 3. **Reportes y análisis predictivo** de demanda.
> 4. **Gestión segura de usuarios** basada en roles (RBAC).
> 5. **Chatbot de asistencia virtual** mediante fine-tuning de un modelo de lenguaje.»

### Diapositiva 11 · Alcance Funcional (Parte 1) *(0:30)*
> «En el alcance funcional cubrimos todo el ciclo comercial —POS con lector de barras, comprobantes y cotizaciones PDF, descuentos por niveles de fidelidad, caja diaria y pedidos online con reserva temporal de stock— junto con el control de inventario por almacenes, ubicaciones físicas y lotes FEFO.»

### Diapositiva 12 · Alcance Funcional (Parte 2) y Límites *(0:35)*
> «También incluimos el motor predictivo con selección automática por menor error, clasificación ABC, seguridad RBAC y el chatbot con Guardrails. Como **límites explícitos**, el sistema no integra pasarelas bancarias automáticas, ni facturación fiscal SIAT/SIN homologada, ni nómina de RR.HH. ni seguimiento GPS.»

---

## BLOQUE B — Ingeniería del Proyecto, UML, Base de Datos e IA (`06:00 – 14:30`)

### Diapositiva 13 · Divisor Capítulo II *(0:05)*
> «Pasamos ahora al **Capítulo II: Ingeniería del Proyecto**.»

### Diapositiva 14 · Metodología Kanban y Trabajo de Campo *(0:40)*
> «Para el desarrollo aplicamos la metodología ágil **Kanban en Trello**, organizada en cuatro columnas con un límite de **WIP máximo de 3 tareas simultáneas** para asegurar calidad continua. El relevamiento se realizó mediante un **censo poblacional** al 100 % del personal (4 personas), complementado con observación directa y la revisión de **211 registros diarios de caja de la gestión 2026**.»

### Diapositiva 15 · Caracterización del Proceso Actual y Hallazgos *(0:35)*
> «El diagnóstico cuantificó problemas concretos: atenciones manuales de **4 a 7 minutos**, un promedio de **16 a 20 unidades mensuales vencidas** en químicos y pinturas, un descuadre promedio de **Bs. 50 por jornada** y al menos **2 clientes por semana** que desistían por la demora en mostrador.»

### Diapositiva 16 · Herramientas y Stack Tecnológico *(0:40)*
> «El stack tecnológico es 100 % Open Source y orientado a rendimiento: **ReactJS, Vite, Tailwind CSS y jsPDF** en el frontend; **Node.js, Express, Sequelize ORM, JWT y Bcrypt** en el backend; **Microsoft SQL Server** en persistencia; y **Ollama con LLaMA 3.2 (QLoRA) y RAG** junto a nuestro motor estadístico para IA y analítica.»

### Diapositiva 17 · Herramientas de Gestión, Modelado y Desarrollo *(0:25)*
> «El ecosistema de soporte incluyó **Trello** para Kanban, **UML estándar** para el diseño arquitectónico, **Visual Studio Code y SSMS** para codificación y base de datos, y **GitHub** para el control de versiones.»

### Diapositiva 18 · Requerimientos Funcionales (28 RF · 5 Épicas) *(0:35)*
> «Se especificaron **28 requerimientos funcionales** agrupados en 5 épicas: 7 para Ventas y Caja, 8 para Inventario y Lotes FEFO, 6 para Reportes y Análisis Predictivo, 3 para el Asistente Virtual IA y 4 para Usuarios y Seguridad.»

### Diapositiva 19 · Requerimientos No Funcionales (12 RNF) *(0:30)*
> «En cuanto a calidad, se definieron **12 requerimientos no funcionales**, exigiendo respuestas menores a **2 segundos en POS**, menos de **1 segundo en búsquedas**, inferencia del chatbot en menos de **3,5 segundos**, transacciones **ACID**, borrado lógico y control estricto de roles.»

### Diapositiva 20 · Casos de Uso 1: Ventas, Pedidos y Caja *(0:40)*
> «Presento los **dos diagramas de casos de uso más representativos**. En la **Figura 2.2** vemos el núcleo comercial con sus tres actores: el **Empleado** registra ventas POS, controla caja y despacha pedidos online; el **Administrador** supervisa arqueos y cotizaciones; y el **Cliente** reserva productos en línea con descuento automático por fidelidad.»

### Diapositiva 21 · Casos de Uso 2: Reportes y Análisis Predictivo *(0:40)*
> «En la **Figura 2.4** vemos el módulo analítico exclusivo del **Administrador**: por un lado genera informes de ventas por período con **clasificación Pareto ABC** y exportación a PDF/Excel; y por otro ejecuta los modelos **SES, SMA y WMA**, evaluando sus errores (**MAD, RMSE, MAPE**) para elegir automáticamente el mejor pronóstico y generar el plan de reabastecimiento.»

### Diapositiva 22 · Diagrama de Secuencia 1: Registro de Venta POS *(0:40)*
> «En los **diagramas de secuencia**, la **Figura 2.8** muestra el flujo transaccional de una venta física: escaneo de código de barras, validación de stock, aplicación de descuento por nivel de lealtad y, al confirmar el cobro, una **transacción ACID en SQL Server** que descuenta automáticamente el lote con vencimiento más próximo (**FEFO**), actualiza la caja y emite el PDF.»

### Diapositiva 23 · Diagrama de Secuencia 2: Asistente Virtual (IA + RAG) *(0:40)*
> «La **Figura 2.12** modela el flujo del chatbot: cuando el cliente escribe una consulta, primero pasa por el filtro **Guardrails** que bloquea temas fuera de ferretería; si es válida, ejecuta una búsqueda **RAG en SQL Server** trayendo nombres y precios reales vigentes, y luego **Ollama (LLaMA 3.2)** genera una respuesta técnica precisa sin alucinar precios.»

### Diapositiva 24 · Diagrama de Componentes (Arquitectura 3 Capas) *(0:35)*
> «La **Figura 2.16** resume el desacople en **tres capas**: Presentación en ReactJS (vistas por rol), Lógica de Negocio en Node.js/Express (seguridad, motor predictivo y Sequelize ORM) y la Capa de Datos y Servicios con **SQL Server y Ollama local**.»

### Diapositiva 25 · Base de Datos Relacional (17 Tablas en 3FN) *(0:40)*
> «La base de datos en **Microsoft SQL Server** cuenta con **17 tablas normalizadas en 3FN**, incluyendo herencia tabla-por-subclase desde `Personas` hacia `Empleados` y `Clientes`, control de reservas en `Lotes.StockReservado`, trazabilidad en `MovimientosInventario` y conciliación en `CajasDiarias`.»

### Diapositiva 26 · Entrenamiento de IA (LLaMA 3.2 + QLoRA) *(0:45)*
> «Para especializar el asistente en ferretería cochabambina, realizamos **Fine-Tuning con QLoRA** (4 bits, `r=16, α=16`) sobre **Llama-3.2-3B-Instruct** con un dataset técnico propio. La pérdida de entrenamiento bajó de **1,82 a 0,34** sin sobreajuste, y la precisión técnica ferretera saltó del **52 % al 96 %**, mejorando drásticamente todas las métricas ROUGE y BLEU.»

### Diapositiva 27 · Validación de Guardrails y Chatbot en Producción *(0:40)*
> «Al evaluar el filtro de seguridad sobre **145 consultas de prueba** —técnicas, de catálogo y fuera de ámbito— logramos una **precisión global del 97,9 %**, bloqueando el **98 %** de intentos fuera de tema (recetas, política o tareas) y conectando precios reales del catálogo en vivo.»

---

## BLOQUE C — Calidad, Pruebas y Factibilidad Económica (`14:30 – 17:30`)

### Diapositiva 28 · Divisor Capítulo III *(0:05)*
> «En el **Capítulo III** validamos la calidad y seguridad del sistema.»

### Diapositiva 29 · Pruebas de Software (Caja Negra y Caja Blanca) *(0:55)*
> «Ejecutamos **7 tipos de pruebas**: cinco de **Caja Negra** —unitarias (FEFO, alertas, descuentos, SES), integración completa React–Node–SQL–Ollama, transición de estados en lotes y pedidos, compatibilidad en navegadores/móvil y usabilidad con el personal— y dos de **Caja Blanca**: validación estricta con **expresiones regulares** (CI/NIT, celular boliviano, precios positivos) y cifrado irreversible con **Bcrypt de 10 rondas**. Todas resultaron satisfactorias.»

### Diapositiva 30 · Divisor Capítulo IV *(0:05)*
> «Finalmente, antes de pasar al sistema en vivo, vemos la **estimación de costos y viabilidad económica**.»

### Diapositiva 31 · Presupuesto Consolidado *(0:55)*
> «Aplicando el **Modelo Pragmático**, el desarrollo demandó **4,5 meses (720 horas-hombre)** a una tarifa referencial del mercado boliviano de **Bs. 28,125/hora**, dando **Bs. 20.250** en desarrollo. Gracias a nuestra arquitectura Open Source e IA local, el **licenciamiento es Bs. 0**, y sumando **Bs. 2.710** de dominio, VPS, capacitación y manuales, la **inversión total es de Bs. 22.960**.»

### Diapositiva 32 · Factibilidad Económica, ROI y Payback *(1:00)*
> «Contrastando esa inversión contra las pérdidas actuales documentadas en los **211 registros de caja de 2026** —Bs. 9.600/año en mermas por caducidad, Bs. 15.000/año en descuadres y Bs. 8.000/año en ventas perdidas— obtenemos un **beneficio operativo anual de Bs. 32.600**. Esto genera un **ROI del 41,99 % en el primer año** y un periodo de recuperación (**Payback**) de apenas **8,45 meses**, demostrando plena viabilidad económica.»

> ⏱️ **PUNTO DE CONTROL:** Aquí debes estar entre el **minuto 16 y el 19**. ¡Objetivo de diapositivas (15–20 min) cumplido a la perfección!

---

## BLOQUE D — Demostración del Software en Vivo (`17:30 – 42:30` · 25 minutos)

### Diapositiva 33 · Transición a Demostración en Vivo *(0:15)*
> «Con el respaldo teórico y económico expuesto, paso ahora a demostrar el **sistema web funcionando en tiempo real** recorriendo el ciclo completo de negocio.»

### Escenario 1 · Catálogo Web Público y Asistente Virtual IA (`5 min`)
1. **Catálogo público (`/catalogo`):** muestra los filtros por categoría, marca, búsqueda rápida y stock disponible sincronizado en vivo.
2. **Chatbot Asesor Técnico C&C (RAG + Guardrails):**
   - Haz una **consulta técnica + precio** (ej. *«¿Tienen pintura Monopol látex y cuánto cuesta?»*) → destaca cómo trae el **precio real desde SQL Server** (RAG) y da orientación técnica (Fine-Tuning QLoRA).
   - Haz una **consulta fuera de tema** (ej. *«Dame una receta de torta»*) → destaca el bloqueo instantáneo de **Guardrails**.

### Escenario 2 · Autorregistro, Fidelización y Pedido Online con QR (`5 min`)
1. Inicia sesión como **Cliente** (o muestra el formulario de autorregistro con validaciones Regex de CI/NIT y celular).
2. Agrega productos al carrito → muestra la **validación de stock máximo** y la aplicación automática del **descuento por nivel de lealtad** (Bronce/Plata/Oro/Diamante).
3. Abre el Checkout → muestra los datos precargados, el **código QR Simple / Yape**, confirma el pedido y descarga el **Comprobante Digital de Reserva en PDF** (`PED-XXXX`), explicando que el stock quedó en `StockReservado`.

### Escenario 3 · Panel Operativo: Caja Diaria, POS y Despacho de Pedido (`6 min`)
1. Inicia sesión como **Empleado / Administrador** → destaca cómo el menú se adapta por **rol (RBAC)**.
2. **Despacho de Pedido Online (`/pedidos-online`):** abre la orden recién creada, valida el pago y confirma la entrega → explica que pasa a `COMPLETADO`, descuenta el lote más próximo a vencer (**FEFO**) y emite el comprobante PDF.
3. **Punto de Venta (`/pos`):** registra una venta rápida en mostrador (búsqueda por nombre o código), aplica cliente nominal o *Sin Nombre (NIT: 0)*, cobra y genera el **Comprobante de Venta PDF / Ticket 80 mm**.
4. **Control de Caja Diaria:** muestra cómo la venta sumó automáticamente al saldo del turno y muestra el **Arqueo / Mi último arqueo en PDF**.

### Escenario 4 · Gestión de Inventario, Lotes FEFO y Ubicaciones (`4 min`)
1. Abre **Gestión de Productos** → muestra SKU, ubicación física (ambiente/estante), margen automático y semáforos de stock.
2. Abre **Historial de Existencias / Lotes** de un producto perecedero → demuestra el **manejo multi-lote con fechas de vencimiento** y el descuento automático **FEFO** registrado en el Kardex.
3. Muestra las **alertas preventivas** de stock mínimo y lotes próximos a vencer / vencidos.

### Escenario 5 · Dashboard Analítico, Pronóstico de Demanda y Pareto ABC (`5 min`)
1. Abre el **Dashboard / Analítica Predictiva** → muestra los KPIs financieros y gráficos interactivos.
2. Muestra el **Plan de Reabastecimiento Sugerido** con la **Clasificación ABC (80/15/5)**, los días de cobertura hasta el quiebre (`D quiebre`), semáforos (Rojo/Ámbar/Verde), cantidad sugerida y presupuesto en Bs.
3. Haz clic en **«Diagnóstico»** de un artículo → muestra la **tabla comparativa matemática entre SES, SMA y WMA** con sus métricas **MAD, RMSE y MAPE** resaltando la selección automática del modelo óptimo.
4. Muestra la exportación rápida del reporte en **PDF / Excel** y regresa al PowerPoint (Diapositiva 34).

---

## BLOQUE E — Conclusiones, Recomendaciones y Cierre (`42:30 – 45:30` · 3 minutos)

### Diapositiva 34 · Conclusiones (Parte 1: OE1, OE2 y OE3) *(1:00)*
> «Para concluir, confirmamos el cumplimiento de los tres primeros objetivos específicos:
> - **OE1:** automatizamos las ventas en mostrador, reservas QR, fidelización, caja y comprobantes PDF.
> - **OE2:** implementamos trazabilidad total en Kardex con gestión multi-lote bajo regla **FEFO** y alertas de caducidad.
> - **OE3:** construimos el motor predictivo (**SMA, WMA, SES**) con selección automática por menor error **MAD** y clasificación **ABC de Pareto**.»

### Diapositiva 35 · Conclusiones (Parte 2: OE4, OE5 y Objetivo General) *(0:55)*
> «Respecto a los objetivos restantes:
> - **OE4:** aseguramos el acceso mediante **RBAC, Bcrypt (10 rondas), Rate Limiting** y validaciones Regex.
> - **OE5:** integramos el asistente virtual **LLaMA 3.2 con QLoRA + RAG local** con **97,9 % de precisión** en filtros de seguridad y cero costos de APIs.
> - Con todo ello, el **Objetivo General** se cumplió a cabalidad, entregando a Ferretería Casa y Construcción una plataforma moderna, rentable y lista para operar.»

### Diapositiva 36 · Recomendaciones *(0:45)*
> «Como evolución futura recomendamos cinco líneas: integrar facturación electrónica oficial con el **SIAT/SIN**, automatizar la confirmación de pagos QR mediante **webhooks bancarios**, ampliar el módulo predictivo a **gestión de proveedores y órdenes de compra automáticas**, extender el sistema a una **PWA móvil** para conteos cíclicos en depósito, y escalar Ollama a un servidor con **GPU dedicada y capacidades multimodales**.»

### Diapositiva 37 · Cierre y Agradecimiento *(0:20)*
> «Muchas gracias a los miembros del tribunal y a mi tutora por su tiempo y valiosas observaciones. Quedo completamente atento a sus preguntas.»

---

## Tips Rápidos para Clavar el Tiempo en la Defensa
- **Lleva un cronómetro silencioso** en tu celular o reloj junto a la laptop con 3 marcas clave:
  - `06:00` → terminando **Alcances y Límites** (Diapositiva 12).
  - `17:30` → terminando **ROI / Payback** (Diapositiva 32) y entrando a la Demo.
  - `42:30` → cerrando la Demo y pasando a **Conclusiones** (Diapositiva 34).
- **Si ves que llegas al minuto 18 en la Diapositiva 27**, acelera ligeramente Pruebas y Costos (di solo los números clave: *7 pruebas, Bs. 22.960, ROI 41,99 %, Payback 8,45 meses*) y entras a la Demo justo en el minuto 20.
- **Antes de empezar la defensa**, deja ya abiertos y cargados en segundo plano: **SQL Server, Backend Node.js, Frontend React y Ollama** (haz una consulta de calentamiento al chatbot 5 minutos antes para que el modelo LLaMA 3.2 ya esté cargado en RAM y responda al instante!).
