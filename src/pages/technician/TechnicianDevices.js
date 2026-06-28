// src/pages/technician/TechnicianDevices.js

import { useEffect, useMemo, useState } from "react";
import {
  getBackendDevices,
  getPonds,
  addDevice,
  updateDevice,
  deleteDevice,
  activateDevice,
  linkDeviceToPond,
  getSensorData,
  getRelayStates,
  getDeviceRelays,
  sendCommand,
  lockRelay,
  unlockRelay
} from "../../api";

const SENSOR_CONFIG = [
  {
    key: "temperature",
    icon: "🌡",
    name: "Nhiệt độ",
    unit: "°C",
    digits: 1,
    desc: "Nhiệt độ nước trong ao"
  },
  {
    key: "ph",
    icon: "🧪",
    name: "pH",
    unit: "",
    digits: 2,
    desc: "Độ axit/kiềm của nước"
  },
  {
    key: "salinity",
    icon: "🌊",
    name: "Độ mặn",
    unit: "‰",
    digits: 1,
    desc: "Nồng độ muối trong nước"
  },
  {
    key: "dissolvedOxygen",
    icon: "💨",
    name: "DO",
    unit: "mg/L",
    digits: 2,
    desc: "Oxy hòa tan trong nước"
  }
];

const RELAY_CONFIG = [
  {
    relayNo: 1,
    icon: "⬇️",
    name: "Bơm lấy mẫu nước",
    desc: "Đưa nước từ ao vào buồng đo"
  },
  {
    relayNo: 2,
    icon: "⬆️",
    name: "Bơm xả mẫu nước",
    desc: "Xả nước khỏi buồng đo sau khi đo xong"
  },
  {
    relayNo: 3,
    icon: "🌀",
    name: "Bơm xả nước ao",
    desc: "Xả bớt nước trong ao khi cần xử lý môi trường"
  },
  {
    relayNo: 4,
    icon: "🚰",
    name: "Bơm cấp nước ngọt",
    desc: "Cấp nước ngọt vào ao để giảm độ mặn hoặc thay nước"
  }
];

