// ImageKit.io authentication endpoint
import { getAuthenticationParameters } from '../lib/imagekitServer.js';

export default async function handler(req, res) {
    // Set CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'GET') {
        return res.status(405).json({ message: 'Method not allowed' });
    }

    try {
        const authParams = getAuthenticationParameters();
        return res.status(200).json(authParams);
    } catch (error) {
        console.error('ImageKit auth error:', error);
        return res.status(500).json({
            message: 'Failed to generate authentication parameters',
            error: error.message
        });
    }
}
