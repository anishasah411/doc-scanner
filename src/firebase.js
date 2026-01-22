import { initializeApp } from "firebase/app";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs
} from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";

// Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyCIExLCQC6HMTwDdP0ee5WspnscKDhitaI",
  authDomain: "document-scanner-aa83a.firebaseapp.com",
  projectId: "document-scanner-aa83a",
  storageBucket: "document-scanner-aa83a.firebasestorage.app",
  messagingSenderId: "708575198068",
  appId: "1:708575198068:web:e18ab25e402f8f63ee0a21",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Auth helpers
export const signIn = (email, password) =>
  signInWithEmailAndPassword(auth, email, password);

export const signUp = (email, password) =>
  createUserWithEmailAndPassword(auth, email, password);

export const signOutUser = () => signOut(auth);

// ✅ Upload file + save metadata (STEP 2 COMPLETE)
export async function uploadFile(file, userId) {
  const storageRef = ref(storage, `uploads/${userId}/${file.name}`);

  await uploadBytes(storageRef, file);

  const fileURL = await getDownloadURL(storageRef);

  await addDoc(
    collection(db, "users", userId, "documents"),
    {
      fileName: file.name,
      fileURL: fileURL,
      uploadedAt: new Date(),
    }
  );
}

// ✅ Get uploaded files for logged-in user
export async function getUploadsByUser(userId) {
  const snapshot = await getDocs(
    collection(db, "users", userId, "documents")
  );

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));
}
