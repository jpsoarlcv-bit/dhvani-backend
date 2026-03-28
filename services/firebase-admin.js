const admin = require('firebase-admin');
const cloudinary = require('cloudinary').v2;
const path = require('path');

// Configure Cloudinary — sign up free at cloudinary.com
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

let _initialized = false;

function initFirebase() {
  if (_initialized || admin.apps.length > 0) return;
  const serviceAccount = require(
    path.resolve(process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
  );
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  _initialized = true;
}

/**
 * Upload a base64 audio buffer to Cloudinary (free tier — 25GB)
 * Returns the public URL
 */
async function uploadAudio(base64Audio, filePath) {
  const dataUri = `data:audio/mpeg;base64,${base64Audio}`;
  const result = await cloudinary.uploader.upload(dataUri, {
    resource_type: 'video', // Cloudinary uses 'video' type for audio
    public_id: filePath.replace(/\//g, '_').replace(/\.[^/.]+$/, ''),
    folder: 'dhvani',
    overwrite: true,
  });
  return result.secure_url;
}

/**
 * Verify a Firebase ID token sent from the mobile app
 */
async function verifyToken(idToken) {
  initFirebase();
  return admin.auth().verifyIdToken(idToken);
}

/**
 * Get Firestore database instance
 */
function getDb() {
  initFirebase();
  return admin.firestore();
}

module.exports = { initFirebase, uploadAudio, verifyToken, getDb };
