import { useEffect, useState } from "react";
import { getAILogs } from "../../api";

export default function AdminAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const load = () => {
      getAILogs().then((data) => {
        const mapped = data
          .filter((item) => item.type !== "normal")
          .map((item, index) => ({
            id: `${item.time}-${index}`,
            time: item.time,
            pond: item.pond || "Ao 1",
            user: item.user || "Hệ thống",
            type: getType(item),
            value: getValue(item),
            unit: getUnit(item),
            level: item.type,
            message: item.alert || "Phát hiện bất thường môi trường",
            suggestion: item.action || "Kiểm tra lại chỉ số môi trường và thiết bị xử lý",
            status: item.status || "pending"
          }));

        setAlerts((prev) => {
          return mapped.map((newItem) => {
            const old = prev.find((p) => p.id === newItem.id);
            return old ? { ...newItem, status: old.status } : newItem;
          });
        });
      });
    };

    load();
    const interval = setInterval(load, 3000);

    return () => clearInterval(interval);
  }, []);

  const handleResolve = (id) => {
    setAlerts((prev) =>
      prev.map((alert) =>
        alert.id === id
          ? {
              ...alert,
              status: "resolved"
            }
          : alert
      )
    );
  };

  const totalAlerts = alerts.length;
  const dangerAlerts = alerts.filter((a) => a.level === "danger").length;
  const warningAlerts = alerts.filter((a) => a.level === "warning").length;
  const pendingAlerts = alerts.filter((a) => a.status === "pending").length;

  const filteredAlerts = alerts.filter((alert) => {
    if (filter === "all") return true;
    if (filter === "danger") return alert.level === "danger";
    if (filter === "warning") return alert.level === "warning";
    if (filter === "pending") return alert.status === "pending";
    if (filter === "resolved") return alert.status === "resolved";

    return true;
  });

  return (
    <div>
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>🚨 Quản lý cảnh báo</h2>
          <p style={styles.subtitle}>
            Theo dõi các bất thường môi trường ao nuôi và trạng thái xử lý
          </p>
        </div>

        <button style={styles.refreshButton} onClick={() => window.location.reload()}>
          Làm mới
        </button>
      </div>

      <div style={styles.statsGrid}>
        <StatCard
          title="Tổng cảnh báo"
          value={totalAlerts}
          color="#2563eb"
          bg="#dbeafe"
          icon="📋"
        />

        <StatCard
          title="Nguy hiểm"
          value={dangerAlerts}
          color="#dc2626"
          bg="#fee2e2"
          icon="🔥"
        />

        <StatCard
          title="Cảnh báo"
          value={warningAlerts}
          color="#d97706"
          bg="#fef3c7"
          icon="⚠️"
        />

        <StatCard
          title="Chưa xử lý"
          value={pendingAlerts}
          color="#7c3aed"
          bg="#ede9fe"
          icon="⏳"
        />
      </div>

      <div style={styles.filterBox}>
        <button
          style={filter === "all" ? styles.activeFilter : styles.filterButton}
          onClick={() => setFilter("all")}
        >
          Tất cả
        </button>

        <button
          style={filter === "danger" ? styles.activeFilter : styles.filterButton}
          onClick={() => setFilter("danger")}
        >
          Nguy hiểm
        </button>

        <button
          style={filter === "warning" ? styles.activeFilter : styles.filterButton}
          onClick={() => setFilter("warning")}
        >
          Cảnh báo
        </button>

        <button
          style={filter === "pending" ? styles.activeFilter : styles.filterButton}
          onClick={() => setFilter("pending")}
        >
          Chưa xử lý
        </button>

        <button
          style={filter === "resolved" ? styles.activeFilter : styles.filterButton}
          onClick={() => setFilter("resolved")}
        >
          Đã xử lý
        </button>
      </div>

      <div style={styles.tableBox}>
        <div style={styles.tableHeader}>
          <div>
            <h3 style={styles.tableTitle}>Danh sách cảnh báo</h3>
            <p style={styles.tableDesc}>
              Cảnh báo được cập nhật tự động từ dữ liệu AIoT
            </p>
          </div>
        </div>

        {filteredAlerts.length === 0 ? (
          <div style={styles.emptyBox}>
            <div style={styles.emptyIcon}>✅</div>
            <h3>Không có cảnh báo phù hợp</h3>
            <p>Hiện tại chưa có cảnh báo nào theo bộ lọc đã chọn.</p>
          </div>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Thời gian</th>
                  <th style={styles.th}>Ao</th>
                  <th style={styles.th}>Loại cảnh báo</th>
                  <th style={styles.th}>Giá trị</th>
                  <th style={styles.th}>Mức độ</th>
                  <th style={styles.th}>Nội dung</th>
                  <th style={styles.th}>Trạng thái</th>
                  <th style={styles.th}>Thao tác</th>
                </tr>
              </thead>

              <tbody>
                {filteredAlerts.map((alert) => (
                  <tr key={alert.id} style={styles.row}>
                    <td style={styles.td}>{alert.time}</td>

                    <td style={styles.td}>
                      <strong>{alert.pond}</strong>
                    </td>

                    <td style={styles.td}>
                      <span style={styles.typeBadge}>{alert.type}</span>
                    </td>

                    <td style={styles.td}>
                      <strong>{alert.value}</strong>{" "}
                      <span style={styles.unit}>{alert.unit}</span>
                    </td>

                    <td style={styles.td}>
                      <span style={getLevelStyle(alert.level)}>
                        {getLevelText(alert.level)}
                      </span>
                    </td>

                    <td style={styles.td}>
                      <div style={styles.messageBox}>
                        <strong>{alert.message}</strong>
                        <p>{alert.suggestion}</p>
                      </div>
                    </td>

                    <td style={styles.td}>
                      <span style={getStatusStyle(alert.status)}>
                        {getStatusText(alert.status)}
                      </span>
                    </td>

                    <td style={styles.td}>
                      {alert.status === "pending" ? (
                        <button
                          style={styles.resolveButton}
                          onClick={() => handleResolve(alert.id)}
                        >
                          Đánh dấu đã xử lý
                        </button>
                      ) : (
                        <span style={styles.doneText}>Hoàn tất</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value, color, bg, icon }) {
  return (
    <div style={styles.statCard}>
      <div style={{ ...styles.statIcon, background: bg, color }}>
        {icon}
      </div>

      <div>
        <p style={styles.statTitle}>{title}</p>
        <h3 style={{ ...styles.statValue, color }}>{value}</h3>
      </div>
    </div>
  );
}

function getType(item) {
  const text = String(item.alert || "").toLowerCase();

  if (text.includes("nhiệt") || text.includes("nhiet")) return "Nhiệt độ";
  if (text.includes("ph")) return "pH";
  if (text.includes("mặn") || text.includes("man")) return "Độ mặn";
  if (text.includes("oxy") || text.includes("oxygen")) return "Oxy hòa tan";
  if (text.includes("nước") || text.includes("nuoc")) return "Mực nước";

  return "Môi trường";
}

function getValue(item) {
  const type = getType(item);

  if (type === "Nhiệt độ") return item.temperature ?? "--";
  if (type === "pH") return item.ph ?? "--";
  if (type === "Độ mặn") return item.salinity ?? "--";
  if (type === "Oxy hòa tan") {
    return item.dissolvedOxygen ?? item.oxygen ?? "--";
  }

  return item.temperature || item.ph || item.salinity || item.oxygen || "--";
}

function getUnit(item) {
  const type = getType(item);

  if (type === "Nhiệt độ") return "°C";
  if (type === "Độ mặn") return "‰";
  if (type === "Oxy hòa tan") return "mg/L";
  if (type === "pH") return "";

  return "";
}

function getLevelText(level) {
  if (level === "danger") return "Nguy hiểm";
  if (level === "warning") return "Cảnh báo";

  return "Thông báo";
}

function getLevelStyle(level) {
  if (level === "danger") {
    return {
      ...styles.levelBadge,
      background: "#fee2e2",
      color: "#dc2626"
    };
  }

  if (level === "warning") {
    return {
      ...styles.levelBadge,
      background: "#fef3c7",
      color: "#d97706"
    };
  }

  return {
    ...styles.levelBadge,
    background: "#e2e8f0",
    color: "#475569"
  };
}

function getStatusText(status) {
  if (status === "resolved") return "Đã xử lý";
  return "Chưa xử lý";
}

function getStatusStyle(status) {
  if (status === "resolved") {
    return {
      ...styles.statusBadge,
      background: "#dcfce7",
      color: "#15803d"
    };
  }

  return {
    ...styles.statusBadge,
    background: "#f1f5f9",
    color: "#475569"
  };
}

const styles = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "24px",
    gap: "16px",
    flexWrap: "wrap"
  },

  title: {
    margin: 0,
    color: "#0f172a"
  },

  subtitle: {
    marginTop: "6px",
    color: "#64748b"
  },

  refreshButton: {
    padding: "11px 18px",
    border: "none",
    borderRadius: "10px",
    background: "#0f172a",
    color: "white",
    fontWeight: "700",
    cursor: "pointer"
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(160px, 1fr))",
    gap: "16px",
    marginBottom: "22px"
  },

  statCard: {
    background: "white",
    padding: "20px",
    borderRadius: "16px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
    display: "flex",
    alignItems: "center",
    gap: "14px"
  },

  statIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "24px"
  },

  statTitle: {
    margin: 0,
    color: "#64748b",
    fontSize: "14px"
  },

  statValue: {
    margin: "4px 0 0",
    fontSize: "28px"
  },

  filterBox: {
    background: "white",
    padding: "14px",
    borderRadius: "14px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.06)",
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginBottom: "22px"
  },

  filterButton: {
    padding: "10px 15px",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    background: "white",
    color: "#334155",
    fontWeight: "700",
    cursor: "pointer"
  },

  activeFilter: {
    padding: "10px 15px",
    border: "1px solid #2563eb",
    borderRadius: "10px",
    background: "#2563eb",
    color: "white",
    fontWeight: "700",
    cursor: "pointer"
  },

  tableBox: {
    background: "white",
    padding: "22px",
    borderRadius: "18px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.08)"
  },

  tableHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "18px"
  },

  tableTitle: {
    margin: 0,
    color: "#0f172a"
  },

  tableDesc: {
    marginTop: "6px",
    color: "#64748b"
  },

  tableWrap: {
    overflowX: "auto"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse"
  },

  th: {
    textAlign: "left",
    padding: "14px",
    background: "#f8fafc",
    color: "#334155",
    fontSize: "14px",
    borderBottom: "1px solid #e2e8f0",
    whiteSpace: "nowrap"
  },

  td: {
    padding: "14px",
    borderBottom: "1px solid #e2e8f0",
    color: "#334155",
    verticalAlign: "middle"
  },

  row: {
    transition: "0.2s"
  },

  typeBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    background: "#e0f2fe",
    color: "#0369a1",
    fontWeight: "700",
    fontSize: "13px",
    whiteSpace: "nowrap"
  },

  unit: {
    color: "#64748b",
    fontSize: "13px"
  },

  levelBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    fontWeight: "700",
    fontSize: "13px",
    whiteSpace: "nowrap"
  },

  statusBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    fontWeight: "700",
    fontSize: "13px",
    whiteSpace: "nowrap"
  },

  messageBox: {
    maxWidth: "320px"
  },

  messageBox: {
    maxWidth: "320px"
  },

  doneText: {
    color: "#15803d",
    fontWeight: "700"
  },

  resolveButton: {
    padding: "9px 13px",
    border: "none",
    borderRadius: "10px",
    background: "#2563eb",
    color: "white",
    fontWeight: "700",
    cursor: "pointer",
    whiteSpace: "nowrap"
  },

  emptyBox: {
    padding: "50px 20px",
    textAlign: "center",
    color: "#64748b"
  },

  emptyIcon: {
    fontSize: "42px",
    marginBottom: "10px"
  }
};