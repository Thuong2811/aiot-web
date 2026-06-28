// src/pages/admin/AdminDashboard.js

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DEVICE_ID,
  getUsers,
  getDevices,
  getPonds,
  getSensorData,
  getSensorHistory,
} from "../../api";

export default function AdminDashboard() {
  
  const [users, setUsers] = useState([]);
  const [devices, setDevices] = useState([]);
  const [ponds, setPonds] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [latestAlerts, setLatestAlerts] = useState([]);
  const [sensor, setSensor] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

const load = useCallback(async ({ showLoading = false } = {}) => {
  try {
    showLoading ? setLoading(true) : setRefreshing(true);
    setError("");

    const [userList, deviceList, pondList] = await Promise.all([
      getUsers().catch(() => []),
      getDevices().catch(() => []),
      getPonds().catch(() => []),
    ]);

    const safeUsers = Array.isArray(userList) ? userList : [];
    const safeDevices = normalizeDeviceList(
      Array.isArray(deviceList) ? deviceList : []
    );
    const safePonds = Array.isArray(pondList) ? pondList : [];

    const sensorDevices = safeDevices.filter(
      (device) => device.group === "sensor" || device.type === "Sensor"
    );

    const currentDeviceId =
      selectedDeviceId ||
      sensorDevices[0]?.backendDeviceId ||
      sensorDevices[0]?.deviceId ||
      DEVICE_ID;

    if (!selectedDeviceId && currentDeviceId) {
      setSelectedDeviceId(currentDeviceId);
    }

    const [latestSensor, historyList] = await Promise.all([
      getSensorData(currentDeviceId).catch(() => null),
      getSensorHistory(50, currentDeviceId).catch(() => []),
    ]);

    const safeHistory = Array.isArray(historyList) ? historyList : [];

    setUsers(safeUsers);
    setDevices(safeDevices);
    setPonds(safePonds);
    setSensor(latestSensor || null);
    setHistory(safeHistory);
    setLatestAlerts(
      buildAlerts(latestSensor, safeHistory, safeDevices).slice(0, 5)
    );
    setLastUpdated(new Date());
  } catch (err) {
    console.error("Lỗi AdminDashboard:", err);
    setError(err.message || "Không tải được dữ liệu dashboard.");
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
}, [selectedDeviceId]);

  useEffect(() => {
    load({ showLoading: true });
    const interval = setInterval(() => load({ showLoading: false }), 5000);
    return () => clearInterval(interval);
  }, [load]);

  const stats = useMemo(() => {
    const onlineDevices = devices.filter((d) => d.status === "online");
    const offlineDevices = devices.filter((d) => d.status !== "online");

    const dangerAlerts = latestAlerts.filter((a) => a.type === "danger");
    const warningAlerts = latestAlerts.filter((a) => a.type === "warning");

    const pendingUsers = users.filter((user) => {
      const status = String(
        user.status || user.accountStatus || user.approvalStatus || ""
      ).toUpperCase();

      return (
        status === "PENDING" ||
        status === "WAITING" ||
        user.approved === false ||
        user.enabled === false
      );
    });

    const roleCount = users.reduce(
      (acc, user) => {
        const role = String(user.role || "USER").toUpperCase();
        if (role === "ADMIN") acc.admin += 1;
        else if (role === "TECHNICIAN") acc.technician += 1;
        else acc.user += 1;
        return acc;
      },
      { admin: 0, technician: 0, user: 0 }
    );

    return {
      users: users.length,
      ponds: ponds.length,
      devices: devices.length,
      online: onlineDevices.length,
      offline: offlineDevices.length,
      alerts: latestAlerts.length,
      danger: dangerAlerts.length,
      warning: warningAlerts.length,
      pending: pendingUsers.length,
      roleCount,
      offlineDevices,
      pendingUsers,
    };
  }, [users, devices, ponds, latestAlerts]);
const physicalDevices = devices.filter(
  (device) => device.group === "sensor" || device.type === "Sensor"
);
  const finalStatus = getFinalStatus(sensor);
  const systemType = getTypeFromStatus(finalStatus, stats);
  const systemStatus = toUserStatus(finalStatus, stats);
  const systemColor = getStatusColor(systemType);
  const systemMessage = getSystemMessage(systemType, sensor);
  const actionText = getSmartRecommendation(sensor, systemType);

  const currentPondName = getPondNameByDeviceId(
    sensor?.deviceId || DEVICE_ID,
    devices
  );

  const trend = buildTrend(history);

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <div>
          <span style={styles.kicker}>Admin Dashboard</span>
          <h2 style={styles.title}>Trung tâm quản trị hệ thống AIoT</h2>
          <p style={styles.subtitle}>
            Theo dõi ao nuôi, thiết bị, người dùng, dữ liệu cảm biến và cảnh báo
            môi trường theo thời gian gần nhất.
          </p>
        </div>

        <div style={styles.headerRight}>
          <div
            style={{
              ...styles.systemBadge,
              background: `${systemColor}22`,
              borderColor: "rgba(255,255,255,0.28)",
            }}
          >
            {systemStatus}
          </div>

          <button
            type="button"
            style={{
              ...styles.refreshButton,
              opacity: refreshing ? 0.7 : 1,
              cursor: refreshing ? "not-allowed" : "pointer",
            }}
            disabled={refreshing}
            onClick={() => load({ showLoading: false })}
          >
            {refreshing ? "Đang tải..." : "Tải lại"}
          </button>
        </div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}
            <div style={styles.filterBox}>
  <div>
    <p style={styles.overviewLabel}>Chọn ao / thiết bị cần xem</p>
    <h3 style={styles.filterTitle}>Dữ liệu môi trường theo từng ao</h3>
  </div>

  <select
    style={styles.select}
    value={selectedDeviceId}
    onChange={(e) => setSelectedDeviceId(e.target.value)}
  >
    {physicalDevices.map((device) => {
      const deviceId = device.backendDeviceId || device.deviceId;
      const pondName = device.pondName || device.pond || "Ao chưa xác định";

      return (
        <option key={deviceId} value={deviceId}>
          {pondName} - {device.name || deviceId}
        </option>
      );
    })}
  </select>
</div>
      <div style={styles.grid}>
        <Card title="Người dùng" value={stats.users} icon="👥" color="#2563eb" />
        <Card title="Ao nuôi" value={stats.ponds} icon="🦐" color="#0f766e" />
        <Card title="Thiết bị" value={stats.devices} icon="📡" color="#0891b2" />
        <Card title="Online" value={stats.online} icon="🟢" color="#16a34a" />
        <Card title="Offline" value={stats.offline} icon="🔴" color="#dc2626" />
        <Card title="Cảnh báo" value={stats.alerts} icon="⚠️" color="#d97706" />
        <Card title="Chờ duyệt" value={stats.pending} icon="📝" color="#7c3aed" />
      </div>

      <div
        style={{
          ...styles.overviewBox,
          borderLeft: `8px solid ${systemColor}`,
        }}
      >
        <div>
          <p style={styles.overviewLabel}>Trạng thái hệ thống</p>
          <h2 style={{ ...styles.overviewTitle, color: systemColor }}>
            {systemMessage}
          </h2>
          <p style={styles.overviewDesc}>
            Cập nhật lúc {lastUpdated.toLocaleTimeString("vi-VN")}
            {" • "}
            {currentPondName}
            {" • Thiết bị "}
            {sensor?.deviceId || DEVICE_ID}
          </p>
        </div>

        <div style={styles.quickInfo}>
          <QuickInfo label="Thiết bị online" value={stats.online} />
          <QuickInfo label="Thiết bị offline" value={stats.offline} />
          <QuickInfo label="Cảnh báo nguy hiểm" value={stats.danger} />
        </div>
      </div>

      <div style={styles.contentGrid}>
        <section style={styles.box}>
          <div style={styles.boxHeader}>
            <div>
              <h3 style={styles.boxTitle}>Chỉ số môi trường hiện tại</h3>
              <p style={styles.boxDesc}>Dữ liệu mới nhất từ {currentPondName}.</p>
            </div>
            <span style={styles.timePill}>{sensor?.time || "--:--:--"}</span>
          </div>

          {sensor && sensor.status !== "NO_DATA" ? (
            <>
              <div style={styles.sensorGrid}>
                <SensorItem
                  label="Nhiệt độ"
                  value={sensor.temperature}
                  unit="°C"
                  status={getSensorStatus("temperature", sensor.temperature)}
                />
                <SensorItem
                  label="pH"
                  value={sensor.ph}
                  unit=""
                  status={getSensorStatus("ph", sensor.ph)}
                />
                <SensorItem
                  label="Độ mặn"
                  value={sensor.salinity}
                  unit="‰"
                  status={getSensorStatus("salinity", sensor.salinity)}
                />
                <SensorItem
                  label="Oxy hòa tan"
                  value={getDOValue(sensor)}
                  unit="mg/L"
                  status={getSensorStatus("oxygen", getDOValue(sensor))}
                />
              </div>

              <div style={styles.aiSummaryBox}>
                <h4 style={styles.aiSummaryTitle}>Kết quả đánh giá mới nhất</h4>
                <div style={styles.aiGrid}>
                  <AIBadge label="Ngưỡng" value={sensor.ruleStatus} />
                  <AIBadge label="Bất thường" value={sensor.anomalyStatus} />
                  <AIBadge label="AI" value={sensor.mlStatus} />
                  <AIBadge
                    label="Kết luận"
                    value={sensor.finalStatus || sensor.status}
                  />
                </div>

                <p style={styles.aiMessage}>
                  {cleanTechnicalMessage(sensor.aiMessage || sensor.message)}
                </p>

                <p style={styles.aiAction}>
                  <strong>Khuyến nghị:</strong> {actionText}
                </p>
              </div>
            </>
          ) : (
            <EmptyState text="Chưa có dữ liệu cảm biến mới nhất." />
          )}
        </section>

        <section style={styles.box}>
          <div style={styles.boxHeader}>
            <div>
              <h3 style={styles.boxTitle}>Cảnh báo mới nhất</h3>
              <p style={styles.boxDesc}>Các bản ghi WARNING/DANGER gần đây.</p>
            </div>
          </div>

          {latestAlerts.length === 0 ? (
            <EmptyState text="Hiện chưa có cảnh báo bất thường." />
          ) : (
            <div style={styles.alertList}>
              {latestAlerts.map((alert) => (
                <div key={alert.id} style={styles.alertItem}>
                  <div style={styles.alertTop}>
                    <span
                      style={{
                        ...styles.levelBadge,
                        ...getTypeStyle(alert.type),
                      }}
                    >
                      {alert.type === "danger" ? "Nguy hiểm" : "Cần theo dõi"}
                    </span>
                    <small style={styles.timeText}>{alert.time}</small>
                  </div>

                  <p style={styles.alertText}>
                    <strong>{alert.pond || "Ao chưa xác định"}</strong> -{" "}
                    {alert.alert}
                  </p>
                  <p style={styles.suggestion}>{alert.action}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div style={styles.bottomGrid}>
        <section style={styles.smallBox}>
          <h3 style={styles.boxTitle}>Xu hướng dữ liệu gần đây</h3>
          <p style={styles.boxDesc}>Tính theo {history.length} bản ghi mới nhất.</p>

          <div style={styles.trendGrid}>
            <TrendItem
  label="Nhiệt độ TB"
  value={trend.avgTemp}
  unit="°C"
/>

<TrendItem
  label="pH TB"
  value={trend.avgPh}
  unit=""
/>

<TrendItem
  label="Độ mặn TB"
  value={trend.avgSalinity}
  unit="‰"
/>

<TrendItem
  label="Oxy TB"
  value={trend.avgDO}
  unit="mg/L"
/>

<TrendItem
  label="Bản ghi bất thường"
  value={trend.badCount}
  unit=""
/>
          </div>
        </section>

        <section style={styles.smallBox}>
          <h3 style={styles.boxTitle}>Cơ cấu tài khoản</h3>

          <div style={styles.roleList}>
            <RoleRow label="Admin" value={stats.roleCount.admin} />
            <RoleRow label="Technician" value={stats.roleCount.technician} />
            <RoleRow label="User" value={stats.roleCount.user} />
          </div>
        </section>
      </div>

      <div style={styles.bottomGrid}>
        <section style={styles.smallBox}>
  <h3 style={styles.boxTitle}>Danh sách thiết bị hệ thống</h3>

  {physicalDevices.length === 0 ? (
    <EmptyState text="Chưa có thiết bị trong hệ thống." />
  ) : (
    <div style={styles.simpleList}>
      {physicalDevices.map((device) => (
        <div key={device.id || device.deviceId} style={styles.simpleItem}>
          <div>
            <strong>{device.name || device.deviceId}</strong>
            <br />
            <span>{device.pondName || device.pond || "Ao chưa xác định"}</span>
          </div>

          <span
            style={{
              ...styles.deviceStatus,
              background:
                device.status === "online" ? "#dcfce7" : "#fee2e2",
              color: device.status === "online" ? "#166534" : "#b91c1c",
            }}
          >
            {device.status === "online" ? "Online" : "Offline"}
          </span>
        </div>
      ))}
    </div>
  )}
</section>

        <section style={styles.smallBox}>
          <h3 style={styles.boxTitle}>User chờ duyệt</h3>

          {stats.pendingUsers.length === 0 ? (
            <EmptyState text="Không có tài khoản chờ duyệt." />
          ) : (
            <div style={styles.simpleList}>
              {stats.pendingUsers.slice(0, 5).map((user) => (
                <div key={user.id || user.username} style={styles.simpleItem}>
                  <strong>{user.fullName || user.name || user.username}</strong>
                  <span>{user.email || "Chưa có email"}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {loading && <p style={styles.loadingText}>Đang cập nhật dữ liệu...</p>}
    </div>
  );
}

function Card({ title, value, icon, color }) {
  return (
    <div style={styles.card}>
      <div style={{ ...styles.cardIcon, background: `${color}18`, color }}>
        {icon}
      </div>
      <div>
        <p style={styles.cardTitle}>{title}</p>
        <h3 style={{ ...styles.value, color }}>{value}</h3>
      </div>
    </div>
  );
}

function QuickInfo({ label, value }) {
  return (
    <div style={styles.quickItem}>
      <span>{value}</span>
      <p>{label}</p>
    </div>
  );
}

function SensorItem({ label, value, unit, status }) {
  const color = getStatusColor(status);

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
          ...styles.sensorStatus,
          background: `${color}18`,
          color,
        }}
      >
        {toSensorText(status)}
      </span>
    </div>
  );
}

function AIBadge({ label, value }) {
  const status = String(value || "NOT_RUN").toUpperCase();

  return (
    <div style={styles.aiBadgeBox}>
      <span>{label}</span>
      <strong style={{ color: getAIColor(status) }}>{toAIText(status)}</strong>
    </div>
  );
}

function TrendItem({ label, value, unit }) {
  return (
    <div style={styles.trendItem}>
      <p>{label}</p>
      <strong>
        {value} {unit}
      </strong>
    </div>
  );
}

function RoleRow({ label, value }) {
  return (
    <div style={styles.roleRow}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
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

function normalizeDeviceList(list) {
  if (!Array.isArray(list)) return [];

  return list.map((device) => ({
    ...device,
    status: normalizeConnectionStatus(device.status || device.connectionStatus),
  }));
}

function buildTrend(historyList) {
  const list = Array.isArray(historyList) ? historyList : [];

  const avg = (key) => {
    const values = list
      .map((item) => Number(item[key]))
      .filter((value) => !Number.isNaN(value));

    if (values.length === 0) return "--";

    return (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(
      2
    );
  };

  const badCount = list.filter((item) => {
    const status = String(item.finalStatus || item.status || "").toUpperCase();
    return ["WARNING", "DANGER", "ANOMALY"].includes(status);
  }).length;

 const avgDO = (() => {
  const values = list
    .map((item) =>
      Number(
        item.doValue ??
        item.dissolvedOxygen ??
        item.oxygen ??
        item.do_value
      )
    )
    .filter((value) => !Number.isNaN(value));

  if (values.length === 0) return "--";

  return (
    values.reduce((sum, value) => sum + value, 0) /
    values.length
  ).toFixed(2);
})();

return {
  avgTemp: avg("temperature"),
  avgPh: avg("ph"),
  avgSalinity: avg("salinity"),
  avgDO,
  badCount,
};
}

function buildAlerts(latestSensor, historyList, devices = []) {
  const result = [];

  if (latestSensor) {
    const latestAlert = mapReadingToAlert(latestSensor, "latest", devices);
    if (latestAlert) result.push(latestAlert);
  }

  historyList.forEach((item, index) => {
    const alert = mapReadingToAlert(item, `history-${index}`, devices);
    if (alert) result.push(alert);
  });

  const uniqueMap = new Map();

  result.forEach((item) => {
    const key = `${item.type}-${item.time}-${item.alert}`;
    if (!uniqueMap.has(key)) uniqueMap.set(key, item);
  });

  return [...uniqueMap.values()].sort((a, b) => b.rawTime - a.rawTime);
}

function mapReadingToAlert(item, fallbackId, devices = []) {
  const finalStatus = String(item.finalStatus || item.status || "").toUpperCase();

  if (!["WARNING", "DANGER", "ANOMALY"].includes(finalStatus)) return null;

  const rawTime =
    item.createdAt || item.updatedAt || item.timestamp || item.measuredAt || new Date();

  const date = new Date(rawTime);
  const validDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const type = finalStatus === "DANGER" ? "danger" : "warning";

  const deviceId = item.deviceId || DEVICE_ID;
  const pondName = getPondNameByDeviceId(deviceId, devices, item);

  return {
    id: item.id || item.latestReadingId || fallbackId,
    type,
    pond: pondName,
    alert:
      cleanTechnicalMessage(item.aiMessage || item.message) ||
      `Hệ thống phát hiện trạng thái ${toAIText(finalStatus)}.`,
    action: getSmartRecommendation(item, type),
    time: validDate.toLocaleString("vi-VN"),
    rawTime: validDate.getTime(),
  };
}

function getPondNameByDeviceId(deviceId, devices = [], sensorData = {}) {
  const matchedDevice = devices.find((device) => {
    const currentDeviceId =
      device.backendDeviceId || device.deviceId || device.raw?.deviceId || "";

    return String(currentDeviceId) === String(deviceId);
  });

  return (
    sensorData?.pondName ||
    sensorData?.pond ||
    matchedDevice?.pondName ||
    matchedDevice?.pond ||
    matchedDevice?.raw?.pondName ||
    matchedDevice?.raw?.pond?.name ||
    matchedDevice?.raw?.pond?.pondName ||
    (sensorData?.pondId ? `Ao ${sensorData.pondId}` : "") ||
    (matchedDevice?.pondId ? `Ao ${matchedDevice.pondId}` : "") ||
    "Ao chưa xác định"
  );
}

function getFinalStatus(sensor) {
  return String(sensor?.finalStatus || sensor?.status || "NO_DATA").toUpperCase();
}

function getTypeFromStatus(status, stats = {}) {
  const value = String(status || "").toUpperCase();

  if (value === "DANGER" || stats.danger > 0) return "danger";

  if (value === "WARNING" || value === "ANOMALY" || stats.warning > 0) {
    return "warning";
  }

  if (value === "NO_DATA") return "no_data";

  return "normal";
}

function toUserStatus(status, stats = {}) {
  const type = getTypeFromStatus(status, stats);

  if (type === "danger") return "Nguy hiểm";
  if (type === "warning") return "Cần theo dõi";
  if (type === "no_data") return "Chưa có dữ liệu";

  return "Ổn định";
}

function getSystemMessage(type) {
  if (type === "danger") return "Có cảnh báo nguy hiểm cần xử lý.";
  if (type === "warning") return "Có chỉ số môi trường cần theo dõi.";
  if (type === "no_data") return "Chưa có dữ liệu cảm biến mới nhất.";

  return "Hệ thống đang hoạt động ổn định.";
}

function cleanTechnicalMessage(message) {
  const text = String(message || "");

  if (
    text.toLowerCase().includes("ai service disabled") ||
    text.toLowerCase().includes("rule-based qcvn") ||
    text.toLowerCase().includes("ai service")
  ) {
    return "Hệ thống đang đánh giá theo ngưỡng môi trường hiện tại.";
  }

  return text || "Hệ thống đã đánh giá chất lượng nước theo dữ liệu mới nhất.";
}

function getSmartRecommendation(data, type) {
  const salinity = Number(data?.salinity);
  const oxygen = Number(getDOValue(data));
  const ph = Number(data?.ph);
  const temp = Number(data?.temperature);

  if (!Number.isNaN(salinity) && salinity > 35) {
    return "Độ mặn vượt ngưỡng. Cần kiểm tra ao, cân nhắc xả bớt nước và cấp nước ngọt để pha loãng.";
  }

  if (!Number.isNaN(salinity) && salinity > 30) {
    return "Độ mặn đang cao. Nên theo dõi sát và chuẩn bị phương án xử lý độ mặn.";
  }

  if (!Number.isNaN(oxygen) && oxygen < 3.5) {
    return "Oxy hòa tan thấp. Cần kiểm tra thiết bị bổ sung oxy hoặc tăng cường sục khí.";
  }

  if (!Number.isNaN(ph) && (ph < 7 || ph > 9)) {
    return "pH ngoài ngưỡng an toàn. Cần kiểm tra nguồn nước và xử lý cân bằng pH.";
  }

  if (!Number.isNaN(temp) && (temp < 18 || temp > 33)) {
    return "Nhiệt độ ngoài ngưỡng an toàn. Cần theo dõi điều kiện môi trường ao.";
  }

  if (type === "danger") return "Có chỉ số nguy hiểm. Admin cần kiểm tra ao và xử lý sớm.";
  if (type === "warning") return "Có chỉ số cần theo dõi. Tiếp tục giám sát các lần đo tiếp theo.";
  if (type === "no_data") return "Kiểm tra kết nối thiết bị hoặc chờ thiết bị gửi dữ liệu.";

  return "Các chỉ số hiện tại ổn định. Tiếp tục giám sát định kỳ.";
}

function normalizeConnectionStatus(status) {
  const value = String(status || "").toUpperCase();

  if (["ONLINE", "ACTIVE", "ON", "TRUE"].includes(value)) return "online";

  return "offline";
}

function getSensorStatus(type, value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) {
    return "no_data";
  }

  const number = Number(value);

  if (type === "temperature") {
    if (number > 33 || number < 18) return "danger";
    if (number > 30 || number < 24) return "warning";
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

function getStatusColor(type) {
  if (type === "danger") return "#dc2626";
  if (type === "warning") return "#d97706";
  if (type === "no_data") return "#64748b";

  return "#16a34a";
}

function getTypeStyle(type) {
  const color = getStatusColor(type);

  return {
    background: `${color}18`,
    color,
  };
}

function getAIColor(status) {
  const value = String(status || "").toUpperCase();

  if (value === "DANGER" || value === "ANOMALY") return "#dc2626";
  if (value === "WARNING") return "#d97706";
  if (value === "NORMAL") return "#16a34a";

  return "#64748b";
}

function toAIText(status) {
  const value = String(status || "NOT_RUN").toUpperCase();

  if (value === "NORMAL") return "Ổn định";
  if (value === "WARNING") return "Cần theo dõi";
  if (value === "DANGER") return "Nguy hiểm";
  if (value === "ANOMALY") return "Bất thường";
  if (value === "NO_DATA") return "Chưa có dữ liệu";

  return "Chưa chạy";
}

function toSensorText(status) {
  if (status === "danger") return "Nguy hiểm";
  if (status === "warning") return "Theo dõi";
  if (status === "no_data") return "Chưa có";

  return "Ổn định";
}

function getDOValue(data) {
  if (!data) return null;

  return data.doValue ?? data.dissolvedOxygen ?? data.oxygen ?? data.do_value ?? null;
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
    alignItems: "center",
    gap: "18px",
    marginBottom: "18px",
    boxShadow: "0 16px 34px rgba(15,23,42,0.14)",
  },

  headerRight: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    flexWrap: "wrap",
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

  systemBadge: {
    padding: "9px 13px",
    borderRadius: "999px",
    border: "1px solid transparent",
    fontWeight: "900",
    fontSize: "13px",
    color: "white",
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

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
    gap: "14px",
    marginBottom: "18px",
  },

  card: {
    background: "white",
    padding: "16px",
    borderRadius: "18px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  cardIcon: {
    width: "48px",
    height: "48px",
    borderRadius: "15px",
    display: "grid",
    placeItems: "center",
    fontSize: "24px",
  },

  cardTitle: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "800",
  },

  value: {
    margin: "4px 0 0",
    fontSize: "26px",
    fontWeight: "950",
  },

  overviewBox: {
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

  overviewLabel: {
    margin: 0,
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "800",
  },

  overviewTitle: {
    margin: "7px 0",
    fontSize: "26px",
    fontWeight: "950",
  },

  overviewDesc: {
    margin: 0,
    color: "#475569",
    fontSize: "14px",
    lineHeight: "1.55",
  },

  quickInfo: {
    display: "flex",
    gap: "12px",
    flexWrap: "wrap",
  },

  quickItem: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "14px",
    minWidth: "120px",
    textAlign: "center",
  },

  contentGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "18px",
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

  sensorStatus: {
    padding: "7px 11px",
    borderRadius: "999px",
    fontWeight: "800",
    fontSize: "12px",
    whiteSpace: "nowrap",
  },

  aiSummaryBox: {
    marginTop: "16px",
    padding: "16px",
    borderRadius: "16px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  aiSummaryTitle: {
    margin: "0 0 12px",
    color: "#0f172a",
  },

  aiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
    gap: "10px",
  },

  aiBadgeBox: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "10px",
    display: "grid",
    gap: "5px",
    color: "#64748b",
    fontSize: "12px",
  },

  aiMessage: {
    margin: "12px 0 0",
    color: "#475569",
    lineHeight: "1.5",
    fontSize: "14px",
  },

  aiAction: {
    margin: "8px 0 0",
    color: "#334155",
    lineHeight: "1.5",
    fontSize: "14px",
  },

  alertList: {
    display: "grid",
    gap: "12px",
  },

  alertItem: {
    padding: "15px",
    borderRadius: "16px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  alertTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    alignItems: "center",
  },

  levelBadge: {
    padding: "6px 10px",
    borderRadius: "999px",
    fontWeight: "800",
    fontSize: "12px",
  },

  timeText: {
    color: "#64748b",
  },

  alertText: {
    margin: "10px 0 6px",
    color: "#0f172a",
  },

  suggestion: {
    margin: 0,
    color: "#64748b",
    fontSize: "14px",
  },

  bottomGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "18px",
    marginTop: "18px",
  },

  smallBox: {
    background: "white",
    padding: "22px",
    borderRadius: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
  },

 trendGrid: {
  display: "grid",
  gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
  gap: "12px",
  marginTop: "16px",
},

trendItem: {
  background: "#f8fafc",
  border: "1px solid #e2e8f0",
  borderRadius: "14px",
  padding: "14px",
  minHeight: "86px",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
},

  roleList: {
    display: "grid",
    gap: "12px",
    marginTop: "16px",
  },

  roleRow: {
    display: "flex",
    justifyContent: "space-between",
    padding: "13px 14px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
  },

  simpleList: {
    display: "grid",
    gap: "10px",
    marginTop: "14px",
  },

  simpleItem: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    padding: "13px 14px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    color: "#334155",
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
filterBox: {
  background: "white",
  padding: "18px 22px",
  borderRadius: "20px",
  border: "1px solid #e2e8f0",
  boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "16px",
  marginBottom: "18px",
},

filterTitle: {
  margin: "6px 0 0",
  fontSize: "20px",
  fontWeight: "900",
},

select: {
  minWidth: "260px",
  padding: "12px 14px",
  borderRadius: "12px",
  border: "1px solid #cbd5e1",
  fontWeight: "800",
  color: "#0f172a",
  background: "white",
},

deviceStatus: {
  padding: "7px 11px",
  borderRadius: "999px",
  fontWeight: "900",
  fontSize: "12px",
  alignSelf: "center",
},
  loadingText: {
    marginTop: "14px",
    color: "#64748b",
    fontSize: "14px",
  },
};