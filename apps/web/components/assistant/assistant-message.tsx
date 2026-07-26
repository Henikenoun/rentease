import { Bot, UserRound } from "lucide-react";
import type { ReactNode } from "react";

export interface UiAssistantMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  createdAt: string;
  pending?: boolean;
  extra?: ReactNode;
}

export function AssistantMessage({ message }: { message: UiAssistantMessage }) {
  const isUser = message.role === "USER";
  return (
    <article className={isUser ? "assistant-message assistant-message--user" : "assistant-message"}>
      <span className="assistant-message__avatar">
        {isUser ? <UserRound size={17} /> : <Bot size={17} />}
      </span>
      <div>
        <span className="assistant-message__author">
          <strong>{isUser ? "Vous" : "Assistant RentEase"}</strong>
          <time dateTime={message.createdAt}>
            {new Intl.DateTimeFormat("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
            }).format(new Date(message.createdAt))}
          </time>
        </span>
        <div className={message.pending ? "assistant-message__bubble is-typing" : "assistant-message__bubble"}>
          {message.pending ? (
            <span className="typing-dots" aria-label="L’assistant prépare sa réponse">
              <i />
              <i />
              <i />
            </span>
          ) : (
            <p>{message.content}</p>
          )}
          {message.extra}
        </div>
      </div>
    </article>
  );
}
