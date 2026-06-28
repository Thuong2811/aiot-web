import { useEffect, useMemo, useState } from "react";
import {
  DEVICE_ID,
  getDevices,
  getOperationMode,
  toggleDevice,
} from "../../api";

export default function UserControl() {
  const [devices, setDevices] = useState([]);
  const [operationMode, setOperationMode] = useState("MANUAL");
  const [selectedPond, setSelectedPond] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");
  const [relayOverride, setRelayOverride] = useState({});
  const autoMode = operationMode === "AI_AUTO";

  useEffect(() => {
    const syncMode = async () => {
      try {
        const savedMode = localStorage.getItem("operationMode") || "MANUAL";
        setOperationMode(savedMode);

        const mode = await getOperationMode(DEVICE_ID);
        const realMode = mode?.operationMode || savedMode;

        setOperationMode(realMode);
        localStorage.setItem("operationMode", realMode);
      } catch {
        const savedMode = localStorage.getItem("operationMode") || "MANUAL";
        setOperationMode(savedMode);
      }
    };

    syncMode();

    const handleModeChanged = () => {
      const savedMode = localStorage.getItem("operationMode") || "MANUAL";
      setOperationMode(savedMode);
    };

    window.addEventListener("operationModeChanged", handleModeChanged);

    return () => {
      window.removeEventListener("operationModeChanged", handleModeChanged);
    };
  }, []);

  useEffect(() => {
    loadDevices({ showLoading: true });
  }, []);

 const loadDevices = async ({ showLoading = false } = {}) => {
  try {
    showLoading ? setLoading(true) : setRefreshing(true);
    setError("");

    const rawDevices = await getDevices();
    const normalized = normalizeDeviceList(rawDevices);

    const nextOverride = {};

    normalized.forEach((device) => {
      if (device.group === "sensor" || !device.relayNo) return;

      const deviceId = device.backendDeviceId || device.deviceId || DEVICE_ID;
      const relayNo = Number(device.relayNo);
      const key = `${deviceId}-${relayNo}`;

      console.log(
  "DEVICE_DETAIL",
  device.relayNo,
  {
    power: device.power,
    currentState: device.currentState,
    state: device.state,
    status: device.status,
    lastAction: device.lastAction,
    relayState: device.relayState,
    rawRelay: device.rawRelay,
    pendingAction: device.pendingAction,
    commandStatus: device.commandStatus,
    optimistic: device.optimistic,
  }
);

nextOverride[key] =
  String(
    device?.relayState?.currentState ||
    device?.relayState?.state ||
    device?.relayState?.status ||
    device?.currentState ||
    device?.state ||
    device?.lastAction ||
    ""
  ).toUpperCase() === "ON";
    });

    setRelayOverride(nextOverride);
    setDevices(normalized);

    const firstPond =
      normalized.find((d) => d.pond)?.pond ||
      normalized.find((d) => d.pondName)?.pondName ||
      "Ao 1";

    setSelectedPond((current) => {
      const exists = normalized.some(
        (d) => (d.pond || d.pondName || "Ao 1") === current
      );

      return exists ? current : firstPond;
    });
  } catch (err) {
    console.error("Lỗi tải thiết bị:", err);
    setError(err.message || "Không tải được danh sách thiết bị.");
    setDevices(createFallbackDevices());
    setSelectedPond("Ao 1");
  } finally {
    setLoading(false);
    setRefreshing(false);
  }
};

  const ponds = useMemo(() => {
    const list = devices
      .map((device) => device.pond || device.pondName)
      .filter(Boolean);

    const unique = [...new Set(list)];
    return unique.length > 0 ? unique : ["Ao 1"];
  }, [devices]);

  const pondDevices = useMemo(() => {
  if (!Array.isArray(devices) || devices.length === 0) {
    return createFallbackDevices(selectedPond || "Ao 1");
  }

  const filtered = devices.filter(
    (device) => (device.pond || device.pondName || "Ao 1") === selectedPond
  );

  // Quan trọng: nếu lọc ao không ra thì dùng devices thật, không tạo fallback OFF
  return filtered.length > 0 ? filtered : devices;
}, [devices, selectedPond]);

  const sensorDevice = useMemo(() => {
    return (
      pondDevices.find(
        (device) => device.group === "sensor" || device.type === "Sensor"
      ) || createSensorFallback(selectedPond)
    );
  }, [pondDevices, selectedPond]);

  const mainDeviceId = useMemo(() => {
    return getMainDeviceId(pondDevices);
  }, [pondDevices]);

  const pumpSlots = useMemo(() => {
    return [1, 2, 3, 4].map((relayNo) => {
      const pumpFromApi = pondDevices.find(
        (device) =>
          device.group !== "sensor" &&
          Number(device.relayNo) === Number(relayNo)
      );

      const pumpInfo = getPumpInfo(relayNo);

      const rawStatus =
        pumpFromApi?.connectionStatus ||
        pumpFromApi?.status ||
        sensorDevice?.connectionStatus ||
        sensorDevice?.status ||
        "online";

      return {
        ...pumpInfo,
        ...pumpFromApi,

        relayNo,
        exists: true,
        id: pumpFromApi?.id || `${mainDeviceId}-relay-${relayNo}`,
        status: normalizeConnectionStatus(rawStatus),

        // Quan trọng: lấy trạng thái từ API getDevices(), không lấy localStorage
       power:
  relayOverride[
    `${pumpFromApi?.backendDeviceId || pumpFromApi?.deviceId || mainDeviceId}-${relayNo}`
  ] ?? getRelayPower(pumpFromApi),

        locked: Boolean(pumpFromApi?.locked),
        lockedBy: pumpFromApi?.lockedBy || "",
        lockedAt: pumpFromApi?.lockedAt || null,

        pendingAction: pumpFromApi?.pendingAction,
        commandStatus: pumpFromApi?.commandStatus,
        optimistic: Boolean(pumpFromApi?.optimistic),

        backendDeviceId:
          pumpFromApi?.backendDeviceId ||
          pumpFromApi?.deviceId ||
          mainDeviceId,

        deviceId:
          pumpFromApi?.deviceId ||
          pumpFromApi?.backendDeviceId ||
          mainDeviceId,

        pond: selectedPond || "Ao 1",
      };
    });
  }, [pondDevices, selectedPond, sensorDevice, mainDeviceId, relayOverride]);

  const measurementPumps = pumpSlots.filter((pump) =>
    [1, 2].includes(Number(pump.relayNo))
  );

  const treatmentPumps = pumpSlots.filter((pump) =>
    [3, 4].includes(Number(pump.relayNo))
  );

  const runningPumps = pumpSlots.filter((pump) => pump.power);

const handleToggle = async (pump) => {
  if (pump.locked) {
    setError("Máy bơm này đang bị khóa. Vui lòng liên hệ kỹ thuật viên.");
    return;
  }

  if (autoMode && [3, 4].includes(Number(pump.relayNo))) {
    setError(
      "Đang bật chế độ tự động. Máy bơm xử lý độ mặn đang do hệ thống quản lý."
    );
    return;
  }

  const deviceId = pump.backendDeviceId || pump.deviceId || DEVICE_ID;
  const relayNo = Number(pump.relayNo);

  const currentPower = Boolean(pump.power);
  const nextPower = !currentPower;
  const nextAction = nextPower ? "ON" : "OFF";
  const overrideKey = `${deviceId}-${relayNo}`;

  setRelayOverride((prev) => ({
    ...prev,
    [overrideKey]: nextPower,
  }));

  try {
    setProcessingId(pump.id);
    setError("");

    setDevices((prevDevices) =>
      prevDevices.map((device) => {
        const sameRelay =
          String(device.backendDeviceId || device.deviceId || DEVICE_ID) ===
            String(deviceId) && Number(device.relayNo) === relayNo;

        if (!sameRelay) return device;

        return {
          ...device,
          power: nextPower,
          currentState: nextAction,
          relayState: nextAction,
          state: nextAction,
          lastAction: nextAction,
          pendingAction: nextAction,
          commandStatus: "PENDING",
          optimistic: true,
          status: "online",
          connectionStatus: "ONLINE",
        };
      })
    );

    await toggleDevice(deviceId, relayNo, nextAction);
    setTimeout(() => {
  loadDevices({ showLoading: false });
}, 5000);
  } catch (err) {
    console.error("Lỗi bật/tắt máy bơm:", err);
    setError(err.message || "Không điều khiển được máy bơm.");

    setRelayOverride((prev) => ({
      ...prev,
      [overrideKey]: currentPower,
    }));

    setDevices((prevDevices) =>
      prevDevices.map((device) => {
        const sameRelay =
          String(device.backendDeviceId || device.deviceId || DEVICE_ID) ===
            String(deviceId) && Number(device.relayNo) === relayNo;

        if (!sameRelay) return device;

        return {
          ...device,
          power: currentPower,
          currentState: currentPower ? "ON" : "OFF",
          relayState: currentPower ? "ON" : "OFF",
          state: currentPower ? "ON" : "OFF",
          lastAction: currentPower ? "ON" : "OFF",
          optimistic: false,
          pendingAction: null,
          commandStatus: null,
        };
      })
    );
  } finally {
    setProcessingId(null);
  }
};

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h2 style={styles.title}>Điều khiển ao nuôi</h2>
          <p style={styles.subtitle}>
            Theo dõi và điều khiển các máy bơm của ao. Hệ thống hỗ trợ lấy mẫu
            nước, xả mẫu và xử lý độ mặn khi cần.
          </p>
        </div>

        <div style={styles.headerActions}>
          <div style={autoMode ? styles.modeBadgeAuto : styles.modeBadgeManual}>
            {autoMode ? "Tự động" : "Thủ công"}
          </div>

          <select
            value={selectedPond}
            onChange={(e) => setSelectedPond(e.target.value)}
            style={styles.select}
          >
            {ponds.map((pond) => (
              <option key={pond} value={pond}>
                {pond}
              </option>
            ))}
          </select>

          <button
            type="button"
            style={{
              ...styles.refreshButton,
              opacity: refreshing ? 0.7 : 1,
              cursor: refreshing ? "not-allowed" : "pointer",
            }}
            onClick={() => loadDevices({ showLoading: false })}
            disabled={refreshing}
          >
            {refreshing ? "Đang tải..." : "Tải lại"}
          </button>
        </div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {autoMode && (
        <div style={styles.infoBox}>
          Chế độ tự động đang bật. Hệ thống có thể tự điều khiển máy bơm xử lý
          độ mặn để tránh xung đột lệnh thủ công.
        </div>
      )}

      <div style={styles.summaryGrid}>
        <SummaryCard label="Ao đang điều khiển" value={selectedPond || "Ao 1"} color="#2563eb" />
        <SummaryCard label="Máy bơm" value="4/4" color="#0f766e" />
        <SummaryCard label="Đang bật" value={runningPumps.length} color="#16a34a" />
        <SummaryCard
          label="Bộ cảm biến"
          value={sensorDevice ? "Sẵn sàng" : "Chưa có"}
          color={sensorDevice ? "#16a34a" : "#dc2626"}
        />
      </div>

      {loading ? (
        <EmptyState message="Đang tải dữ liệu điều khiển..." />
      ) : (
        <>
          <SensorPanel sensorDevice={sensorDevice} selectedPond={selectedPond} />

          <PumpSection
            title="Chu trình đo nước"
            description="Nhóm máy bơm dùng để lấy nước vào buồng đo và xả mẫu sau khi đo xong."
            pumps={measurementPumps}
            color="#2563eb"
            processingId={processingId}
            autoMode={autoMode}
            onToggle={handleToggle}
          />

          <PumpSection
            title="Xử lý độ mặn"
            description="Nhóm máy bơm dùng để xả nước ao và cấp nước ngọt khi độ mặn tăng cao."
            pumps={treatmentPumps}
            color="#16a34a"
            processingId={processingId}
            autoMode={autoMode}
            onToggle={handleToggle}
          />
        </>
      )}
    </div>
  );
}

