import { useEffect, useState } from "react";
import { getAILogs } from "../../api";

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    users: 0,
    devices: 0,
    online: 0,
    alerts: 0,
    pending: 0
  });

  const [latestAlerts, setLatestAlerts] = useState([]);

  useEffect(() => {
    const load = () => {
      getAILogs().then(data => {
        // 🔥 THỐNG KÊ
        const alerts = data.filter(
          item => item.type === "danger" || item.type === "warning"
        );

        setStats({
          users: 3,          // giả lập
          devices: 5,        // giả lập
          online: 4,         // giả lập
          alerts: alerts.length,
          pending: alerts.filter(a => a.type === "danger").length
        });

        // 🔥 3 cảnh báo mới nhất
        setLatestAlerts(alerts.slice(0, 3));
      });
    };

    load();
    const interval = setInterval(load, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div>
      <h2>Admin Dashboard</h2>

      {/* CARD */}
      <div style={styles.grid}>
        <Card title="Tong user" value={stats.users} />
        <Card title="Tong thiet bi" value={stats.devices} />
        <Card title="Dang online" value={stats.online} />
        <Card title="Canh bao hom nay" value={stats.alerts} />
        <Card title="Chua xu ly" value={stats.pending} />
      </div>

      {/* ALERT MỚI */}
      <div style={styles.box}>
        <h3>Canh bao moi nhat</h3>

        {latestAlerts.map((a, i) => (
          <div key={i} style={styles.alertItem}>
            <p>
              <b>{a.user}</b> - {a.alert}
            </p>
            <small>{a.time}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function Card({ title, value }) {
  return (
    <div style={styles.card}>
      <h4>{title}</h4>
      <p style={styles.value}>{value}</p>
    </div>
  );
}

const styles = {
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(5, 1fr)",
    gap: "15px",
    marginTop: "20px"
  },

  card: {
    background: "white",
    padding: "15px",
    borderRadius: "10px",
    textAlign: "center",
    boxShadow: "0 3px 10px rgba(0,0,0,0.1)"
  },

  value: {
    fontSize: "24px",
    fontWeight: "bold"
  },

  box: {
    marginTop: "20px",
    background: "white",
    padding: "20px",
    borderRadius: "10px",
    boxShadow: "0 3px 10px rgba(0,0,0,0.1)"
  },

  alertItem: {
    padding: "10px",
    borderBottom: "1px solid #eee"
  }
};