// src/pages/admin/AdminAI.js

import { useEffect, useMemo, useState } from "react";
import { getAILogs, getSensorData, getAIResult } from "../../api";

export default function AdminAI() {
  const [logs, setLogs] = useState([]);
  const [currentSensor, setCurrentSensor] = useState(null);
  const [currentAI, setCurrentAI] = useState(null);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = async ({ showLoading = false } = {}) => {
    try {
      showLoading ? setLoading(true) : setRefreshing(true);
      setError("");

      const sensor = await getSensorData();
      const ai = await getAIResult(sensor);
      const history = await getAILogs();

      setCurrentSensor(sensor || null);
      setCurrentAI(ai || null);
      setLogs(Array.isArray(history) ? history.map(mapLogItem) : []);
    } catch (err) {
      console.error("Lỗi tải trung tâm AI:", err);
      setError(err.message || "Không tải được dữ liệu AI.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load({ showLoading: true });

    const interval = setInterval(() => {
      load({ showLoading: false });
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (filter === "all") return true;
      return log.type === filter;
    });
  }, [logs, filter]);

  const dangerCount = logs.filter((log) => log.type === "danger").length;
  const warningCount = logs.filter((log) => log.type === "warning").length;
  const normalCount = logs.filter((log) => log.type === "normal").length;

  const finalStatus = getFinalStatus(currentSensor, currentAI);
  const statusType = getTypeFromStatus(finalStatus);
  const statusColor = getColor(statusType);
  const riskScore = getRiskScore(currentSensor, currentAI);

  const aiDetails = getAIDetails(currentSensor, currentAI);

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <div>
          <span style={styles.kicker}>AI Monitoring Center</span>

          <h2 style={styles.title}>Trung tâm phân tích AI</h2>

          <p style={styles.subtitle}>
            Theo dõi kết quả phát hiện bất thường, đánh giá chất lượng nước và
            khuyến nghị xử lý từ hệ thống AIoT.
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
              {currentAI?.alert ||
                currentSensor?.message ||
                "Đang chờ dữ liệu phân tích"}
            </h1>

            <p style={styles.aiDesc}>
              {currentAI?.action ||
                currentSensor?.recommendedAction ||
                "Hệ thống sẽ đưa ra cảnh báo và khuyến nghị khi phát hiện bất thường."}
            </p>
          </div>
        </div>

        <div style={styles.riskBox}>
          <span>Mức rủi ro</span>

          <strong style={{ color: statusColor }}>
            {riskScore === null ? "--" : `${riskScore}%`}
          </strong>

          <small>{toUserStatus(finalStatus)}</small>
        </div>
      </div>

      <div style={styles.statGrid}>
        <StatCard
          title="Nguy hiểm"
          value={dangerCount}
          icon="🚨"
          color="#dc2626"
        />

        <StatCard
          title="Cần theo dõi"
          value={warningCount}
          icon="⚠️"
          color="#d97706"
        />

        <StatCard
          title="Ổn định"
          value={normalCount}
          icon="✅"
          color="#16a34a"
        />

        <StatCard
          title="Tổng phân tích"
          value={logs.length}
          icon="📊"
          color="#2563eb"
        />
      </div>

      <div style={styles.contentGrid}>
        <section style={styles.box}>
          <div style={styles.boxHeader}>
            <div>
              <h3 style={styles.boxTitle}>Dữ liệu cảm biến mới nhất</h3>
              <p style={styles.boxDesc}>
                Các chỉ số hiện tại được dùng để đánh giá môi trường ao.
              </p>
            </div>

            <span style={styles.timePill}>
              {currentSensor?.time || "--:--:--"}
            </span>
          </div>

          {currentSensor && currentSensor.status !== "NO_DATA" ? (
            <div style={styles.sensorGrid}>
              <SensorItem
                label="Nhiệt độ"
                value={currentSensor.temperature}
                unit="°C"
                type="temperature"
              />

              <SensorItem label="pH" value={currentSensor.ph} unit="" type="ph" />

              <SensorItem
                label="Độ mặn"
                value={currentSensor.salinity}
                unit="‰"
                type="salinity"
              />

              <SensorItem
                label="Oxy hòa tan"
                value={getDOValue(currentSensor)}
                unit="mg/L"
                type="oxygen"
              />
            </div>
          ) : (
            <EmptyState text="Chưa có dữ liệu cảm biến để phân tích." />
          )}
        </section>

        <section style={styles.box}>
          <div style={styles.boxHeader}>
            <div>
              <h3 style={styles.boxTitle}>Kết quả mô hình</h3>
              <p style={styles.boxDesc}>
                Tổng hợp rule ngưỡng, phát hiện bất thường và phân loại AI.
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
              Gợi ý vận hành dựa trên trạng thái mới nhất của hệ thống.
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
              {currentAI?.action ||
                currentSensor?.recommendedAction ||
                getDefaultAction(statusType)}
            </p>
          </div>

          <div style={styles.actionHint}>
            {statusType === "danger"
              ? "Cần kiểm tra ao và xử lý sớm."
              : statusType === "warning"
              ? "Tiếp tục theo dõi sát trong các lần đo tiếp theo."
              : "Chưa cần can thiệp khẩn cấp."}
          </div>
        </div>
      </section>

      <section style={styles.futureBox}>
        <div>
          <h3 style={styles.boxTitle}>Định hướng dự báo AI</h3>

          <p style={styles.boxDesc}>
            Phiên bản hiện tại tập trung vào phát hiện bất thường tại thời điểm
            hiện tại. Chức năng dự báo 24 giờ sẽ phát triển khi hệ thống có đủ
            dữ liệu lịch sử liên tục.
          </p>
        </div>

        <div style={styles.futureGrid}>
          <FutureItem
            title="Dữ liệu lịch sử"
            desc="Cần dữ liệu cảm biến theo thời gian để học xu hướng."
          />

          <FutureItem
            title="Yếu tố thời tiết"
            desc="Có thể kết hợp nhiệt độ, mưa, độ ẩm môi trường."
          />

          <FutureItem
            title="Mô hình dự báo"
            desc="Có thể phát triển bằng XGBoost Forecast hoặc LSTM."
          />
        </div>
      </section>

      <section style={styles.logBox}>
        <div style={styles.logHeader}>
          <div>
            <h3 style={styles.boxTitle}>Lịch sử phân tích AI</h3>

            <p style={styles.boxDesc}>
              Các lần hệ thống đánh giá dữ liệu cảm biến gần đây.
            </p>
          </div>

          <div style={styles.filterGroup}>
            <FilterButton
              active={filter === "all"}
              onClick={() => setFilter("all")}
            >
              Tất cả
            </FilterButton>

            <FilterButton
              active={filter === "danger"}
              onClick={() => setFilter("danger")}
            >
              Nguy hiểm
            </FilterButton>

            <FilterButton
              active={filter === "warning"}
              onClick={() => setFilter("warning")}
            >
              Cần theo dõi
            </FilterButton>

            <FilterButton
              active={filter === "normal"}
              onClick={() => setFilter("normal")}
            >
              Ổn định
            </FilterButton>
          </div>
        </div>

        {loading ? (
          <p style={styles.loading}>Đang tải dữ liệu AI...</p>
        ) : filteredLogs.length === 0 ? (
          <EmptyState text="Chưa có lịch sử phân tích phù hợp." />
        ) : (
          <div style={styles.timeline}>
            {filteredLogs.map((log) => (
              <div key={log.id} style={styles.timelineItem}>
                <div
                  style={{
                    ...styles.timelineDot,
                    background: getColor(log.type),
                  }}
                />

                <div style={styles.timelineContent}>
                  <div style={styles.timelineTop}>
                    <span style={styles.time}>{log.fullTime}</span>

                    <span
                      style={{
                        ...styles.levelBadge,
                        ...getTypeStyle(log.type),
                      }}
                    >
                      {log.label}
                    </span>
                  </div>

                  <h4 style={styles.logTitle}>
                    {log.alert || "Hệ thống đánh giá môi trường ổn định"}
                  </h4>

                  <p style={styles.logDesc}>
                    {log.action || "Tiếp tục giám sát định kỳ."}
                  </p>

                  <div style={styles.logMeta}>
                    <span>📍 {log.pond}</span>
                    <span>📡 {log.deviceId}</span>
                    <span>🕒 {log.time}</span>
                  </div>
                </div>
              </div>
            ))}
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

      <span
        style={{
          ...styles.sensorBadge,
          background: `${color}18`,
          color,
        }}
      >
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
    </div>
  );
}

function FutureItem({ title, desc }) {
  return (
    <div style={styles.futureItem}>
      <strong>{title}</strong>
      <span>{desc}</span>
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

function mapLogItem(item, index) {
  const rawTime =
    item.createdAt ||
    item.updatedAt ||
    item.timestamp ||
    item.measuredAt ||
    item.fullTime ||
    new Date();

  const dateObj = new Date(rawTime);

  const finalStatus = String(
    item.finalStatus || item.status || item.aiStatus || "NO_DATA"
  ).toUpperCase();

  const type = getTypeFromStatus(finalStatus);

  return {
    id: item.id || item.latestReadingId || `${dateObj.getTime()}-${index}`,
    type,
    label: toUserStatus(finalStatus),
    alert:
      item.aiMessage ||
      item.message ||
      item.alert ||
      `Kết quả phân tích: ${toUserStatus(finalStatus)}`,
    action:
      item.recommendedAction ||
      item.action ||
      "Tiếp tục giám sát định kỳ.",
    pond: item.pond || item.pondName || "Ao 1",
    deviceId: item.deviceId || "device_01",
    time: Number.isNaN(dateObj.getTime())
      ? "--:--:--"
      : dateObj.toLocaleTimeString("vi-VN"),
    fullTime: Number.isNaN(dateObj.getTime())
      ? "--"
      : dateObj.toLocaleString("vi-VN"),
  };
}

function getFinalStatus(sensor, ai) {
  return String(
    ai?.finalStatus || sensor?.finalStatus || sensor?.status || "NO_DATA"
  ).toUpperCase();
}

function getTypeFromStatus(status) {
  const value = String(status || "").toUpperCase();

  if (value === "DANGER") return "danger";
  if (value === "WARNING" || value === "ANOMALY") return "warning";
  if (value === "NORMAL") return "normal";

  return "no_data";
}

function getAIDetails(sensor, ai) {
  return [
    {
      label: "Ngưỡng an toàn",
      value: sensor?.ruleStatus || ai?.ruleStatus || "NOT_RUN",
      desc: "Kiểm tra thông số theo ngưỡng môi trường.",
    },
    {
      label: "Dấu hiệu bất thường",
      value: sensor?.anomalyStatus || ai?.anomalyStatus || "NOT_RUN",
      desc: "Phát hiện mẫu dữ liệu bất thường.",
    },
    {
      label: "Đánh giá AI",
      value: sensor?.mlStatus || ai?.mlStatus || "NOT_RUN",
      desc: "Phân loại mức độ môi trường.",
    },
    {
      label: "Kết luận cuối",
      value: sensor?.finalStatus || ai?.finalStatus || sensor?.status || "NO_DATA",
      desc: "Trạng thái dùng để cảnh báo.",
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

function getRiskScore(sensor, ai) {
  const status = getFinalStatus(sensor, ai);

  if (status === "NO_DATA") return null;
  if (status === "DANGER") return 86;
  if (status === "WARNING" || status === "ANOMALY") return 58;

  return 18;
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
    sensor.dissolvedOxygen ??
    sensor.oxygen ??
    sensor.doValue ??
    sensor.do_value ??
    null
  );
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

  riskBox: {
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

  futureBox: {
    background: "white",
    padding: "22px",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    marginBottom: "18px",
  },

  futureGrid: {
    marginTop: "14px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "12px",
  },

  futureItem: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "14px",
    display: "grid",
    gap: "6px",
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

  timeline: {
    display: "grid",
    gap: "14px",
  },

  timelineItem: {
    display: "grid",
    gridTemplateColumns: "18px 1fr",
    gap: "14px",
  },

  timelineDot: {
    width: "14px",
    height: "14px",
    borderRadius: "50%",
    marginTop: "8px",
  },

  timelineContent: {
    padding: "16px",
    borderRadius: "16px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  timelineTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap",
  },

  time: {
    color: "#2563eb",
    fontWeight: "800",
    fontSize: "13px",
  },

  logTitle: {
    margin: "10px 0 6px",
    color: "#0f172a",
    fontSize: "16px",
    fontWeight: "900",
  },

  logDesc: {
    margin: 0,
    color: "#475569",
    lineHeight: "1.5",
  },

  logMeta: {
    display: "flex",
    gap: "12px",
    flexWrap: "wrap",
    marginTop: "12px",
    color: "#64748b",
    fontSize: "13px",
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