function SummaryCard({ label, value, color }) {
  return (
    <div style={styles.summaryCard}>
      <div style={{ ...styles.summaryMark, background: color }} />
      <div>
        <div style={styles.summaryValue}>{value}</div>
        <div style={styles.summaryLabel}>{label}</div>
      </div>
    </div>
  );
}

function SensorPanel({ sensorDevice, selectedPond }) {
  const online = normalizeConnectionStatus(sensorDevice?.status) === "online";

  return (
    <div style={styles.sensorPanel}>
      <div>
        <div style={styles.sensorHeader}>
          <h3 style={styles.sensorTitle}>Bộ cảm biến môi trường</h3>
          <StatusBadge status={online ? "online" : "offline"} />
        </div>

        <p style={styles.sensorText}>
          Bộ cảm biến theo dõi nhiệt độ, pH, độ mặn và oxy hòa tan. Dữ liệu này
          được hệ thống dùng để đánh giá chất lượng nước và đưa ra cảnh báo.
        </p>

        <div style={styles.sensorChips}>
          <span>Nhiệt độ</span>
          <span>pH</span>
          <span>Độ mặn</span>
          <span>Oxy hòa tan</span>
        </div>
      </div>

      <div style={styles.sensorInfo}>
        <InfoPill label="Ao nuôi" value={selectedPond || "Ao 1"} />
        <InfoPill
          label="Device ID"
          value={sensorDevice?.backendDeviceId || sensorDevice?.deviceId || DEVICE_ID}
        />
      </div>
    </div>
  );
}

