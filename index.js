require('dotenv').config();
const express = require('express');

const { recordMessage, getUnansweredClientSpaces, markAlertSent } = require('./lib/firestore');
const { sendEscalationAlert } = require('./lib/slack');
const { classifySender } = require('./lib/sender');
const amMap = require('./config/amMap');

const app = express();
app.use(express.json());

const ESCALATION_MINUTES = Number(process.env.ESCALATION_MINUTES || 30);

app.get('/', (req, res) => {
  res.send('Client support escalation bot is running.');
});

// Google Chat posts every space event here (messages, added/removed from
// space, etc.) — configured as the single "common HTTP endpoint" in the
// Chat API's Triggers settings.
app.post('/chat-webhook', async (req, res) => {
  try {
    const event = req.body;
    console.log('Received Chat event:', JSON.stringify(event));

    if (event.type === 'MESSAGE' && event.message) {
      const spaceId = event.space?.name;
      const spaceDisplayName = event.space?.displayName;
      const senderType = classifySender(event.message);

      await recordMessage({
        spaceId,
        spaceDisplayName,
        senderType,
        text: event.message.text,
        timestamp: new Date(event.message.createTime || Date.now()),
      });
    }
    // ADDED_TO_SPACE / REMOVED_FROM_SPACE events just get logged above for now.

    res.status(200).send({});
  } catch (err) {
    console.error('Error handling chat event:', err);
    res.status(500).send({ error: 'internal_error' });
  }
});

// Hit by Cloud Scheduler every 5 minutes.
app.get('/check-escalations', async (req, res) => {
  try {
    const spaces = await getUnansweredClientSpaces();
    const now = Date.now();
    let alerted = 0;

    for (const space of spaces) {
      const lastTs = space.lastMessageTimestamp?.toDate
        ? space.lastMessageTimestamp.toDate().getTime()
        : new Date(space.lastMessageTimestamp).getTime();
      const waitingMinutes = Math.floor((now - lastTs) / 60000);

      if (waitingMinutes >= ESCALATION_MINUTES) {
        const mapping = amMap[space.spaceId] || {};
        await sendEscalationAlert({
          clientName: mapping.clientName || space.spaceDisplayName || space.spaceId,
          spaceLink: `https://chat.google.com/room/${String(space.spaceId).replace('spaces/', '')}`,
          waitingMinutes,
          preview: space.lastMessageText,
          amSlackId: mapping.amSlackId,
        });
        await markAlertSent(space.id);
        alerted++;
      }
    }

    res.status(200).send({ checked: spaces.length, alerted });
  } catch (err) {
    console.error('Error checking escalations:', err);
    res.status(500).send({ error: 'internal_error' });
  }
});

// Standalone Slack test — hit this in a browser once deployed to confirm the
// Slack side works before any real Chat events exist.
app.get('/test-slack', async (req, res) => {
  try {
    await sendEscalationAlert({
      clientName: 'Test Client',
      spaceLink: 'https://chat.google.com/room/test',
      waitingMinutes: 42,
      preview: 'This is a test alert from the escalation bot.',
      amSlackId: null,
    });
    res.status(200).send({ ok: true });
  } catch (err) {
    console.error('Slack test failed:', err);
    res.status(500).send({ error: err.message });
  }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Listening on port ${PORT}`));
