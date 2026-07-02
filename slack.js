const { WebClient } = require('@slack/web-api');

const slack = new WebClient(process.env.SLACK_BOT_TOKEN);

async function sendEscalationAlert({ clientName, spaceLink, waitingMinutes, preview, amSlackId }) {
  const mention = amSlackId ? `<@${amSlackId}> ` : '';
  const text = [
    `${mention}⏰ *${clientName}* has an unanswered message`,
    `Waiting: *${waitingMinutes} min*`,
    spaceLink ? `Space: ${spaceLink}` : null,
    preview ? `Preview: "${preview}"` : null,
  ]
    .filter(Boolean)
    .join('\n');

  await slack.chat.postMessage({
    channel: process.env.SLACK_CHANNEL_ID,
    text,
  });
}

module.exports = { sendEscalationAlert };