function InfoPill({ label, value }) {
  return (
    <div style={styles.infoPill}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function PumpSection({
  title,
  description,
  pumps,
  color,
  processingId,
  autoMode,
  onToggle,
}) {
  return (
    <section style={styles.section}>
      <div style={styles.sectionHeader}>
        <div>
          <h3 style={styles.sectionTitle}>{title}</h3>
          <p style={styles.sectionDesc}>{description}</p>
        </div>
        <div style={styles.sectionBadge}>{pumps.length}/2 máy bơm</div>
      </div>

      <div style={styles.pumpGrid}>
        {pumps.map((pump) => (
          <PumpCard
            key={pump.id}
            pump={pump}
            color={color}
            loading={processingId === pump.id}
            autoMode={autoMode}
            onToggle={() => onToggle(pump)}
          />
        ))}
      </div>
    </section>
  );
}

function PumpCard({ pump, color, loading, autoMode, onToggle }) {
  const isOn = Boolean(pump.power);
  const isTreatmentRelay = [3, 4].includes(Number(pump.relayNo));
  const lockedByAi = autoMode && isTreatmentRelay;
  const lockedByTech = Boolean(pump.locked);
  const disabled = loading || lockedByAi || lockedByTech;

  const statusText = pump.optimistic
    ? `Đã gửi lệnh ${pump.pendingAction || ""}`
    : lockedByTech
    ? "Đang bị khóa"
    : isOn
    ? "Đang bật"
    : "Đang tắt";

  return (
    <div
      style={{
        ...styles.pumpCard,
        borderLeft: `5px solid ${lockedByTech ? "#f97316" : color}`,
      }}
    >
      <div style={styles.pumpTop}>
        <div>
          <h4 style={styles.pumpName}>{pump.displayName}</h4>
          <p style={styles.pumpRole}>{pump.role}</p>
        </div>
        <StatusBadge status={pump.status} />
      </div>

      <p style={styles.pumpDesc}>{pump.description}</p>

      <div style={styles.metaGrid}>
        <InfoBox label="Relay" value={`Relay ${pump.relayNo}`} />
        <InfoBox label="Trạng thái" value={statusText} />
      </div>

      {lockedByAi && <div style={styles.aiLockText}>Hệ thống đang tự động quản lý máy bơm này</div>}
      {lockedByTech && <div style={styles.techLockText}>Máy bơm đang bị khóa bởi kỹ thuật viên</div>}

      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onToggle();
        }}
        disabled={disabled}
        style={{
          ...styles.controlButton,
          background: lockedByTech
            ? "#f97316"
            : lockedByAi
            ? "#94a3b8"
            : isOn
            ? "#dc2626"
            : "#16a34a",
          cursor: disabled ? "not-allowed" : "pointer",
        }}
      >
        {loading
          ? "Đang gửi lệnh..."
          : lockedByTech
          ? "Đã bị khóa"
          : lockedByAi
          ? "Đang tự động"
          : isOn
          ? "Tắt máy bơm"
          : "Bật máy bơm"}
      </button>
    </div>
  );
}

