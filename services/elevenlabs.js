const axios = require('axios');
const FormData = require('form-data');

const ELEVEN_BASE = 'https://api.elevenlabs.io/v1';
const API_KEY = process.env.ELEVENLABS_API_KEY;

const headers = () => ({
  'xi-api-key': API_KEY,
});

/**
 * Create a voice clone from a ~30 second audio sample
 * @param {string} audioBase64 - Base64-encoded voice sample (mp3/wav)
 * @param {string} voiceName - Unique name for the voice (e.g. user's name)
 * @returns {string} voice_id to store on the user's profile
 */
async function createVoiceClone(audioBase64, voiceName) {
  const audioBuffer = Buffer.from(audioBase64, 'base64');

  const form = new FormData();
  form.append('name', `dhvani_${voiceName}_${Date.now()}`);
  form.append('description', `Dhvani voice clone for ${voiceName}`);
  form.append('files', audioBuffer, {
    filename: 'voice_sample.wav',
    contentType: 'audio/wav',
  });
  form.append('labels', JSON.stringify({ app: 'dhvani', user: voiceName }));

  const response = await axios.post(
    `${ELEVEN_BASE}/voices/add`,
    form,
    {
      headers: {
        ...form.getHeaders(),
        'xi-api-key': API_KEY,
      },
    }
  );

  return response.data.voice_id;
}

/**
 * Generate speech using a cloned voice
 * @param {string} text - Text to speak
 * @param {string} voiceId - ElevenLabs voice ID from createVoiceClone
 * @returns {Buffer} Audio buffer (mp3)
 */
async function generateWithClonedVoice(text, voiceId) {
  const response = await axios.post(
    `${ELEVEN_BASE}/text-to-speech/${voiceId}`,
    {
      text,
      model_id: 'eleven_multilingual_v2', // Supports Indian + Asian languages
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.85, // High = sounds more like original voice
        style: 0.2,
        use_speaker_boost: true,
      },
    },
    {
      headers: {
        ...headers(),
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      responseType: 'arraybuffer',
    }
  );

  return Buffer.from(response.data);
}

/**
 * Delete a voice clone (for privacy — when user removes their voice)
 * @param {string} voiceId
 */
async function deleteVoiceClone(voiceId) {
  await axios.delete(`${ELEVEN_BASE}/voices/${voiceId}`, {
    headers: headers(),
  });
}

/**
 * Full cloned-voice translation pipeline:
 * Translate text → speak in user's cloned voice in target language
 */
async function translateWithClonedVoice(translatedText, voiceId) {
  const audioBuffer = await generateWithClonedVoice(translatedText, voiceId);
  return audioBuffer.toString('base64');
}

module.exports = {
  createVoiceClone,
  generateWithClonedVoice,
  deleteVoiceClone,
  translateWithClonedVoice,
};
