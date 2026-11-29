/**
 * Genera la plantilla de datos diarios desde la línea de comandos.
 * Uso: node scripts/generar-plantilla.mjs "EDARi:edari,EDARu:edaru" 2026 "EDAR" salida.xlsx
 * (la propia aplicación la genera también desde Carga de datos → Descargar plantilla)
 */
import fs from 'fs';
import { generarPlantilla } from '../src/services/excel.js';
const [, , lineasTxt = 'Línea principal:principal', anio = new Date().getFullYear(), instalacion = '', salida = 'plantilla-datos-diarios.xlsx'] = process.argv;
const lineas = lineasTxt.split(',').map((x) => { const [nombre, id] = x.split(':'); return { nombre, id: id || nombre.toLowerCase() }; });
const buf = await generarPlantilla(lineas, { anio: +anio, instalacion });
fs.writeFileSync(salida, Buffer.from(buf));
console.log('Plantilla creada:', salida, lineas);
