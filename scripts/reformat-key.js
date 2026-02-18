import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, '../.env');

// Load current env
dotenv.config({ path: envPath });

const rawKey = process.env.FIREBASE_PRIVATE_KEY;

if (!rawKey) {
    console.error('❌ FIREBASE_PRIVATE_KEY is missing from .env');
    process.exit(1);
}

console.log('Original Key Length:', rawKey.length);

// Clean the key: remove headers, newlines, spaces
let cleanKey = rawKey
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '');

// Ensure padding
while (cleanKey.length % 4 !== 0) {
    cleanKey += '=';
}

console.log('Clean Base64 Length:', cleanKey.length);

// Chunk it
const chunks = [];
for (let i = 0; i < cleanKey.length; i += 64) {
    chunks.push(cleanKey.substring(i, i + 64));
}

// Reassemble PEM
const formattedKey = `-----BEGIN PRIVATE KEY-----\n${chunks.join('\n')}\n-----END PRIVATE KEY-----\n`;

// Validate with crypto
try {
    const keyObject = crypto.createPrivateKey(formattedKey);
    console.log('✅ Key Reformatted & Validated!');
    console.log('Type:', keyObject.type);

    // Update .env since it's valid
    // ... (logic to update .env)
} catch (e) {
    console.error('❌ Reformatting Failed to create valid key:', e.message);

    // Dump to file for OpenSSL check
    const debugPath = path.join(__dirname, 'temp_key_debug.pem');
    fs.writeFileSync(debugPath, formattedKey);
    console.log(`Dumped key to ${debugPath} for inspection.`);

    // Check with OpenSSL
    try {
        const { execSync } = await import('child_process');
        console.log('Running OpenSSL check...');
        const stdout = execSync(`openssl pkey -in "${debugPath}" -text -noout 2>&1`);
        console.log('OpenSSL Output:', stdout.toString());
    } catch (sslErr) {
        console.error('OpenSSL Check Failed:', sslErr.message);
        console.error('OpenSSL Stdout:', sslErr.stdout?.toString());
        console.error('OpenSSL Stderr:', sslErr.stderr?.toString());
    }

    process.exit(1);
}