function InfoBox({ label, value }) {
  return (
    <div style={styles.infoBoxSmall}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function StatusBadge({ status }) {
  const online = normalizeConnectionStatus(status) === "online";

  return (
    <span
      style={{
        ...styles.statusBadge,
        background: online ? "#dcfce7" : "#fee2e2",
        color: online ? "#15803d" : "#dc2626",
      }}
    >
      {online ? "ONLINE" : "OFFLINE"}
    </span>
  );
}

function EmptyState({ message }) {
  return <div style={styles.emptyState}>{message}</div>;
}

function normalizeDeviceList(rawDevices) {
  if (!Array.isArray(rawDevices) || rawDevices.length === 0) {
    return createFallbackDevices();
  }

  const normalized = rawDevices.map((device) => ({
    ...device,
    pond: device.pond || device.pondName || "Ao 1",
    pondName: device.pondName || device.pond || "Ao 1",
    deviceId: device.deviceId || device.backendDeviceId || DEVICE_ID,
    backendDeviceId: device.backendDeviceId || device.deviceId || DEVICE_ID,
    status: normalizeConnectionStatus(device.status || device.connectionStatus),
  }));

  const hasRelay = normalized.some((d) => d.group !== "sensor" && d.relayNo);

  if (hasRelay) return normalized;

  const mainDeviceId = getMainDeviceId(normalized);
  const pond = normalized[0]?.pond || "Ao 1";

  return [
    ...normalized,
    ...[1, 2, 3, 4].map((relayNo) => ({
      ...getPumpInfo(relayNo),
      id: `${mainDeviceId}-relay-${relayNo}`,
      backendDeviceId: mainDeviceId,
      deviceId: mainDeviceId,
      relayNo,
      pond,
      pondName: pond,
      group: relayNo <= 2 ? "measurement" : "treatment",
      type: "Pump",
      status: "online",
      connectionStatus: "ONLINE",
      power: false,
      currentState: "OFF",
      relayState: "OFF",
      state: "OFF",
      lastAction: "OFF",
      locked: false,
    })),
  ];
}

function createFallbackDevices(pond = "Ao 1") {
  const sensor = createSensorFallback(pond);

  const relays = [1, 2, 3, 4].map((relayNo) => ({
    ...getPumpInfo(relayNo),
    id: `${DEVICE_ID}-relay-${relayNo}`,
    backendDeviceId: DEVICE_ID,
    deviceId: DEVICE_ID,
    relayNo,
    pond,
    pondName: pond,
    group: relayNo <= 2 ? "measurement" : "treatment",
    type: "Pump",
    status: "online",
    connectionStatus: "ONLINE",
    power: false,
    currentState: "OFF",
    relayState: "OFF",
    state: "OFF",
    lastAction: "OFF",
    locked: false,
  }));

  return [sensor, ...relays];
}

function createSensorFallback(pond = "Ao 1") {
  return {
    id: `${DEVICE_ID}-sensor`,
    backendDeviceId: DEVICE_ID,
    deviceId: DEVICE_ID,
    name: "Bộ cảm biến môi trường",
    type: "Sensor",
    group: "sensor",
    pond,
    pondName: pond,
    status: "online",
    connectionStatus: "ONLINE",
    power: true,
  };
}

function getMainDeviceId(list = []) {
  const device =
    list.find((d) => d.backendDeviceId || d.deviceId) ||
    list.find((d) => d.group === "sensor");

  return device?.backendDeviceId || device?.deviceId || DEVICE_ID;
}

function normalizeConnectionStatus(status) {
  const value = String(status || "").toUpperCase();

  if (
    value === "ONLINE" ||
    value === "ACTIVE" ||
    value === "ON" ||
    value === "TRUE"
  ) {
    return "online";
  }

  return "offline";
}

function getPumpInfo(relayNo) {
  const no = Number(relayNo);

  if (no === 1) {
    return {
      displayName: "Bơm lấy mẫu nước",
      role: "Chu trình đo nước",
      description: "Đưa nước từ ao vào buồng đo để cảm biến thực hiện quá trình đo.",
    };
  }

  if (no === 2) {
    return {
      displayName: "Bơm xả mẫu nước",
      role: "Chu trình đo nước",
      description: "Xả nước khỏi buồng đo sau khi quá trình đo hoàn tất.",
    };
  }

  if (no === 3) {
    return {
      displayName: "Bơm xả nước ao",
      role: "Xử lý độ mặn",
      description: "Xả bớt nước trong ao khi độ mặn vượt ngưỡng an toàn.",
    };
  }

  if (no === 4) {
    return {
      displayName: "Bơm cấp nước ngọt",
      role: "Xử lý độ mặn",
      description: "Cấp nước ngọt vào ao để hỗ trợ pha loãng khi độ mặn cao.",
    };
  }

  return {
    displayName: `Relay ${relayNo}`,
    role: "Thiết bị điều khiển",
    description: "Thiết bị điều khiển bằng relay.",
  };
}

function getRelayPower(device) {
  const value =
    device?.power ??
    device?.relayState?.power ??
    device?.relayState?.currentState ??
    device?.relayState?.state ??
    device?.relayState?.status ??
    device?.currentState ??
    device?.state ??
    device?.status ??
    device?.lastAction ??
    device?.rawRelay?.status ??
    device?.rawRelay?.currentState ??
    device?.rawRelay?.state;

  if (value === true) return true;
  if (value === 1) return true;

  const text = String(value || "").toUpperCase();

  return (
    text === "ON" ||
    text === "TRUE" ||
    text === "RUNNING" ||
    text === "ACTIVE"
  );
}


const styles = {
  page: {
    color: "#0f172a",
    paddingBottom: "32px",
    width: "100%",
  },

  header: {
    background:
      "linear-gradient(135deg, rgba(15,23,42,1), rgba(15,118,110,0.92))",
    color: "white",
    borderRadius: "24px",
    padding: "clamp(18px, 4vw, 24px)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    flexWrap: "wrap",
    boxShadow: "0 18px 36px rgba(15,23,42,0.14)",
  },

  title: {
    margin: 0,
    fontSize: "clamp(23px, 4vw, 28px)",
    fontWeight: "900",
    lineHeight: "1.2",
  },

  subtitle: {
    margin: "8px 0 0",
    maxWidth: "720px",
    color: "rgba(255,255,255,0.82)",
    fontSize: "14px",
    lineHeight: "1.6",
  },

  headerActions: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexShrink: 0,
    flexWrap: "wrap",
    justifyContent: "flex-end",
  },

  modeBadgeManual: {
    padding: "9px 12px",
    borderRadius: "999px",
    background: "rgba(255,255,255,0.16)",
    color: "white",
    fontSize: "12px",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  modeBadgeAuto: {
    padding: "9px 12px",
    borderRadius: "999px",
    background: "#dcfce7",
    color: "#15803d",
    fontSize: "12px",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  select: {
    padding: "11px 14px",
    borderRadius: "12px",
    border: "1px solid rgba(255,255,255,0.25)",
    outline: "none",
    background: "white",
    color: "#0f172a",
    fontWeight: "800",
    maxWidth: "100%",
  },

  refreshButton: {
    border: "none",
    background: "white",
    color: "#0f172a",
    padding: "11px 15px",
    borderRadius: "12px",
    fontWeight: "900",
    cursor: "pointer",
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

  infoBox: {
    marginTop: "16px",
    padding: "13px 15px",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    color: "#1d4ed8",
    borderRadius: "14px",
    fontWeight: "700",
    lineHeight: "1.5",
  },

  summaryGrid: {
    marginTop: "16px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
    gap: "14px",
  },

  summaryCard: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "16px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    minWidth: 0,
  },

  summaryMark: {
    width: "6px",
    height: "46px",
    borderRadius: "999px",
    flexShrink: 0,
  },

  summaryValue: {
    fontSize: "20px",
    fontWeight: "900",
    lineHeight: "1.15",
    wordBreak: "break-word",
  },

  summaryLabel: {
    marginTop: "5px",
    fontSize: "13px",
    color: "#64748b",
    fontWeight: "700",
  },

  sensorPanel: {
    marginTop: "18px",
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    padding: "20px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "18px",
    flexWrap: "wrap",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
  },

  sensorHeader: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },

  sensorTitle: {
    margin: 0,
    fontSize: "clamp(17px, 3vw, 19px)",
    fontWeight: "900",
  },

  sensorText: {
    margin: "8px 0 0",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: "1.55",
  },

  sensorChips: {
    marginTop: "12px",
    display: "flex",
    gap: "8px",
    flexWrap: "wrap",
  },

  sensorInfo: {
    display: "flex",
    gap: "9px",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "flex-end",
  },

  infoPill: {
    padding: "8px 11px",
    borderRadius: "999px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    color: "#334155",
    fontSize: "12px",
    display: "flex",
    gap: "5px",
    alignItems: "center",
    whiteSpace: "nowrap",
  },

  section: {
    marginTop: "18px",
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "22px",
    padding: "clamp(16px, 3vw, 22px)",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    marginBottom: "16px",
    flexWrap: "wrap",
  },

  sectionTitle: {
    margin: 0,
    fontSize: "clamp(18px, 3vw, 20px)",
    fontWeight: "900",
  },

  sectionDesc: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: "1.55",
  },

  sectionBadge: {
    padding: "8px 12px",
    borderRadius: "999px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    color: "#334155",
    fontSize: "13px",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  pumpGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
    gap: "14px",
  },

  pumpCard: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "18px",
    minWidth: 0,
  },

  pumpTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    alignItems: "flex-start",
  },

  pumpName: {
    margin: 0,
    fontSize: "clamp(16px, 3vw, 18px)",
    fontWeight: "900",
    lineHeight: "1.25",
  },

  pumpRole: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "700",
  },

  pumpDesc: {
    margin: "13px 0 0",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: "1.55",
    minHeight: "44px",
  },

  metaGrid: {
    marginTop: "14px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
    gap: "10px",
  },

  infoBoxSmall: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "13px",
    padding: "10px",
    display: "grid",
    gap: "4px",
    color: "#64748b",
    fontSize: "12px",
    minWidth: 0,
  },

  aiLockText: {
    marginTop: "12px",
    padding: "9px 10px",
    borderRadius: "10px",
    background: "#f1f5f9",
    color: "#475569",
    fontSize: "12px",
    fontWeight: "800",
    lineHeight: "1.45",
  },

  techLockText: {
    marginTop: "12px",
    padding: "9px 10px",
    borderRadius: "10px",
    background: "#fff7ed",
    color: "#c2410c",
    fontSize: "12px",
    fontWeight: "800",
    lineHeight: "1.45",
  },

  controlButton: {
    marginTop: "15px",
    width: "100%",
    border: "none",
    color: "white",
    padding: "12px",
    borderRadius: "13px",
    fontWeight: "900",
    cursor: "pointer",
  },

  statusBadge: {
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "900",
    whiteSpace: "nowrap",
  },

  emptyState: {
    marginTop: "18px",
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    padding: "clamp(24px, 5vw, 34px)",
    textAlign: "center",
    color: "#64748b",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    lineHeight: "1.6",
  },
};