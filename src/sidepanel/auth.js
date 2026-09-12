/**
 * Firebase Auth & Firestore profile service for the extension side panel.
 */
(function (root) {
  const { FIREBASE, GOOGLE_CLIENT_ID } = root.ACM.CONFIG;

  const app =
    firebase.apps.length === 0
      ? firebase.initializeApp(FIREBASE)
      : firebase.app();

  function generateNonce() {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
    return Math.random().toString(36).substring(2);
  }

  async function signInWithGoogle() {
    return new Promise((resolve) => {
      const redirectUri = chrome.identity.getRedirectURL();
      const nonce = generateNonce();
      const authUrl =
        `https://accounts.google.com/o/oauth2/v2/auth` +
        `?client_id=${GOOGLE_CLIENT_ID}` +
        `&response_type=id_token` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&scope=openid%20email%20profile` +
        `&nonce=${nonce}` +
        `&prompt=select_account`;

      chrome.identity.launchWebAuthFlow(
        { url: authUrl, interactive: true },
        async (responseUrl) => {
          if (chrome.runtime.lastError || !responseUrl) {
            console.error('Auth Error:', chrome.runtime.lastError);
            return resolve(null);
          }

          const urlHash = new URL(responseUrl).hash.substring(1);
          const idToken = new URLSearchParams(urlHash).get('id_token');
          if (!idToken) {
            console.error('No token found.');
            return resolve(null);
          }

          try {
            const credential = firebase.auth.GoogleAuthProvider.credential(idToken);
            const result = await app.auth().signInWithCredential(credential);
            console.log('Logged in as:', result.user.email);
            resolve(result.user);
          } catch (error) {
            console.error('Firebase connection error:', error);
            resolve(null);
          }
        }
      );
    });
  }

  async function checkUserPremium(uid) {
    try {
      const userRef = app.firestore().collection('users').doc(uid);
      const doc = await userRef.get();

      if (doc.exists) {
        return doc.data().isPremium === true;
      }

      await userRef.set({
        isPremium: false,
        signupDate: new Date().toISOString(),
      });
      return false;
    } catch (error) {
      console.error('Error accessing database:', error);
      return false;
    }
  }

  async function upgradeUserToPremium(uid) {
    try {
      await app.firestore().collection('users').doc(uid).update({
        isPremium: true,
      });
      return true;
    } catch (error) {
      console.error('Error upgrading user:', error);
      return false;
    }
  }

  function getCurrentUser() {
    return new Promise((resolve) => {
      const unsubscribe = firebase.auth().onAuthStateChanged((user) => {
        unsubscribe();
        resolve(user);
      });
    });
  }

  function signOut() {
    return app.auth().signOut();
  }

  root.signInWithGoogle = signInWithGoogle;
  root.checkUserPremium = checkUserPremium;
  root.upgradeUserToPremium = upgradeUserToPremium;
  root.getCurrentUser = getCurrentUser;
  root.signOut = signOut;
})(window);
