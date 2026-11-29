# Módulos técnicos

Copia aquí los HTML del SGI anterior para que aparezcan en **Módulos técnicos**:

- simulador-proceso-edari.html
- sms-diario.html
- ruta-colector-edaru.html
- mapa-colectores.html
- calibraciones.html
- inventarios.html
- procedimiento-dbo5.html, procedimiento-solidos.html, procedimiento-v30.html,
  procedimiento-turbidez.html, procedimiento-cloro-libre.html,
  procedimiento-sequedad.html, procedimiento-microbiologia.html
- sgi-claro.css (lo usan los procedimientos)

Los que falten se muestran como «No instalado». La lista y quién ve cada uno
se configura en `src/config/app.config.js` → `MODULOS_TECNICOS`.

Importante: estos módulos todavía usan la base de datos del SGI anterior
(Realtime Database). Se irán migrando uno a uno a la arquitectura MVC y a Firestore.

Nota: la biología del fango (antes identificacion-filamentos.html) ya está integrada
en la app como sección «Biología del fango»: no hace falta copiar ese archivo.
