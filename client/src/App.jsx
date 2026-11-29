import { useEffect, useState } from "react";
import "./App.css";

function App() {
  const [sessionId, setSessionId] = useState("");
  const [figureName, setFigureName] = useState("King Arthur");
  const [messages, setMessages] = useState([]);
  const [contextNote, setContextNote] = useState("");
  const [state, setState] = useState({ rapport: 0 });
  const [inputText, setInputText] = useState("");
  const [error, setError] = useState("");

  async function startSession() {
    setError("");
    const response = await fetch("http://localhost:3001/api/session/start", {
      method: "POST",
    });
    const payload = await response.json();

    setSessionId(payload.sessionId);
    setFigureName(payload.figureName);
    setState(payload.state);
    setContextNote("Ask about the Round Table, Excalibur, Merlin, or the Saxons.");
    setMessages([{ sender: payload.figureName, text: payload.greeting }]);
  }

  useEffect(() => {
    startSession();
  }, []);

  async function handleSend(e) {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userMessage = inputText.trim();
    setInputText("");
    setError("");

    const response = await fetch("http://localhost:3001/api/conversation/step", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, message: userMessage }),
    });

    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error || "Something went wrong");
      return;
    }

    setState(payload.state);
    setContextNote(payload.context);
    setMessages((prev) => [
      ...prev,
      { sender: "You", text: userMessage },
      { sender: figureName, text: payload.speakerLine },
    ]);
  }

return (
    <main className="app-container">
      <header className="app-header">
        <div>
          <h1>👑 {figureName}</h1>
          <p className="subtitle">King of Camelot • Historical Dialogue</p>
        </div>
        <p className="rapport-badge">
          <strong>Rapport:</strong> {state.rapport}
        </p>
      </header>

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      <div className="chat-box">
        {messages.map((msg, index) => (
          <p
            key={index}
            className={msg.sender === figureName ? "msg msg-arthur" : "msg msg-user"}
          >
            <strong>{msg.sender}:</strong> {msg.text}
          </p>
        ))}
      </div>

      {contextNote && <p className="context-note">📜 {contextNote}</p>}

      <form onSubmit={handleSend} className="chat-form">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Speak to King Arthur..."
          className="chat-input"
        />
        <button type="submit" className="btn-send">
          Send
        </button>
      </form>

      <button onClick={startSession} className="btn-restart">
        Restart Conversation
      </button>
    </main>
  );
}

export default App;