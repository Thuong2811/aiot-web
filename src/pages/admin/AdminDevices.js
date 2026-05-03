import { useEffect, useState } from "react";
import { getDevices, restartDevice } from "../../api";

export default function AdminDevices() {
  const [devices, setDevices] = useState([]);

  useEffect(() => {
    const load = () => {
      getDevices().then(data => setDevices(data));
    };

    load();
    const interval = setInterval(load, 4000);

    return () => clearInterval(interval);
  }, []);

  // 🎯 STATS
  const total = devices.length;
  const online = devices.filter(d => d.status === "online").length;
  const offline = total - online;

  // 🎯 RESTART
  const handleRestart = async (id) => {
    await restartDevice(id);

    // reload lại
    const data = await getDevices();
    setDevices(data);
  };

  return (
    <div>
      <h2 style={{ marginBottom: "20px" }}>📡 Quan ly thiet bi</h2>

      {/* ===== STATS ===== */}
      <div style={styles.statsGrid}>
        <StatCard title="Tong thiet bi" value={total} />
        <StatCard title="Dang online" value={online} color="#22c55e" />
        <StatCard title="Dang offline" value={offline} color="#ef4444" />
      </div>

      {/* ===== TABLE ===== */}
      <div style={styles.tableBox}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th>Thiet bi</th>
              <th>User</th>
              <th>Trang thai</th>
              <th>Hanh dong</th>
            </tr>
          </thead>

          <tbody>
            {devices.map(d => (
              <tr key={d.id} style={styles.row}>
                <td>
                  <b>{d.name}</b>
                  <div style={styles.subText}>ESP32 device</div>
                </td>

                <td>{d.user}</td>

                <td>
                  <span style={styles.status}>
                    <span
                      style={{
                        ...styles.dot,
                        background:
                          d.status === "online" ? "#22c55e" : "#ef4444"
                      }}
                    />
                    {d.status === "online" ? "Online" : "Offline"}
                  </span>
                </td>

                <td>
                  <button
                    style={styles.btn}
                    onClick={() => handleRestart(d.id)}
                  >
                    Restart
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ===== COMPONENT NHỎ ===== */
function StatCard({ title, value, color = "#3b82f6" }) {
  return (
    <div style={{ ...styles.statCard, borderTop: `4px solid ${color}` }}>
      <p style={styles.statTitle}>{title}</p>
      <h2>{value}</h2>
    </div>
  );
}

/* ===== STYLE ===== */
const styles = {
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "20px",
    marginBottom: "20px"
  },

  statCard: {
    background: "white",
    padding: "20px",
    borderRadius: "10px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)"
  },

  statTitle: {
    fontSize: "14px",
    opacity: 0.6
  },

  tableBox: {
    background: "white",
    borderRadius: "10px",
    padding: "15px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse"
  },

  row: {
    borderTop: "1px solid #eee"
  },

  subText: {
    fontSize: "12px",
    opacity: 0.5
  },

  status: {
    display: "flex",
    alignItems: "center",
    gap: "8px"
  },

  dot: {
    width: "10px",
    height: "10px",
    borderRadius: "50%"
  },

  btn: {
    padding: "6px 12px",
    background: "#3b82f6",
    color: "white",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer"
  }
};