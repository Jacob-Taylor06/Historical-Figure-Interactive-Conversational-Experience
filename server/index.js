const express = require("express");
const cors = require("cors");
const data = require("./data/figure.json");

const app = express();
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

const sessions = new Map();

// Start a new conversation with a fresh copy of the initial rapport and topic state.
app.post("/api/session/start", (req, res) => {
  const sessionId = String(Date.now());
  const state = { ...data.initialState };
  sessions.set(sessionId, { state });

  // Return the identity, greeting, and starting state needed by the client.
  res.json({
    sessionId,
    figureName: data.figureName,
    greeting: data.greeting,
    state,
  });
});

// Process a user's message and update the matching conversation topic.
app.post("/api/conversation/step", (req, res) => {
  // Read the session and message submitted by the client.
  const { sessionId, message } = req.body;
  const session = sessions.get(sessionId);

  // Reject requests that refer to an unknown or expired session.
  if (!session) {
    return res.status(404).json({ error: "Session not found" });
  }

  // Prevent blank messages from reaching the topic-matching logic.
  if (!message || !message.trim()) {
    return res.status(400).json({ error: "Message cannot be empty" });
  }

  // Normalize the text
  const cleanMessage = message.toLowerCase().trim();

  // Only topic IDs listed under the current topic are considered valid next stops.
  const currentTopic = data.topics[session.state.currentTopic];
  const optionIds = currentTopic?.options || [];

  // Find the first available option whose keyword appears in the user's message.
  const matchedTopicId = optionIds.find((optionId) => {
    const topic = data.topics[optionId];
    return topic?.keywords?.some((keyword) =>
      cleanMessage.includes(keyword.toLowerCase())
    );
  });

  // Move to the matched topic if the user selected one of the suggested paths.
  if (matchedTopicId) {
    session.state.currentTopic = matchedTopicId;
  }

  // Use the matched response, or the configured fallback when no topic is recognized.
  const responseObj = matchedTopicId
    ? data.topics[matchedTopicId]
    : data.fallback || {
      speakerLine: "Speak plainly, traveler.",
      context: "Try another topic.",
      rapportDelta: 0,
    };

  // Apply this response's rapport change, defaulting to no change if omitted.
  session.state.rapport += responseObj.rapportDelta || 0;

  // Send the historical figure's line and updated state back to the client.
  res.json({
    speakerLine: responseObj.speakerLine,
    context: responseObj.context,
    state: session.state,
  });
});

app.listen(3001, () => {
  console.log("Express server running on http://localhost:3001");
});
