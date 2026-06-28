// src/pages/admin/AdminAI.js

import { useCallback, useEffect, useMemo, useState } from "react";
import { DEVICE_ID, getSensorData, getAILogs, getDevices } from "../../api";

export default function AdminAI() {
  const [logs, setLogs] = useState([]);
  const [devices, setDevices] = useState([]);
  const [currentSensor, setCurrentSensor] = useState(null);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const load = useCallback(async ({ showLoading = false } = {}) => {
    try {
      showLoading ? setLoading(true) : setRefreshing(true);
      setError("");

      const [sensor, history, deviceList] = await Promise.all([
        getSensorData(DEVICE_ID).catch(() => null),
        getAILogs(DEVICE_ID, 50).catch(() => []),
        getDevices().catch(() => []),
      ]);

      const safeDevices = Array.isArray(deviceList) ? deviceList : [];

      setDevices(safeDevices);
      setCurrentSensor(sensor || null);
      setLogs(
        Array.isArray(history)
          ? history
              .map((item, index) => mapLogItem(item, safeDevices, index))
              .filter(Boolean)
          : []
      );
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Lỗi tải trung tâm AI:", err);
      setError(err.message || "Không tải được dữ liệu AI.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load({ showLoading: true });

    const interval = setInterval(() => {
      load({ showLoading: false });
    }, 5000);

    return () => clearInterval(interval);
  }, [load]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (filter === "all") return true;
      return log.type === filter;
    });
  }, [logs, filter]);

  const stats = useMemo(() => {
    return {
      total: logs.length,
      danger: logs.filter((log) => log.type === "danger").length,
      warning: logs.filter((log) => log.type === "warning").length,
      normal: logs.filter((log) => log.type === "normal").length,
      noData: logs.filter((log) => log.type === "no_data").length,
    };
  }, [logs]);

  const finalStatus = getFinalStatus(currentSensor);
  const statusType = getTypeFromStatus(finalStatus);
  const statusColor = getColor(statusType);
  const aiDetails = getAIDetails(currentSensor);
  const currentPond = getPondNameByDeviceId(
    currentSensor?.deviceId || DEVICE_ID,
    devices,
    currentSensor
  );

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <div>
          <span style={styles.kicker}>AI Monitoring Center</span>
          <h2 style={styles.title}>Trung tâm phân tích AI</h2>
          <p style={styles.subtitle}>
            Theo dõi kết quả đánh giá môi trường từ backend: kiểm tra ngưỡng,
            phát hiện bất thường, mô hình AI và kết luận cuối cùng.
          </p>
        </div>

        <div style={styles.heroActions}>
          <span
            style={{
              ...styles.statusBadge,
              background: `${statusColor}20`,
              color: "white",
              borderColor: "rgba(255,255,255,0.25)",
            }}
          >
            {toUserStatus(finalStatus)}
          </span>

          <button
            type="button"
            style={{
              ...styles.refreshButton,
              opacity: refreshing ? 0.7 : 1,
              cursor: refreshing ? "not-allowed" : "pointer",
            }}
            onClick={() => load({ showLoading: false })}
            disabled={refreshing}
          >
            {refreshing ? "Đang tải..." : "Tải lại"}
          </button>
        </div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      <div
        style={{
          ...styles.overview,
          borderLeft: `8px solid ${statusColor}`,
        }}
      >
        <div style={styles.aiSummary}>
          <div style={{ ...styles.aiIcon, background: `${statusColor}18` }}>
            🤖
          </div>

          <div>
            <p style={styles.label}>Kết luận hiện tại</p>
            <h1 style={{ ...styles.aiTitle, color: statusColor }}>
              {toUserStatus(finalStatus)}
            </h1>

            <p style={styles.aiDesc}>
              {cleanTechnicalMessage(
                currentSensor?.aiMessage || currentSensor?.message
              ) || "Đang chờ dữ liệu phân tích từ backend."}
            </p>

            <p style={styles.metaText}>
              {currentPond} • Thiết bị {currentSensor?.deviceId || DEVICE_ID} •
              Cập nhật {lastUpdated.toLocaleTimeString("vi-VN")}
            </p>
          </div>
        </div>

        <div style={styles.statusBox}>
          <span>Trạng thái cuối</span>
          <strong style={{ color: statusColor }}>{finalStatus}</strong>
          <small>{currentSensor?.time || "--:--:--"}</small>
        </div>
      </div>

      <div style={styles.statGrid}>
        <StatCard title="Nguy hiểm" value={stats.danger} icon="🚨" color="#dc2626" />
        <StatCard title="Cần theo dõi" value={stats.warning} icon="⚠️" color="#d97706" />
        <StatCard title="Ổn định" value={stats.normal} icon="✅" color="#16a34a" />
        <StatCard title="Tổng phân tích" value={stats.total} icon="📊" color="#2563eb" />
      </div>

      <div style={styles.contentGrid}>
        <section style={styles.box}>
          <div style={styles.boxHeader}>
            <div>
              <h3 style={styles.boxTitle}>Dữ liệu cảm biến mới nhất</h3>
              <p style={styles.boxDesc}>
                Các chỉ số backend dùng để đánh giá môi trường ao.
              </p>
            </div>

            <span style={styles.timePill}>{currentSensor?.time || "--:--:--"}</span>
          </div>

          {currentSensor && currentSensor.status !== "NO_DATA" ? (
            <div style={styles.sensorGrid}>
              <SensorItem label="Nhiệt độ" value={currentSensor.temperature} unit="°C" type="temperature" />
              <SensorItem label="pH" value={currentSensor.ph} unit="" type="ph" />
              <SensorItem label="Độ mặn" value={currentSensor.salinity} unit="‰" type="salinity" />
              <SensorItem label="Oxy hòa tan" value={getDOValue(currentSensor)} unit="mg/L" type="oxygen" />
            </div>
          ) : (
            <EmptyState text="Chưa có dữ liệu cảm biến để phân tích." />
          )}
        </section>

        <section style={styles.box}>
          <div style={styles.boxHeader}>
            <div>
              <h3 style={styles.boxTitle}>Kết quả phân tích backend</h3>
              <p style={styles.boxDesc}>
                Các trạng thái được backend trả về trong latest-state.
              </p>
            </div>
          </div>

          <div style={styles.modelGrid}>
            {aiDetails.map((item) => (
              <ModelCard key={item.label} item={item} />
            ))}
          </div>
        </section>
      </div>

      <section style={styles.actionBox}>
        <div style={styles.boxHeader}>
          <div>
            <h3 style={styles.boxTitle}>Khuyến nghị xử lý</h3>
            <p style={styles.boxDesc}>
              Gợi ý vận hành lấy từ backend hoặc suy luận theo trạng thái hiện tại.
            </p>
          </div>

          <span
            style={{
              ...styles.levelBadge,
              background: `${statusColor}18`,
              color: statusColor,
            }}
          >
            {toUserStatus(finalStatus)}
          </span>
        </div>

        <div style={styles.recommendPanel}>
          <div>
            <strong>Đề xuất hiện tại</strong>
            <p>
              {currentSensor?.recommendedAction || getDefaultAction(statusType)}
            </p>
          </div>

          <div style={styles.actionHint}>
            {statusType === "danger"
              ? "Cần kiểm tra ao và xử lý sớm."
              : statusType === "warning"
              ? "Tiếp tục theo dõi sát trong các lần đo tiếp theo."
              : statusType === "no_data"
              ? "Kiểm tra kết nối thiết bị hoặc chờ thiết bị gửi dữ liệu."
              : "Chưa cần can thiệp khẩn cấp."}
          </div>
        </div>
      </section>

      <section style={styles.logBox}>
        <div style={styles.logHeader}>
          <div>
            <h3 style={styles.boxTitle}>Lịch sử đánh giá AI</h3>
            <p style={styles.boxDesc}>
              Các lần backend đánh giá dữ liệu cảm biến gần đây.
            </p>
          </div>

          <div style={styles.filterGroup}>
            <FilterButton active={filter === "all"} onClick={() => setFilter("all")}>
              Tất cả
            </FilterButton>
            <FilterButton active={filter === "danger"} onClick={() => setFilter("danger")}>
              Nguy hiểm
            </FilterButton>
            <FilterButton active={filter === "warning"} onClick={() => setFilter("warning")}>
              Cần theo dõi
            </FilterButton>
            <FilterButton active={filter === "normal"} onClick={() => setFilter("normal")}>
              Ổn định
            </FilterButton>
          </div>
        </div>

        {loading ? (
          <p style={styles.loading}>Đang tải dữ liệu AI...</p>
        ) : filteredLogs.length === 0 ? (
          <EmptyState text="Chưa có lịch sử phân tích phù hợp." />
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Thời gian</th>
                  <th style={styles.th}>Ao</th>
                  <th style={styles.th}>Thiết bị</th>
                  <th style={styles.th}>Nhiệt độ</th>
                  <th style={styles.th}>pH</th>
                  <th style={styles.th}>Độ mặn</th>
                  <th style={styles.th}>Kết luận</th>
                  <th style={styles.th}>Khuyến nghị</th>
                </tr>
              </thead>

              <tbody>
                {filteredLogs.map((log) => (
                  <tr key={log.id}>
                    <td style={styles.td}>{log.fullTime}</td>
                    <td style={styles.td}><strong>{log.pond}</strong></td>
                    <td style={styles.td}>{log.deviceId}</td>
                    <td style={styles.td}>{formatNumber(log.temperature)} °C</td>
                    <td style={styles.td}>{formatNumber(log.ph)}</td>
                    <td style={styles.td}>{formatNumber(log.salinity)} ‰</td>
                    <td style={styles.td}>
                      <span style={{ ...styles.levelBadge, ...getTypeStyle(log.type) }}>
                        {log.label}
                      </span>
                    </td>
                    <td style={styles.td}>{log.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function StatCard({ title, value, icon, color }) {
  return (
    <div style={styles.statCard}>
      <div style={{ ...styles.statIcon, background: `${color}18`, color }}>
        {icon}
      </div>

      <div>
        <p style={styles.statTitle}>{title}</p>
        <h3 style={{ ...styles.statValue, color }}>{value}</h3>
      </div>
    </div>
  );
}

function SensorItem({ label, value, unit, type }) {
  const statusType = getSensorStatus(type, value);
  const color = getColor(statusType);

  return (
    <div style={styles.sensorItem}>
      <div>
        <p style={styles.sensorLabel}>{label}</p>
        <h3 style={styles.sensorValue}>
          {formatNumber(value)} <span>{unit}</span>
        </h3>
      </div>

      <span style={{ ...styles.sensorBadge, background: `${color}18`, color }}>
        {getLabel(statusType)}
      </span>
    </div>
  );
}

function ModelCard({ item }) {
  const color = getAIStatusColor(item.value);

  return (
    <div style={styles.modelCard}>
      <span>{item.label}</span>
      <strong style={{ color }}>{toUserStatus(item.value)}</strong>
      <p>{item.desc}</p>
      <small>{String(item.value || "NOT_RUN").toUpperCase()}</small>
    </div>
  );
}

function FilterButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      style={active ? styles.activeFilter : styles.filterButton}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function EmptyState({ text }) {
  return (
    <div style={styles.empty}>
      <div style={styles.emptyIcon}>✅</div>
      <p>{text}</p>
    </div>
  );
}

function mapLogItem(item, devices = [], index = 0) {
  if (!item) return null;

  const rawTime =
    item.createdAt ||
    item.updatedAt ||
    item.timestamp ||
    item.measuredAt ||
    item.raw?.createdAt ||
    item.raw?.timestamp ||
    item.fullTime ||
    new Date();

  const dateObj = new Date(rawTime);

  const finalStatus = String(
    item.finalStatus || item.status || item.aiStatus || "NO_DATA"
  ).toUpperCase();

  const type = getTypeFromStatus(finalStatus);
  const deviceId = item.deviceId || item.raw?.deviceId || DEVICE_ID;

  return {
    id: item.id || item.latestReadingId || `${dateObj.getTime()}-${index}`,
    type,
    label: toUserStatus(finalStatus),
    alert:
      cleanTechnicalMessage(item.aiMessage || item.message || item.alert) ||
      `Kết quả phân tích: ${toUserStatus(finalStatus)}`,
    action:
      item.recommendedAction ||
      item.action ||
      "Tiếp tục giám sát định kỳ.",
    pond: getPondNameByDeviceId(deviceId, devices, item),
    deviceId,
    temperature: item.temperature,
    ph: item.ph,
    salinity: item.salinity,
    doValue: getDOValue(item),
    time: Number.isNaN(dateObj.getTime())
      ? "--:--:--"
      : dateObj.toLocaleTimeString("vi-VN"),
    fullTime: Number.isNaN(dateObj.getTime())
      ? "--"
      : dateObj.toLocaleString("vi-VN"),
  };
}

function getFinalStatus(sensor) {
  return String(sensor?.finalStatus || sensor?.status || "NO_DATA").toUpperCase();
}

function getTypeFromStatus(status) {
  const value = String(status || "").toUpperCase();

  if (value === "DANGER") return "danger";
  if (value === "WARNING" || value === "ANOMALY") return "warning";
  if (value === "NORMAL") return "normal";

  return "no_data";
}

function getAIDetails(sensor) {
  return [
    {
      label: "Rule ngưỡng",
      value: sensor?.ruleStatus || "NOT_RUN",
      desc: "Kiểm tra chỉ số theo ngưỡng môi trường.",
    },
    {
      label: "Isolation Forest",
      value: sensor?.anomalyStatus || "NOT_RUN",
      desc: "Phát hiện mẫu dữ liệu bất thường.",
    },
    {
      label: "Machine Learning",
      value: sensor?.mlStatus || "NOT_RUN",
      desc: "Đánh giá bằng mô hình AI nếu khả dụng.",
    },
    {
      label: "Kết luận cuối",
      value: sensor?.finalStatus || sensor?.status || "NO_DATA",
      desc: "Trạng thái cuối dùng để cảnh báo.",
    },
  ];
}

function getSensorStatus(type, value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return "no_data";
  }

  const number = Number(value);

  if (type === "temperature") {
    if (number < 18 || number > 33) return "danger";
    if (number < 24 || number > 30) return "warning";
    return "normal";
  }

  if (type === "ph") {
    if (number < 7 || number > 9) return "danger";
    if (number < 7.2 || number > 8.8) return "warning";
    return "normal";
  }

  if (type === "salinity") {
    if (number < 5 || number > 35) return "danger";
    if (number > 30) return "warning";
    return "normal";
  }

  if (type === "oxygen") {
    if (number < 3.5) return "danger";
    if (number < 5) return "warning";
    return "normal";
  }

  return "normal";
}

function getDefaultAction(type) {
  if (type === "danger") {
    return "Cần kiểm tra ao, xem chỉ số vượt ngưỡng và xử lý theo cảnh báo.";
  }

  if (type === "warning") {
    return "Tiếp tục theo dõi sát các chỉ số trong những lần đo tiếp theo.";
  }

  if (type === "no_data") {
    return "Kiểm tra kết nối thiết bị hoặc chờ thiết bị gửi dữ liệu.";
  }

  return "Môi trường ổn định, tiếp tục giám sát định kỳ.";
}

function getDOValue(sensor) {
  if (!sensor) return null;

  return (
    sensor.doValue ??
    sensor.dissolvedOxygen ??
    sensor.oxygen ??
    sensor.do_value ??
    null
  );
}

function getPondNameByDeviceId(deviceId, devices = [], data = {}) {
  const matchedDevice = devices.find((device) => {
    const currentDeviceId =
      device.backendDeviceId ||
      device.deviceId ||
      device.raw?.deviceId ||
      "";

    return String(currentDeviceId) === String(deviceId);
  });

  return (
    data?.pondName ||
    data?.pond ||
    matchedDevice?.pondName ||
    matchedDevice?.pond ||
    matchedDevice?.raw?.pondName ||
    matchedDevice?.raw?.pond?.name ||
    matchedDevice?.raw?.pond?.pondName ||
    (data?.pondId ? `Ao ${data.pondId}` : "") ||
    (matchedDevice?.pondId ? `Ao ${matchedDevice.pondId}` : "") ||
    "Ao chưa xác định"
  );
}

function cleanTechnicalMessage(message) {
  const text = String(message || "");

  if (
    text.toLowerCase().includes("ai service disabled") ||
    text.toLowerCase().includes("rule-based qcvn") ||
    text.toLowerCase().includes("ai service")
  ) {
    return "Backend đang đánh giá theo ngưỡng môi trường và dữ liệu AI hiện có.";
  }

  return text;
}

function getColor(type) {
  if (type === "danger") return "#dc2626";
  if (type === "warning") return "#d97706";
  if (type === "no_data") return "#94a3b8";

  return "#16a34a";
}

function getLabel(type) {
  if (type === "danger") return "Nguy hiểm";
  if (type === "warning") return "Cần theo dõi";
  if (type === "no_data") return "Chưa có dữ liệu";

  return "Ổn định";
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

function getAIStatusColor(status) {
  const value = String(status || "").toUpperCase();

  if (value === "DANGER" || value === "ANOMALY") return "#dc2626";
  if (value === "WARNING") return "#d97706";
  if (value === "NORMAL") return "#16a34a";

  return "#94a3b8";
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

function formatNumber(value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return "--";
  }

  return Number(value).toFixed(2);
}

const styles = {
  page: {
    color: "#0f172a",
    paddingBottom: "32px",
  },

  hero: {
    background:
      "linear-gradient(135deg, rgba(15,23,42,1), rgba(15,118,110,0.92))",
    color: "white",
    borderRadius: "24px",
    padding: "24px",
    display: "flex",
    justifyContent: "space-between",
    gap: "18px",
    alignItems: "center",
    boxShadow: "0 16px 34px rgba(15,23,42,0.14)",
    marginBottom: "18px",
  },

  kicker: {
    display: "inline-block",
    fontSize: "12px",
    fontWeight: "900",
    letterSpacing: "0.08em",
    opacity: 0.8,
    marginBottom: "8px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    fontWeight: "900",
  },

  subtitle: {
    margin: "8px 0 0",
    color: "rgba(255,255,255,0.82)",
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

  statusBadge: {
    padding: "9px 13px",
    borderRadius: "999px",
    border: "1px solid transparent",
    fontWeight: "900",
    fontSize: "13px",
  },

  refreshButton: {
    border: "none",
    background: "white",
    color: "#0f172a",
    padding: "11px 15px",
    borderRadius: "12px",
    fontWeight: "900",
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

  overview: {
    background: "white",
    padding: "22px",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    display: "flex",
    justifyContent: "space-between",
    gap: "18px",
    alignItems: "center",
    marginBottom: "18px",
  },

  aiSummary: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    flex: 1,
  },

  aiIcon: {
    width: "64px",
    height: "64px",
    minWidth: "64px",
    borderRadius: "20px",
    display: "grid",
    placeItems: "center",
    fontSize: "30px",
  },

  label: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "800",
  },

  aiTitle: {
    margin: "6px 0",
    fontSize: "24px",
    fontWeight: "950",
  },

  aiDesc: {
    margin: 0,
    color: "#475569",
    lineHeight: "1.55",
    fontSize: "14px",
  },

  metaText: {
    margin: "8px 0 0",
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "700",
  },

  statusBox: {
    minWidth: "145px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "16px",
    display: "grid",
    gap: "6px",
    textAlign: "center",
    color: "#64748b",
    fontWeight: "800",
  },

  statGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "14px",
    marginBottom: "18px",
  },

  statCard: {
    background: "white",
    border: "1px solid #e2e8f0",
    padding: "16px",
    borderRadius: "18px",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  statIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "15px",
    display: "grid",
    placeItems: "center",
    fontSize: "24px",
  },

  statTitle: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "800",
  },

  statValue: {
    margin: "4px 0 0",
    fontSize: "26px",
    fontWeight: "950",
  },

  contentGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "18px",
    marginBottom: "18px",
  },

  box: {
    background: "white",
    padding: "22px",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
  },

  boxHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "14px",
    alignItems: "flex-start",
    marginBottom: "16px",
  },

  boxTitle: {
    margin: 0,
    fontSize: "20px",
    fontWeight: "900",
  },

  boxDesc: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: "1.5",
  },

  timePill: {
    padding: "7px 11px",
    borderRadius: "999px",
    background: "#f1f5f9",
    color: "#334155",
    fontSize: "12px",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  sensorGrid: {
    display: "grid",
    gap: "12px",
  },

  sensorItem: {
    padding: "14px",
    borderRadius: "16px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
  },

  sensorLabel: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "800",
  },

  sensorValue: {
    margin: "5px 0 0",
    color: "#0f172a",
    fontSize: "24px",
    fontWeight: "950",
  },

  sensorBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    fontWeight: "800",
    fontSize: "12px",
    whiteSpace: "nowrap",
  },

  modelGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  },

  modelCard: {
    padding: "14px",
    borderRadius: "16px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    display: "grid",
    gap: "6px",
  },

  actionBox: {
    background: "white",
    padding: "22px",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    marginBottom: "18px",
  },

  levelBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  recommendPanel: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(210px, 0.4fr)",
    gap: "14px",
  },

  actionHint: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "14px",
    color: "#334155",
    fontWeight: "800",
    lineHeight: "1.5",
  },

  logBox: {
    background: "white",
    padding: "22px",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
  },

  logHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "16px",
    alignItems: "center",
    flexWrap: "wrap",
    marginBottom: "18px",
  },

  filterGroup: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
  },

  filterButton: {
    padding: "9px 13px",
    border: "1px solid #cbd5e1",
    borderRadius: "12px",
    background: "white",
    color: "#334155",
    fontWeight: "800",
    cursor: "pointer",
  },

  activeFilter: {
    padding: "9px 13px",
    border: "1px solid #2563eb",
    borderRadius: "12px",
    background: "#2563eb",
    color: "white",
    fontWeight: "800",
    cursor: "pointer",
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

  empty: {
    textAlign: "center",
    color: "#64748b",
    padding: "30px 10px",
    fontWeight: "700",
  },

  emptyIcon: {
    fontSize: "34px",
    marginBottom: "8px",
  },

  loading: {
    color: "#64748b",
    fontWeight: "700",
  },
};