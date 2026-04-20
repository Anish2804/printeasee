// src/lib/firebase.js
// =====================================================
// Firebase setup — Firestore, Auth, Storage, Functions
// =====================================================
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, addDoc, updateDoc, onSnapshot, query, where, orderBy, serverTimestamp, getDoc, getDocs } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';

const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);
export const functions = getFunctions(app);

// ---- Auth ----
export const signInUser = () => signInAnonymously(auth);
export const onAuthChange = (cb) => onAuthStateChanged(auth, cb);

// ---- Shops ----
export const getShops = async () => {
  const snap = await getDocs(collection(db, 'shops'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const watchShops = (cb) => {
  return onSnapshot(collection(db, 'shops'), snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  });
};

// ---- Orders ----
export const createOrder = async (orderData) => {
  return await addDoc(collection(db, 'orders'), {
    ...orderData,
    status: 'queued',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

export const watchUserOrders = (phone, cb) => {
  const q = query(
    collection(db, 'orders'),
    where('userPhone', '==', phone),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  });
};

export const watchShopOrders = (shopId, cb) => {
  const q = query(
    collection(db, 'orders'),
    where('shopId', '==', shopId),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(q, snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  });
};

export const updateOrderStatus = async (orderId, status, extra = {}) => {
  await updateDoc(doc(db, 'orders', orderId), {
    status,
    ...extra,
    updatedAt: serverTimestamp(),
  });
};

// ---- File upload ----
export const uploadFile = async (file, orderId) => {
  const storageRef = ref(storage, `orders/${orderId}/${file.name}`);
  await uploadBytes(storageRef, file);
  return await getDownloadURL(storageRef);
};

// ---- Cloud Functions ----
export const callSendWhatsApp = httpsCallable(functions, 'sendWhatsApp');
export const callAnalyzeDocument = httpsCallable(functions, 'analyzeDocument');
export const callSendToPrinter = httpsCallable(functions, 'sendToPrinter');
export const callCalculateQueue = httpsCallable(functions, 'calculateQueue');

export { collection, doc, addDoc, updateDoc, onSnapshot, query, where, orderBy, serverTimestamp, getDoc };
