require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, '..', 'public')));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/posts', require('./routes/posts'));
app.use('/api/comments', require('./routes/comments'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Blog Platform API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// SPA fallback — serve index.html for all non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
  } else {
    res.status(404).json({ error: 'API endpoint not found.' });
  }
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.message);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════╗
  ║      📝 Blog Platform Server         ║
  ║      Running on http://localhost:${PORT}  ║
  ╚══════════════════════════════════════╝
  
  API Endpoints:
  • POST   /api/auth/register
  • POST   /api/auth/login
  • GET    /api/auth/me
  • GET    /api/posts
  • POST   /api/posts
  • GET    /api/posts/:id
  • PUT    /api/posts/:id
  • DELETE /api/posts/:id
  • GET    /api/comments/:postId
  • POST   /api/comments/:postId
  • DELETE /api/comments/:id
  `);
});

module.exports = app;
