// Hardcoded client -> account manager mapping.
//
// Key: the Google Chat space ID (looks like "spaces/AAAAxxxxxxx" — you'll see
// this in the /chat-webhook logs once the bot is added to a real space).
// clientName: shown in the Slack alert.
// amSlackId: the AM's Slack member ID, so the alert can @mention them
// (Slack profile -> ... -> "Copy member ID"). Leave null/omit to skip the mention.
//
// This is a placeholder per the spec's build order — it gets replaced later
// by the Notion AM-roster database once that's wired up.
module.exports = {
  // "spaces/AAAAxxxxxxx": { clientName: "Acme Co", amSlackId: "U01ABCDEF" },
};
