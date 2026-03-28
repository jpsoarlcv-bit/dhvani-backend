const express = require('express');
const router = express.Router();
const { translateText, speechToText, textToSpeech, translateVoice } = require('../services/sarvam');

// POST /api/translate/text
// Body: { text, sourceLang, targetLang }
router.post('/text', async (req, res, next) => {
  try {
    const { text, sourceLang, targetLang } = req.body;
    if (!text || !sourceLang || !targetLang) {
      return res.status(400).json({ error: 'text, sourceLang, targetLang are required' });
    }
    const translated = await translateText(text, sourceLang, targetLang);
    res.json({ translatedText: translated, originalText: text });
  } catch (err) {
    next(err);
  }
});

// POST /api/translate/stt
// Body: { audioBase64, language }
router.post('/stt', async (req, res, next) => {
  try {
    const { audioBase64, language } = req.body;
    if (!audioBase64 || !language) {
      return res.status(400).json({ error: 'audioBase64 and language are required' });
    }
    const transcript = await speechToText(audioBase64, language);
    res.json({ transcript });
  } catch (err) {
    next(err);
  }
});

// POST /api/translate/tts
// Body: { text, language, speakerGender? }
router.post('/tts', async (req, res, next) => {
  try {
    const { text, language, speakerGender } = req.body;
    if (!text || !language) {
      return res.status(400).json({ error: 'text and language are required' });
    }
    const audioBase64 = await textToSpeech(text, language, speakerGender || 'Male');
    res.json({ audioBase64 });
  } catch (err) {
    next(err);
  }
});

// POST /api/translate/voice
// Full pipeline: voice in sourceLang → text → translate → voice in targetLang
// Body: { audioBase64, sourceLang, targetLang, speakerGender? }
router.post('/voice', async (req, res, next) => {
  try {
    const { audioBase64, sourceLang, targetLang, speakerGender } = req.body;
    if (!audioBase64 || !sourceLang || !targetLang) {
      return res.status(400).json({ error: 'audioBase64, sourceLang, targetLang are required' });
    }
    const result = await translateVoice(audioBase64, sourceLang, targetLang, speakerGender || 'Male');
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
