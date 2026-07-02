const COMPANY_DOMAIN = (process.env.COMPANY_EMAIL_DOMAIN || 'realitycheque.co').toLowerCase();

// Decides whether an incoming Chat message is from your team ("internal") or
// a client ("client"). Google only includes the sender's email in the event
// payload if your Chat app has the right access — if it's missing, this
// defaults to 'client' (safer to send an extra alert than to silently miss
// a real client message).
function classifySender(message) {
  if (message?.sender?.type === 'BOT') {
    return 'internal'; // never treat the bot's own messages as client messages
  }

  const email = message?.sender?.email || '';
  if (email.toLowerCase().endsWith(`@${COMPANY_DOMAIN}`)) {
    return 'internal';
  }

  return 'client';
}

module.exports = { classifySender };
