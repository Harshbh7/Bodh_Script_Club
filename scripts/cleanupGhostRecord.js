
import admin from 'firebase-admin';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert({
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: privateKey,
        }),
        databaseURL: process.env.FIREBASE_DATABASE_URL || process.env.VITE_FIREBASE_DATABASE_URL
    });
}

const db = admin.database();

async function cleanupGhost() {
    try {
        console.log('Checking for ghost record at join/undefined...');
        const snapshot = await db.ref('join/undefined').once('value');

        if (snapshot.exists()) {
            console.log('👻 Ghost record found:', snapshot.val());
            await db.ref('join/undefined').remove();
            console.log('✅ Ghost record deleted successfully.');
        } else {
            console.log('🤷 No ghost record found at join/undefined.');
        }

        // Also check for string "undefined" if it wasn't caught
        // Sometimes keys are literally the string "undefined"

        process.exit(0);
    } catch (error) {
        console.error('❌ Error cleaning up:', error);
        process.exit(1);
    }
}

cleanupGhost();
