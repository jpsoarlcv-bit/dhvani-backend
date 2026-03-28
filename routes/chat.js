const express = require('express');
const router = express.Router();
const { translateText } = require('../services/sarvam');
const { verifyToken, getDb } = require('../services/firebase-admin');

async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = await verifyToken(authHeader.split('Bearer ')[1]);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// POST /api/chat/message/text
// Send a text message — automatically translated for the recipient
// Body: { chatId, recipientId, text, sourceLang, targetLang }
router.post('/message/text', requireAuth, async (req, res, next) => {
  try {
    const { chatId, recipientId, text, sourceLang, targetLang } = req.body;
    if (!chatId || !text || !sourceLang || !targetLang) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const translatedText = await translateText(text, sourceLang, targetLang);

    const db = getDb();
    const messageData = {
      senderId: req.user.uid,
      type: 'text',
      originalText: text,
      translatedTexts: { [recipientId]: translatedText },
      sourceLang,
      targetLang,
      timestamp: new Date(),
      read: false,
    };

    const msgRef = await db
      .collection('messages')
      .doc(chatId)
      .collection('msgs')
      .add(messageData);

    await db.collection('chats').doc(chatId).set(
      {
        lastMessage: text.substring(0, 60),
        lastMessageTime: new Date(),
        lastMessageSenderId: req.user.uid,
      },
      { merge: true }
    );

    res.json({ messageId: msgRef.id, translatedText });
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/create
// Create or get existing 1-on-1 chat between two users
// Body: { recipientId }
router.post('/create', requireAuth, async (req, res, next) => {
  try {
    const { recipientId } = req.body;
    const senderId = req.user.uid;

    if (!recipientId) return res.status(400).json({ error: 'recipientId required' });

    const db = getDb();

    // Check if chat already exists
    const existing = await db
      .collection('chats')
      .where('participants', 'array-contains', senderId)
      .get();

    let chatId = null;
    existing.forEach((doc) => {
      const data = doc.data();
      if (data.participants.includes(recipientId)) chatId = doc.id;
    });

    if (chatId) return res.json({ chatId, existing: true });

    // Get both users' languages
    const [senderDoc, recipientDoc] = await Promise.all([
      db.collection('users').doc(senderId).get(),
      db.collection('users').doc(recipientId).get(),
    ]);

    const chatRef = await db.collection('chats').add({
      participants: [senderId, recipientId],
      participantLanguages: {
        [senderId]: senderDoc.data()?.language || 'hi-IN',
        [recipientId]: recipientDoc.data()?.language || 'en-IN',
      },
      createdAt: new Date(),
      lastMessage: '',
      lastMessageTime: new Date(),
    });

    res.json({ chatId: chatRef.id, existing: false });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
