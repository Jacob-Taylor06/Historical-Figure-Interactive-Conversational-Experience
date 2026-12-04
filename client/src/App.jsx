import { useEffect, useState, useRef } from "react";
import "./App.css";

function App() {
  const [sessionId, setSessionId] = useState("");
  const [figureName, setFigureName] = useState("King Arthur");
  const [messages, setMessages] = useState([]);
  const [contextNote, setContextNote] = useState("");
  const [state, setState] = useState({ rapport: 0 });
  const [inputText, setInputText] = useState("");
  const [error, setError] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "light");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  async function startSession() {
    setError("");
    const response = await fetch("http://localhost:3001/api/session/start", {
      method: "POST",
    });
    const payload = await response.json();

    setSessionId(payload.sessionId);
    setFigureName(payload.figureName);
    setState(payload.state);
    setContextNote("");
    setMessages([{ sender: payload.figureName, text: payload.greeting }]);
  }

  useEffect(() => {
    startSession();
  }, []);

  useEffect(() => {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }, [messages, isTyping]);

  async function handleSend(e) {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userMessage = inputText.trim();
    setInputText("");
    setError("");
    setMessages((prev) => [...prev, { sender: "You", text: userMessage }]);
    setIsTyping(true);

    const response = await fetch("http://localhost:3001/api/conversation/step", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, message: userMessage }),
    });

    const payload = await response.json();
    if (!response.ok) {
      setIsTyping(false);
      setError(payload.error || "Something went wrong");
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsTyping(false);
    setState(payload.state);
    setContextNote(payload.context);
    setMessages((prev) => [
      ...prev,
      { sender: figureName, text: payload.speakerLine },
    ]);
  }

return (
    <main className="app-container">
      <header className="app-header">
        <div>
          <h1>👑 {figureName} 👑</h1>
          <p className="subtitle">King of Camelot • Interactive Conversation</p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.5rem" }}>
          <p className="rapport-badge">
            <strong>Rapport:</strong> {state.rapport}
          </p>
          <select
            className="theme-select"
            aria-label="Display theme"
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
          >
            <option value="light">Parchment</option>
            <option value="dark">Dark Mode</option>
            <option value="colorblind">Colourblind</option>
          </select>
        </div>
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
        {isTyping && (
          <p className="msg msg-arthur">
            <strong>{figureName}:</strong> <em>Typing...</em>
          </p>
        )}
        <div ref={chatEndRef} />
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