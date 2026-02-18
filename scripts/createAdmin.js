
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

const auth = admin.auth();
const db = admin.database();

async function createAdmin() {
    const email = 'admin@bodhscriptclub.com';
    const password = 'AdminPassword123!';
    const name = 'Admin User';

    try {
        let uid;
        try {
            const userRecord = await auth.getUserByEmail(email);
            uid = userRecord.uid;
            console.log(`✅ Admin user already exists in Auth: ${uid}`);
        } catch (error) {
            if (error.code === 'auth/user-not-found') {
                console.log('Admin user not found in Auth, creating...');
                const userRecord = await auth.createUser({
                    email,
                    password,
                    displayName: name,
                });
                uid = userRecord.uid;
                console.log(`✅ Created new admin user in Auth: ${uid}`);
            } else {
                throw error;
            }
        }

        // Set custom claims
        await auth.setCustomUserClaims(uid, { role: 'admin', isAdmin: true });
        console.log('✅ Set custom claims for admin');

        // Create/Update user in Realtime Database
        const userData = {
            username: 'admin',
            email: email,
            role: 'admin',
            isAdmin: true,
            display_name: name,
            created_at: new Date().toISOString(),
        };

        await db.ref(`users/${uid}`).set(userData);
        console.log(`✅ Admin user seeded in Realtime Database at users/${uid}`);

        process.exit(0);
    } catch (error) {
        console.error('❌ Error creating admin:', error);
        process.exit(1);
    }
}

createAdmin();
