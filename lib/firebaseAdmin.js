// Firebase Admin SDK for server-side operations
import admin from 'firebase-admin';
import fs from 'fs';

let app;

// Initialize Firebase Admin
function initializeFirebaseAdmin() {
    if (app) {
        return app;
    }

    try {
        // Check if already initialized
        if (admin.apps.length > 0) {
            app = admin.apps[0];
            console.log('🔥 Firebase Admin already initialized');
            return app;
        }

        // Initialize with service account credentials
        const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

        if (!privateKey || !process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL) {
            throw new Error('Missing Firebase Admin credentials in environment variables');
        }

        app = admin.initializeApp({
            credential: admin.credential.cert({
                projectId: process.env.FIREBASE_PROJECT_ID,
                clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                privateKey: privateKey,
            }),
            databaseURL: process.env.FIREBASE_DATABASE_URL || process.env.VITE_FIREBASE_DATABASE_URL || `https://${process.env.FIREBASE_PROJECT_ID}.firebaseio.com`,
        });
        try { fs.appendFileSync('server.log', `[${new Date().toISOString()}] 🔥 Firebase Admin Database URL: ${admin.app().options.databaseURL}\n`); } catch (e) { }

        console.log('🔥 Firebase Admin initialized successfully');
        return app;
    } catch (error) {
        console.error('Firebase Admin initialization error:', error);
        throw error;
    }
}

// Get Firebase Admin instance
export function getAdminApp() {
    if (!app) {
        return initializeFirebaseAdmin();
    }
    return app;
}

// Get Firebase Admin Auth
export function getAdminAuth() {
    return getAdminApp().auth();
}

// Get Firebase Admin Database
export function getAdminDatabase() {
    return getAdminApp().database();
}

// Verify Firebase Auth token
export async function verifyAuthToken(token) {
    try {
        const decodedToken = await getAdminAuth().verifyIdToken(token);
        return decodedToken;
    } catch (error) {
        console.error('Token verification failed:', error);
        throw new Error('Invalid or expired token');
    }
}

// Get user by UID
export async function getUserByUid(uid) {
    try {
        const userRecord = await getAdminAuth().getUser(uid);
        return userRecord;
    } catch (error) {
        console.error('Error fetching user:', error);
        return null;
    }
}

// Set custom user claims (for admin role)
export async function setUserClaims(uid, claims) {
    try {
        await getAdminAuth().setCustomUserClaims(uid, claims);
        console.log(`Custom claims set for user ${uid}:`, claims);
    } catch (error) {
        console.error('Error setting custom claims:', error);
        throw error;
    }
}

export default getAdminApp;
