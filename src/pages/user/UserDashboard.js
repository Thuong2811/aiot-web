// src/pages/user/UserDashboard.js

import { useEffect, useMemo, useState } from "react";
import {
  DEVICE_ID,
  getSensorData,
  getAIResult,
  subscribeDeviceRealtime,
} from "../../api";

import {
  Chart as ChartJS,
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Legend,
  Tooltip,
  Filler,
} from "chart.js";

import { Line } from "react-chartjs-2";

ChartJS.register(
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Legend,
  Tooltip,
  Filler
);

export default function UserDashboard() {
  const [data, setData] = useState(null);
  const [ai, setAI] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [errorMessage, setErrorMessage] = useState("");

  const [chartData, setChartData] = useState({
    labels: [],
    datasets: [
      makeDataset("Nhiệt độ", "#ef4444"),
      makeDataset("pH", "#2563eb"),
      makeDataset("Độ mặn", "#0f766e"),
      makeDataset("DO", "#7c3aed"),
    ],
  });
  const applySensorData = async (sensorData) => {
    const aiResult = await getAIResult(sensorData);

    setData(sensorData || null);
    setAI(aiResult || null);
    setLastUpdated(new Date());

    if (sensorData && sensorData.status !== "NO_DATA") {
      const time = new Date().toLocaleTimeString("vi-VN");

      setChartData((prev) => ({
        labels: [...prev.labels, time].slice(-10),
        datasets: [
          {
            ...prev.datasets[0],
            data: [
              ...prev.datasets[0].data,
              toChartValue(sensorData.temperature),
            ].slice(-10),
          },
          {
            ...prev.datasets[1],
            data: [
              ...prev.datasets[1].data,
              toChartValue(sensorData.ph),
            ].slice(-10),
          },
          {
            ...prev.datasets[2],
            data: [
              ...prev.datasets[2].data,
              toChartValue(sensorData.salinity),
            ].slice(-10),
          },
          {
            ...prev.datasets[3],
            data: [
              ...prev.datasets[3].data,
              toChartValue(getDOValue(sensorData)),
            ].slice(-10),
          },
        ],
      }));
    }
  };
    useEffect(() => {
    let mounted = true;

    const loadInitialData = async () => {
      try {
        setLoading(true);
        setErrorMessage("");

        const sensorData = await getSensorData(DEVICE_ID);

        if (!mounted) return;

        await applySensorData(sensorData);
      } catch (error) {
        console.error("Lỗi tải UserDashboard:", error);
        setErrorMessage(
          "Không tải được dữ liệu. Kiểm tra backend, token đăng nhập hoặc kết nối mạng."
        );
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadInitialData();

    const unsubscribe = subscribeDeviceRealtime(DEVICE_ID, {
      onConnected: () => {
        console.log("Dashboard đã kết nối WebSocket");
      },

      onReading: async (sensorData) => {
        if (!mounted) return;

        console.log("Realtime reading:", sensorData);

        setLoading(false);
        setErrorMessage("");
        await applySensorData(sensorData);
      },

      onAlert: (alert) => {
        console.log("Realtime alert:", alert);
      },

      onRelays: (relays) => {
        console.log("Realtime relays:", relays);
      },

      onError: (error) => {
        console.error("WebSocket dashboard error:", error);
      },
    });

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, []);

  const overall = useMemo(() => getOverallStatus(data, ai), [data, ai]);
  const riskScore = useMemo(() => getRiskScore(data, ai), [data, ai]);
  const doValue = getDOValue(data);

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: "index",
      intersect: false,
    },
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          usePointStyle: true,
          boxWidth: 8,
          color: "#475569",
          font: {
            size: 12,
            weight: "700",
          },
        },
      },
      tooltip: {
        backgroundColor: "#0f172a",
        titleColor: "#ffffff",
        bodyColor: "#e2e8f0",
        padding: 12,
        cornerRadius: 12,
      },
    },
    scales: {
      y: {
        grid: {
          color: "#eef2f7",
        },
        ticks: {
          color: "#64748b",
        },
      },
      x: {
        grid: {
          display: false,
        },
        ticks: {
          color: "#64748b",
          maxRotation: 0,
        },
      },
    },
  };

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
  <div style={styles.heroContent}>
    <div>
      <div style={styles.kicker}>
        AIOT AQUACULTURE MONITORING
      </div>

      <h1 style={styles.heroTitle}>
        {overall.label}
      </h1>

      <p style={styles.heroMessage}>
        {overall.message}
      </p>

      <p style={styles.heroRecommend}>
        <b>Khuyến nghị:</b>{" "}
        {ai?.action ||
          data?.recommendedAction ||
          getDefaultRecommendation(overall.label)}
      </p>

      <div style={styles.heroTags}>
        <span style={styles.heroTag}>
          {data?.pondName || "Ao 1"}
        </span>

        <span
          style={{
            ...styles.heroTag,
            background: `${overall.color}25`,
            color: "#fff",
          }}
        >
          {loading ? "Đang tải" : overall.label}
        </span>

        <span style={styles.heroTag}>
          {lastUpdated.toLocaleTimeString("vi-VN")}
        </span>
      </div>
    </div>

    <div style={styles.riskBoxHero}>
      <span>Mức rủi ro</span>

      <strong>
        {riskScore === "--"
          ? "--"
          : `${riskScore}%`}
      </strong>

      <small>Cập nhật mới nhất</small>
    </div>
  </div>
