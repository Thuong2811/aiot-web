import { useEffect, useState } from "react";
import { getAILogs } from "../../api";

export default function AdminAI() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
  const load = async () => {
    const data = await getAILogs(); // API trả về mảng
    setLogs(data);                  // set trực tiếp
  };

  load();
  const interval = setInterval(load, 3000);

  return () => clearInterval(interval);
}, []);

  return (
    <div>
      <h2 style={{ marginBottom: "20px" }}>🤖 AI Monitor</h2>

      <div style={styles.container}>
        {logs.map((log, index) => (
          <div key={index} style={styles.card}>
            
            {/* HEADER */}
            <div style={styles.header}>
              <span style={styles.time}>[{log.time}]</span>
              <span style={styles.user}>{log.user}</span>
            </div>

            {/* DEVICE */}
            <div style={styles.device}>
              📡 {log.device}
            </div>

            {/* ACTION */}
            <div style={{
              ...styles.action,
              color: getColor(log.type)
            }}>
              {log.alert} → {log.action}
            </div>

            {/* STATUS */}
            <div style={styles.footer}>
              <span style={{
                ...styles.badge,
                background: getColor(log.type)
              }}>
                {getLabel(log.type)}
              </span>

              <span style={styles.result}>
                {log.type === "danger"
                  ? "Da tu dong xu ly"
                  : log.type === "warning"
                  ? "Cho admin xu ly"
                  : "On dinh"}
              </span>
            </div>

          </div>
        ))}
      </div>
    </div>
  );
}

/* ===== HELPER ===== */
function getColor(type) {
  if (type === "danger") return "#ef4444";
  if (type === "warning") return "#f59e0b";
  return "#22c55e";
}

function getLabel(type) {
  if (type === "danger") return "Nguy hiem";
  if (type === "warning") return "Canh bao";
  return "On dinh";
}

/* ===== STYLE ===== */
const styles = {
  container: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: "20px"
  },

  card: {
    background: "white",
    padding: "15px",
    borderRadius: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)",
    transition: "0.3s"
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: "8px",
    fontSize: "13px",
    opacity: 0.7
  },

  time: {
    color: "#3b82f6",
    fontWeight: "bold"
  },

  user: {
    fontWeight: "bold"
  },

  device: {
    fontSize: "13px",
    marginBottom: "8px",
    opacity: 0.7
  },

  action: {
    fontSize: "15px",
    fontWeight: "bold",
    marginBottom: "10px"
  },

  footer: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center"
  },

  badge: {
    padding: "4px 10px",
    borderRadius: "6px",
    color: "white",
    fontSize: "12px"
  },

  result: {
    fontSize: "12px",
    opacity: 0.7
  }
};