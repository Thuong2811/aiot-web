// src/pages/user/UserHistory.js

import { useEffect, useMemo, useState } from "react";
import {
  DEVICE_ID,
  getSensorHistory,
  exportSensorReportCsv,
  exportAlertReportCsv,
  exportCommandReportCsv,
} from "../../api";

export default function UserHistory() {
  const [history, setHistory] = useState([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedType, setSelectedType] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState("");
  const [error, setError] = useState("");

  const loadHistory = async ({ showLoading = false } = {}) => {
    try {
      showLoading ? setLoading(true) : setRefreshing(true);
      setError("");

      const res = await getSensorHistory(DEVICE_ID, 80);
      const list = Array.isArray(res) ? res : [];

      setHistory(list.map((item, index) => mapHistoryItem(item, index)));
    } catch (err) {
      console.error("Lỗi tải lịch sử:", err);
      setError(err.message || "Không tải được lịch sử dữ liệu.");
      setHistory([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHistory({ showLoading: true });

    const interval = setInterval(() => {
      loadHistory({ showLoading: false });
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  const filteredData = useMemo(() => {
    return history.filter((item) => {
      const matchDate = selectedDate ? item.dateKey === selectedDate : true;
      const matchType = selectedType === "all" ? true : item.type === selectedType;

      return matchDate && matchType;
    });
  }, [history, selectedDate, selectedType]);

  const totalLogs = history.length;
  const dangerLogs = history.filter((item) => item.type === "danger").length;
  const warningLogs = history.filter((item) => item.type === "warning").length;
  const normalLogs = history.filter((item) => item.type === "normal").length;
  const latestWarning = history.find(
    (item) => item.type === "danger" || item.type === "warning"
  );

  const handleExport = async (type) => {
    try {
      setExporting(type);
      setError("");

      const params = buildExportParams(selectedDate);

      if (type === "sensors") {
        await exportSensorReportCsv(params);
      }

      if (type === "alerts") {
        await exportAlertReportCsv(params);
      }

      if (type === "commands") {
        await exportCommandReportCsv(params);
      }
    } catch (err) {
      console.error("Lỗi xuất báo cáo:", err);
      setError(
        err.message ||
          "Không xuất được báo cáo. Kiểm tra lại API reports trong backend."
      );
    } finally {
      setExporting("");
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <div>
          <span style={styles.kicker}>Lịch sử dữ liệu</span>

          <h2 style={styles.title}>Lịch sử đo & báo cáo</h2>

          <p style={styles.subtitle}>
            Theo dõi các lần đo cảm biến, trạng thái môi trường, khuyến nghị xử lý
            và xuất báo cáo từ hệ thống.
          </p>
        </div>

        <div style={styles.heroActions}>
          <button
            type="button"
            style={{
              ...styles.refreshButton,
              opacity: refreshing ? 0.7 : 1,
              cursor: refreshing ? "not-allowed" : "pointer",
            }}
            onClick={() => loadHistory({ showLoading: false })}
            disabled={refreshing}
          >
            {refreshing ? "Đang tải..." : "Tải lại"}
          </button>
        </div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      <div style={styles.summaryGrid}>
        <SummaryCard title="Tổng bản ghi" value={totalLogs} color="#2563eb" />
        <SummaryCard title="Nguy hiểm" value={dangerLogs} color="#dc2626" />
        <SummaryCard title="Cần theo dõi" value={warningLogs} color="#f59e0b" />
        <SummaryCard title="Ổn định" value={normalLogs} color="#16a34a" />
      </div>

      <div style={styles.reportBox}>
        <div>
          <h3 style={styles.sectionTitle}>Xuất báo cáo</h3>
          <p style={styles.sectionSub}>
            Tải dữ liệu phục vụ theo dõi, kiểm tra và đưa vào báo cáo đồ án.
          </p>
        </div>

        <div style={styles.exportActions}>
          <button
            type="button"
            style={styles.exportButton}
            disabled={Boolean(exporting)}
            onClick={() => handleExport("sensors")}
          >
            {exporting === "sensors" ? "Đang xuất..." : "Xuất cảm biến CSV"}
          </button>

          <button
            type="button"
            style={styles.exportButton}
            disabled={Boolean(exporting)}
            onClick={() => handleExport("alerts")}
          >
            {exporting === "alerts" ? "Đang xuất..." : "Xuất cảnh báo CSV"}
          </button>

          <button
            type="button"
            style={styles.exportButtonDark}
            disabled={Boolean(exporting)}
            onClick={() => handleExport("commands")}
          >
            {exporting === "commands" ? "Đang xuất..." : "Xuất lệnh điều khiển"}
          </button>
        </div>
      </div>

      <div style={styles.quickInfoGrid}>
        <InfoCard
          label="Bản ghi đang hiển thị"
          value={`${filteredData.length}/${history.length}`}
        />

        <InfoCard
          label="Cảnh báo gần nhất"
          value={latestWarning ? latestWarning.finalStatusText : "Không có"}
        />

        <InfoCard
          label="Thời gian gần nhất"
          value={history[0]?.fullTime || "--"}
        />
      </div>

      <div style={styles.filterBox}>
        <div>
          <label style={styles.label}>Chọn ngày</label>

          <input
            type="date"
            style={styles.input}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>

        <div>
          <label style={styles.label}>Trạng thái</label>

          <select
            style={styles.input}
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
          >
            <option value="all">Tất cả</option>
            <option value="danger">Nguy hiểm</option>
            <option value="warning">Cần theo dõi</option>
            <option value="normal">Ổn định</option>
            <option value="no_data">Chưa có dữ liệu</option>
          </select>
        </div>

        <button
          type="button"
          style={styles.clearButton}
          onClick={() => {
            setSelectedDate("");
            setSelectedType("all");
          }}
        >
          Xem tất cả
        </button>
      </div>

      <div style={styles.tableBox}>
        <div style={styles.tableHeader}>
          <div>
            <h3 style={styles.tableTitle}>Nhật ký đo cảm biến</h3>
            <p style={styles.tableSub}>
              Dữ liệu gần nhất từ thiết bị {DEVICE_ID}.
            </p>
          </div>
        </div>

        {loading ? (
          <p style={styles.empty}>Đang tải lịch sử dữ liệu...</p>
        ) : filteredData.length === 0 ? (
          <p style={styles.empty}>Không có dữ liệu phù hợp.</p>
        ) : (
          <div style={styles.tableScroll}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Ao</th>
                  <th>Nhiệt độ</th>
                  <th>pH</th>
                  <th>Độ mặn</th>
                  <th>Oxy</th>
                  <th>Ngưỡng</th>
                  <th>Bất thường</th>
                  <th>AI</th>
                  <th>Kết luận</th>
                  <th>Khuyến nghị</th>
                </tr>
              </thead>

              <tbody>
                {filteredData.map((item) => (
                  <tr key={item.id}>
                    <td style={styles.timeCell}>
                      <strong>{item.time}</strong>
                      <span>{item.dateText}</span>
                    </td>

                    <td>{item.pond}</td>

                    <td>{formatNumber(item.temperature)} °C</td>
                    <td>{formatNumber(item.ph)}</td>
                    <td>{formatNumber(item.salinity)} ‰</td>
                    <td>{formatNumber(item.oxygen)} mg/L</td>

                    <td>
                      <StatusBadge value={item.ruleStatus} />
                    </td>

                    <td>
                      <StatusBadge value={item.anomalyStatus} />
                    </td>

                    <td>
                      <StatusBadge value={item.mlStatus} />
                    </td>

                    <td>
                      <span
                        style={{
                          ...styles.badge,
                          ...getTypeStyle(item.type),
                        }}
                      >
                        {item.finalStatusText}
                      </span>
                    </td>

                    <td style={styles.recommendText}>
                      {item.recommendedAction}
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

function SummaryCard({ title, value, color }) {
  return (
    <div style={styles.summaryCard}>
      <div style={{ ...styles.summaryMark, background: color }} />

      <div>
        <div style={styles.summaryValue}>{value}</div>
        <div style={styles.summaryTitle}>{title}</div>
      </div>
    </div>
  );
}

function InfoCard({ label, value }) {
  return (
    <div style={styles.infoCard}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function StatusBadge({ value }) {
  return (
    <span
      style={{
        ...styles.smallBadge,
        ...getStatusStyle(value),
      }}
    >
      {toUserStatus(value)}
    </span>
  );
}

function mapHistoryItem(item, index) {
  const rawTime =
    item.createdAt ||
    item.updatedAt ||
    item.timestamp ||
    item.measuredAt ||
    item.fullTime ||
    new Date();

  const dateObj = new Date(rawTime);

  const finalStatus = String(item.finalStatus || item.status || "NO_DATA").toUpperCase();

  const type = getTypeFromStatus(finalStatus);

  return {
    id: item.id || item.latestReadingId || `${dateObj.getTime()}-${index}`,

    pond: item.pond || item.pondName || "Ao 1",

    fullTime: Number.isNaN(dateObj.getTime())
      ? "--"
      : dateObj.toLocaleString("vi-VN"),

    dateText: Number.isNaN(dateObj.getTime())
      ? "--"
      : dateObj.toLocaleDateString("vi-VN"),

    dateKey: Number.isNaN(dateObj.getTime()) ? "" : toDateInputValue(dateObj),

    time: Number.isNaN(dateObj.getTime())
      ? "--"
      : dateObj.toLocaleTimeString("vi-VN"),

    temperature: item.temperature,
    ph: item.ph,
    salinity: item.salinity,
    oxygen: item.dissolvedOxygen ?? item.oxygen ?? item.doValue,

    ruleStatus: item.ruleStatus || "NOT_RUN",
    anomalyStatus: item.anomalyStatus || "NOT_RUN",
    mlStatus: item.mlStatus || "NOT_RUN",

    finalStatus,
    finalStatusText: getFinalStatusText(finalStatus),

    type,

    recommendedAction:
      item.recommendedAction ||
      item.recommendation ||
      "Tiếp tục giám sát định kỳ.",
  };
}

function buildExportParams(selectedDate) {
  const params = {
    deviceId: DEVICE_ID,
  };

  if (selectedDate) {
    params.date = selectedDate;
    params.startDate = selectedDate;
    params.endDate = selectedDate;
  }

  return params;
}

function getTypeFromStatus(status) {
  const value = String(status || "").toUpperCase();

  if (value === "DANGER") return "danger";
  if (value === "WARNING" || value === "ANOMALY") return "warning";
  if (value === "NORMAL") return "normal";

  return "no_data";
}

function getFinalStatusText(status) {
  const value = String(status || "").toUpperCase();

  if (value === "DANGER") return "Nguy hiểm";
  if (value === "WARNING") return "Cần theo dõi";
  if (value === "NORMAL") return "Ổn định";
  if (value === "ANOMALY") return "Bất thường";
  if (value === "NO_DATA") return "Chưa có dữ liệu";

  return value || "--";
}

function toUserStatus(value) {
  const status = String(value || "NOT_RUN").toUpperCase();

  if (status === "NORMAL") return "Ổn định";
  if (status === "WARNING") return "Cần theo dõi";
  if (status === "DANGER") return "Nguy hiểm";
  if (status === "ANOMALY") return "Bất thường";
  if (status === "NO_DATA") return "Chưa có dữ liệu";

  return "Chưa chạy";
}

function getTypeStyle(type) {
  if (type === "danger") {
    return {
      background: "#fee2e2",
      color: "#dc2626",
    };
  }

  if (type === "warning") {
    return {
      background: "#fef3c7",
      color: "#b45309",
    };
  }

  if (type === "no_data") {
    return {
      background: "#f1f5f9",
      color: "#64748b",
    };
  }

  return {
    background: "#dcfce7",
    color: "#15803d",
  };
}

function getStatusStyle(status) {
  const value = String(status || "").toUpperCase();

  if (value === "DANGER" || value === "ANOMALY") {
    return {
      background: "#fee2e2",
      color: "#dc2626",
    };
  }

  if (value === "WARNING") {
    return {
      background: "#fef3c7",
      color: "#b45309",
    };
  }

  if (value === "NORMAL") {
    return {
      background: "#dcfce7",
      color: "#15803d",
    };
  }

  return {
    background: "#f1f5f9",
    color: "#64748b",
  };
}

function formatNumber(value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return "--";
  }

  return Number(value).toFixed(2);
}

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

const styles = {
  page: {
    color: "#0f172a",
    paddingBottom: "32px",
    width: "100%",
  },

  hero: {
    background:
      "linear-gradient(135deg, rgba(15,23,42,1), rgba(15,118,110,0.92))",
    color: "white",
    borderRadius: "24px",
    padding: "clamp(18px,4vw,24px)",
    display: "flex",
    justifyContent: "space-between",
    gap: "18px",
    alignItems: "center",
    flexWrap: "wrap",
    boxShadow: "0 16px 34px rgba(15,23,42,.14)",
  },

  kicker: {
    display: "inline-block",
    fontSize: "12px",
    fontWeight: "900",
    letterSpacing: ".08em",
    opacity: .8,
    marginBottom: "8px",
  },

  title: {
    margin: 0,
    fontSize: "clamp(24px,4vw,30px)",
    fontWeight: "900",
    lineHeight: "1.2",
  },

  subtitle: {
    margin: "8px 0 0",
    color: "rgba(255,255,255,.82)",
    fontSize: "14px",
    maxWidth: "760px",
    lineHeight: "1.6",
  },

  heroActions: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    flexWrap: "wrap",
  },

  refreshButton: {
    border: "none",
    background: "white",
    color: "#0f172a",
    padding: "11px 15px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  errorBox: {
    marginTop: "16px",
    padding: "13px 15px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    borderRadius: "14px",
    fontWeight: "700",
    lineHeight: "1.5",
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
    gap: "14px",
    marginTop: "18px",
  },

  summaryCard: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "16px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    boxShadow: "0 8px 22px rgba(15,23,42,.045)",
    minWidth: 0,
  },

  summaryMark: {
    width: "6px",
    height: "46px",
    borderRadius: "999px",
    flexShrink: 0,
  },

  summaryValue: {
    fontSize: "22px",
    fontWeight: "950",
    color: "#0f172a",
    wordBreak: "break-word",
  },

  summaryTitle: {
    marginTop: "4px",
    color: "#64748b",
    fontWeight: "700",
    fontSize: "13px",
  },

  reportBox: {
    marginTop: "18px",
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    padding: "18px",
    display: "flex",
    justifyContent: "space-between",
    gap: "14px",
    alignItems: "center",
    flexWrap: "wrap",
    boxShadow: "0 8px 22px rgba(15,23,42,.045)",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "clamp(18px,3vw,20px)",
    fontWeight: "900",
  },

  sectionSub: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: "1.5",
  },

  exportActions: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
  },

  exportButton: {
    border: "none",
    background: "#eff6ff",
    color: "#2563eb",
    padding: "11px 14px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: "900",
  },

  exportButtonDark: {
    border: "none",
    background: "#0f172a",
    color: "white",
    padding: "11px 14px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: "900",
  },

  quickInfoGrid: {
    marginTop: "14px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
    gap: "14px",
  },

  infoCard: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "14px",
    display: "grid",
    gap: "6px",
    color: "#64748b",
    minWidth: 0,
  },

  filterBox: {
    marginTop: "18px",
    background: "white",
    padding: "16px",
    borderRadius: "18px",
    display: "flex",
    gap: "14px",
    alignItems: "end",
    flexWrap: "wrap",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,.045)",
  },

  label: {
    display: "block",
    marginBottom: "6px",
    fontWeight: "800",
    color: "#334155",
    fontSize: "13px",
  },

  input: {
    padding: "10px 12px",
    borderRadius: "12px",
    border: "1px solid #cbd5e1",
    outline: "none",
    background: "white",
    fontWeight: "700",
    color: "#0f172a",
    width: "100%",
    boxSizing: "border-box",
  },

  clearButton: {
    border: "none",
    background: "#2563eb",
    color: "white",
    padding: "11px 15px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  tableBox: {
    marginTop: "18px",
    background: "white",
    padding: "20px",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,.045)",
    overflow: "hidden",
  },

  tableHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "14px",
    marginBottom: "14px",
    flexWrap: "wrap",
  },

  tableTitle: {
    margin: 0,
    fontSize: "clamp(18px,3vw,20px)",
    fontWeight: "900",
  },

  tableSub: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  tableScroll: {
    overflowX: "auto",
    WebkitOverflowScrolling: "touch",
  },

  table: {
    width: "100%",
    minWidth: "1100px",
    borderCollapse: "separate",
    borderSpacing: "0 8px",
    textAlign: "center",
  },

  timeCell: {
    display: "grid",
    gap: "4px",
    textAlign: "left",
    whiteSpace: "nowrap",
  },

  badge: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "800",
    whiteSpace: "nowrap",
  },

  smallBadge: {
    display: "inline-block",
    padding: "6px 9px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "800",
    whiteSpace: "nowrap",
  },

  recommendText: {
    color: "#334155",
    fontSize: "13px",
    lineHeight: "1.5",
    textAlign: "left",
    minWidth: "220px",
  },

  empty: {
    textAlign: "center",
    padding: "24px",
    color: "#64748b",
    fontWeight: "700",
  },
};