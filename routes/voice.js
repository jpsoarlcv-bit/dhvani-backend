const express = require('express');
const router = express.Router();
const { createVoiceClone, translateWithClonedVoice, deleteVoiceClone } = require('../services/elevenlabs');
const { translateText, speechToText } = require('../services/sarvam');
const { uploadAudio, verifyToken, getDb } = require('../services/firebase-admin');

// Middleware: verify Firebase auth token
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const idToken = authHeader.split('Bearer ')[1];
    req.user = await verifyToken(idToken);
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// POST /api/voice/clone/create
// Creates a voice clone from a 30-second sample
// Body: { audioBase64, userName }
router.post('/clone/create', requireAuth, async (req, res, next) => {
  try {
    const { audioBase64, userName } = req.body;
    if (!audioBase64) return res.status(400).json({ error: 'audioBase64 is required' });

    const voiceId = await createVoiceClone(audioBase64, userName || req.user.uid);

    // Save voiceCloneId to user's Firestore profile
    const db = getDb();
    await db.collection('users').doc(req.user.uid).set(
      { voiceCloneId: voiceId, voiceCloneCreatedAt: new Date() },
      { merge: true }
    );

    res.json({ voiceId, message: 'Voice clone created successfully' });
  } catch (err) {
    next(err);
  }
});

// POST /api/voice/clone/translate
// Send a voice message — transcribe, translate, re-speak in sender's cloned voice
// Body: { audioBase64, sourceLang, targetLang, chatId, recipientId }
router.post('/clone/translate', requireAuth, async (req, res, next) => {
  try {
    const { audioBase64, sourceLang, targetLang, chatId, recipientId } = req.body;
    if (!audioBase64 || !sourceLang || !targetLang) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const db = getDb();

    // Get sender's voice clone ID
    const senderDoc = await db.collection('users').doc(req.user.uid).get();
    const senderData = senderDoc.data();
    const voiceId = senderData?.voiceCloneId;

    // Step 1: Transcribe original audio
    const originalText = await speechToText(audioBase64, sourceLang);

    // Step 2: Translate text
    const translatedText = await translateText(originalText, sourceLang, targetLang);

    // Step 3: Generate audio — use cloned voice if available, else standard TTS
    let translatedAudioBase64;
    let voiceCloneUsed = false;

    if (voiceId) {
      translatedAudioBase64 = await translateWithClonedVoice(translatedText, voiceId);
      voiceCloneUsed = true;
    } else {
      const { textToSpeech } = require('../services/sarvam');
      translatedAudioBase64 = await textToSpeech(translatedText, targetLang);
    }

    // Step 4: Upload both audio files to Firebase Storage
    const timestamp = Date.now();
    const originalAudioUrl = await uploadAudio(
      audioBase64,
      `voice/${chatId}/${timestamp}_original.wav`,
      'audio/wav'
    );
    const translatedAudioUrl = await uploadAudio(
      translatedAudioBase64,
      `voice/${chatId}/${timestamp}_translated.mp3`,
      'audio/mpeg'
    );

    // Step 5: Save message to Firestore
    const messageData = {
      senderId: req.user.uid,
      type: 'voice',
      originalText,
      translatedTexts: { [recipientId]: translatedText },
      originalAudioUrl,
      translatedAudioUrls: { [recipientId]: translatedAudioUrl },
      voiceCloneUsed,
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

    // Update last message on chat doc
    await db.collection('chats').doc(chatId).set(
      {
        lastMessage: `🎤 ${originalText.substring(0, 40)}...`,
        lastMessageTime: new Date(),
        lastMessageSenderId: req.user.uid,
      },
      { merge: true }
    );

    res.json({
      messageId: msgRef.id,
      originalText,
      translatedText,
      originalAudioUrl,
      translatedAudioUrl,
      voiceCloneUsed,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/voice/clone
// Delete user's voice clone (privacy)
router.delete('/clone', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const userDoc = await db.collection('users').doc(req.user.uid).get();
    const voiceId = userDoc.data()?.voiceCloneId;

    if (!voiceId) return res.status(404).json({ error: 'No voice clone found' });

    await deleteVoiceClone(voiceId);

    await db.collection('users').doc(req.user.uid).set(
      { voiceCloneId: null },
      { merge: true }
    );

    res.json({ message: 'Voice clone deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
