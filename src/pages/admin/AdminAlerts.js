import { useCallback, useEffect, useMemo, useState } from "react";
import { DEVICE_ID, getAILogs, getDevices } from "../../api";

export default function AdminAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState("all");
  const [selectedDate, setSelectedDate] = useState(
  new Date().toLocaleDateString("en-CA")

);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadAlerts = useCallback(async ({ showLoading = false } = {}) => {
    try {
      showLoading ? setLoading(true) : setRefreshing(true);
      setError("");

      const [logList, deviceList] = await Promise.all([
        getAILogs(DEVICE_ID, 1000).catch(() => []),
        getDevices().catch(() => []),
      ]);

      const safeLogs = Array.isArray(logList) ? logList : [];
      const safeDevices = Array.isArray(deviceList) ? deviceList : [];

      const mapped = safeLogs
  .flatMap((item, index) => mapLogToAlerts(item, safeDevices, index))
  .filter(Boolean);

      setAlerts(mapped.sort((a, b) => b.rawTime - a.rawTime));
    } catch (err) {
      console.error("Lỗi tải lịch sử cảnh báo:", err);
      setError(err.message || "Không tải được lịch sử cảnh báo.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts({ showLoading: true });

    const interval = setInterval(() => {
      loadAlerts({ showLoading: false });
    }, 5000);

    return () => clearInterval(interval);
  }, [loadAlerts]);

const dateAlerts = useMemo(() => {
  return alerts.filter((alert) => alert.dateKey === selectedDate);
}, [alerts, selectedDate]);

const stats = useMemo(() => {
  return {
    total: dateAlerts.length,
    danger: dateAlerts.filter((a) => a.level === "danger").length,
    warning: dateAlerts.filter((a) => a.level === "warning").length,
    anomaly: dateAlerts.filter((a) => a.level === "anomaly").length,
  };
}, [dateAlerts]);

const filteredAlerts = useMemo(() => {
  return dateAlerts.filter((alert) => {
    if (filter === "all") return true;
    return alert.level === filter;
  });
}, [dateAlerts, filter]);

  return (
    <div>
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>🚨 Lịch sử cảnh báo môi trường</h2>
          <p style={styles.subtitle}>
            Hiển thị các lần đo có trạng thái WARNING, DANGER hoặc ANOMALY từ dữ liệu AIoT.
          </p>
        </div>

        <button
          type="button"
          style={{
            ...styles.refreshButton,
            opacity: refreshing ? 0.7 : 1,
            cursor: refreshing ? "not-allowed" : "pointer",
          }}
          disabled={refreshing}
          onClick={() => loadAlerts({ showLoading: false })}
        >
          {refreshing ? "Đang tải..." : "Làm mới"}
        </button>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}
<div style={styles.dateBox}>
  <div>
    <p style={styles.dateLabel}>Chọn ngày xem lịch sử</p>
    <h3 style={styles.dateTitle}>Lịch sử cảnh báo theo ngày</h3>
  </div>

  <input
    type="date"
    style={styles.dateInput}
    value={selectedDate}
    onChange={(e) => setSelectedDate(e.target.value)}
  />
</div>
      <div style={styles.statsGrid}>
        <StatCard title="Tổng cảnh báo" value={stats.total} color="#2563eb" bg="#dbeafe" icon="📋" />
        <StatCard title="Nguy hiểm" value={stats.danger} color="#dc2626" bg="#fee2e2" icon="🔥" />
        <StatCard title="Cảnh báo" value={stats.warning} color="#d97706" bg="#fef3c7" icon="⚠️" />
        <StatCard title="Bất thường" value={stats.anomaly} color="#7c3aed" bg="#ede9fe" icon="🤖" />
      </div>

      <div style={styles.filterBox}>
        <FilterButton label="Tất cả" value="all" filter={filter} setFilter={setFilter} />
        <FilterButton label="Nguy hiểm" value="danger" filter={filter} setFilter={setFilter} />
        <FilterButton label="Cảnh báo" value="warning" filter={filter} setFilter={setFilter} />
        <FilterButton label="Bất thường" value="anomaly" filter={filter} setFilter={setFilter} />
      </div>

      <div style={styles.tableBox}>
        <div style={styles.tableHeader}>
          <div>
            <h3 style={styles.tableTitle}>Danh sách cảnh báo theo dữ liệu đo</h3>
            <p style={styles.tableDesc}>
              Hiển thị cảnh báo của ngày đang chọn. Có thể chọn ngày cũ để xem lại lịch sử.
            </p>
          </div>
        </div>

        {loading ? (
          <EmptyState icon="⏳" title="Đang tải cảnh báo..." />
        ) : filteredAlerts.length === 0 ? (
          <EmptyState icon="✅" title="Không có cảnh báo phù hợp" desc="Hiện chưa có bản ghi bất thường theo bộ lọc đã chọn." />
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Thời gian</th>
                  <th style={styles.th}>Ao</th>
                  <th style={styles.th}>Thiết bị</th>
                  <th style={styles.th}>Chỉ số</th>
                  <th style={styles.th}>Giá trị</th>
                  <th style={styles.th}>Mức độ</th>
                  <th style={styles.th}>Đánh giá</th>
                  <th style={styles.th}>Khuyến nghị</th>
                </tr>
              </thead>

              <tbody>
                {filteredAlerts.map((alert) => (
                  <tr key={alert.id} style={styles.row}>
                    <td style={styles.td}>{alert.time}</td>

                    <td style={styles.td}>
                      <strong>{alert.pond}</strong>
                    </td>

                    <td style={styles.td}>{alert.deviceId || "--"}</td>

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
                      <div style={styles.messageBox}>{alert.message}</div>
                    </td>

                    <td style={styles.td}>
                      <div style={styles.messageBox}>{alert.suggestion}</div>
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

function FilterButton({ label, value, filter, setFilter }) {
  return (
    <button
      type="button"
      style={filter === value ? styles.activeFilter : styles.filterButton}
      onClick={() => setFilter(value)}
    >
      {label}
    </button>
  );
}

function StatCard({ title, value, color, bg, icon }) {
  return (
    <div style={styles.statCard}>
      <div style={{ ...styles.statIcon, background: bg, color }}>{icon}</div>
      <div>
        <p style={styles.statTitle}>{title}</p>
        <h3 style={{ ...styles.statValue, color }}>{value}</h3>
      </div>
    </div>
  );
}

function EmptyState({ icon, title, desc }) {
  return (
    <div style={styles.emptyBox}>
      <div style={styles.emptyIcon}>{icon}</div>
      <h3>{title}</h3>
      {desc && <p>{desc}</p>}
    </div>
  );
}

function mapLogToAlerts(item, devices = [], index = 0) {
  if (!item) return [];

  const finalStatus = String(
    item.finalStatus || item.aiStatus || item.status || ""
  ).toUpperCase();

  if (!["WARNING", "DANGER", "ANOMALY"].includes(finalStatus)) return [];

  const deviceId = item.deviceId || item.raw?.deviceId || DEVICE_ID;

  const matchedDevice = devices.find((device) => {
    const currentDeviceId =
      device.backendDeviceId || device.deviceId || device.raw?.deviceId || "";

    return String(currentDeviceId) === String(deviceId);
  });

  const rawTime =
    item.createdAt ||
    item.updatedAt ||
    item.timestamp ||
    item.measuredAt ||
    item.raw?.createdAt ||
    item.raw?.timestamp ||
    new Date();

  const date = new Date(rawTime);
  const validDate = Number.isNaN(date.getTime()) ? new Date() : date;

  const pond =
    item.pondName ||
    item.pond ||
    matchedDevice?.pondName ||
    matchedDevice?.pond ||
    matchedDevice?.raw?.pondName ||
    matchedDevice?.raw?.pond?.name ||
    matchedDevice?.raw?.pond?.pondName ||
    (item.pondId ? `Ao ${item.pondId}` : "Ao chưa xác định");

  const base = {
    time: validDate.toLocaleString("vi-VN"),
   dateKey: getLocalDateKey(validDate),
    rawTime: validDate.getTime(),
    pond,
    deviceId,
    level:
      finalStatus === "DANGER"
        ? "danger"
        : finalStatus === "ANOMALY"
        ? "anomaly"
        : "warning",
    message:
      cleanMessage(item.aiMessage || item.message) ||
      `Hệ thống phát hiện trạng thái ${finalStatus}.`,
    suggestion:
      item.recommendedAction ||
      "Kiểm tra lại chỉ số môi trường và theo dõi các lần đo tiếp theo.",
  };

  const result = [];

  const temp = Number(item.temperature);
  const ph = Number(item.ph);
  const salinity = Number(item.salinity);
  const oxygen = Number(item.doValue ?? item.dissolvedOxygen ?? item.oxygen);

  if (!Number.isNaN(temp) && (temp < 18 || temp > 33)) {
    result.push({
      ...base,
      id: `${item.id || item.latestReadingId || validDate.getTime()}-temp-${index}`,
      type: "Nhiệt độ",
      value: temp.toFixed(2),
      unit: "°C",
    });
  }

  if (!Number.isNaN(ph) && (ph < 7 || ph > 9)) {
    result.push({
      ...base,
      id: `${item.id || item.latestReadingId || validDate.getTime()}-ph-${index}`,
      type: "pH",
      value: ph.toFixed(2),
      unit: "",
    });
  }

  if (!Number.isNaN(salinity) && (salinity < 5 || salinity > 35)) {
    result.push({
      ...base,
      id: `${item.id || item.latestReadingId || validDate.getTime()}-salinity-${index}`,
      type: "Độ mặn",
      value: salinity.toFixed(2),
      unit: "‰",
    });
  }

  if (!Number.isNaN(oxygen) && oxygen < 3.5) {
    result.push({
      ...base,
      id: `${item.id || item.latestReadingId || validDate.getTime()}-oxygen-${index}`,
      type: "Oxy hòa tan",
      value: oxygen.toFixed(2),
      unit: "mg/L",
    });
  }

  if (result.length === 0) {
    result.push({
      ...base,
      id: `${item.id || item.latestReadingId || validDate.getTime()}-env-${index}`,
      type: "Môi trường",
      value: "--",
      unit: "",
    });
  }

  return result;
}

function getMainAlertType(item) {
  const salinity = Number(item.salinity);
  const ph = Number(item.ph);
  const temp = Number(item.temperature);
  const oxygen = Number(item.doValue ?? item.dissolvedOxygen ?? item.oxygen);

  if (!Number.isNaN(salinity) && (salinity < 5 || salinity > 35)) return "Độ mặn";
  if (!Number.isNaN(ph) && (ph < 7 || ph > 9)) return "pH";
  if (!Number.isNaN(temp) && (temp < 18 || temp > 33)) return "Nhiệt độ";
  if (!Number.isNaN(oxygen) && oxygen < 3.5) return "Oxy hòa tan";

  const text = String(`${item.aiMessage || ""} ${item.message || ""}`).toLowerCase();

  if (text.includes("mặn") || text.includes("salinity")) return "Độ mặn";
  if (text.includes("ph")) return "pH";
  if (text.includes("nhiệt") || text.includes("temp")) return "Nhiệt độ";
  if (text.includes("oxy") || text.includes("oxygen")) return "Oxy hòa tan";

  return "Môi trường";
}

function getValueByType(item, type) {
  if (type === "Độ mặn") return formatValue(item.salinity);
  if (type === "pH") return formatValue(item.ph);
  if (type === "Nhiệt độ") return formatValue(item.temperature);
  if (type === "Oxy hòa tan") {
    return formatValue(item.doValue ?? item.dissolvedOxygen ?? item.oxygen);
  }

  return "--";
}

function getUnit(type) {
  if (type === "Nhiệt độ") return "°C";
  if (type === "Độ mặn") return "‰";
  if (type === "Oxy hòa tan") return "mg/L";
  return "";
}

function formatValue(value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return "--";
  }

  return Number(value).toFixed(2);
}
function getLocalDateKey(dateValue) {
  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleDateString("en-CA");
  }

  return date.toLocaleDateString("en-CA");
}
function cleanMessage(message) {
  const text = String(message || "");

  if (
    text.toLowerCase().includes("ai service disabled") ||
    text.toLowerCase().includes("rule-based qcvn") ||
    text.toLowerCase().includes("ai service")
  ) {
    return "Hệ thống đánh giá theo ngưỡng môi trường và phát hiện chỉ số cần chú ý.";
  }

  return text;
}

function getLevelText(level) {
  if (level === "danger") return "Nguy hiểm";
  if (level === "anomaly") return "Bất thường";
  return "Cảnh báo";
}

function getLevelStyle(level) {
  if (level === "danger") {
    return {
      ...styles.levelBadge,
      background: "#fee2e2",
      color: "#dc2626",
    };
  }

  if (level === "anomaly") {
    return {
      ...styles.levelBadge,
      background: "#ede9fe",
      color: "#7c3aed",
    };
  }

  return {
    ...styles.levelBadge,
    background: "#fef3c7",
    color: "#d97706",
  };
}

const styles = {
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "24px",
    gap: "16px",
    flexWrap: "wrap",
  },

  title: {
    margin: 0,
    color: "#0f172a",
  },

  subtitle: {
    marginTop: "6px",
    color: "#64748b",
  },

  errorBox: {
    marginBottom: "18px",
    padding: "13px 15px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    borderRadius: "14px",
    fontWeight: "700",
  },

  refreshButton: {
    padding: "11px 18px",
    border: "none",
    borderRadius: "10px",
    background: "#0f172a",
    color: "white",
    fontWeight: "700",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "16px",
    marginBottom: "22px",
  },

  statCard: {
    background: "white",
    padding: "20px",
    borderRadius: "16px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },

  statIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "24px",
  },

  statTitle: {
    margin: 0,
    color: "#64748b",
    fontSize: "14px",
  },

  statValue: {
    margin: "4px 0 0",
    fontSize: "28px",
  },

  filterBox: {
    background: "white",
    padding: "14px",
    borderRadius: "14px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.06)",
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginBottom: "22px",
  },

  filterButton: {
    padding: "10px 15px",
    border: "1px solid #cbd5e1",
    borderRadius: "10px",
    background: "white",
    color: "#334155",
    fontWeight: "700",
    cursor: "pointer",
  },

  activeFilter: {
    padding: "10px 15px",
    border: "1px solid #2563eb",
    borderRadius: "10px",
    background: "#2563eb",
    color: "white",
    fontWeight: "700",
    cursor: "pointer",
  },

  tableBox: {
    background: "white",
    padding: "22px",
    borderRadius: "18px",
    boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
  },

  tableHeader: {
    marginBottom: "18px",
  },

  tableTitle: {
    margin: 0,
    color: "#0f172a",
  },

  tableDesc: {
    marginTop: "6px",
    color: "#64748b",
  },

  tableWrap: {
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
  },

  th: {
    textAlign: "left",
    padding: "14px",
    background: "#f8fafc",
    color: "#334155",
    fontSize: "14px",
    borderBottom: "1px solid #e2e8f0",
    whiteSpace: "nowrap",
  },

  td: {
    padding: "14px",
    borderBottom: "1px solid #e2e8f0",
    color: "#334155",
    verticalAlign: "middle",
  },

  row: {
    transition: "0.2s",
  },

  typeBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    background: "#e0f2fe",
    color: "#0369a1",
    fontWeight: "700",
    fontSize: "13px",
    whiteSpace: "nowrap",
  },

  unit: {
    color: "#64748b",
    fontSize: "13px",
  },

  levelBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    fontWeight: "700",
    fontSize: "13px",
    whiteSpace: "nowrap",
  },

  messageBox: {
    maxWidth: "320px",
    lineHeight: "1.5",
  },

  emptyBox: {
    padding: "50px 20px",
    textAlign: "center",
    color: "#64748b",
  },
  dateBox: {
  background: "white",
  padding: "18px 22px",
  borderRadius: "16px",
  boxShadow: "0 8px 24px rgba(15,23,42,0.06)",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "16px",
  marginBottom: "18px",
  flexWrap: "wrap",
},

dateLabel: {
  margin: 0,
  color: "#64748b",
  fontSize: "13px",
  fontWeight: "800",
},

dateTitle: {
  margin: "6px 0 0",
  color: "#0f172a",
  fontSize: "20px",
  fontWeight: "900",
},

dateInput: {
  padding: "11px 14px",
  borderRadius: "10px",
  border: "1px solid #cbd5e1",
  fontWeight: "800",
  color: "#0f172a",
},

  emptyIcon: {
    fontSize: "42px",
    marginBottom: "10px",
  },
};