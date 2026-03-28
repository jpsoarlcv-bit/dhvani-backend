require('dotenv').config();
const express = require('express');
const cors = require('cors');

const translateRoutes = require('./routes/translate');
const voiceRoutes = require('./routes/voice');
const chatRoutes = require('./routes/chat');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health check
app.get('/', (req, res) => res.json({ status: 'ok', app: 'Dhvani Backend' }));

// Routes
app.use('/api/translate', translateRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/chat', chatRoutes);

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Dhvani backend running on port ${PORT}`);
});
