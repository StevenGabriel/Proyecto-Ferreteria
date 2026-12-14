# Banco de Posibles Preguntas del Tribunal y Respuestas Cortas

**Basado en las 40 diapositivas de `PRESENTACION_V2_LISTA.pptx` · Defensa Privada UNIVALLE**  
*Regla de oro para responder:* Responde directo en **2 a 3 frases**, con datos reales de tu proyecto, sin decir nunca *"porque tenía más experiencia"* ni *"porque era más fácil"*.

---

## 1. Metodología y Diagnóstico (Diaps. 13, 15, 16)

**1. ¿Por qué elegiste la metodología ágil Kanban y no Scrum?**
> *"Scrum está diseñado para equipos multidisciplinarios con roles fijos (Product Owner, Scrum Master y varios desarrolladores) y sprints cerrados. Como este proyecto fue desarrollado por un solo ingeniero con requerimientos que se ajustaban continuamente junto al propietario, **Kanban** fue la opción óptima: permitió un flujo visual continuo en Trello con un límite **WIP = 3**, evitando cuellos de botella y facilitando entregas incrementales."*

**2. ¿Por qué tu muestra son solo 4 personas? ¿No es muy pequeña?**
> *"No se tomó una muestra estadística sino un **censo poblacional del 100%**, porque la plantilla completa de la Ferretería Casa y Construcción está compuesta por exactamente 4 personas: 1 propietario y 3 encargados de ventas. Además, los hallazgos se respaldaron con observación directa en horas pico y la revisión documental de **211 planillas diarias de caja de 2026**."*

---

## 2. Alcances y Límites (Diaps. 11, 12)

**3. ¿Por qué el sistema no emite facturas fiscales del SIAT/SIN?**
> *"La facturación electrónica en línea exige habilitación tributaria ante el SIN, certificado digital institucional, homologación CUIS/CUFD y firma XML, lo cual depende de trámites legales del propietario. Por eso se delimitó explícitamente a **comprobantes de control comercial interno**, dejando la integración SIAT/SIN como primera recomendación de evolución futura."*

**4. ¿Por qué los pagos con QR Simple se validan manualmente en mostrador?**
> *"Integrar webhooks bancarios automáticos requiere convenios empresariales y APIs privadas con entidades financieras. Para no encarecer el proyecto con comisiones bancarias, el sistema reserva el stock automáticamente con el código `PED-XXXX` y el cajero verifica el abono en su celular antes de confirmar la entrega y descontar el inventario."*

---

## 3. Arquitectura y Stack Tecnológico (Diaps. 17, 25, 26)

**5. ¿Por qué elegiste React + Node.js + SQL Server y no otro stack (como PHP/Laravel o MySQL)?**
> *"Se eligió **React + Vite** por su renderizado reactivo mediante Virtual DOM, ideal para un POS de mostrador donde las búsquedas y el carrito deben responder en menos de 1 segundo sin recargar la página. **Node.js + Express** aporta un modelo asíncrono no bloqueante y lenguaje unificado JavaScript en todo el stack. Y **Microsoft SQL Server** garantiza integridad transaccional ACID robusta para el descargo concurrente de lotes FEFO y soporte nativo en entornos Windows como el de la ferretería."*

**6. ¿Qué pasa si SQL Server Express llega a su límite gratuito de 10 GB?**
> *"Las imágenes de productos y los comprobantes PDF se guardan en disco, no dentro de la base de datos, por lo que el crecimiento es menor a **150 MB por año** (alcanzaría para décadas). Y si en el futuro se requiriera migrar, al usar **Sequelize ORM** el cambio a SQL Server Standard o PostgreSQL no exige reescribir la lógica de negocio."*

---

## 4. Base de Datos e Inventario FEFO (Diaps. 23, 27)

