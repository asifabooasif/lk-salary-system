/* Global namespace + config. Same pattern as the factory system: window.ERP (alias E).
   NOTE: collection names are the SAME as the old single-file salary app, so existing Firestore data keeps working. */
window.ERP = {
  cfg: {
    version: '1.1.0',
    defaultAdmin: 'asifabooasif@gmail.com',
    firebase: {
      apiKey: "AIzaSyCWjiSNJWgCp5xSC4jWfFrjnxgJ6sILC7w",
      authDomain: "lk-salary.firebaseapp.com",
      projectId: "lk-salary",
      storageBucket: "lk-salary.firebasestorage.app",
      messagingSenderId: "855308990839",
      appId: "1:855308990839:web:8816b4a7fd95377e21c972"
    },
    /* Web Push public key: Firebase console > Project settings > Cloud Messaging > Web Push certificates > Generate key pair. Paste it between the quotes (see docs/PUSH.md). */
    vapidKey: '',
    /* live-listed collections (E.D.<name> is always an array of {id,...}) */
    cols: ['workers', 'additions', 'deductions', 'loans', 'advances', 'salarySlips', 'salaryComponents', 'departments', 'attendance'],
    /* single-document settings: <collection>/config (E.D.<name> is an object) */
    cfgDocs: ['company', 'salarySettings', 'payslipDesign', 'emailSettings', 'whatsappSettings'],
    usersCol: 'userRoles'
  },
  D: {}, R: {}, N: [], A: {}, hooks: [], post: [], me: { email: '', role: 'viewer' }, role: 'viewer'
};
window.E = window.ERP;
