import dotenv from 'dotenv';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

const rawKey = process.env.FIREBASE_PRIVATE_KEY;
console.log('Raw Key Length:', rawKey ? rawKey.length : 'undefined');

if (!rawKey) {
    console.error('FIREBASE_PRIVATE_KEY is missing');
    process.exit(1);
}

// Emulate lib/firebaseAdmin.js logic
const processedKey = rawKey.replace(/\\n/g, '\n');

console.log('Processed Key First 50 chars:', JSON.stringify(processedKey.substring(0, 50)));
console.log('Processed Key has actual newlines?', processedKey.includes('\n'));
console.log('Processed Key has escaped newlines?', processedKey.includes('\\n'));

try {
    const key = crypto.createPrivateKey(processedKey);
    console.log('✅ Success! Key is valid.');
    console.log('Type:', key.type);
    console.log('AsymmetricKeyType:', key.asymmetricKeyType);
} catch (e) {
    console.error('❌ Parsing Failed:', e.message);
}