</div>

      {errorMessage && <div style={styles.errorBox}>{errorMessage}</div>}



      <div style={styles.sensorGrid}>
        <SensorCard
          title="Nhiệt độ"
          value={data?.temperature}
          unit="°C"
          type="temperature"
          safeRange="18–33°C"
          icon="🌡️"
        />

        <SensorCard
          title="pH"
          value={data?.ph}
          unit=""
          type="ph"
          safeRange="7.0–9.0"
          icon="🧪"
        />

        <SensorCard
          title="Độ mặn"
          value={data?.salinity}
          unit="‰"
          type="salinity"
          safeRange="5–35‰"
          icon="🌊"
        />

        <SensorCard
          title="Oxy hòa tan"
          value={doValue}
          unit="mg/L"
          type="oxygen"
          safeRange="≥ 3.5 mg/L"
          icon="💧"
        />
      </div>

      <div style={styles.contentGrid}>
        <div style={styles.chartCard}>
          <div style={styles.sectionHeader}>
            <div>
              <h3 style={styles.sectionTitle}>Biểu đồ cảm biến realtime</h3>
              <p style={styles.sectionSub}>10 lần cập nhật gần nhất từ backend.</p>
            </div>

            <span style={styles.liveBadge}>LIVE</span>
          </div>

          <div style={styles.chartInner}>
            <Line data={chartData} options={chartOptions} />
          </div>
        </div>

        <div style={styles.sideColumn}>
         <div style={styles.panel}>
  <div style={styles.sectionHeader}>
    <div>
      <h3 style={styles.sectionTitle}>Đánh giá hệ thống</h3>
      <p style={styles.sectionSub}>
        Hệ thống tự động đánh giá chất lượng nước và đưa ra mức cảnh báo.
      </p>
    </div>

    <span
      style={{
        ...styles.aiBadge,
        background: `${overall.color}18`,
        color: overall.color,
      }}
    >
      {overall.label}
    </span>
  </div>

  <div style={styles.statusGrid}>
    <MiniStatus label="Ngưỡng an toàn" value={toUserStatus(data?.ruleStatus)} />
    <MiniStatus label="Bất thường" value={toUserStatus(data?.anomalyStatus)} />
    <MiniStatus label="Đánh giá AI" value={toUserStatus(data?.mlStatus)} />
    <MiniStatus label="Kết luận" value={overall.label} />
  </div>
