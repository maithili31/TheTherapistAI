import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

async function callGeminiAPI(prompt) {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
  });
  return response.text;
}

const dbPath = path.join(__dirname, 'Shreya_database.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('Error opening database:', err);
  else {
    console.log('Connected to SQLite database');
    initializeDatabase();
  }
});

function initializeDatabase() {
  db.run(`
    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message TEXT NOT NULL,
      response TEXT NOT NULL,
      sender TEXT NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      emotion TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS memories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      content TEXT NOT NULL,
      importance TEXT DEFAULT 'medium',
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      access_count INTEGER DEFAULT 0,
      last_accessed DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT DEFAULT 'Friend',
      message_count INTEGER DEFAULT 0,
      days_active INTEGER DEFAULT 0,
      first_message_date DATETIME,
      last_message_date DATETIME
    )
  `);

  db.run(`
    INSERT OR IGNORE INTO user_profile (id, name, message_count, days_active)
    VALUES (1, 'Friend', 0, 0)
  `);

  console.log('Database tables initialized');
}

// ------------------ Helpers ------------------
function detectEmotion(text) {
  const lower = text.toLowerCase();
  const emotions = {
    sad: ['sad', 'depressed', 'down', 'dukhi', 'udaas'],
    happy: ['happy', 'great', 'awesome', 'khush'],
    angry: ['angry', 'frustrated', 'gussa'],
    anxious: ['anxious', 'worried', 'pareshaan'],
    tired: ['tired', 'thaka', 'neend']
  };

  for (const [emotion, words] of Object.entries(emotions)) {
    if (words.some(w => lower.includes(w))) return emotion;
  }
  return 'neutral';
}

function getRelevantMemories(cb) {
  db.all(`
    SELECT * FROM memories
    ORDER BY importance DESC, access_count DESC, last_accessed DESC
    LIMIT 5
  `, cb);
}

app.post('/api/chat', (req, res) => {
  const { message, conversationHistory } = req.body;
  if (!message?.trim()) {
    return res.status(400).json({ error: 'Message is required' });
  }

  const userEmotion = detectEmotion(message);

  getRelevantMemories(async (err, memories = []) => {
    try {
      const memoryContext = memories.length
        ? `\nMEMORIES:\n${memories.map(m => `- ${m.content}`).join('\n')}`
        : '';

      const historyContext = conversationHistory?.length
        ? `\nHISTORY:\n${conversationHistory.slice(-3).map(m => `${m.sender}: ${m.text}`).join('\n')}`
        : '';

      const prompt = `
You are Shreya, a warm Hinglish AI friend for Indian users.
Short replies (2-3 lines), supportive, casual.

User emotion: ${userEmotion}
${memoryContext}
${historyContext}

User: ${message}
`;

      const reply = await callGeminiAPI(prompt);
      const shreyaEmotion = detectEmotion(reply);

      db.run(`INSERT INTO conversations (message, response, sender, emotion)
              VALUES (?, '', 'user', ?)`, [message, userEmotion]);

      db.run(`INSERT INTO conversations (message, response, sender, emotion)
              VALUES ('', ?, 'Shreya', ?)`, [reply, shreyaEmotion]);

      res.json({ response: reply, emotion: shreyaEmotion });

    } catch (e) {
      console.error(e);
      res.json({
        response: "Sorry yaar, thoda issue aa gaya. Phir try kare?",
        emotion: "apologetic"
      });
    }
  });
});

app.get('/api/health', (_, res) => {
  res.json({
    status: 'healthy',
    gemini: process.env.GEMINI_API_KEY ? 'configured' : 'missing'
  });
});

app.get('/', (_, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

process.on('SIGINT', () => {
  console.log('\nClosing DB...');
  db.close(() => process.exit(0));
});

app.listen(PORT, () => {
  console.log(`Shreya running on http://localhost:${PORT}`);
});
