// Resume `npm audit --json` en dist/seguridad.json para el módulo «Seguridad».
// Solo publica recuentos y fecha (no el detalle de cada vulnerabilidad).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

let v = {};
try {
  const j = JSON.parse(readFileSync('audit.json', 'utf8'));
  v = j.metadata?.vulnerabilities || {};
} catch { /* sin análisis */ }
const salida = {
  fecha: new Date().toISOString(),
  commit: process.env.GITHUB_SHA || null,
  vulnerabilidades: { critical: v.critical || 0, high: v.high || 0, moderate: v.moderate || 0, low: v.low || 0 },
};
if (!existsSync('dist')) throw new Error('Falta la carpeta dist (compila antes).');
writeFileSync('dist/seguridad.json', JSON.stringify(salida));
console.log('Análisis de librerías:', salida.vulnerabilidades);
