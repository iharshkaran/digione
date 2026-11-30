import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';

let firebaseAuth;

function getFirebaseAuth() {
  if (firebaseAuth) return firebaseAuth;
  const apiKey = import.meta.env.VITE_FIREBASE_APIKEY;
  if (!apiKey) throw new Error('Google sign-in needs VITE_FIREBASE_APIKEY in client/.env.');

  const app = initializeApp({
    apiKey,
    authDomain: 'digitalproduct-e9089.firebaseapp.com',
    projectId: 'digitalproduct-e9089',
    storageBucket: 'digitalproduct-e9089.firebasestorage.app',
    messagingSenderId: '516182859482',
    appId: '1:516182859482:web:1741d3d548108e248c8fe3',
  }, 'digione-auth');
  firebaseAuth = getAuth(app);
  return firebaseAuth;
}

export async function getGoogleIdToken() {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user.getIdToken();
}

export async function signOutGoogle() {
  if (!firebaseAuth) return;
  await signOut(firebaseAuth);
}
