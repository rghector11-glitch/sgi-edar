/**
 * Cierre de sesión por inactividad.
 * La actividad se comparte entre pestañas (localStorage), así que usar la app
 * en una pestaña mantiene abiertas las demás. Avisa un minuto antes de cerrar.
 */
const LS = 'sgi-actividad';
const EVENTOS = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

export function vigilarInactividad({ minutos, avisar, cerrar }) {
  if (!(minutos > 0)) return () => {};
  const limite = minutos * 60e3;
  let ultimoGuardado = 0;
  let avisado = false;
  const marcar = () => {
    const t = Date.now();
    avisado = false;
    if (t - ultimoGuardado > 10e3) { ultimoGuardado = t; try { localStorage.setItem(LS, String(t)); } catch { /* privado */ } }
  };
  const ultima = () => { try { return Number(localStorage.getItem(LS)) || Date.now(); } catch { return Date.now(); } };
  marcar();
  ultimoGuardado = 0; marcar();
  EVENTOS.forEach((e) => window.addEventListener(e, marcar, { passive: true }));
  const timer = setInterval(() => {
    const quieto = Date.now() - ultima();
    if (quieto >= limite) { parar(); cerrar(); return; }
    if (!avisado && quieto >= limite - 60e3) { avisado = true; avisar(); }
  }, 5e3);
  function parar() {
    clearInterval(timer);
    EVENTOS.forEach((e) => window.removeEventListener(e, marcar));
  }
  return parar;
}