export default function TechnicianDevices() {
  const [devices, setDevices] = useState([]);
  const [ponds, setPonds] = useState([]);

  const [selectedPond, setSelectedPond] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const [sensorDataByDevice, setSensorDataByDevice] = useState({});
  const [relayStatesByDevice, setRelayStatesByDevice] = useState({});
  const [detailLoadingByDevice, setDetailLoadingByDevice] = useState({});
  const [relayLoadingKey, setRelayLoadingKey] = useState("");
const [relayLockLoadingKey, setRelayLockLoadingKey] =
  useState("");
  const [lockedRelayCount, setLockedRelayCount] = useState(0);
  const [formData, setFormData] = useState({
    deviceId: "",
    name: "",
    pondId: "",
    latitude: "",
    longitude: "",
    installationPosition: ""
  });

  useEffect(() => {
    loadPageData();
  }, []);

  useEffect(() => {
    if (!expandedId) return;

    const interval = setInterval(() => {
      loadDeviceLiveDetail(expandedId, false);
    }, 5000);

    return () => clearInterval(interval);
  }, [expandedId]);

  const loadPageData = async () => {
    try {
      setLoading(true);
      setError("");

      const [deviceRes, pondRes] = await Promise.all([
        getBackendDevices(),
        getPonds().catch(() => [])
      ]);

      const normalizedDevices = normalizeDeviceList(deviceRes);
      const normalizedPonds = normalizePondList(pondRes, normalizedDevices);

      console.log("===== RAW DEVICE BACKEND =====");
      console.log(deviceRes);

      console.log("===== DEVICE SAU KHI MAP =====");
      console.log(normalizedDevices);

      setDevices(normalizedDevices);
      setPonds(normalizedPonds);
      await loadRelayLockSummary(normalizedDevices);
    } catch (err) {
      console.error("Lỗi tải dữ liệu thiết bị:", err);
      setError(err.message || "Không tải được dữ liệu thiết bị.");
      setDevices([]);
      setPonds([]);
    } finally {
      setLoading(false);
    }
  };

  const loadDeviceLiveDetail = async (deviceId, showLoading = true) => {
    if (!deviceId) return;

    try {
      if (showLoading) {
        setDetailLoadingByDevice((prev) => ({
          ...prev,
          [deviceId]: true
        }));
      }

const [sensorData, relayStates, deviceRelays] =
  await Promise.all([
    getSensorData(deviceId),
    getRelayStates(deviceId),
    getDeviceRelays(deviceId).catch(() => [])
  ]);

      setSensorDataByDevice((prev) => ({
        ...prev,
        [deviceId]: sensorData || null
      }));

      setRelayStatesByDevice((prev) => ({
        ...prev,
        [deviceId]: mergeRelayData(relayStates,deviceRelays)
      }));
    } catch (err) {
      console.error("Không lấy được dữ liệu realtime của thiết bị:", err);

      setSensorDataByDevice((prev) => ({
        ...prev,
        [deviceId]: null
      }));

      setRelayStatesByDevice((prev) => ({
        ...prev,
        [deviceId]: []
      }));
    } finally {
      if (showLoading) {
        setDetailLoadingByDevice((prev) => ({
          ...prev,
          [deviceId]: false
        }));
      }
    }
  };
const loadRelayLockSummary = async (deviceList) => {
  try {
    let totalLocked = 0;

    for (const device of deviceList) {
      const relays = await getDeviceRelays(device.deviceId).catch(() => []);

      if (Array.isArray(relays)) {
        totalLocked += relays.filter((relay) => relay.locked === true).length;
      }
    }

    setLockedRelayCount(totalLocked);
  } catch (err) {
    console.error("Không lấy được số relay bị khóa:", err);
    setLockedRelayCount(0);
  }
};
  const filteredDevices = useMemo(() => {
    return devices.filter((device) => {
      const matchPond =
        selectedPond === "all" || String(device.pondId) === String(selectedPond);

      const matchStatus =
        statusFilter === "all" || device.status === statusFilter;

      return matchPond && matchStatus;
    });
  }, [devices, selectedPond, statusFilter]);

  const totalCount = filteredDevices.length;
  const activeCount = filteredDevices.filter((d) => d.status === "ACTIVE").length;
  const inactiveCount = filteredDevices.filter((d) => d.status === "INACTIVE").length;
  const onlineCount = filteredDevices.filter(
    (d) => d.connectionStatus === "ONLINE"
  ).length;

  const openAddForm = () => {
    setEditingDevice(null);

    setFormData({
      deviceId: "",
      name: "",
      pondId: selectedPond !== "all" ? selectedPond : ponds[0]?.pondId || "",
      latitude: "",
      longitude: "",
      installationPosition: ""
    });

    setFormOpen(true);
  };

  const openEditForm = (device) => {
    setEditingDevice(device);

    setFormData({
      deviceId: device.deviceId || "",
      name: device.originalName || device.name || "",
      pondId: device.pondId || "",
      latitude: device.latitude ?? "",
      longitude: device.longitude ?? "",
      installationPosition: device.installationPosition || ""
    });

    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingDevice(null);

    setFormData({
      deviceId: "",
      name: "",
      pondId: "",
      latitude: "",
      longitude: "",
      installationPosition: ""
    });
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const validateForm = () => {
    if (!editingDevice && !formData.deviceId.trim()) {
      alert("Vui lòng nhập mã thiết bị.");
      return false;
    }

    if (!formData.name.trim()) {
      alert("Vui lòng nhập tên thiết bị.");
      return false;
    }

    if (!formData.pondId) {
      alert("Vui lòng chọn ao nuôi.");
      return false;
    }

    return true;
  };

  const handleSaveDevice = async () => {
    if (!validateForm()) return;

    try {
      setSaving(true);
      setError("");

      const payload = {
        deviceId: formData.deviceId.trim(),
        name: formData.name.trim(),
        pondId: Number(formData.pondId),
        latitude: formData.latitude,
        longitude: formData.longitude,
        installationPosition: formData.installationPosition.trim()
      };

      if (editingDevice) {
        await updateDevice(editingDevice.deviceId, payload);

        if (String(editingDevice.pondId) !== String(formData.pondId)) {
          await linkDeviceToPond(editingDevice.deviceId, Number(formData.pondId));
        }

        alert("Đã cập nhật thiết bị.");
      } else {
        await addDevice(payload);
        alert("Đã thêm thiết bị mới.");
      }

      await loadPageData();
      closeForm();
    } catch (err) {
      console.error("Lỗi lưu thiết bị:", err);
      alert(err.message || "Không lưu được thiết bị.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (device) => {
    const ok = window.confirm(
      `Bạn có chắc muốn vô hiệu hóa thiết bị "${device.name}" không?`
    );

    if (!ok) return;

    try {
      setProcessingId(device.deviceId);
      setError("");

      await deleteDevice(device.deviceId);
      await loadPageData();
    } catch (err) {
      console.error("Lỗi vô hiệu hóa thiết bị:", err);
      alert(err.message || "Không vô hiệu hóa được thiết bị.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleActivate = async (device) => {
    try {
      setProcessingId(device.deviceId);
      setError("");

      await activateDevice(device.deviceId);
      await loadPageData();
    } catch (err) {
      console.error("Lỗi kích hoạt thiết bị:", err);
      alert(err.message || "Không kích hoạt được thiết bị.");
    } finally {
      setProcessingId(null);
    }
  };

  const toggleExpand = async (deviceId) => {
    const isClosing = expandedId === deviceId;

    if (isClosing) {
      setExpandedId(null);
      return;
    }

    setExpandedId(deviceId);
    await loadDeviceLiveDetail(deviceId, true);
  };

const handleToggleRelay = async (device, relayNo) => {
  const deviceId = device.deviceId;

  if (!deviceId) {
    alert("Thiếu deviceId nên không thể điều khiển relay.");
    return;
  }

  const key = `${deviceId}-${relayNo}`;

  const currentRelays = relayStatesByDevice[deviceId] || [];

  const currentRelay = currentRelays.find(
    (relay) => Number(relay.relayNo) === Number(relayNo)
  );

  const currentState = getRelayStateText(currentRelay);
  const nextAction = currentState === "ON" ? "OFF" : "ON";

  console.log("===== TECHNICIAN GỬI LỆNH RELAY =====");
  console.log("deviceId:", deviceId);
  console.log("relayNo:", relayNo);
  console.log("currentRelay:", currentRelay);
  console.log("currentState:", currentState);
  console.log("nextAction:", nextAction);

  try {
    setRelayLoadingKey(key);

    await sendCommand(deviceId, relayNo, nextAction);

    // Cập nhật tạm giao diện ngay sau khi bấm để người dùng thấy phản hồi.
    setRelayStatesByDevice((prev) => {
      const oldList = prev[deviceId] || [];

      const existed = oldList.some(
        (relay) => Number(relay.relayNo) === Number(relayNo)
      );

      const newList = existed
        ? oldList.map((relay) =>
            Number(relay.relayNo) === Number(relayNo)
              ? {
                  ...relay,
                  relayNo,
                  status: nextAction,
                  state: nextAction,
                  currentState: nextAction,
                  relayState: nextAction
                }
              : relay
          )
        : [
            ...oldList,
            {
              relayNo,
              status: nextAction,
              state: nextAction,
              currentState: nextAction,
              relayState: nextAction
            }
          ];

      return {
        ...prev,
        [deviceId]: newList
      };
    });

    // Sau đó gọi lại backend để đồng bộ trạng thái thật.
    setTimeout(() => {
      loadDeviceLiveDetail(deviceId, false);
    }, 800);
  } catch (err) {
    console.error("===== LỖI ĐIỀU KHIỂN RELAY TECHNICIAN =====");
    console.error("Message:", err.message);
    console.error("Full error:", err);

    alert(err.message || "Không điều khiển được relay.");
  } finally {
    setRelayLoadingKey("");
  }
};
const handleLockRelay = async (
  device,
  relayNo
) => {
  try {
    await lockRelay(
      device.deviceId,
      relayNo
    );

    await loadDeviceLiveDetail(
      device.deviceId,
      false
    );
  } catch (err) {
    alert(
      err.message ||
        "Không khóa được relay."
    );
  }
};

const handleUnlockRelay = async (
  device,
  relayNo
) => {
  try {
    await unlockRelay(
      device.deviceId,
      relayNo
    );

    await loadDeviceLiveDetail(
      device.deviceId,
      false
    );
  } catch (err) {
    alert(
      err.message ||
        "Không mở khóa được relay."
    );
  }
};
  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <div>
          <div style={styles.kicker}>TECHNICIAN DEVICES</div>

          <h1 style={styles.title}>Thiết bị được phân quyền</h1>

          <p style={styles.subtitle}>
            Theo dõi dữ liệu cảm biến và trạng thái 4 relay máy bơm theo dữ liệu
            thật từ backend. User, Technician và Admin sẽ nhìn cùng một nguồn dữ liệu.
          </p>

          <div style={styles.heroMeta}>
            <span style={styles.metaPill}>Tổng: {totalCount}</span>
            <span style={styles.metaPill}>Hoạt động: {activeCount}</span>
            <span style={styles.metaPill}>Online: {onlineCount}</span>
            <span style={styles.metaPill}>Relay bị khóa: {lockedRelayCount}</span>
          </div>
        </div>

        <div style={styles.heroActions}>
          <button style={styles.addButton} onClick={openAddForm}>
            + Thêm thiết bị
          </button>

          <div style={styles.filterBox}>
            <label style={styles.filterLabel}>Lọc theo ao</label>

            <select
              value={selectedPond}
              onChange={(e) => setSelectedPond(e.target.value)}
              style={styles.select}
            >
              <option value="all">Tất cả ao</option>

              {ponds.map((pond) => (
                <option key={pond.pondId} value={pond.pondId}>
                  {pond.pondName}
                </option>
              ))}
            </select>
          </div>

          <div style={styles.filterBox}>
            <label style={styles.filterLabel}>Lọc trạng thái</label>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={styles.select}
            >
              <option value="all">Tất cả</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="INACTIVE">Đã vô hiệu hóa</option>
            </select>
          </div>
        </div>
      </div>

      {error && <div style={styles.errorBox}>⚠️ {error}</div>}

      <div style={styles.summaryGrid}>
        <SummaryCard
          title="Thiết bị"
          value={totalCount}
          desc="Bộ điều khiển vật lý"
          icon="📦"
          color="#2563eb"
        />

        <SummaryCard
          title="Hoạt động"
          value={activeCount}
          desc="Trạng thái ACTIVE"
          icon="✅"
          color="#16a34a"
        />

        <SummaryCard
          title="Online"
          value={onlineCount}
          desc="Đang kết nối hệ thống"
          icon="🟢"
          color="#0f766e"
        />

       <SummaryCard
  title="Relay bị khóa"
  value={lockedRelayCount}
  desc="Máy bơm/relay đang bị khóa điều khiển"
  icon="🔒"
  color="#dc2626"
/>
      </div>

      {formOpen && (
        <DeviceForm
          editingDevice={editingDevice}
          formData={formData}
          ponds={ponds}
          saving={saving}
          onChange={handleFormChange}
          onClose={closeForm}
          onSave={handleSaveDevice}
        />
      )}

      <div style={styles.panel}>
        <div style={styles.sectionHead}>
          <div>
            <h2 style={styles.sectionTitle}>Danh sách thiết bị</h2>
            <p style={styles.sectionDesc}>
              Bấm “Xem chi tiết” để xem dữ liệu cảm biến thật và trạng thái relay thật.
            </p>
          </div>

          <button style={styles.reloadButton} onClick={loadPageData}>
            Tải lại
          </button>
        </div>

        {loading ? (
          <EmptyBox
            icon="⏳"
            title="Đang tải dữ liệu..."
            desc="Hệ thống đang đồng bộ danh sách thiết bị từ backend."
          />
        ) : filteredDevices.length === 0 ? (
          <EmptyBox
            icon="📭"
            title="Không có thiết bị nào"
            desc="Không có thiết bị phù hợp với bộ lọc hoặc tài khoản chưa được phân quyền ao."
          />
        ) : (
          <div style={styles.deviceList}>
            {filteredDevices.map((device) => (
<DeviceRow
  key={device.deviceId}
  device={device}
  expanded={expandedId === device.deviceId}
  processing={processingId === device.deviceId}
  detailLoading={Boolean(detailLoadingByDevice[device.deviceId])}
  sensorData={sensorDataByDevice[device.deviceId]}
  relayStates={relayStatesByDevice[device.deviceId] || []}
  relayLoadingKey={relayLoadingKey}
  onExpand={() => toggleExpand(device.deviceId)}
  onEdit={() => openEditForm(device)}
  onDeactivate={() => handleDeactivate(device)}
  onActivate={() => handleActivate(device)}
  onToggleRelay={(relayNo) => handleToggleRelay(device, relayNo)}
  onLockRelay={(relayNo) => handleLockRelay(device, relayNo)}
  onUnlockRelay={(relayNo) => handleUnlockRelay(device, relayNo)}
  onRefreshDetail={() => loadDeviceLiveDetail(device.deviceId, true)}
/>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================
   DATA NORMALIZE
========================= */

function normalizeDeviceList(data) {
  const list = Array.isArray(data) ? data : [];
  const map = new Map();
  const nameCount = {};

  list.forEach((item, index) => {
    const deviceId = item.deviceId || item.id || item.backendDeviceId;

    if (!deviceId) return;

    // pond_01 là mã ao/dữ liệu cũ, không phải thiết bị thật.
    if (String(deviceId).toLowerCase().startsWith("pond_")) return;

    if (map.has(String(deviceId))) return;

    const status = String(item.status || "ACTIVE").toUpperCase();

    const connectionStatus = String(
      item.connectionStatus ||
        item.onlineStatus ||
        item.networkStatus ||
        item.connectStatus ||
        "OFFLINE"
    ).toUpperCase();

    const pondId = item.pondId || item.pond?.id || item.pond?.pondId || "";

    const pondName =
      item.pondName ||
      item.pond?.name ||
      item.pond?.pondName ||
      (pondId ? `Ao ${pondId}` : "Chưa gán ao");

    const baseName =
      item.name || item.deviceName || `Bộ điều khiển ${index + 1}`;

    nameCount[baseName] = (nameCount[baseName] || 0) + 1;

    const displayName =
      nameCount[baseName] > 1 ? `${baseName} (${deviceId})` : baseName;

    map.set(String(deviceId), {
      deviceId: String(deviceId),
      name: displayName,
      originalName: baseName,
      pondId,
      pondName,
      status,
      connectionStatus,
      latitude: item.latitude ?? "",
      longitude: item.longitude ?? "",
      installationPosition:
        item.installationPosition || item.location || item.position || "",
      createdAt: item.createdAt || "",
      updatedAt: item.updatedAt || "",
      raw: item
    });
  });

  return [...map.values()];
}

function normalizePondList(pondData, deviceData) {
  const map = new Map();

  if (Array.isArray(pondData)) {
    pondData.forEach((pond) => {
      const pondId = pond.id || pond.pondId;

      if (!pondId) return;

      map.set(String(pondId), {
        pondId,
        pondName: pond.name || pond.pondName || `Ao ${pondId}`
      });
    });
  }

  deviceData.forEach((device) => {
    if (!device.pondId) return;

    map.set(String(device.pondId), {
      pondId: device.pondId,
      pondName: device.pondName || `Ao ${device.pondId}`
    });
  });

  return [...map.values()];
}
function getRelayStateText(relay) {
  if (!relay) return "UNKNOWN";

  const raw =
    relay.currentState ??
    relay.relayState ??
    relay.status ??
    relay.state ??
    relay.action ??
    relay.power ??
    relay.isOn ??
    relay.on ??
    relay.value;

  if (raw === true) return "ON";
  if (raw === false) return "OFF";

  const text = String(raw || "").toUpperCase().trim();

  if (text === "1" || text === "TRUE" || text === "ON" || text === "ACTIVE") {
    return "ON";
  }

  if (text === "0" || text === "FALSE" || text === "OFF" || text === "INACTIVE") {
    return "OFF";
  }

  return "UNKNOWN";
}
function mergeRelayData(relayStates, deviceRelays) {
  const states = Array.isArray(relayStates)
    ? relayStates
    : [];

  const relays = Array.isArray(deviceRelays)
    ? deviceRelays
    : [];

  return RELAY_CONFIG.map((config) => {
    const stateData = states.find(
      (r) =>
        Number(r.relayNo) ===
        Number(config.relayNo)
    );

    const relayData = relays.find(
      (r) =>
        Number(r.relayNo) ===
        Number(config.relayNo)
    );

    return {
      ...config,
      ...(relayData || {}),
      ...(stateData || {}),
      locked: Boolean(
        relayData?.locked ??
          stateData?.locked ??
          false
      )
    };
  });
}

function formatSensorValue(value, digits, unit) {
  if (value === null || value === undefined || value === "") {
    return "Chưa có dữ liệu";
  }

  const numberValue = Number(value);

  if (Number.isNaN(numberValue)) {
    return "Chưa có dữ liệu";
  }

  return `${numberValue.toFixed(digits)}${unit ? ` ${unit}` : ""}`;
}

/* =========================
   COMPONENTS
========================= */

function DeviceForm({
  editingDevice,
  formData,
  ponds,
  saving,
  onChange,
  onClose,
  onSave
}) {
  return (
    <div style={styles.formPanel}>
      <div style={styles.formHeader}>
        <div>
          <h2 style={styles.formTitle}>
            {editingDevice ? "Cập nhật thiết bị" : "Thêm thiết bị mới"}
          </h2>

          <p style={styles.formSub}>
            Cập nhật tên, ao quản lý, vị trí lắp đặt và tọa độ của bộ điều khiển.
          </p>
        </div>

        <button style={styles.closeButton} onClick={onClose}>
          ✕
        </button>
      </div>

      <div style={styles.formGrid}>
        <div style={styles.formGroup}>
          <label style={styles.label}>Mã thiết bị</label>

          <input
            name="deviceId"
            value={formData.deviceId}
            onChange={onChange}
            disabled={Boolean(editingDevice)}
            style={{
              ...styles.input,
              background: editingDevice ? "#e2e8f0" : "#f8fafc",
              cursor: editingDevice ? "not-allowed" : "text"
            }}
            placeholder="Ví dụ: device_01"
          />
        </div>

        <div style={styles.formGroup}>
          <label style={styles.label}>Tên hiển thị</label>

          <input
            name="name"
            value={formData.name}
            onChange={onChange}
            style={styles.input}
            placeholder="Ví dụ: Bộ điều khiển ao 1 - Khu A"
          />
        </div>

        <div style={styles.formGroup}>
          <label style={styles.label}>Ao nuôi</label>

          <select
            name="pondId"
            value={formData.pondId}
            onChange={onChange}
            style={styles.input}
          >
            <option value="">Chọn ao nuôi</option>

            {ponds.map((pond) => (
              <option key={pond.pondId} value={pond.pondId}>
                {pond.pondName}
              </option>
            ))}
          </select>
        </div>

        <div style={styles.formGroup}>
          <label style={styles.label}>Vị trí lắp đặt</label>

          <input
            name="installationPosition"
            value={formData.installationPosition}
            onChange={onChange}
            style={styles.input}
            placeholder="Ví dụ: Góc ao phía Bắc"
          />
        </div>

        <div style={styles.formGroup}>
          <label style={styles.label}>Vĩ độ</label>

          <input
            name="latitude"
            type="number"
            value={formData.latitude}
            onChange={onChange}
            style={styles.input}
            placeholder="Ví dụ: 10.123456"
          />
        </div>

        <div style={styles.formGroup}>
          <label style={styles.label}>Kinh độ</label>

          <input
            name="longitude"
            type="number"
            value={formData.longitude}
            onChange={onChange}
            style={styles.input}
            placeholder="Ví dụ: 106.123456"
          />
        </div>
      </div>

      <div style={styles.formActions}>
        <button
          style={{
            ...styles.saveButton,
            opacity: saving ? 0.7 : 1,
            cursor: saving ? "not-allowed" : "pointer"
          }}
          onClick={onSave}
          disabled={saving}
        >
          {saving
            ? "Đang lưu..."
            : editingDevice
            ? "Lưu thay đổi"
            : "Thêm thiết bị"}
        </button>

        <button style={styles.cancelButton} onClick={onClose}>
          Hủy
        </button>
      </div>
    </div>
  );
}

function DeviceRow({
  device,
  expanded,
  processing,
  detailLoading,
  sensorData,
  relayStates,
  relayLoadingKey,
  onExpand,
  onEdit,
  onDeactivate,
  onActivate,
  onToggleRelay,
  onLockRelay,
  onUnlockRelay,
  onRefreshDetail
}) {
  const active = device.status === "ACTIVE";
  const online = device.connectionStatus === "ONLINE";

  const getRelayStatus = (relayNo) => {
    const relay = relayStates.find(
      (item) => Number(item.relayNo) === Number(relayNo)
    );

    return getRelayStateText(relay);
  };

  return (
    <div style={styles.deviceRow}>
      <div style={styles.rowMain}>
        <div style={styles.deviceIconBox}>📡</div>

        <div style={styles.rowContent}>
          <div style={styles.rowTop}>
            <h3 style={styles.deviceName}>{device.name}</h3>

            <div style={styles.badgeGroup}>
              <StatusBadge
                label={active ? "ACTIVE" : "INACTIVE"}
                tone={active ? "green" : "red"}
              />

              <StatusBadge
                label={online ? "ONLINE" : "OFFLINE"}
                tone={online ? "green" : "gray"}
              />
            </div>
          </div>

          <div style={styles.rowMeta}>
            <span>
              Mã thiết bị: <b>{device.deviceId}</b>
            </span>

            <span>
              Ao: <b>{device.pondName}</b>
            </span>

            <span>
              Vị trí: <b>{device.installationPosition || "Chưa cập nhật"}</b>
            </span>
          </div>
        </div>
      </div>

      <div style={styles.rowActions}>
        <button style={styles.detailButton} onClick={onExpand}>
          {expanded ? "Thu gọn" : "Xem chi tiết"}
        </button>

        <button style={styles.lightButton} onClick={onEdit}>
          Sửa
        </button>

        {active ? (
          <button
            style={{
              ...styles.deleteButton,
              opacity: processing ? 0.7 : 1,
              cursor: processing ? "not-allowed" : "pointer"
            }}
            onClick={onDeactivate}
            disabled={processing}
          >
            {processing ? "Đang xử lý..." : "Vô hiệu hóa"}
          </button>
        ) : (
          <button
            style={{
              ...styles.activateButton,
              opacity: processing ? 0.7 : 1,
              cursor: processing ? "not-allowed" : "pointer"
            }}
            onClick={onActivate}
            disabled={processing}
          >
            {processing ? "Đang xử lý..." : "Kích hoạt lại"}
          </button>
        )}
      </div>

      {expanded && (
        <div style={styles.deviceDetailBox}>
          <div style={styles.detailHeader}>
            <div>
              <h4 style={styles.detailTitle}>{device.name}</h4>
              <p style={styles.detailSub}>
                Dữ liệu bên dưới được lấy trực tiếp từ backend theo deviceId.
              </p>
            </div>

            <div style={styles.detailActions}>
              <div style={styles.deviceCode}>
                Device ID: <b>{device.deviceId}</b>
              </div>

              <button style={styles.refreshDetailButton} onClick={onRefreshDetail}>
                {detailLoading ? "Đang tải..." : "Cập nhật"}
              </button>
            </div>
          </div>

          <div style={styles.detailLayout}>
            <div style={styles.detailColumn}>
              <div style={styles.detailColumnHeader}>
                <span style={styles.detailColumnIcon}>📡</span>

                <div>
                  <h4 style={styles.columnTitle}>Cảm biến</h4>
                  <p style={styles.columnDesc}>
                    Giá trị mới nhất từ API readings/latest.
                  </p>
                </div>
              </div>

              <div style={styles.componentList}>
                {SENSOR_CONFIG.map((sensor) => (
                  <SensorValueCard
                    key={sensor.key}
                    sensor={sensor}
                    value={sensorData?.[sensor.key]}
                  />
                ))}
              </div>
            </div>

            <div style={styles.detailColumn}>
              <div style={styles.detailColumnHeader}>
                <span style={styles.detailColumnIcon}>⚙️</span>

                <div>
                  <h4 style={styles.columnTitle}>Relay / máy bơm</h4>
                  <p style={styles.columnDesc}>
                    Trạng thái lấy từ API relay-states, điều khiển bằng API commands.
                  </p>
                </div>
              </div>

              <div style={styles.componentList}>
{RELAY_CONFIG.map((relay) => {
  const relayData = relayStates.find(
    (item) => Number(item.relayNo) === Number(relay.relayNo)
  );

  const relayStatus = getRelayStateText(relayData);
  const isOn = relayStatus === "ON";
  const isUnknown = relayStatus === "UNKNOWN";
  const locked = Boolean(relayData?.locked);

  const loading =
    relayLoadingKey === `${device.deviceId}-${relay.relayNo}`;



                  return (
                    <div key={relay.relayNo} style={styles.relayItem}>
                      <div style={styles.relayInfo}>
                        <div style={styles.componentIcon}>{relay.icon}</div>

                        <div>
                          <strong>
                            Relay {relay.relayNo}: {relay.name}
                          </strong>
                          <p>{relay.desc}</p>

                          <span
                            style={{
                              ...styles.relayStatus,
                              background: isUnknown
                                ? "#fef3c7"
                                : isOn
                                ? "#dcfce7"
                                : "#f1f5f9",
                              color: isUnknown
                                ? "#92400e"
                                : isOn
                                ? "#15803d"
                                : "#64748b"
                            }}
                          >
                            {isUnknown
                              ? "CHƯA CÓ TRẠNG THÁI"
                              : isOn
                              ? "ĐANG BẬT"
                              : "ĐANG TẮT"}
                          </span>
                        </div>
                      </div>

                 <div style={styles.relayActions}>
  <button
    type="button"
    style={{
      ...styles.relayButton,
      background: !active || locked ? "#94a3b8" : isOn ? "#ef4444" : "#22c55e",
      opacity: loading || !active || locked ? 0.7 : 1,
      cursor: loading || !active || locked ? "not-allowed" : "pointer"
    }}
    disabled={loading || !active || locked}
    onClick={(e) => {
      e.preventDefault();
      e.stopPropagation();

      if (!active) {
        alert("Thiết bị đã bị vô hiệu hóa. Cần kích hoạt lại trước khi điều khiển relay.");
        return;
      }

      if (locked) {
        alert("Relay này đang bị khóa. Cần mở khóa trước khi điều khiển.");
        return;
      }

      onToggleRelay(relay.relayNo);
    }}
  >
    {!active
      ? "Đã vô hiệu hóa"
      : locked
      ? "Đã khóa"
      : loading
      ? "Đang gửi..."
      : isOn
      ? "Tắt"
      : "Bật"}
  </button>

  <button
    type="button"
    style={{
      ...styles.relayLockButton,
      background: locked ? "#0ea5e9" : "#f97316"
    }}
    onClick={(e) => {
      e.preventDefault();
      e.stopPropagation();

      if (locked) {
        onUnlockRelay(relay.relayNo);
      } else {
        onLockRelay(relay.relayNo);
      }
    }}
  >
    {locked ? "Mở khóa" : "Khóa"}
  </button>
</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div style={styles.detailInfoGrid}>
            <InfoItem label="Ao nuôi" value={device.pondName} />
            <InfoItem label="Pond ID" value={device.pondId || "--"} />
            <InfoItem
              label="Vị trí lắp đặt"
              value={device.installationPosition || "Chưa cập nhật"}
            />
            <InfoItem
              label="Tọa độ"
              value={
                device.latitude && device.longitude
                  ? `${device.latitude}, ${device.longitude}`
                  : "Chưa cập nhật"
              }
            />
            <InfoItem label="Trạng thái thiết bị" value={device.status} />
            <InfoItem label="Trạng thái kết nối" value={device.connectionStatus} />
          </div>
        </div>
      )}
    </div>
  );
}

function SensorValueCard({ sensor, value }) {
  return (
    <div style={styles.sensorItem}>
      <div style={styles.componentIcon}>{sensor.icon}</div>

      <div>
        <strong>{sensor.name}</strong>

        <div style={styles.sensorValue}>
          {formatSensorValue(value, sensor.digits, sensor.unit)}
        </div>

        <p>{sensor.desc}</p>
      </div>
    </div>
  );
}

function StatusBadge({ label, tone }) {
  const colorMap = {
    green: {
      background: "#dcfce7",
      color: "#15803d"
    },
    red: {
      background: "#fee2e2",
      color: "#dc2626"
    },
    gray: {
      background: "#f1f5f9",
      color: "#64748b"
    }
  };

  return (
    <span
      style={{
        ...styles.statusBadge,
        ...colorMap[tone]
      }}
    >
      {label}
    </span>
  );
}

function InfoItem({ label, value }) {
  return (
    <div style={styles.infoItem}>
      <span>{label}</span>
      <strong>{value || "--"}</strong>
    </div>
  );
}

function SummaryCard({ title, value, desc, icon, color }) {
  return (
    <div style={styles.summaryCard}>
      <div
        style={{
          ...styles.summaryIcon,
          background: `${color}15`,
          color
        }}
      >
        {icon}
      </div>

      <div>
        <div style={styles.summaryValue}>{value}</div>
        <div style={styles.summaryTitle}>{title}</div>
        <p style={styles.summaryDesc}>{desc}</p>
      </div>
    </div>
  );
}

function EmptyBox({ icon, title, desc }) {
  return (
    <div style={styles.emptyBox}>
      <div style={styles.emptyIcon}>{icon}</div>
      <strong>{title}</strong>
      <p>{desc}</p>
    </div>
  );
}

/* =========================
   STYLES
========================= */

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

  heroActions: {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.2)",
    borderRadius: "20px",
    padding: "20px"
  },

  addButton: {
    border: "none",
    background: "white",
    color: "#1e3a8a",
    padding: "13px 18px",
    borderRadius: "14px",
    cursor: "pointer",
    fontWeight: "800",
    boxShadow: "0 10px 22px rgba(15, 23, 42, 0.16)"
  },

  filterBox: {
    display: "flex",
    flexDirection: "column",
    gap: "8px"
  },

  filterLabel: {
    fontSize: "13px",
    color: "rgba(255,255,255,0.82)",
    fontWeight: "700"
  },

  select: {
    width: "100%",
    padding: "12px 14px",
    borderRadius: "13px",
    border: "1px solid rgba(255,255,255,0.28)",
    background: "white",
    color: "#0f172a",
    outline: "none",
    fontWeight: "700"
  },

  errorBox: {
    marginBottom: "18px",
    padding: "14px 16px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    borderRadius: "14px",
    fontWeight: "700"
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "18px",
    marginBottom: "22px"
  },

  summaryCard: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "20px",
    padding: "20px",
    display: "flex",
    gap: "15px",
    alignItems: "center",
    boxShadow: "0 12px 26px rgba(15, 23, 42, 0.06)"
  },

  summaryIcon: {
    width: "54px",
    height: "54px",
    borderRadius: "16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "25px",
    flexShrink: 0
  },

  summaryValue: {
    fontSize: "30px",
    fontWeight: "850",
    color: "#0f172a",
    lineHeight: "1"
  },

  summaryTitle: {
    marginTop: "6px",
    color: "#334155",
    fontSize: "14px",
    fontWeight: "800"
  },

  summaryDesc: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "12px",
    lineHeight: "1.4"
  },

  formPanel: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "22px",
    padding: "24px",
    marginBottom: "22px",
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.08)"
  },

  formHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: "16px",
    alignItems: "flex-start",
    marginBottom: "18px"
  },

  formTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "22px"
  },

  formSub: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "14px"
  },

  closeButton: {
    width: "34px",
    height: "34px",
    borderRadius: "10px",
    border: "none",
    background: "#f1f5f9",
    color: "#334155",
    cursor: "pointer",
    fontWeight: "800"
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
    gap: "16px"
  },

  formGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "7px"
  },

  label: {
    fontWeight: "800",
    color: "#334155",
    fontSize: "14px"
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #cbd5e1",
    borderRadius: "13px",
    padding: "12px 14px",
    fontSize: "14px",
    outline: "none",
    background: "#f8fafc"
  },

  formActions: {
    display: "flex",
    gap: "10px",
    marginTop: "18px",
    flexWrap: "wrap"
  },

  saveButton: {
    border: "none",
    background: "#22c55e",
    color: "white",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: "800"
  },

  cancelButton: {
    border: "none",
    background: "#e2e8f0",
    color: "#334155",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: "800"
  },

  panel: {
    background: "white",
    borderRadius: "22px",
    padding: "24px",
    marginBottom: "22px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.07)"
  },

  sectionHead: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: "18px",
    gap: "12px",
    flexWrap: "wrap"
  },

  sectionTitle: {
    margin: 0,
    fontSize: "22px",
    color: "#0f172a",
    fontWeight: "850"
  },

  sectionDesc: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: "1.5"
  },

  reloadButton: {
    border: "none",
    background: "#0ea5e9",
    color: "white",
    padding: "10px 14px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: "800"
  },

  deviceList: {
    display: "grid",
    gap: "14px"
  },

  deviceRow: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "18px"
  },

  rowMain: {
    display: "flex",
    gap: "14px",
    alignItems: "flex-start"
  },

  deviceIconBox: {
    width: "50px",
    height: "50px",
    borderRadius: "16px",
    background: "white",
    border: "1px solid #e2e8f0",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "26px",
    flexShrink: 0
  },

  rowContent: {
    flex: 1
  },

  rowTop: {
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    flexWrap: "wrap"
  },

  deviceName: {
    margin: 0,
    fontSize: "18px",
    color: "#0f172a",
    fontWeight: "850"
  },

  badgeGroup: {
    display: "flex",
    gap: "7px",
    flexWrap: "wrap"
  },

  statusBadge: {
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "900"
  },

  rowMeta: {
    marginTop: "8px",
    display: "flex",
    gap: "14px",
    flexWrap: "wrap",
    color: "#64748b",
    fontSize: "13px"
  },

  rowActions: {
    marginTop: "14px",
    display: "flex",
    gap: "8px",
    flexWrap: "wrap"
  },

  detailButton: {
    border: "none",
    background: "#0ea5e9",
    color: "white",
    padding: "8px 11px",
    borderRadius: "9px",
    cursor: "pointer",
    fontWeight: "800"
  },

  lightButton: {
    border: "none",
    background: "#e2e8f0",
    color: "#334155",
    padding: "8px 11px",
    borderRadius: "9px",
    cursor: "pointer",
    fontWeight: "800"
  },

  deleteButton: {
    border: "none",
    background: "#ef4444",
    color: "white",
    padding: "8px 11px",
    borderRadius: "9px",
    cursor: "pointer",
    fontWeight: "800"
  },

  activateButton: {
    border: "none",
    background: "#22c55e",
    color: "white",
    padding: "8px 11px",
    borderRadius: "9px",
    cursor: "pointer",
    fontWeight: "800"
  },

  deviceDetailBox: {
    marginTop: "16px",
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "18px"
  },

  detailHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "14px",
    marginBottom: "18px",
    borderBottom: "1px solid #e2e8f0",
    paddingBottom: "14px",
    flexWrap: "wrap"
  },

  detailActions: {
    display: "flex",
    gap: "8px",
    alignItems: "center",
    flexWrap: "wrap"
  },

  detailTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: "900",
    color: "#0f172a"
  },

  detailSub: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: "14px"
  },

  deviceCode: {
    background: "#f1f5f9",
    color: "#334155",
    padding: "8px 12px",
    borderRadius: "999px",
    fontSize: "13px",
    whiteSpace: "nowrap"
  },

  refreshDetailButton: {
    border: "none",
    background: "#0ea5e9",
    color: "white",
    padding: "8px 12px",
    borderRadius: "999px",
    fontSize: "13px",
    fontWeight: "800",
    cursor: "pointer"
  },

  detailLayout: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(260px, 1fr))",
    gap: "16px"
  },

  detailColumn: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "16px"
  },

  detailColumnHeader: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-start",
    marginBottom: "14px"
  },

  detailColumnIcon: {
    width: "44px",
    height: "44px",
    borderRadius: "14px",
    background: "#dbeafe",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "22px",
    flexShrink: 0
  },

  columnTitle: {
    margin: 0,
    color: "#0f172a",
    fontSize: "16px",
    fontWeight: "900"
  },

  columnDesc: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "13px"
  },

  componentList: {
    display: "grid",
    gap: "10px"
  },

  sensorItem: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-start",
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "12px"
  },

  componentIcon: {
    width: "38px",
    height: "38px",
    borderRadius: "12px",
    background: "#f1f5f9",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "20px",
    flexShrink: 0
  },

  sensorValue: {
    marginTop: "5px",
    fontSize: "18px",
    fontWeight: "900",
    color: "#0f172a"
  },

  relayItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "14px",
    padding: "12px"
  },

  relayInfo: {
    display: "flex",
    gap: "12px",
    alignItems: "flex-start"
  },

  relayStatus: {
    display: "inline-block",
    marginTop: "6px",
    padding: "5px 9px",
    borderRadius: "999px",
    fontSize: "11px",
    fontWeight: "900"
  },

  relayButton: {
    border: "none",
    color: "white",
    padding: "9px 14px",
    borderRadius: "10px",
    fontWeight: "900",
    minWidth: "74px"
  },

  detailInfoGrid: {
    marginTop: "16px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "12px"
  },

  infoItem: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "10px",
    display: "grid",
    gap: "4px"
  },

  emptyBox: {
    textAlign: "center",
    padding: "34px",
    color: "#64748b",
    background: "#f8fafc",
    borderRadius: "16px",
    border: "1px dashed #cbd5e1"
  },
relayActions: {
  display: "flex",
  gap: "8px",
  alignItems: "center",
  flexWrap: "wrap"
},

relayLockButton: {
  border: "none",
  color: "white",
  padding: "9px 14px",
  borderRadius: "10px",
  fontWeight: "900",
  minWidth: "86px",
  cursor: "pointer"
},
  emptyIcon: {
    fontSize: "34px",
    marginBottom: "8px"
  }
};
