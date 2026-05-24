// ============================================
// NullBreach — Firebase Config & Utilities
// Replace with your own Firebase project config
// ============================================

// ── IMPORTANT: Replace these with your Firebase project values ──
const FIREBASE_CONFIG = {
apiKey: "AIzaSyAMkO4RHx9ZAkmQbh-cI313UuKOD9hR4mw",
  authDomain: "lockedin-2dcee.firebaseapp.com",
  projectId: "lockedin-2dcee",
  storageBucket: "lockedin-2dcee.firebasestorage.app",
  messagingSenderId: "753839485435",
  appId: "1:753839485435:web:56a2b3b25ce7b7c2fbdb5e",
  measurementId: "G-MKFR2FENPW"
};

// ── EMAILJS CONFIG — Replace with your EmailJS credentials ──
const EMAILJS_CONFIG = {
  serviceId: "YOUR_EMAILJS_SERVICE_ID",
  templateId: "YOUR_EMAILJS_TEMPLATE_ID", // template with {{otp}} and {{to_email}} vars
  publicKey: "YOUR_EMAILJS_PUBLIC_KEY"
};

// ── Firebase SDK imports (loaded via CDN in HTML) ──
// firebase-app, firebase-auth, firebase-firestore must be loaded before this script

let app, auth, db;

function initFirebase() {
  if (typeof firebase === 'undefined') {
    console.error('Firebase SDK not loaded');
    return false;
  }
  if (!firebase.apps.length) {
    app = firebase.initializeApp(FIREBASE_CONFIG);
  } else {
    app = firebase.app();
  }
  auth = firebase.auth();
  db = firebase.firestore();
  return true;
}

// ── OTP Generator ──
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// ── Send OTP via EmailJS ──
async function sendOTPEmail(email, otp, username = '') {
  if (typeof emailjs === 'undefined') {
    console.warn('EmailJS not loaded — OTP simulation mode');
    // In demo mode, show OTP in console
    console.log(`[DEMO] OTP for ${email}: ${otp}`);
    alert(`[DEMO MODE] Your OTP is: ${otp}\n\n(Configure EmailJS to send real emails)`);
    return true;
  }
  try {
    emailjs.init(EMAILJS_CONFIG.publicKey);
    await emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templateId, {
      to_email: email,
      to_name: username || email,
      otp: otp,
      time: new Date().toLocaleString()
    });
    return true;
  } catch (err) {
    console.error('EmailJS error:', err);
    // Fallback: show OTP
    alert(`[DEMO] OTP (EmailJS not configured): ${otp}`);
    return true;
  }
}

// ── Log audit event to Firestore ──
async function logAuditEvent(uid, event, detail = '') {
  if (!db || !uid) return;
  try {
    await db.collection('users').doc(uid).collection('auditLog').add({
      event,
      detail,
      timestamp: firebase.firestore.FieldValue.serverTimestamp(),
      ip: 'client-side',
      userAgent: navigator.userAgent
    });
  } catch (e) {
    console.warn('Audit log failed:', e);
  }
}

// ── Session tracking ──
async function recordSession(uid) {
  if (!db || !uid) return;
  const sessionId = 'sess_' + Date.now();
  const ua = navigator.userAgent;
  let device = 'Desktop';
  if (/mobile/i.test(ua)) device = 'Mobile';
  else if (/tablet|ipad/i.test(ua)) device = 'Tablet';

  let browser = 'Unknown';
  if (/chrome/i.test(ua) && !/edge/i.test(ua)) browser = 'Chrome';
  else if (/firefox/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';
  else if (/edge/i.test(ua)) browser = 'Edge';

  sessionStorage.setItem('nb_session_id', sessionId);

  await db.collection('users').doc(uid).collection('sessions').doc(sessionId).set({
    sessionId,
    device,
    browser,
    userAgent: ua,
    loginTime: firebase.firestore.FieldValue.serverTimestamp(),
    active: true
  });
  return sessionId;
}

async function endSession(uid) {
  if (!db || !uid) return;
  const sessionId = sessionStorage.getItem('nb_session_id');
  if (sessionId) {
    try {
      await db.collection('users').doc(uid)
        .collection('sessions').doc(sessionId)
        .update({ active: false, logoutTime: firebase.firestore.FieldValue.serverTimestamp() });
    } catch (e) {}
  }
}

// ── Password strength checker ──
function checkPasswordStrength(password) {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return { level: 'weak', label: 'Weak' };
  if (score === 2) return { level: 'fair', label: 'Fair' };
  if (score === 3) return { level: 'good', label: 'Good' };
  return { level: 'strong', label: 'Strong' };
}

// ── CAPTCHA Math ──
function generateCaptcha() {
  const a = Math.floor(Math.random() * 12) + 1;
  const b = Math.floor(Math.random() * 12) + 1;
  const ops = ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let answer;
  if (op === '+') answer = a + b;
  else if (op === '-') answer = Math.max(a, b) - Math.min(a, b);
  else answer = a * b;
  const q = op === '-' ? `${Math.max(a,b)} - ${Math.min(a,b)}` : `${a} ${op} ${b}`;
  return { question: q, answer };
}

// ── Auth guard ──
function requireAuth(redirectTo = 'login.html') {
  return new Promise((resolve) => {
    if (!auth) { window.location.href = redirectTo; return; }
    auth.onAuthStateChanged(user => {
      if (!user) { window.location.href = redirectTo; }
      else resolve(user);
    });
  });
}

function requireGuest(redirectTo = 'user-dashboard.html') {
  if (!auth) return;
  auth.onAuthStateChanged(async user => {
    if (user) {
      // Check if admin
      const doc = await db.collection('users').doc(user.uid).get();
      const data = doc.data();
      if (data && data.role === 'admin') {
        window.location.href = 'admin-dashboard.html';
      } else {
        window.location.href = redirectTo;
      }
    }
  });
}

// ── Detect browser/device info ──
function getDeviceInfo() {
  const ua = navigator.userAgent;
  let device = 'Desktop';
  if (/mobile/i.test(ua)) device = '📱 Mobile';
  else if (/tablet|ipad/i.test(ua)) device = '📱 Tablet';
  else device = '🖥️ Desktop';
  let browser = 'Unknown';
  if (/chrome/i.test(ua) && !/edge/i.test(ua)) browser = 'Chrome';
  else if (/firefox/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';
  else if (/edge/i.test(ua)) browser = 'Edge';
  return `${device} · ${browser}`;
}

// ── Show alert helper ──
function showAlert(container, message, type = 'error') {
  const icons = { error: '⚠', success: '✔', warn: '⚡', info: 'ℹ' };
  const el = document.createElement('div');
  el.className = `alert alert-${type}`;
  el.innerHTML = `<span>${icons[type]}</span><span>${message}</span>`;
  container.innerHTML = '';
  container.appendChild(el);
}

// ── Format timestamp ──
function formatTs(ts) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}