</div>

          <div style={styles.panel}>
            <h3 style={styles.sectionTitle}>Khuyến nghị xử lý</h3>

            <div style={styles.recommendBox}>
              <strong>{getRecommendationTitle(overall.label)}</strong>
              <p>
                {ai?.action ||
                  data?.recommendedAction ||
                  getDefaultRecommendation(overall.label)}
              </p>
            </div>

            <p style={styles.noteText}>
              Dashboard này chỉ hiển thị phát hiện bất thường hiện tại, không giả
              lập dự báo 24 giờ bằng dữ liệu random.
            </p>
          </div>

          <div style={styles.panel}>
            <h3 style={styles.sectionTitle}>Thông tin dữ liệu</h3>

            <div style={styles.infoList}>
              <InfoRow label="Thiết bị" value={data?.deviceId || "device_01"} />
              <InfoRow label="Reading ID" value={data?.latestReadingId || data?.id || "--"} />
              <InfoRow label="Cập nhật" value={data?.fullTime || "--"} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SensorCard({ title, value, unit, type, safeRange, icon }) {
  const color = getSensorColor(type, value);
  const status = getSensorStatus(type, value);

  return (
    <div style={styles.sensorCard}>
      <div style={styles.sensorHeader}>
        <div style={{ ...styles.iconBox, background: `${color}16` }}>{icon}</div>

        <span
          style={{
            ...styles.sensorStatus,
            background: `${color}16`,
            color,
          }}
        >
          {status}
        </span>
      </div>

      <h3 style={styles.sensorTitle}>{title}</h3>

      <div style={styles.sensorValue}>
        {formatValue(value)}
        <span>{unit}</span>
      </div>

      <p style={styles.safeRange}>Ngưỡng: {safeRange}</p>

      <div style={styles.progress}>
        <div
          style={{
            ...styles.progressFill,
            width: `${getSensorPercent(type, value)}%`,
            background: color,
          }}
        />
      </div>
    </div>
  );
}

