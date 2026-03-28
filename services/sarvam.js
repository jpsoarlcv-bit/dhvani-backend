const axios = require('axios');
const FormData = require('form-data');

const SARVAM_BASE = 'https://api.sarvam.ai';
const API_KEY = process.env.SARVAM_API_KEY;

const headers = () => ({
  'api-subscription-key': API_KEY,
  'Content-Type': 'application/json',
});

/**
 * Translate text between languages
 * @param {string} text - Input text
 * @param {string} sourceLang - e.g. 'hi-IN'
 * @param {string} targetLang - e.g. 'te-IN'
 * @returns {string} Translated text
 */
async function translateText(text, sourceLang, targetLang) {
  // For Asian languages not supported by Sarvam, fall back to a simple pass-through
  // In production, integrate Google Translate for Japanese/Korean/Thai/Chinese/Indonesian
  const sarvamLanguages = [
    'hi-IN', 'ta-IN', 'te-IN', 'kn-IN', 'bn-IN',
    'ml-IN', 'pa-IN', 'gu-IN', 'mr-IN', 'or-IN', 'as-IN', 'en-IN'
  ];

  if (!sarvamLanguages.includes(targetLang) || !sarvamLanguages.includes(sourceLang)) {
    throw new Error(`Language pair not supported: ${sourceLang} → ${targetLang}. Asian languages require Google Translate integration.`);
  }

  const response = await axios.post(
    `${SARVAM_BASE}/translate`,
    {
      input: text,
      source_language_code: sourceLang,
      target_language_code: targetLang,
      speaker_gender: 'Male',
      mode: 'formal',
      model: 'mayura:v1',
      enable_preprocessing: true,
    },
    { headers: headers() }
  );

  return response.data.translated_text;
}

/**
 * Convert speech audio (base64) to text
 * @param {string} audioBase64 - Base64-encoded audio (wav/mp3)
 * @param {string} language - e.g. 'hi-IN'
 * @returns {string} Transcribed text
 */
async function speechToText(audioBase64, language) {
  const audioBuffer = Buffer.from(audioBase64, 'base64');

  const form = new FormData();
  form.append('file', audioBuffer, {
    filename: 'audio.wav',
    contentType: 'audio/wav',
  });
  form.append('language_code', language);
  form.append('model', 'saarika:v2');
  form.append('with_timestamps', 'false');

  const response = await axios.post(
    `${SARVAM_BASE}/speech-to-text`,
    form,
    {
      headers: {
        ...form.getHeaders(),
        'api-subscription-key': API_KEY,
      },
    }
  );

  return response.data.transcript;
}

/**
 * Convert text to speech audio
 * @param {string} text - Text to synthesize
 * @param {string} language - e.g. 'te-IN'
 * @param {string} speakerGender - 'Male' or 'Female'
 * @returns {string} Base64-encoded audio
 */
async function textToSpeech(text, language, speakerGender = 'Male') {
  const speakerMap = {
    'hi-IN': { Male: 'meera', Female: 'meera' },
    'ta-IN': { Male: 'arjun', Female: 'meera' },
    'te-IN': { Male: 'arjun', Female: 'meera' },
    'kn-IN': { Male: 'arjun', Female: 'meera' },
    'bn-IN': { Male: 'arjun', Female: 'meera' },
    'ml-IN': { Male: 'arjun', Female: 'meera' },
    'pa-IN': { Male: 'arjun', Female: 'meera' },
    'gu-IN': { Male: 'arjun', Female: 'meera' },
    'mr-IN': { Male: 'arjun', Female: 'meera' },
    'en-IN': { Male: 'arjun', Female: 'meera' },
  };

  const speaker = speakerMap[language]?.[speakerGender] || 'meera';

  const response = await axios.post(
    `${SARVAM_BASE}/text-to-speech`,
    {
      inputs: [text],
      target_language_code: language,
      speaker: speaker,
      pitch: 0,
      pace: 1.0,
      loudness: 1.5,
      speech_sample_rate: 22050,
      enable_preprocessing: true,
      model: 'bulbul:v1',
    },
    { headers: headers() }
  );

  // Sarvam returns array of audios
  return response.data.audios[0];
}

/**
 * Full voice translation pipeline:
 * Audio (sourceLang) → text → translate → audio (targetLang)
 */
async function translateVoice(audioBase64, sourceLang, targetLang, speakerGender = 'Male') {
  const originalText = await speechToText(audioBase64, sourceLang);
  const translatedText = await translateText(originalText, sourceLang, targetLang);
  const translatedAudio = await textToSpeech(translatedText, targetLang, speakerGender);

  return { originalText, translatedText, translatedAudio };
}

module.exports = { translateText, speechToText, textToSpeech, translateVoice };
