const { Firestore } = require('@google-cloud/firestore');

const db = new Firestore({ projectId: process.env.GOOGLE_CLOUD_PROJECT });
const COLLECTION = 'chat_spaces';

// Firestore doc IDs can't contain "/", and Chat space names look like
// "spaces/AAAAxxxxxxx" — swap the slash out.
function docIdForSpace(spaceId) {
  return String(spaceId).replace(/\//g, '_');
}

// Called on every incoming MESSAGE event. Overwrites the space's "last
// message" state and resets alertSent — a fresh message always restarts the
// 30-minute clock, and if it's from an AM (internal), the escalation check
// naturally stops firing for this space since it only looks at
// lastMessageSender == 'client'.
async function recordMessage({ spaceId, spaceDisplayName, senderType, text, timestamp }) {
  const ref = db.collection(COLLECTION).doc(docIdForSpace(spaceId));
  await ref.set(
    {
      spaceId,
      spaceDisplayName: spaceDisplayName || null,
      lastMessageSender: senderType, // 'client' | 'internal'
      lastMessageText: (text || '').slice(0, 300),
      lastMessageTimestamp: timestamp,
      alertSent: false,
    },
    { merge: true }
  );
}

// Spaces currently sitting on an unanswered client message that hasn't been
// alerted on yet. The scheduled /check-escalations endpoint filters these
// further by elapsed time.
async function getUnansweredClientSpaces() {
  const snapshot = await db
    .collection(COLLECTION)
    .where('lastMessageSender', '==', 'client')
    .where('alertSent', '==', false)
    .get();
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function markAlertSent(docId) {
  await db.collection(COLLECTION).doc(docId).update({ alertSent: true });
}

module.exports = { recordMessage, getUnansweredClientSpaces, markAlertSent };
