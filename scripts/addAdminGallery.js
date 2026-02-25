import admin from 'firebase-admin';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from the root .env file
dotenv.config({ path: resolve(__dirname, '../.env') });

const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

if (!privateKey || !process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL) {
    console.error('❌ Missing Firebase Admin credentials in environment variables');
    process.exit(1);
}

// Initialize Firebase Admin
if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert({
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: privateKey,
        }),
        databaseURL: process.env.FIREBASE_DATABASE_URL || process.env.VITE_FIREBASE_DATABASE_URL || `https://${process.env.FIREBASE_PROJECT_ID}.firebaseio.com`,
    });
}

const db = admin.database();

async function addGallery() {
    try {
        const galleryData = {
            eventName: 'Recent Club Session',
            eventDate: '2026-01-16',
            category: 'event',
            description: 'Recent images from the WhatsApp group.',
            coverImageIndex: 0,
            images: [
                { url: 'https://ik.imagekit.io/jq3syqcml/WhatsApp%20Image%202026-01-16%20at%2011.15.34%20AM.jpeg', caption: '', order: 0 },
                { url: 'https://ik.imagekit.io/jq3syqcml/WhatsApp%20Image%202026-01-16%20at%2011.15.35%20AM.jpeg', caption: '', order: 1 },
                { url: 'https://ik.imagekit.io/jq3syqcml/WhatsApp%20Image%202026-01-16%20at%2011.15.32%20AM.jpeg', caption: '', order: 2 },
                { url: 'https://ik.imagekit.io/jq3syqcml/WhatsApp%20Image%202026-01-16%20at%2011.15.28%20AM%20(1).jpeg', caption: '', order: 3 },
            ],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        const newGalleryRef = db.ref('gallery').push();
        await newGalleryRef.set(galleryData);
        console.log(`✅ Gallery item added in Realtime Database at gallery/${newGalleryRef.key}`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Error adding gallery item:', error);
        process.exit(1);
    }
}

addGallery();
