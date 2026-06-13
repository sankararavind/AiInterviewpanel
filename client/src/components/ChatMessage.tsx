export function ChatMessage({
  role,
  content,
}: {
  role: "user" | "assistant";
  content: string;
}) {
  return (
    <div className={`chat-row ${role}`}>
      <div className="chat-avatar">{role === "assistant" ? "🧑‍💼" : "🙋"}</div>
      <div className="chat-bubble">
        <div className="chat-sender">{role === "assistant" ? "Maya (HR)" : "You"}</div>
        <div className="chat-text">{content || <span className="typing">…</span>}</div>
      </div>
    </div>
  );
}
