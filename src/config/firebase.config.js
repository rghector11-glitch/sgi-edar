/**
 * Configuración de Firebase leída del archivo .env (nunca escrita en el código).
 * Vite solo expone al navegador las variables que empiezan por VITE_.
 *
 * Nota: la configuración web de Firebase identifica el proyecto, no da acceso
 * por sí sola. La protección real de los datos está en firestore.rules
 * y en Firebase Authentication.
 */
const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

/** Sin clave de API → modo demostración (datos locales en el navegador). */
export const MODO_DEMO = !firebaseConfig.apiKey;
