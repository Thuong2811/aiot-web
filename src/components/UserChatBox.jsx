import { useState } from "react";
import { sendChatMessage } from "../api";

export default function UserChatBox() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [messages, setMessages] = useState([
    {
      role: "bot",
      text:
        "Xin chào! Tôi là chatbot hỗ trợ hệ thống AIoT. Bạn có thể hỏi về pH, oxy hòa tan, nhiệt độ, độ mặn hoặc trạng thái ao hiện tại.",
    },
  ]);

  const quickQuestions = [
    "Ao hiện tại thế nào?",
    "Cảm biến mới nhất là bao nhiêu?",
    "Có cảnh báo nào chưa xử lý không?",
    "Máy bơm đang bật hay tắt?",
    "pH thấp thì xử lý như thế nào?",
  ];
const extractText = (value) => {
  if (value === null || value === undefined) return "";

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => extractText(item))
      .filter(Boolean)
      .join("\n");
  }

  if (typeof value === "object") {
    const keys = [
      "content",
      "text",
      "message",
      "botMessage",
      "reply",
      "answer",
      "response",
      "result",
      "data",
    ];

    for (const key of keys) {
      const text = extractText(value[key]);

      if (text && text !== "[object Object]") {
        return text;
      }
    }

    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return "Bot trả về dữ liệu nhưng không đọc được nội dung.";
    }
  }

  return String(value);
};

const getBotText = (data) => {
  const text = extractText(data);

  return (
    text ||
    "Bot đã nhận được câu hỏi nhưng chưa có phản hồi."
  );
};

const safeText = (value) => {
  return extractText(value);
};

  const handleSend = async (textFromButton) => {
    const finalMessage = textFromButton || message.trim();

    if (!finalMessage || loading) return;

    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        text: finalMessage,
      },
    ]);

    setMessage("");
    setLoading(true);

    try {
      const data = await sendChatMessage(finalMessage, "device_01");

      console.log("DATA CHATBOX NHẬN ĐƯỢC:", data);

      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text: getBotText(data),
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text:
            error.message ||
            "Không thể kết nối chatbot. Vui lòng kiểm tra backend hoặc token đăng nhập.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {!open && (
        <button style={styles.floatButton} onClick={() => setOpen(true)}>
          💬
        </button>
      )}

      {open && (
        <div style={styles.chatBox}>
          <div style={styles.header}>
            <div>
              <strong>Chatbot hỗ trợ</strong>
              <div style={styles.headerSub}>
                Hỏi dữ liệu ao và kiến thức xử lý
              </div>
            </div>

            <button style={styles.closeBtn} onClick={() => setOpen(false)}>
              ✕
            </button>
          </div>

          <div style={styles.quickBox}>
            {quickQuestions.map((q) => (
              <button
                key={q}
                style={styles.quickBtn}
                onClick={() => handleSend(q)}
                disabled={loading}
              >
                {q}
              </button>
            ))}
          </div>

          <div style={styles.body}>
            {messages.map((item, index) => (
              <div
                key={index}
                style={{
                  ...styles.messageRow,
                  justifyContent:
                    item.role === "user" ? "flex-end" : "flex-start",
                }}
              >
                <div
                  style={{
                    ...styles.messageBubble,
                    background: item.role === "user" ? "#2563eb" : "#f1f5f9",
                    color: item.role === "user" ? "white" : "#0f172a",
                    borderBottomRightRadius:
                      item.role === "user" ? "4px" : "14px",
                    borderBottomLeftRadius:
                      item.role === "bot" ? "4px" : "14px",
                  }}
                >
                  {safeText(item.text)}
                </div>
              </div>
            ))}

            {loading && (
              <div style={styles.messageRow}>
                <div style={styles.loadingBubble}>Bot đang trả lời...</div>
              </div>
            )}
          </div>

          <div style={styles.inputBox}>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Nhập câu hỏi..."
              style={styles.input}
              rows={2}
            />

            <button
              style={{
                ...styles.sendBtn,
                opacity: loading || !message.trim() ? 0.6 : 1,
              }}
              onClick={() => handleSend()}
              disabled={loading || !message.trim()}
            >
              Gửi
            </button>
          </div>
        </div>
      )}
    </>
  );
}

const styles = {
  floatButton: {
    position: "fixed",
    right: "24px",
    bottom: "24px",
    width: "58px",
    height: "58px",
    borderRadius: "50%",
    border: "none",
    background: "#2563eb",
    color: "white",
    fontSize: "26px",
    cursor: "pointer",
    boxShadow: "0 10px 25px rgba(37,99,235,0.35)",
    zIndex: 9999,
  },

  chatBox: {
    position: "fixed",
    right: "24px",
    bottom: "24px",
    width: "360px",
    height: "560px",
    background: "white",
    borderRadius: "18px",
    boxShadow: "0 20px 50px rgba(15,23,42,0.25)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    zIndex: 9999,
    border: "1px solid #e2e8f0",
  },

  header: {
    padding: "16px",
    background: "#2563eb",
    color: "white",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },

  headerSub: {
    fontSize: "12px",
    opacity: 0.85,
    marginTop: "3px",
  },

  closeBtn: {
    border: "none",
    background: "rgba(255,255,255,0.18)",
    color: "white",
    borderRadius: "8px",
    width: "30px",
    height: "30px",
    cursor: "pointer",
    fontWeight: "bold",
  },

  quickBox: {
    padding: "10px",
    display: "flex",
    gap: "6px",
    overflowX: "auto",
    borderBottom: "1px solid #e2e8f0",
    background: "#f8fafc",
  },

  quickBtn: {
    border: "1px solid #cbd5e1",
    background: "white",
    color: "#334155",
    padding: "7px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    whiteSpace: "nowrap",
    cursor: "pointer",
  },

  body: {
    flex: 1,
    padding: "14px",
    overflowY: "auto",
    background: "#ffffff",
  },

  messageRow: {
    display: "flex",
    marginBottom: "10px",
  },

  messageBubble: {
    maxWidth: "82%",
    padding: "10px 12px",
    borderRadius: "14px",
    fontSize: "14px",
    lineHeight: "1.45",
    whiteSpace: "pre-wrap",
  },

  loadingBubble: {
    maxWidth: "82%",
    padding: "10px 12px",
    borderRadius: "14px",
    background: "#f1f5f9",
    color: "#64748b",
    fontSize: "14px",
    fontStyle: "italic",
  },

  inputBox: {
    padding: "12px",
    display: "flex",
    gap: "8px",
    borderTop: "1px solid #e2e8f0",
    background: "#f8fafc",
  },

  input: {
    flex: 1,
    resize: "none",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    padding: "10px",
    fontSize: "14px",
    outline: "none",
    fontFamily: "inherit",
  },

  sendBtn: {
    border: "none",
    background: "#2563eb",
    color: "white",
    padding: "0 16px",
    borderRadius: "10px",
    fontWeight: "700",
    cursor: "pointer",
  },
};