// src/pages/technician/TechnicianMaintenance.js

import { useCallback, useEffect, useMemo, useState } from "react";
import { getDevices } from "../../api";

export default function TechnicianMaintenance() {
  const [devices, setDevices] = useState([]);
  const [selectedPond, setSelectedPond] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const loadDevices = useCallback(async ({ showLoading = false } = {}) => {
    try {
      if (showLoading) setLoading(true);

      const rawDevices = await getDevices();
      const cleanDevices = normalizeRealDevices(rawDevices);

      setDevices(cleanDevices);
      setLastUpdated(new Date());
    } catch (error) {
      console.error("Lỗi tải dữ liệu bảo trì:", error);
      setDevices([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDevices({ showLoading: true });

    const interval = setInterval(() => {
      loadDevices({ showLoading: false });
    }, 5000);

    return () => clearInterval(interval);
  }, [loadDevices]);

  const maintenanceDevices = useMemo(() => {
    return devices.map((device) => {
      const priority = getMaintenancePriority(device);

      return {
        ...device,
        pondName: getPondName(device),
        priority,
        reason: getMaintenanceReason(device, priority),
        lastMaintenance: getBackendDateValue(device.lastMaintenance),
        nextMaintenance: getBackendDateValue(device.nextMaintenance),
        maintenanceNote:
          device.maintenanceNote ||
          device.note ||
          device.description ||
          "Chưa có ghi chú bảo trì từ backend",
      };
    });
  }, [devices]);

  const ponds = useMemo(() => {
    const pondList = maintenanceDevices.map((device) => device.pondName);
    return [...new Set(pondList)];
  }, [maintenanceDevices]);

  const filteredDevices = useMemo(() => {
    return maintenanceDevices.filter((device) => {
      const matchPond =
        selectedPond === "all" || device.pondName === selectedPond;

      const matchPriority =
        filterPriority === "all" || device.priority === filterPriority;

      const searchText = `${device.name} ${device.type} ${device.group} ${device.pondName} ${device.reason}`
        .toLowerCase()
        .trim();

      const matchKeyword =
        keyword.trim() === "" ||
        searchText.includes(keyword.toLowerCase().trim());

      return matchPond && matchPriority && matchKeyword;
    });
  }, [maintenanceDevices, selectedPond, filterPriority, keyword]);

  const stats = useMemo(() => {
    const urgent = maintenanceDevices.filter(
      (d) => d.priority === "high"
    ).length;

    const medium = maintenanceDevices.filter(
      (d) => d.priority === "medium"
    ).length;

    const normal = maintenanceDevices.filter(
      (d) => d.priority === "normal"
    ).length;

    const sensorCount = maintenanceDevices.filter(
      (d) => d.group === "sensor"
    ).length;

    const pumpCount = maintenanceDevices.filter(
      (d) => d.group === "measurement" || d.group === "treatment"
    ).length;

    return {
      urgent,
      medium,
      normal,
      sensorCount,
      pumpCount,
      total: maintenanceDevices.length,
    };
  }, [maintenanceDevices]);

  const healthPercent =
    stats.total === 0
      ? 0
      : Math.round((stats.normal / stats.total) * 100);

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <div>
          <div style={styles.kicker}>MAINTENANCE CENTER</div>

          <h1 style={styles.title}>Quản lý bảo trì thiết bị</h1>

          <p style={styles.subtitle}>
            Theo dõi tình trạng kỹ thuật của bộ cảm biến và 4 máy bơm thật trong
            hệ thống. Dữ liệu được đồng bộ từ backend, không tạo lịch bảo trì giả.
          </p>

          <div style={styles.heroMeta}>
            <span style={styles.metaPill}>Tổng mục: {stats.total}</span>
            <span style={styles.metaPill}>Bộ cảm biến: {stats.sensorCount}</span>
            <span style={styles.metaPill}>Máy bơm: {stats.pumpCount}</span>
            <span style={styles.metaPill}>Khẩn cấp: {stats.urgent}</span>
            <span style={styles.metaPill}>
              Cập nhật: {lastUpdated.toLocaleTimeString("vi-VN")}
            </span>
          </div>
        </div>

        <div style={styles.healthPanel}>
          <div style={styles.healthLabel}>Tình trạng bảo trì</div>

          <div style={styles.healthValue}>{healthPercent}%</div>

          <div style={styles.progressTrack}>
            <div
              style={{
                ...styles.progressFill,
                width: `${healthPercent}%`,
                background:
                  healthPercent >= 80
                    ? "#22c55e"
                    : healthPercent >= 50
                    ? "#f59e0b"
                    : "#ef4444",
              }}
            />
          </div>

          <p style={styles.healthText}>
            {healthPercent >= 80
              ? "Thiết bị đang vận hành ổn định."
              : healthPercent >= 50
              ? "Một số thiết bị cần kiểm tra thêm."
              : "Có thiết bị cần ưu tiên bảo trì."}
          </p>

          <button
  type="button"
  style={styles.refreshButton}
  onClick={() => loadDevices({ showLoading: true })}
>
            Làm mới dữ liệu
          </button>
        </div>
      </div>

      <div style={styles.statsGrid}>
        <StatCard
          title="Cần bảo trì gấp"
          value={stats.urgent}
          desc="Thiết bị bị đánh dấu bảo trì hoặc lỗi nghiêm trọng"
          icon="🚨"
          color="#dc2626"
        />

        <StatCard
          title="Cần kiểm tra"
          value={stats.medium}
          desc="Thiết bị offline hoặc mất kết nối"
          icon="⚠️"
          color="#d97706"
        />

        <StatCard
          title="Hoạt động tốt"
          value={stats.normal}
          desc="Thiết bị đang online và chưa có cảnh báo"
          icon="✅"
          color="#16a34a"
        />

        <StatCard
          title="Thiết bị thật"
          value={stats.total}
          desc="Bộ cảm biến + 4 máy bơm"
          icon="📡"
          color="#2563eb"
        />
      </div>

      <div style={styles.toolbar}>
        <div style={styles.searchBox}>
          <span style={styles.searchIcon}>🔎</span>

          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm thiết bị, loại thiết bị, ao nuôi..."
            style={styles.searchInput}
          />
        </div>

        <div style={styles.filterGroup}>
          <select
            value={selectedPond}
            onChange={(e) => setSelectedPond(e.target.value)}
            style={styles.select}
          >
            <option value="all">Tất cả ao nuôi</option>
            {ponds.map((pond) => (
              <option key={pond} value={pond}>
                {pond}
              </option>
            ))}
          </select>

          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            style={styles.select}
          >
            <option value="all">Tất cả mức độ</option>
            <option value="high">Khẩn cấp</option>
            <option value="medium">Cần kiểm tra</option>
            <option value="normal">Bình thường</option>
          </select>
        </div>
      </div>

      <div style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>Danh sách bảo trì</h2>
            <p style={styles.panelSub}>
              Hiển thị {filteredDevices.length} mục theo bộ lọc hiện tại.
            </p>
          </div>

          <span style={styles.countBadge}>{filteredDevices.length} mục</span>
        </div>

        <div style={styles.table}>
          <div style={{ ...styles.tableRow, ...styles.tableHead }}>
            <span>Thiết bị</span>
            <span>Ao nuôi</span>
            <span>Bảo trì gần nhất</span>
            <span>Bảo trì tiếp theo</span>
            <span>Ưu tiên</span>
            <span>Trạng thái</span>
          </div>

          {loading && devices.length === 0 ? (
            <div style={styles.emptyBox}>
              <div style={styles.emptyIcon}>⏳</div>
              <strong>Đang tải dữ liệu bảo trì...</strong>
              <p>Hệ thống đang đồng bộ thiết bị từ backend.</p>
            </div>
          ) : filteredDevices.length === 0 ? (
            <div style={styles.emptyBox}>
              <div style={styles.emptyIcon}>📭</div>
              <strong>Không có thiết bị phù hợp</strong>
              <p>Hãy thử đổi bộ lọc hoặc từ khóa tìm kiếm.</p>
            </div>
          ) : (
            filteredDevices.map((device) => (
              <div key={device.id} style={styles.tableRow}>
                <div style={styles.deviceCell}>
                  <div
                    style={{
                      ...styles.deviceIcon,
                      background: `${getPriorityColor(device.priority)}15`,
                      color: getPriorityColor(device.priority),
                    }}
                  >
                    {getDeviceIcon(device.type, device.group)}
                  </div>

                  <div>
                    <strong style={styles.deviceName}>{device.name}</strong>
                    <p style={styles.smallText}>
                      {getDeviceLabel(device.type, device.group)}
                      {device.relayNo ? ` • Relay ${device.relayNo}` : ""}
                    </p>
                  </div>
                </div>

                <span style={styles.pondBadge}>{device.pondName}</span>

                <div>
                  <strong style={styles.dateText}>
                    {device.lastMaintenance}
                  </strong>
                  <p style={styles.smallText}>Dữ liệu từ backend</p>
                </div>

                <div>
                  <strong style={styles.dateText}>
                    {device.nextMaintenance}
                  </strong>
                  <p style={styles.smallText}>Dữ liệu từ backend</p>
                </div>

                <div>
                  <span
                    style={{
                      ...styles.priorityBadge,
                      ...getPriorityStyle(device.priority),
                    }}
                  >
                    {getPriorityLabel(device.priority)}
                  </span>

                  <p style={styles.reasonText}>{device.reason}</p>
                </div>

                <div>
                  <span
                    style={{
                      ...styles.statusBadge,
                      background:
                        device.status === "online" ? "#dcfce7" : "#fee2e2",
                      color:
                        device.status === "online" ? "#15803d" : "#dc2626",
                    }}
                  >
                    {device.status === "online" ? "ONLINE" : "OFFLINE"}
                  </span>

                  <p style={styles.reasonText}>{device.maintenanceNote}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* =========================
   CHUẨN HÓA, LỌC TRÙNG
========================= */

function normalizeRealDevices(rawDevices) {
  const list = Array.isArray(rawDevices) ? rawDevices : [];

  const validDevices = list.filter((device) => {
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
      key = `${pondName}-sensor`;
    } else if (device.relayNo) {
      key = `${pondName}-relay-${device.relayNo}`;
    } else {
      key = device.id || device.deviceId || device.backendDeviceId || device.name;
    }

    if (!map.has(key)) {
      map.set(key, device);
    }
  });

  return [...map.values()].sort((a, b) => {
    const groupOrder = {
      sensor: 0,
      measurement: 1,
      treatment: 2,
    };

    const groupA = groupOrder[a.group] ?? 9;
    const groupB = groupOrder[b.group] ?? 9;

    if (groupA !== groupB) return groupA - groupB;

    return Number(a.relayNo || 0) - Number(b.relayNo || 0);
  });
}

function getControllerId(device) {
  return device.backendDeviceId || device.deviceId || "";
}

function getPondName(device) {
  return (
    device.pond ||
    device.pondName ||
    (device.pondId ? `Ao ${device.pondId}` : "Ao 1")
  );
}

function getBackendDateValue(value) {
  if (!value) return "Chưa có dữ liệu";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString("vi-VN");
}

function getMaintenancePriority(device) {
  const backendStatus = String(device.deviceStatus || device.status || "")
    .toUpperCase()
    .trim();

  if (device.maintenance === true) return "high";

  if (
    backendStatus === "MAINTENANCE" ||
    backendStatus === "ERROR" ||
    backendStatus === "FAILED"
  ) {
    return "high";
  }

  if (device.status === "offline" || backendStatus === "OFFLINE") {
    return "medium";
  }

  return "normal";
}

function getMaintenanceReason(device, priority) {
  if (priority === "high") {
    return "Thiết bị được backend đánh dấu cần bảo trì hoặc có lỗi.";
  }

  if (priority === "medium") {
    return "Thiết bị offline hoặc mất kết nối.";
  }

  if (device.group === "sensor") {
    return "Bộ cảm biến đang hoạt động bình thường.";
  }

  return `Máy bơm đang ${device.power ? "bật" : "tắt"} và chưa có cảnh báo bảo trì.`;
}

function getPriorityLabel(priority) {
  switch (priority) {
    case "high":
      return "Khẩn cấp";
    case "medium":
      return "Cần kiểm tra";
    default:
      return "Bình thường";
  }
}

function getPriorityColor(priority) {
  switch (priority) {
    case "high":
      return "#dc2626";
    case "medium":
      return "#d97706";
    default:
      return "#16a34a";
  }
}

function getPriorityStyle(priority) {
  switch (priority) {
    case "high":
      return {
        background: "#fee2e2",
        color: "#dc2626",
      };
    case "medium":
      return {
        background: "#fef3c7",
        color: "#b45309",
      };
    default:
      return {
        background: "#dcfce7",
        color: "#15803d",
      };
  }
}

function getDeviceIcon(type = "", group = "") {
  if (group === "sensor" || type === "Sensor") return "📡";

  if (
    group === "measurement" ||
    type === "Pump In Sample" ||
    type === "Pump Out Sample" ||
    type === "Sampling Pump"
  ) {
    return "🔁";
  }

  if (
    group === "treatment" ||
    type === "Fresh Water Pump" ||
    type === "Drain Pump" ||
    type === "Treatment Pump"
  ) {
    return "🚰";
  }

  return "⚙️";
}

function getDeviceLabel(type = "", group = "") {
  switch (type) {
    case "Sensor":
      return "Bộ cảm biến môi trường";
    case "Pump In Sample":
      return "Bơm lấy mẫu nước";
    case "Pump Out Sample":
      return "Bơm xả mẫu nước";
    case "Fresh Water Pump":
      return "Bơm cấp nước ngọt";
    case "Drain Pump":
      return "Bơm xả nước ao";
    default:
      if (group === "sensor") return "Bộ cảm biến môi trường";
      if (group === "measurement") return "Máy bơm chu trình đo";
      if (group === "treatment") return "Máy bơm xử lý môi trường";
      return "Thiết bị kỹ thuật";
  }
}

function StatCard({ title, value, desc, icon, color }) {
  return (
    <div style={styles.statCard}>
      <div
        style={{
          ...styles.statIcon,
          background: `${color}16`,
          color,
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
    width: "100%",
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
    boxShadow: "0 18px 40px rgba(15, 23, 42, 0.22)",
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
    marginBottom: "12px",
  },

  title: {
    margin: 0,
    fontSize: "32px",
    fontWeight: "850",
    lineHeight: "1.2",
  },

  subtitle: {
    margin: "10px 0 0",
    color: "rgba(255,255,255,0.82)",
    fontSize: "15px",
    lineHeight: "1.6",
    maxWidth: "760px",
  },

  heroMeta: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginTop: "20px",
  },

  metaPill: {
    padding: "8px 12px",
    borderRadius: "999px",
    background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.2)",
    fontSize: "13px",
    fontWeight: "700",
  },

  healthPanel: {
    background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.2)",
    borderRadius: "20px",
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: "12px",
  },

  healthLabel: {
    color: "rgba(255,255,255,0.76)",
    fontSize: "13px",
    fontWeight: "700",
  },

  healthValue: {
    fontSize: "42px",
    fontWeight: "900",
  },

  progressTrack: {
    height: "10px",
    background: "rgba(255,255,255,0.2)",
    borderRadius: "999px",
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    borderRadius: "999px",
  },

  healthText: {
    margin: 0,
    color: "rgba(255,255,255,0.82)",
    fontSize: "13px",
    lineHeight: "1.5",
  },

  refreshButton: {
    border: "none",
    background: "white",
    color: "#1e3a8a",
    padding: "11px 14px",
    borderRadius: "12px",
    cursor: "pointer",
    fontWeight: "800",
    boxShadow: "0 10px 22px rgba(15, 23, 42, 0.16)",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "18px",
    marginBottom: "22px",
  },

  statCard: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    padding: "20px",
    display: "flex",
    gap: "15px",
    alignItems: "center",
    boxShadow: "0 12px 26px rgba(15, 23, 42, 0.06)",
  },

  statIcon: {
    width: "54px",
    height: "54px",
    borderRadius: "16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "25px",
    flexShrink: 0,
  },

  statValue: {
    fontSize: "30px",
    fontWeight: "850",
    color: "#0f172a",
    lineHeight: "1",
  },

  statTitle: {
    marginTop: "6px",
    color: "#334155",
    fontSize: "14px",
    fontWeight: "800",
  },

  statDesc: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: "1.4",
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
    boxShadow: "0 12px 26px rgba(15, 23, 42, 0.05)",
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
    padding: "0 12px",
  },

  searchIcon: {
    color: "#64748b",
  },

  searchInput: {
    width: "100%",
    border: "none",
    outline: "none",
    background: "transparent",
    padding: "12px 0",
    fontSize: "14px",
    color: "#0f172a",
  },

  filterGroup: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
  },

  select: {
    padding: "12px 14px",
    borderRadius: "13px",
    border: "1px solid #cbd5e1",
    background: "white",
    outline: "none",
    fontWeight: "700",
    color: "#334155",
  },

  panel: {
    background: "white",
    borderRadius: "22px",
    padding: "24px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.07)",
  },

  panelHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    marginBottom: "18px",
  },

  panelTitle: {
    margin: 0,
    fontSize: "22px",
    color: "#0f172a",
    fontWeight: "850",
  },

  panelSub: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  countBadge: {
    background: "#eff6ff",
    color: "#2563eb",
    padding: "7px 12px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  table: {
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    overflow: "hidden",
  },

  tableRow: {
    display: "grid",
    gridTemplateColumns: "1.7fr 0.8fr 1fr 1fr 1.1fr 1.1fr",
    alignItems: "center",
    gap: "14px",
    padding: "15px 16px",
    borderBottom: "1px solid #eef2f7",
  },

  tableHead: {
    background: "#f8fafc",
    color: "#475569",
    fontSize: "13px",
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: "0.03em",
  },

  deviceCell: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  deviceIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "15px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    flexShrink: 0,
  },

  deviceName: {
    color: "#0f172a",
    fontSize: "14px",
  },

  smallText: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: "1.4",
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
    fontWeight: "800",
  },

  dateText: {
    color: "#0f172a",
    fontSize: "14px",
  },

  priorityBadge: {
    display: "inline-flex",
    width: "fit-content",
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "900",
  },

  statusBadge: {
    display: "inline-flex",
    width: "fit-content",
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "900",
  },

  reasonText: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: "1.4",
  },

  emptyBox: {
    textAlign: "center",
    padding: "42px 20px",
    color: "#64748b",
    background: "#f8fafc",
  },

  emptyIcon: {
    fontSize: "34px",
    marginBottom: "8px",
  },
};