**7. ¿Por qué tienes una tabla `Personas` con herencia 1:1 hacia `Clientes` y `Empleados`?**
> *"Por normalización en **Tercera Forma Normal (3FN)**: evita duplicar datos personales comunes (nombre, apellidos, CI/NIT, teléfono) entre clientes y empleados, mantiene integridad referencial y facilita que las cuentas de usuario se vinculen de forma limpia sin redundancia."*

**8. ¿Cómo garantizas que dos ventas simultáneas no dejen un lote en stock negativo ni vendan un lote vencido?**
> *"Cada venta POS y confirmación de pedido envuelve el proceso en una **transacción atómica ACID** (`sequelize.transaction`). Primero se filtran solo lotes activos con stock > 0 y no caducados, ordenados por fecha de vencimiento ascendente (**FEFO**); si falta stock o ocurre cualquier fallo intermedio, se ejecuta un `ROLLBACK` automático dejando el inventario intacto."*

**9. ¿Por qué aplicas borrado lógico (Soft Delete) en vez de eliminar registros?**
> *"Para proteger la **trazabilidad contable y auditoría del Kardex**. Si se eliminara físicamente un producto, lote o cliente con ventas históricas, quedarían comprobantes huérfanos y se descuadraría el historial de movimientos. Además, agregamos validaciones de integridad referencial (`409 Conflict`) que impiden borrar almacenes, estantes, marcas o categorías que aún tienen productos asociados."*

---

## 5. Analítica Predictiva (Diaps. 22, 37)

**10. ¿Por qué usaste SMA, WMA y SES sobre 60 días y no ARIMA o redes neuronales?**
> *"En una ferretería PyME los historiales por SKU suelen tener demanda intermitente y pocos meses de datos. Modelos complejos como ARIMA o LSTM requieren miles de registros estacionales y mayor costo computacional, mientras que **SMA, WMA y SES** son livianos, interpretables para el administrador, se ejecutan en tiempo real (< 3 s) y se calibran automáticamente contra los últimos 60 días."*

**11. ¿Qué miden MAD, RMSE y MAPE, y por qué el sistema selecciona el modelo óptimo usando MAD?**
> *"Los tres miden el error retrospectivo entre lo que predijo cada modelo y lo que realmente se vendió: **MAD** es el error promedio absoluto en unidades, **RMSE** penaliza más los picos atípicos grandes, y **MAPE** expresa el error en porcentaje. Elegimos **MAD** como criterio de selección porque en ferretería hay días con 0 ventas (donde MAPE se distorsiona o tiende a infinito) y picos puntuales por obras grandes (que inflan RMSE); MAD es el indicador más estable y directo en unidades físicas reales."*

**12. ¿Para qué sirve la Clasificación ABC de Pareto?**
> *"Segmenta el catálogo por impacto en ingresos acumulados: **Clase A** (80% de ingresos), **Clase B** (15%) y **Clase C** (5%). Así el propietario prioriza su presupuesto de reposición en los productos Clase A que realmente sostienen la rentabilidad del negocio."*

---

## 6. Inteligencia Artificial Local (Diaps. 24, 28, 29)

**13. ¿Por qué entrenaste LLaMA 3.2 local en Ollama en vez de usar la API de ChatGPT?**
> *"Por tres razones de ingeniería y negocio: primero, **costo operativo cero** (sin pago mensual por tokens ni tarjetas internacionales); segundo, **privacidad de datos** al ejecutarse localmente; y tercero, **personalización al contexto de Cochabamba** mediante Fine-Tuning QLoRA con terminología ferretera local."*

