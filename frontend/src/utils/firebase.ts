import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  browserSessionPersistence
} from "firebase/auth";


const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_APIKEY,
  authDomain: "digitalproduct-e9089.firebaseapp.com",
  projectId: "digitalproduct-e9089",
  storageBucket: "digitalproduct-e9089.firebasestorage.app",
  messagingSenderId: "516182859482",
  appId: "1:516182859482:web:1741d3d548108e248c8fe3"
};


const app = initializeApp(firebaseConfig);

const auth = getAuth(app);


// IndexedDB use nahi karega
setPersistence(
  auth,
  browserSessionPersistence
);


const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });


export {
  auth,
  provider
};
