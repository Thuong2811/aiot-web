// src/pages/technician/TechnicianLogs.js

import { useCallback, useEffect, useMemo, useState } from "react";
import { getDevices, getCommandHistory } from "../../api";

export default function TechnicianLogs() {
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState("all");
  const [keyword, setKeyword] = useState("");
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async ({ showLoading = false } = {}) => {
    try {
      if (showLoading) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      setError("");

      const rawDevices = await getDevices();
      const devices = normalizeRealDevices(rawDevices);
      const controllerIds = getControllerIds(devices);

      const statusLogs = buildStatusLogs(devices);

      const commandLogGroups = await Promise.all(
        controllerIds.map(async (deviceId) => {
          try {
            const history = await getCommandHistory(deviceId);
            return buildCommandLogs(history, devices, deviceId);
          } catch (err) {
            console.warn("Không lấy được lịch sử lệnh:", deviceId, err);
            return [];
          }
        })
      );

      const commandLogs = commandLogGroups.flat();

      const mergedLogs = [...commandLogs, ...statusLogs]
        .sort((a, b) => b.rawTime.getTime() - a.rawTime.getTime())
        .slice(0, 80);

      setLogs(mergedLogs);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Lỗi tải log kỹ thuật:", err);
      setError(err.message || "Không tải được nhật ký kỹ thuật.");
      setLogs([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadLogs({ showLoading: true });

    const interval = setInterval(() => {
      loadLogs({ showLoading: false });
    }, 5000);

    return () => clearInterval(interval);
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const matchLevel = filter === "all" || log.level === filter;

      const searchText = `${log.device} ${log.pond} ${log.technician} ${log.action} ${log.detail} ${log.source}`
        .toLowerCase()
        .trim();

      const matchKeyword =
        keyword.trim() === "" ||
        searchText.includes(keyword.toLowerCase().trim());

      return matchLevel && matchKeyword;
    });
  }, [logs, filter, keyword]);

  const stats = useMemo(() => {
    const total = logs.length;
    const info = logs.filter((log) => log.level === "info").length;
    const warning = logs.filter((log) => log.level === "warning").length;
    const errorCount = logs.filter((log) => log.level === "error").length;

    return {
      total,
      info,
      warning,
      error: errorCount
    };
  }, [logs]);

  const latestCritical = logs.find(
    (log) => log.level === "error" || log.level === "warning"
  );

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <div>
          <div style={styles.kicker}>TECHNICIAN LOGS</div>

          <h1 style={styles.title}>Nhật ký kỹ thuật hệ thống</h1>

          <p style={styles.subtitle}>
            Theo dõi lịch sử điều khiển relay, trạng thái kết nối thiết bị và
            sự kiện kỹ thuật dựa trên dữ liệu thật từ backend.
          </p>

          <div style={styles.heroMeta}>
            <span style={styles.metaPill}>Tổng log: {stats.total}</span>
            <span style={styles.metaPill}>Cảnh báo: {stats.warning}</span>
            <span style={styles.metaPill}>Lỗi: {stats.error}</span>
            <span style={styles.metaPill}>
              Cập nhật: {lastUpdated.toLocaleTimeString("vi-VN")}
            </span>
          </div>
        </div>

        <div style={styles.statusPanel}>
          <div style={styles.statusLabel}>Trạng thái nhật ký</div>

          <div style={styles.statusValue}>
            {stats.error > 0
              ? "Cần kiểm tra"
              : stats.warning > 0
              ? "Cần theo dõi"
              : "Ổn định"}
          </div>

          <p style={styles.statusText}>
            {latestCritical
              ? `${latestCritical.device}: ${latestCritical.detail}`
              : "Không có lỗi nghiêm trọng trong danh sách log hiện tại."}
          </p>

          <button
            type="button"
            style={{
              ...styles.refreshButton,
              opacity: refreshing ? 0.75 : 1,
              cursor: refreshing ? "not-allowed" : "pointer"
            }}
            onClick={() => loadLogs({ showLoading: false })}
            disabled={refreshing}
          >
            {refreshing ? "Đang làm mới..." : "Làm mới log"}
          </button>
        </div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      <div style={styles.statsGrid}>
        <StatCard
          title="Tổng log"
          value={stats.total}
          desc="Sự kiện hệ thống đã ghi nhận"
          icon="📄"
          color="#2563eb"
        />

        <StatCard
          title="Thông tin"
          value={stats.info}
          desc="Thiết bị và lệnh hoạt động bình thường"
          icon="✅"
          color="#16a34a"
        />

        <StatCard
          title="Cảnh báo"
          value={stats.warning}
          desc="Lệnh đang chờ hoặc cần theo dõi"
          icon="⚠️"
          color="#d97706"
        />

        <StatCard
          title="Lỗi"
          value={stats.error}
          desc="Thiết bị offline hoặc lệnh lỗi"
          icon="🚨"
          color="#dc2626"
        />
      </div>

      <div style={styles.toolbar}>
        <div style={styles.searchBox}>
          <span style={styles.searchIcon}>🔎</span>

          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm theo thiết bị, ao nuôi, relay, hành động..."
            style={styles.searchInput}
          />
        </div>

        <div style={styles.filterGroup}>
          <button
            type="button"
            style={{
              ...styles.filterButton,
              ...(filter === "all" ? styles.filterActive : {})
            }}
            onClick={() => setFilter("all")}
          >
            Tất cả
          </button>

          <button
            type="button"
            style={{
              ...styles.filterButton,
              ...(filter === "info" ? styles.filterActiveGreen : {})
            }}
            onClick={() => setFilter("info")}
          >
            Thông tin
          </button>

          <button
            type="button"
            style={{
              ...styles.filterButton,
              ...(filter === "warning" ? styles.filterActiveAmber : {})
            }}
            onClick={() => setFilter("warning")}
          >
            Cảnh báo
          </button>

          <button
            type="button"
            style={{
              ...styles.filterButton,
              ...(filter === "error" ? styles.filterActiveRed : {})
            }}
            onClick={() => setFilter("error")}
          >
            Lỗi
          </button>
        </div>
      </div>

      <div style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>Danh sách nhật ký</h2>

            <p style={styles.panelSub}>
              Hiển thị {filteredLogs.length} log theo bộ lọc hiện tại.
            </p>
          </div>

          <span style={styles.countBadge}>{filteredLogs.length} bản ghi</span>
        </div>

        <div style={styles.table}>
          <div style={{ ...styles.tableRow, ...styles.tableHead }}>
            <span>Thời gian</span>
            <span>Thiết bị</span>
            <span>Ao nuôi</span>
            <span>Hành động</span>
            <span>Mức độ</span>
          </div>

          {loading && logs.length === 0 ? (
            <div style={styles.emptyBox}>
              <div style={styles.emptyIcon}>⏳</div>
              <strong>Đang tải nhật ký...</strong>
              <p>Hệ thống đang đồng bộ dữ liệu từ backend.</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div style={styles.emptyBox}>
              <div style={styles.emptyIcon}>📭</div>
              <strong>Không có log phù hợp</strong>
              <p>Hãy thử đổi bộ lọc hoặc từ khóa tìm kiếm.</p>
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div key={log.id} style={styles.tableRow}>
                <div>
                  <strong style={styles.timeText}>{log.time}</strong>
                  <p style={styles.smallText}>Nguồn: {log.source}</p>
                </div>

                <div style={styles.deviceCell}>
                  <div
                    style={{
                      ...styles.deviceDot,
                      background:
                        log.status === "online" ? "#22c55e" : "#ef4444"
                    }}
                  />

                  <div>
                    <strong style={styles.deviceName}>{log.device}</strong>

                    <p style={styles.smallText}>
                      {log.status === "online"
                        ? "Online / Hoạt động"
                        : "Offline / Cần kiểm tra"}
                    </p>
                  </div>
                </div>

                <span style={styles.pondBadge}>{log.pond}</span>

                <div>
                  <strong style={styles.actionText}>{log.action}</strong>
                  <p style={styles.smallText}>{log.detail}</p>
                </div>

                <span
                  style={{
                    ...styles.levelBadge,
                    background: getLevelStyle(log.level).background,
                    color: getLevelStyle(log.level).color
                  }}
                >
                  {getLevelLabel(log.level)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================
   BUILD LOGS TỪ DỮ LIỆU THẬT
========================= */

function buildStatusLogs(devices) {
  const now = new Date();

  return devices.map((device) => {
    const status = normalizeConnectionStatus(device.status);
    const level = status === "offline" ? "error" : "info";

    const isRelay =
      device.group === "measurement" || device.group === "treatment";

    const action =
      status === "offline"
        ? "Phát hiện mất kết nối"
        : isRelay
        ? device.power
          ? "Relay đang bật"
          : "Relay đang tắt"
        : "Bộ cảm biến đang kết nối";

    const detail =
      status === "offline"
        ? "Thiết bị không phản hồi hoặc mất kết nối với backend."
        : isRelay
        ? `${getRelayLabel(device.relayNo)} hiện đang ${
            device.power ? "BẬT" : "TẮT"
          }.`
        : "Bộ cảm biến đang online và sẵn sàng gửi dữ liệu.";

    const rawTime = getValidDate(
      device.updatedAt ||
        device.lastSeenAt ||
        device.lastUpdated ||
        device.createdAt ||
        now
    );

    return {
      id: `status-${device.id || device.deviceId || device.backendDeviceId}-${
        rawTime.getTime()
      }`,
      time: rawTime.toLocaleString("vi-VN"),
      rawTime,
      device: device.name || getDeviceDisplayName(device),
      pond: getPondName(device),
      technician: "Technician",
      source: "Trạng thái thiết bị",
      action,
      level,
      status,
      detail
    };
  });
}

function buildCommandLogs(history, devices, deviceId) {
  const list = Array.isArray(history) ? history : [];

  return list.slice(0, 40).map((item, index) => {
    const relayNo = Number(item.relayNo || item.relay || item.channel || 0);

    const actionRaw = String(
      item.action ||
        item.command ||
        item.requestedAction ||
        item.targetState ||
        ""
    ).toUpperCase();

    const commandStatus = String(
      item.commandStatus ||
        item.status ||
        item.result ||
        item.ackStatus ||
        "UNKNOWN"
    ).toUpperCase();

    const actionText =
      actionRaw === "ON"
        ? "Bật relay"
        : actionRaw === "OFF"
        ? "Tắt relay"
        : "Điều khiển relay";

    const timeValue =
      item.createdAt ||
      item.timestamp ||
      item.time ||
      item.sentAt ||
      item.updatedAt ||
      new Date();

    const rawTime = getValidDate(timeValue);

    const matchedDevice = devices.find(
      (device) =>
        String(getControllerId(device)) === String(deviceId) &&
        Number(device.relayNo) === relayNo
    );

    const controllerDevice = devices.find(
      (device) => String(getControllerId(device)) === String(deviceId)
    );

    const status = normalizeConnectionStatus(
      matchedDevice?.status || controllerDevice?.status || "online"
    );

    const level = getCommandLevel(commandStatus);

    const source = getCommandSource(item);

    return {
      id:
        item.id ||
        `command-${deviceId}-${relayNo}-${rawTime.getTime()}-${index}`,
      time: rawTime.toLocaleString("vi-VN"),
      rawTime,
      device:
        matchedDevice?.name ||
        `${getRelayLabel(relayNo)} - ${deviceId}`,
      pond: getPondName(matchedDevice || controllerDevice || {}),
      technician:
        item.createdBy ||
        item.username ||
        item.user ||
        (source === "AI tự động" ? "AI_AUTO" : "Technician"),
      source,
      action: actionText,
      level,
      status,
      detail: `Relay ${relayNo || "--"}: ${getRelayLabel(
        relayNo
      )} nhận lệnh ${actionRaw || "UNKNOWN"} - trạng thái ${
        commandStatus || "UNKNOWN"
      }.`
    };
  });
}

function getCommandLevel(commandStatus) {
  const value = String(commandStatus || "").toUpperCase();

  if (
    value.includes("FAILED") ||
    value.includes("ERROR") ||
    value.includes("REJECTED")
  ) {
    return "error";
  }

  if (
    value.includes("PENDING") ||
    value.includes("WAITING") ||
    value.includes("PROCESSING")
  ) {
    return "warning";
  }

  return "info";
}

function getCommandSource(item) {
  const source = String(
    item.source || item.createdBy || item.commandSource || ""
  ).toUpperCase();

  if (source.includes("AI")) return "AI tự động";
  if (source.includes("ARDUINO") || source.includes("DEVICE")) return "Thiết bị";
  if (source.includes("USER")) return "Người dùng";
  if (source.includes("TECH")) return "Kỹ thuật viên";
  if (source.includes("ADMIN")) return "Quản trị viên";

  return "Lịch sử lệnh";
}

/* =========================
   CHUẨN HÓA, LỌC TRÙNG
========================= */

function normalizeRealDevices(rawDevices) {
  const list = Array.isArray(rawDevices) ? rawDevices : [];

  const validDevices = list
    .map((device) => {
      const relayNo = Number(device.relayNo || 0);

      const group =
        device.group ||
        (relayNo === 1 || relayNo === 2
          ? "measurement"
          : relayNo === 3 || relayNo === 4
          ? "treatment"
          : "sensor");

      return {
        ...device,
        group,
        status: normalizeConnectionStatus(
          device.status || device.connectionStatus
        ),
        name: device.name || getDeviceDisplayName({ ...device, group, relayNo }),
        relayNo: relayNo || device.relayNo
      };
    })
    .filter((device) => {
      const controllerId = getControllerId(device);

      if (!controllerId) return false;

      if (String(controllerId).toLowerCase().startsWith("pond_")) {
        return false;
      }

      return true;
    });

  const map = new Map();

  validDevices.forEach((device) => {
    const pondName = getPondName(device);

    let key = "";

    if (device.group === "sensor") {
      key = `${pondName}-sensor-${getControllerId(device)}`;
    } else if (device.relayNo) {
      key = `${pondName}-relay-${device.relayNo}`;
    } else {
      key =
        device.id ||
        device.deviceId ||
        device.backendDeviceId ||
        device.name;
    }

    if (!map.has(key)) {
      map.set(key, device);
    }
  });

  return [...map.values()].sort((a, b) => {
    const groupOrder = {
      sensor: 0,
      measurement: 1,
      treatment: 2
    };

    const groupA = groupOrder[a.group] ?? 9;
    const groupB = groupOrder[b.group] ?? 9;

    if (groupA !== groupB) return groupA - groupB;

    return Number(a.relayNo || 0) - Number(b.relayNo || 0);
  });
}

function getControllerIds(devices) {
  const sensorDevices = devices.filter((device) => device.group === "sensor");

  const sourceList = sensorDevices.length > 0 ? sensorDevices : devices;

  return [
    ...new Set(
      sourceList
        .map((device) => getControllerId(device))
        .filter(Boolean)
        .filter((id) => !String(id).toLowerCase().startsWith("pond_"))
        .filter((id) => !String(id).toLowerCase().includes("relay"))
    )
  ];
}

function getControllerId(device) {
  return device.backendDeviceId || device.deviceId || "";
}

function normalizeConnectionStatus(status) {
  const value = String(status || "").toUpperCase();

  if (value === "ONLINE" || value === "ACTIVE" || value === "ON") {
    return "online";
  }

  return "offline";
}

function getPondName(device) {
  return (
    device.pond ||
    device.pondName ||
    (device.pondId ? `Ao ${device.pondId}` : "Ao 1")
  );
}

function getDeviceDisplayName(device) {
  if (device.group === "sensor") return "Bộ cảm biến môi trường";

  if (Number(device.relayNo) === 1) return "Bơm lấy mẫu nước";
  if (Number(device.relayNo) === 2) return "Bơm xả mẫu nước";
  if (Number(device.relayNo) === 3) return "Bơm xả nước ao";
  if (Number(device.relayNo) === 4) return "Bơm cấp nước ngọt";

  return "Thiết bị không tên";
}

function getRelayLabel(relayNo) {
  switch (Number(relayNo)) {
    case 1:
      return "Bơm lấy mẫu nước";
    case 2:
      return "Bơm xả mẫu nước";
    case 3:
      return "Bơm xả nước ao";
    case 4:
      return "Bơm cấp nước ngọt";
    default:
      return "Relay không xác định";
  }
}

function getValidDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return new Date();
  }

  return date;
}

function getLevelLabel(level) {
  switch (level) {
    case "info":
      return "INFO";
    case "warning":
      return "WARNING";
    case "error":
      return "ERROR";
    default:
      return String(level || "UNKNOWN").toUpperCase();
  }
}

function getLevelStyle(level) {
  switch (level) {
    case "info":
      return {
        background: "#dcfce7",
        color: "#15803d"
      };
    case "warning":
      return {
        background: "#fef3c7",
        color: "#b45309"
      };
    case "error":
      return {
        background: "#fee2e2",
        color: "#dc2626"
      };
    default:
      return {
        background: "#e5e7eb",
        color: "#374151"
      };
  }
}

function StatCard({ title, value, desc, icon, color }) {
  return (
    <div style={styles.statCard}>
      <div
        style={{
          ...styles.statIcon,
          background: `${color}16`,
          color
        }}
      >
        {icon}
      </div>

      <div>
        <div style={styles.statValue}>{value}</div>
        <div style={styles.statTitle}>{title}</div>
        <p style={styles.statDesc}>{desc}</p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    width: "100%"
  },

  hero: {
    display: "grid",
    gridTemplateColumns: "1fr minmax(280px, 360px)",
    gap: "24px",
    padding: "28px",
    borderRadius: "24px",
    marginBottom: "22px",
    background:
      "linear-gradient(135deg, #0f172a 0%, #1e3a8a 48%, #0f766e 100%)",
    color: "white",
    boxShadow: "0 18px 40px rgba(15, 23, 42, 0.22)"
  },

  kicker: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: "999px",
    background: "rgba(255,255,255,0.14)",
    border: "1px solid rgba(255,255,255,0.24)",
    color: "#dbeafe",
    fontSize: "12px",
    fontWeight: "800",
    letterSpacing: "0.08em",
    marginBottom: "12px"
  },

  title: {
    margin: 0,
    fontSize: "32px",
    fontWeight: "850",
    lineHeight: "1.2"
  },

  subtitle: {
    margin: "10px 0 0",
    color: "rgba(255,255,255,0.82)",
    fontSize: "15px",
    lineHeight: "1.6",
    maxWidth: "760px"
  },

  heroMeta: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "20px"
  },

  metaPill: {
    padding: "8px 12px",
    borderRadius: "999px",
    background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.2)",
    fontSize: "13px",
    fontWeight: "700"
  },

  statusPanel: {
    background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.2)",
    borderRadius: "20px",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: "12px"
  },

  statusLabel: {
    color: "rgba(255,255,255,0.76)",
    fontSize: "13px",
    fontWeight: "700"
  },

  statusValue: {
    fontSize: "28px",
    fontWeight: "900"
  },

  statusText: {
    margin: 0,
    color: "rgba(255,255,255,0.82)",
    fontSize: "13px",
    lineHeight: "1.5"
  },

  refreshButton: {
    border: "none",
    background: "white",
    color: "#1e3a8a",
    padding: "11px 14px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: "800",
    boxShadow: "0 10px 22px rgba(15, 23, 42, 0.16)"
  },

  errorBox: {
    marginBottom: "18px",
    padding: "13px 15px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    borderRadius: "14px",
    fontWeight: "700"
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "18px",
    marginBottom: "22px"
  },

  statCard: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    padding: "20px",
    display: "flex",
    gap: "15px",
    alignItems: "center",
    boxShadow: "0 12px 26px rgba(15, 23, 42, 0.06)"
  },

  statIcon: {
    width: "54px",
    height: "54px",
    borderRadius: "16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "25px",
    flexShrink: 0
  },

  statValue: {
    fontSize: "30px",
    fontWeight: "850",
    color: "#0f172a",
    lineHeight: "1"
  },

  statTitle: {
    marginTop: "6px",
    color: "#334155",
    fontSize: "14px",
    fontWeight: "800"
  },

  statDesc: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: "1.4"
  },

  toolbar: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    padding: "16px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "14px",
    flexWrap: "wrap",
    marginBottom: "22px",
    boxShadow: "0 12px 26px rgba(15, 23, 42, 0.05)"
  },

  searchBox: {
    flex: "1",
    minWidth: "260px",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "0 12px"
  },

  searchIcon: {
    color: "#64748b"
  },

  searchInput: {
    width: "100%",
    border: "none",
    outline: "none",
    background: "transparent",
    padding: "12px 0",
    fontSize: "14px",
    color: "#0f172a"
  },

  filterGroup: {
    display: "flex",
    gap: "8px",
    flexWrap: "wrap"
  },

  filterButton: {
    border: "none",
    background: "#f1f5f9",
    color: "#475569",
    padding: "10px 13px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: "800"
  },

  filterActive: {
    background: "#eff6ff",
    color: "#2563eb"
  },

  filterActiveGreen: {
    background: "#dcfce7",
    color: "#15803d"
  },

  filterActiveAmber: {
    background: "#fef3c7",
    color: "#b45309"
  },

  filterActiveRed: {
    background: "#fee2e2",
    color: "#dc2626"
  },

  panel: {
    background: "white",
    borderRadius: "22px",
    padding: "24px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.07)"
  },

  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    marginBottom: "18px"
  },

  panelTitle: {
    margin: 0,
    fontSize: "22px",
    color: "#0f172a",
    fontWeight: "850"
  },

  panelSub: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "14px"
  },

  countBadge: {
    background: "#eff6ff",
    color: "#2563eb",
    padding: "7px 12px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "900",
    whiteSpace: "nowrap"
  },

  table: {
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    overflow: "hidden"
  },

  tableRow: {
    display: "grid",
    gridTemplateColumns: "1.4fr 1.2fr 0.8fr 1.7fr 0.8fr",
    alignItems: "center",
    gap: "14px",
    padding: "15px 16px",
    borderBottom: "1px solid #eef2f7"
  },

  tableHead: {
    background: "#f8fafc",
    color: "#475569",
    fontSize: "13px",
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: "0.03em"
  },

  timeText: {
    color: "#0f172a",
    fontSize: "14px"
  },

  smallText: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: "1.4"
  },

  deviceCell: {
    display: "flex",
    alignItems: "center",
    gap: "10px"
  },

  deviceDot: {
    width: "11px",
    height: "11px",
    borderRadius: "50%",
    flexShrink: 0
  },

  deviceName: {
    color: "#0f172a",
    fontSize: "14px"
  },

  pondBadge: {
    display: "inline-flex",
    width: "fit-content",
    background: "#f8fafc",
    color: "#334155",
    padding: "6px 10px",
    borderRadius: "999px",
    border: "1px solid #e2e8f0",
    fontSize: "12px",
    fontWeight: "800"
  },

  actionText: {
    color: "#0f172a",
    fontSize: "14px"
  },

  levelBadge: {
    display: "inline-flex",
    width: "fit-content",
    justifyContent: "center",
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "900"
  },

  emptyBox: {
    textAlign: "center",
    padding: "42px 20px",
    color: "#64748b",
    background: "#f8fafc"
  },

  emptyIcon: {
    fontSize: "34px",
    marginBottom: "8px"
  }
};