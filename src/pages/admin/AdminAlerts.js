import { useEffect, useState } from "react";
import { getAILogs } from "../../api";

export default function AdminAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const load = () => {
      getAILogs().then(data => {
        // 🎯 CHỈ LẤY CẢNH BÁO (KHÔNG LẤY NORMAL)
        const mapped = data
          .filter(item => item.type !== "normal")
          .map((item, index) => ({
            id: index,
            time: item.time,
            user: item.user,
            type: getType(item),
            value: getValue(item),
            level: item.type,
            status: item.status || "Chua xu ly"
          }));

        setAlerts(prev => {
          // giữ trạng thái cũ nếu đã xử lý
          return mapped.map(newItem => {
            const old = prev.find(p => p.id === newItem.id);
            return old ? { ...newItem, status: old.status } : newItem;
          });
        });
      });
    };

    load();
    const interval = setInterval(load, 3000);
    return () => clearInterval(interval);
  }, []);

  // 🎯 XỬ LÝ ALERT
  const handleResolve = (id) => {
    setAlerts(prev =>
      prev.map(a =>
        a.id === id ? { ...a, status: "Da xu ly" } : a
      )
    );
  };

  // 🎯 FILTER
  const filteredAlerts = alerts.filter(a => {
    if (filter === "all") return true;
    if (filter === "danger") return a.level === "danger";
    if (filter === "warning") return a.level === "warning";
    if (filter === "pending") return a.status === "Chua xu ly";
    return true;
  });

  return (
    <div>
      <h2>🚨 Quan ly canh bao</h2>

      {/* FILTER */}
      <div style={styles.filter}>
        <button onClick={() => setFilter("all")}>Tat ca</button>
        <button onClick={() => setFilter("danger")}>Nguy hiem</button>
        <button onClick={() => setFilter("warning")}>Canh bao</button>
        <button onClick={() => setFilter("pending")}>Chua xu ly</button>
      </div>

      {/* TABLE */}
      <div style={styles.tableBox}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th>Thoi gian</th>
              <th>User</th>
              <th>Loai</th>
              <th>Gia tri</th>
              <th>Muc do</th>
              <th>Trang thai</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {filteredAlerts.map(a => (
              <tr key={a.id}>
                <td>{a.time}</td>
                <td>{a.user}</td>
                <td>{a.type}</td>
                <td>{a.value}</td>

                {/* MỨC ĐỘ */}
                <td style={{
                  color: a.level === "danger" ? "#ef4444" : "#f59e0b",
                  fontWeight: "bold"
                }}>
                  {a.level === "danger" ? "Nguy hiem" : "Canh bao"}
                </td>

                {/* TRẠNG THÁI */}
                <td>
                  <span style={{
                    padding: "5px 10px",
                    borderRadius: "6px",
                    background:
                      a.status === "Da xu ly" ? "#22c55e" : "#e2e8f0",
                    color:
                      a.status === "Da xu ly" ? "white" : "black"
                  }}>
                    {a.status}
                  </span>
                </td>

                {/* ACTION */}
                <td>
                  {a.status === "Chua xu ly" && (
                    <button
                      onClick={() => handleResolve(a.id)}
                      style={styles.btn}
                    >
                      Xu ly
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/////////////////////////
// 🎯 HELPER FUNCTIONS
/////////////////////////

function getType(item) {
  if (item.alert.includes("Nhiet")) return "Nhiet do";
  if (item.alert.includes("pH")) return "pH";
  if (item.alert.includes("man")) return "Do man";
  return "Khac";
}

function getValue(item) {
  return (
    item.temperature ||
    item.ph ||
    item.salinity ||
    "--"
  );
}

/////////////////////////

const styles = {
  filter: {
    marginTop: "15px",
    display: "flex",
    gap: "10px"
  },

  tableBox: {
    marginTop: "20px",
    background: "white",
    padding: "15px",
    borderRadius: "10px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.1)"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse"
  },

  btn: {
    padding: "5px 10px",
    background: "#3b82f6",
    color: "white",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer"
  }
};