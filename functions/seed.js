// functions/seed.js
// Run: node functions/seed.js
// Seeds Firestore with initial shop data

const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json'); // Download from Firebase Console

admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const db = admin.firestore();

const shops = [
  {
    id: 'shop_raj_xerox',
    name: 'Raj Xerox & Printing',
    address: 'MG Road, Indore, MP 452001',
    lat: 22.7196,
    lng: 75.8577,
    phone: '9876543210',
    email: 'raj.xerox@example.com',
    status: 'free',
    queue: 0,
    maxQueue: 10,
    rates: { bw: 1.0, color: 3.0, a3Premium: 1.0 },
    rating: 4.8,
    reviewCount: 142,
    opens: '08:00',
    closes: '22:00',
    printerModel: 'HP LaserJet Pro M404dn',
    printServerUrl: 'http://192.168.1.100:3001', // Local IP of shopkeeper's machine
    autoPrintEnabled: true,
    services: ['lamination', 'binding', 'scanning'],
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  },
  {
    id: 'shop_city_print',
    name: 'City Print Center',
    address: 'Vijay Nagar, Indore, MP 452010',
    lat: 22.7533,
    lng: 75.8937,
    phone: '9988776655',
    email: 'cityprint@example.com',
    status: 'moderate',
    queue: 3,
    maxQueue: 10,
    rates: { bw: 1.5, color: 4.0, a3Premium: 1.5 },
    rating: 4.5,
    reviewCount: 89,
    opens: '09:00',
    closes: '21:00',
    printerModel: 'Canon imageRUNNER ADVANCE',
    printServerUrl: 'http://192.168.2.50:3001',
    autoPrintEnabled: true,
    services: ['scanning', 'photocopy'],
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  },
  {
    id: 'shop_digital_hub',
    name: 'Digital Hub Express',
    address: 'Sapna Sangeeta Rd, Indore, MP',
    lat: 22.7159,
    lng: 75.8773,
    phone: '9123456789',
    email: 'digitalhub@example.com',
    status: 'free',
    queue: 0,
    maxQueue: 10,
    rates: { bw: 0.8, color: 3.0, a3Premium: 1.0 },
    rating: 4.9,
    reviewCount: 211,
    opens: '07:00',
    closes: '23:00',
    printerModel: 'HP OfficeJet Pro 9020',
    printServerUrl: 'http://192.168.3.10:3001',
    autoPrintEnabled: true,
    services: ['lamination', 'binding', 'scanning', 'passport-photo'],
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  },
];

async function seed() {
  console.log('Seeding Firestore...');
  for (const shop of shops) {
    const { id, ...data } = shop;
    await db.collection('shops').doc(id).set(data);
    console.log(`✅ Created shop: ${shop.name}`);
  }
  console.log('\n✅ Seed complete!');
  process.exit(0);
}

seed().catch(err => { console.error(err); process.exit(1); });