function MiniStatus({ label, value }) {
  const normalized = String(value || "NOT_RUN").toUpperCase();
  const color = getStatusColor(normalized);

  return (
    <div style={styles.miniStatus}>
      <span>{label}</span>
      <strong style={{ color }}>{normalized}</strong>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div style={styles.infoRow}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function makeDataset(label, color) {
  return {
    label,
    data: [],
    borderColor: color,
    backgroundColor: `${color}18`,
    fill: false,
    tension: 0.35,
    pointRadius: 3,
    pointHoverRadius: 5,
  };
}

function getOverallStatus(data, ai) {
  if (!data || data.status === "NO_DATA") {
    return {
      label: "Chưa có dữ liệu",
      color: "#64748b",
      message: "Hệ thống chưa nhận được dữ liệu mới nhất từ thiết bị.",
    };
  }

  const finalStatus = String(
    ai?.finalStatus || data?.finalStatus || data?.status || "NORMAL"
  ).toUpperCase();

  if (finalStatus === "DANGER") {
    return {
      label: "Nguy hiểm",
      color: "#dc2626",
      message:
        ai?.alert ||
        data?.message ||
        "Backend phát hiện môi trường ao đang ở mức nguy hiểm.",
    };
  }

  if (finalStatus === "WARNING" || finalStatus === "ANOMALY") {
    return {
      label: "Cần theo dõi",
      color: "#d97706",
      message:
        ai?.alert ||
        data?.message ||
        "Một số chỉ số môi trường có dấu hiệu bất thường.",
    };
  }

  return {
    label: "Ổn định",
    color: "#16a34a",
    message:
      ai?.alert ||
      data?.message ||
      "Các chỉ số môi trường đang nằm trong vùng an toàn.",
  };
}

function getRiskScore(data, ai) {
  if (!data || data.status === "NO_DATA") return "--";

  const finalStatus = String(
    ai?.finalStatus || data?.finalStatus || data?.status || "NORMAL"
  ).toUpperCase();

  if (finalStatus === "DANGER") return 86;
  if (finalStatus === "WARNING" || finalStatus === "ANOMALY") return 58;

  let score = 15;

  const temp = Number(data.temperature);
  const ph = Number(data.ph);
  const salinity = Number(data.salinity);
  const oxygen = Number(getDOValue(data));

  if (!Number.isNaN(temp)) {
    if (temp < 18 || temp > 33) score += 25;
    else if (temp < 24 || temp > 30) score += 10;
  }

  if (!Number.isNaN(ph)) {
    if (ph < 7.0 || ph > 9.0) score += 25;
    else if (ph < 7.2 || ph > 8.8) score += 10;
  }

  if (!Number.isNaN(salinity)) {
    if (salinity < 5 || salinity > 35) score += 25;
    else if (salinity > 30) score += 10;
  }

  if (!Number.isNaN(oxygen)) {
    if (oxygen < 3.5) score += 25;
    else if (oxygen < 5) score += 10;
  }

  return Math.min(score, 100);
}

function getBackendStatus(data, ai) {
  return String(
    ai?.finalStatus || data?.finalStatus || data?.status || "NO_DATA"
  ).toUpperCase();
}

function getRecommendationTitle(status) {
  if (status === "Nguy hiểm") return "Cần xử lý ngay";
  if (status === "Cần theo dõi") return "Theo dõi sát";
  if (status === "Chưa có dữ liệu") return "Kiểm tra thiết bị";
  return "Vận hành bình thường";
}

function getDefaultRecommendation(status) {
  if (status === "Nguy hiểm") {
    return "Cần kiểm tra ao, xem chỉ số vượt ngưỡng và xử lý theo cảnh báo backend.";
  }

  if (status === "Cần theo dõi") {
    return "Tiếp tục theo dõi pH, độ mặn, nhiệt độ và DO trong các lần đo tiếp theo.";
  }

  if (status === "Chưa có dữ liệu") {
    return "Kiểm tra kết nối thiết bị, MQTT hoặc thời điểm gửi dữ liệu của Arduino.";
  }

  return "Duy trì giám sát định kỳ, chưa cần xử lý khẩn cấp.";
}

function getSensorColor(type, value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return "#94a3b8";
  }

  const number = Number(value);

  if (type === "temperature") {
    if (number < 18 || number > 33) return "#dc2626";
    if (number < 24 || number > 30) return "#d97706";
    return "#16a34a";
  }

  if (type === "ph") {
    if (number < 7.0 || number > 9.0) return "#dc2626";
    if (number < 7.2 || number > 8.8) return "#d97706";
    return "#16a34a";
  }

  if (type === "salinity") {
    if (number < 5 || number > 35) return "#dc2626";
    if (number > 30) return "#d97706";
    return "#16a34a";
  }

  if (type === "oxygen") {
    if (number < 3.5) return "#dc2626";
    if (number < 5) return "#d97706";
    return "#16a34a";
  }

  return "#16a34a";
}

function getSensorStatus(type, value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return "--";
  }

  const color = getSensorColor(type, value);

  if (type === "oxygen") {
    if (color === "#dc2626") return "Thiếu oxy";
    if (color === "#d97706") return "Theo dõi";
    return "Tốt";
  }

  if (color === "#dc2626") return "Nguy hiểm";
  if (color === "#d97706") return "Cảnh báo";
  return "Ổn định";
}

function getSensorPercent(type, value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return 0;
  }

  const number = Number(value);

  if (type === "temperature") return clamp((number / 40) * 100);
  if (type === "ph") return clamp((number / 14) * 100);
  if (type === "salinity") return clamp((number / 40) * 100);
  if (type === "oxygen") return clamp((number / 10) * 100);

  return 0;
}

function getStatusColor(status) {
  const normalized = String(status || "").toUpperCase();

  if (normalized === "DANGER" || normalized === "ANOMALY") return "#dc2626";
  if (normalized === "WARNING") return "#d97706";
  if (normalized === "NORMAL") return "#16a34a";
  return "#64748b";
}

function getDOValue(data) {
  if (!data) return null;

  return (
    data.dissolvedOxygen ??
    data.oxygen ??
    data.doValue ??
    data.do_value ??
    null
  );
}

function toChartValue(value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return null;
  }

  return Number(value);
}

function formatValue(value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return "--";
  }

  return Number(value).toFixed(2);
}

