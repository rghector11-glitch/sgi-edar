import { initializeApp, deleteApp } from 'firebase/app';
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged,
  createUserWithEmailAndPassword, sendPasswordResetEmail, updatePassword,
  EmailAuthProvider, reauthenticateWithCredential, browserLocalPersistence, setPersistence,
} from 'firebase/auth';

/**
 * Autenticación con Firebase Authentication (correo + contraseña).
 * Las contraseñas las guarda y cifra Google; la app nunca las ve ni las almacena.
 */
export class FirebaseAuth {
  constructor(app, config) {
    this.app = app;
    this.config = config;
    this.auth = getAuth(app);
    this.auth.languageCode = 'es';
    setPersistence(this.auth, browserLocalPersistence).catch(() => {});
  }

  onChange(cb) {
    return onAuthStateChanged(this.auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null));
  }

  async login(email, password) {
    const r = await signInWithEmailAndPassword(this.auth, email.trim(), password);
    return { uid: r.user.uid, email: r.user.email };
  }

  logout() { return signOut(this.auth); }

  resetPassword(email) { return sendPasswordResetEmail(this.auth, email.trim()); }

  async changePassword(actual, nueva) {
    const u = this.auth.currentUser;
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, actual));
    await updatePassword(u, nueva);
  }

  /**
   * Crea una cuenta nueva SIN cerrar la sesión del administrador:
   * se usa una segunda instancia de Firebase solo para el alta.
   */
  async createAccount(email, password) {
    const sec = initializeApp(this.config, 'alta-' + Date.now());
    try {
      const a = getAuth(sec);
      const r = await createUserWithEmailAndPassword(a, email.trim(), password);
      await signOut(a);
      return { uid: r.user.uid, email: r.user.email };
    } finally {
      await deleteApp(sec);
    }
  }

  /** Alta del primer administrador (asistente de instalación). */
  async createFirstAccount(email, password) {
    const r = await createUserWithEmailAndPassword(this.auth, email.trim(), password);
    return { uid: r.user.uid, email: r.user.email };
  }
}
