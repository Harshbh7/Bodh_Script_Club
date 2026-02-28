import { config } from 'dotenv';
config();

import admin from 'firebase-admin';

// Initialize Firebase Admin with env vars
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

if (!privateKey || !process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL) {
    console.error('Missing Firebase Admin credentials in .env');
    process.exit(1);
}

admin.initializeApp({
    credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: privateKey,
    }),
    databaseURL: process.env.VITE_FIREBASE_DATABASE_URL
});

const db = admin.database();

async function syncCounts() {
    console.log('Fetching events...');
    const eventsSnapshot = await db.ref('events').once('value');
    const events = eventsSnapshot.val() || {};

    for (const [eventId, eventData] of Object.entries(events)) {
        console.log(`Processing event: ${eventData.title} (${eventId})`);

        const regsSnapshot = await db.ref(`eventRegistrations/${eventId}`).once('value');
        const regs = regsSnapshot.val() || {};
        const actualCount = Object.keys(regs).length;

        if (eventData.registrationCount !== actualCount) {
            console.log(`Mismatch found! Event count: ${eventData.registrationCount || 0}, Actual count: ${actualCount}. Updating database...`);
            await db.ref(`events/${eventId}/registrationCount`).set(actualCount);
            console.log(`Updated successfully.`);
        } else {
            console.log(`Count matches: ${actualCount}`);
        }
    }

    console.log('Done!');
    process.exit(0);
}

syncCounts().catch(console.error);