**14. ¿Qué significan los parámetros `4 bits, r=16, α=16, T=0.3` y las métricas `Loss 1.82 → 0.34`, `ROUGE-1 86%` y `BLEU-4 78%`?**
> - **4 bits (QLoRA):** comprime el modelo para entrenarlo con poca VRAM sin perder calidad.
> - **`r=16, α=16`:** tamaño y peso de los adaptadores LoRA que aprenden el conocimiento ferretero sin reentrenar los 3 mil millones de parámetros base.
> - **`T=0.3` (Temperatura baja):** hace las respuestas precisas, técnicas y consistentes, reduciendo creatividad innecesaria.
> - **Cross-Entropy Loss `1.82 → 0.34`:** muestra que el error de entrenamiento y validación bajaron juntos de forma estable en 40 pasos **sin sobreajuste (overfitting)**.
> - **ROUGE-1 (86%) y BLEU-4 (78%):** miden la coincidencia de términos técnicos y fidelidad de las respuestas frente a respuestas de referencia validadas; junto con la precisión técnica del **96%**, confirman la mejora sobre el modelo base.

**15. ¿Cómo evitas que la IA invente precios o responda cosas fuera del tema?**
> *"Mediante dos barreras: primero, **Guardrails** (filtros previos y reglas de dominio) que lograron un **98% de bloqueo** ante preguntas fuera de tema (49/50); y segundo, **arquitectura RAG**, donde el backend consulta en tiempo real solo `ProductoID, Nombre y PrecioVenta` desde SQL Server (principio de mínimo privilegio, sin exponer costos ni usuarios) y obliga al modelo a responder únicamente con esos datos reales."*

---

## 7. Pruebas de Software y Seguridad (Diaps. 31, 32)

**16. ¿Cuál es la diferencia entre tus pruebas de Caja Negra y Caja Blanca?**
> *"En **Caja Negra** (5 tipos, 25 casos) validamos el comportamiento externo desde el usuario final —ventas POS con FEFO, integración de APIs, transiciones de estado de lotes y pedidos QR, compatibilidad multidispositivo y usabilidad— sin mirar el código. En **Caja Blanca** (2 tipos, 9 casos) verificamos la lógica interna: expresiones regulares de validación (como el formato celular boliviano `^[67][0-9]{7}$`) y el cifrado irreversible de contraseñas con **Bcrypt de 10 rondas**."*

**17. ¿Cómo proteges el sistema contra ataques comunes (SQL Injection, fuerza bruta, robo de contraseñas)?**
> *"Aplicamos **defensa en profundidad en 3 capas**: en Aplicación usamos RBAC por rol, `express-rate-limit` contra fuerza bruta (máx. 30 intentos de login cada 15 min), `Helmet/CORS`, Bcrypt (10 rondas) y tokens de recuperación de un solo uso (10 min); en Datos usamos consultas parametrizadas con Sequelize (anti-SQL Injection) y transacciones ACID; y en Cliente usamos guardias de sesión y validación Regex en tiempo real."*

---

## 8. Costos, ROI y Payback (Diaps. 34, 35)

**18. ¿Cómo calculaste la inversión de `Bs. 22,960` y los ahorros de `Bs. 32,600` (`ROI 41.99%`, `Payback 8.45 meses`)?**
> *"Para el desarrollo usamos el **Modelo Pragmático**: 4.5 meses (18 semanas × 40 h = **720 horas-hombre**) a una tarifa conservadora de **Bs. 28.125/h** basada en un salario de Bs. 4,500/mes según referencia salarial de **Paylab** para Bolivia, sumando **Bs. 20,250**. El licenciamiento es **Bs. 0** por el stack Open Source, más **Bs. 2,710** en dominio, VPS, capacitación y manuales, totalizando **Bs. 22,960**.*
> *Los ahorros anuales (**Bs. 32,600/año**, equivalentes a **Bs. 2,716.67/mes**) provienen del trabajo de campo y las **211 planillas de caja de 2026**: Bs. 9,600 evitando mermas por caducidad, Bs. 15,000 mitigando descuadres de caja y Bs. 8,000 reteniendo ventas antes perdidas por lentitud. Dividiendo la ganancia neta del primer año (`32,600 - 22,960 = 9,640`) entre la inversión da un **ROI de 41.99%**, y dividiendo `22,960 / 2,716.67` da una recuperación de **8.45 meses**."*