function clamp(value) {
  return Math.max(0, Math.min(100, value));
}
function toUserStatus(value) {
  const status = String(value || "NOT_RUN").toUpperCase();

  if (status === "NORMAL") return "Ổn định";
  if (status === "WARNING") return "Cần theo dõi";
  if (status === "DANGER") return "Nguy hiểm";
  if (status === "ANOMALY") return "Bất thường";

  return "Chưa có dữ liệu";
}
const styles = {
  page: {
    width: "100%",
    color: "#0f172a",
  },

  hero: {
    background: "linear-gradient(135deg,#022c43,#0f766e)",
    borderRadius: "30px",
    padding: "30px",
    marginBottom: "22px",
    color: "#fff",
    boxShadow: "0 20px 40px rgba(2,44,67,0.18)",
  },

  heroContent: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    flexWrap: "wrap",
  },

  heroTitle: {
    margin: "10px 0",
    fontSize: "clamp(28px, 5vw, 42px)",
    fontWeight: "900",
    lineHeight: "1.12",
  },

  heroMessage: {
    margin: 0,
    fontSize: "15px",
    lineHeight: "1.6",
    maxWidth: "700px",
    color: "rgba(255,255,255,.9)",
  },

  heroRecommend: {
    marginTop: "14px",
    fontSize: "14px",
    color: "rgba(255,255,255,.95)",
    lineHeight: "1.6",
  },

  heroTags: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "18px",
  },

  heroTag: {
    padding: "8px 14px",
    borderRadius: "999px",
    background: "rgba(255,255,255,.15)",
    border: "1px solid rgba(255,255,255,.18)",
    fontWeight: "700",
    fontSize: "13px",
  },

  riskBoxHero: {
    minWidth: "160px",
    height: "160px",
    borderRadius: "28px",
    background: "rgba(255,255,255,.12)",
    border: "1px solid rgba(255,255,255,.18)",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "10px",
    backdropFilter: "blur(12px)",
    flex: "0 0 auto",
  },

  kicker: {
    fontSize: "12px",
    letterSpacing: "0.08em",
    fontWeight: "800",
    opacity: 0.8,
  },

  title: {
    margin: 0,
    fontSize: "clamp(24px, 4vw, 32px)",
    fontWeight: "950",
    lineHeight: "1.2",
  },

  subtitle: {
    margin: "8px 0 0",
    fontSize: "14px",
    lineHeight: "1.6",
    maxWidth: "720px",
    color: "rgba(255,255,255,0.82)",
  },

  heroRight: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
    justifyContent: "flex-end",
  },

  pondBadge: {
    background: "rgba(255,255,255,0.16)",
    border: "1px solid rgba(255,255,255,0.22)",
    color: "white",
    padding: "8px 12px",
    borderRadius: "999px",
    fontWeight: "900",
    fontSize: "13px",
  },

  statusPill: {
    padding: "8px 12px",
    borderRadius: "999px",
    fontWeight: "950",
    fontSize: "13px",
  },

  timeText: {
    color: "rgba(255,255,255,0.82)",
    fontSize: "13px",
    fontWeight: "800",
  },

  errorBox: {
    background: "#fef2f2",
    color: "#b91c1c",
    border: "1px solid #fecaca",
    borderRadius: "16px",
    padding: "13px 15px",
    marginBottom: "18px",
    fontSize: "14px",
    fontWeight: "800",
  },

  overviewCard: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "28px",
    padding: "24px",
    marginBottom: "18px",
    display: "flex",
    justifyContent: "space-between",
    gap: "20px",
    alignItems: "center",
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.07)",
    flexWrap: "wrap",
  },

  overviewMain: {
    flex: "1 1 280px",
    minWidth: 0,
  },

  overviewTop: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginBottom: "12px",
  },

  pondBadgeLight: {
    background: "#f1f5f9",
    color: "#0f172a",
    padding: "8px 12px",
    borderRadius: "999px",
    fontWeight: "900",
    fontSize: "13px",
  },

  statusPillLight: {
    padding: "8px 12px",
    borderRadius: "999px",
    fontWeight: "950",
    fontSize: "13px",
  },

  overviewLabel: {
    fontSize: "13px",
    fontWeight: "900",
    opacity: 0.82,
  },

  overviewTitle: {
    margin: "0 0 8px",
    fontSize: "clamp(24px, 4vw, 34px)",
    fontWeight: "950",
    lineHeight: "1.18",
  },

  overviewMessage: {
    margin: 0,
    color: "#475569",
    fontSize: "15px",
    lineHeight: "1.6",
    maxWidth: "720px",
  },

  recommendText: {
    margin: "12px 0 0",
    color: "#334155",
    fontSize: "14px",
    lineHeight: "1.6",
  },

  scoreBox: {
    minWidth: "140px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "22px",
    padding: "18px",
    display: "grid",
    gap: "6px",
    textAlign: "center",
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "800",
    flex: "0 0 auto",
  },

  overviewMeta: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
    marginTop: "14px",
  },

  scoreCircle: {
    width: "118px",
    height: "118px",
    minWidth: "118px",
    borderRadius: "999px",
    background: "rgba(255,255,255,0.16)",
    border: "1px solid rgba(255,255,255,0.25)",
    display: "grid",
    placeItems: "center",
    textAlign: "center",
    padding: "10px",
  },

  sensorGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "15px",
    marginBottom: "18px",
  },

  sensorCard: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "24px",
    padding: "18px",
    boxShadow: "0 12px 28px rgba(15, 23, 42, 0.06)",
    minWidth: 0,
  },

  sensorHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "14px",
    gap: "10px",
  },

  iconBox: {
    width: "42px",
    height: "42px",
    borderRadius: "16px",
    display: "grid",
    placeItems: "center",
    fontSize: "21px",
    flexShrink: 0,
  },

  sensorStatus: {
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "950",
    whiteSpace: "nowrap",
  },

  sensorTitle: {
    margin: 0,
    color: "#64748b",
    fontSize: "14px",
    fontWeight: "850",
  },

  sensorValue: {
    marginTop: "6px",
    fontSize: "clamp(25px, 5vw, 32px)",
    color: "#0f172a",
    fontWeight: "950",
    wordBreak: "break-word",
  },

  safeRange: {
    margin: "4px 0 12px",
    color: "#64748b",
    fontSize: "12px",
    fontWeight: "700",
  },

  progress: {
    height: "9px",
    background: "#f1f5f9",
    borderRadius: "999px",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: "999px",
  },

  contentGrid: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.6fr) minmax(300px, 0.8fr)",
    gap: "18px",
    alignItems: "start",
  },

  chartCard: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "26px",
    padding: "22px",
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.06)",
    minWidth: 0,
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    alignItems: "flex-start",
    marginBottom: "16px",
    flexWrap: "wrap",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: "950",
    color: "#0f172a",
  },

  sectionSub: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: "1.45",
  },

  liveBadge: {
    background: "#dcfce7",
    color: "#15803d",
    padding: "7px 11px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "950",
  },

  chartInner: {
    height: "min(390px, 58vh)",
    minHeight: "260px",
  },

  sideColumn: {
    display: "flex",
    flexDirection: "column",
    gap: "15px",
    minWidth: 0,
  },

  panel: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "24px",
    padding: "18px",
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.06)",
    minWidth: 0,
  },

  aiBadge: {
    padding: "7px 11px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "950",
    whiteSpace: "nowrap",
  },

  statusGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
    gap: "10px",
  },

  miniStatus: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "12px",
    display: "grid",
    gap: "5px",
    fontSize: "12px",
    color: "#64748b",
    fontWeight: "850",
  },

  recommendBox: {
    marginTop: "12px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "14px",
    color: "#334155",
    lineHeight: "1.55",
    fontSize: "14px",
  },

  noteText: {
    margin: "10px 0 0",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: "1.5",
  },

  infoList: {
    marginTop: "12px",
    display: "grid",
    gap: "10px",
  },

  infoRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    padding: "10px 0",
    borderBottom: "1px solid #f1f5f9",
    fontSize: "13px",
    color: "#64748b",
    flexWrap: "wrap",
  },
};