import { firebaseConfig, MODO_DEMO } from '../config/firebase.config.js';

/**
 * Punto único de creación de servicios.
 * El resto de la app no sabe si habla con Firebase o con la demo:
 * ambas implementaciones comparten interfaz (patrón repositorio).
 */
export async function crearServicios() {
  if (MODO_DEMO) {
    const { DemoDb } = await import('./db.demo.js');
    const { DemoAuth } = await import('./auth.demo.js');
    const { sembrarDemo } = await import('./demo.seed.js');
    const db = new DemoDb();
    const auth = new DemoAuth(db);
    if (db.isEmpty()) await sembrarDemo(db, auth);
    return { db, auth, demo: true, resetDemo: async () => { db.reset(); auth.reset(); await sembrarDemo(db, auth); } };
  }

  const { initializeApp } = await import('firebase/app');
  const { FirestoreDb } = await import('./db.firestore.js');
  const { FirebaseAuth } = await import('./auth.firebase.js');
  const app = initializeApp(firebaseConfig);
  return { db: new FirestoreDb(app), auth: new FirebaseAuth(app, firebaseConfig), demo: false };
}
