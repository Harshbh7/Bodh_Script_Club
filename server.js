import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' })); // For form data

// Serve static files (uploaded images - though we should be using ImageKit now)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API Routes
// Note: We use dynamic imports to ensure fresh code on restart if using nodemon, 
// and to match the Vercel serverless function structure where these are separate files.

// ImageKit Auth Endpoint
app.all('/api/imagekit-auth', async (req, res) => {
  try {
    const { default: handler } = await import('./api/imagekit-auth.js');
    await handler(req, res);
  } catch (error) {
    console.error('ImageKit Auth Error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Main API Handler (Events, Members, Auth, etc.)
app.all('/api/*', async (req, res) => {
  try {
    const { default: handler } = await import('./api/index.js');
    console.log(`[Server] ${req.method} ${req.originalUrl}`);
    await handler(req, res);
  } catch (error) {
    console.error('API Error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Serve React App in Production (or preview)
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')));

  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ message: 'API route not found' });
    }
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  });
}

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📍 API Base URL: http://localhost:${PORT}/api`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});
