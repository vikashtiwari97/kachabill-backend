const { initializeApp, cert } = require('firebase-admin/app');
const serviceAccount = require('./firebase-service-account.json');

try {
    initializeApp({
        credential: cert(serviceAccount)
    });
    console.log('Firebase Admin Initialized Successfully');
} catch (error) {
    console.error('Firebase Admin Initialization Error:', error.message);
}