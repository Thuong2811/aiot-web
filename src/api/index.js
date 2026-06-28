// src/api/index.js

import axios from "axios";
import SockJS from "sockjs-client";
import { Client } from "@stomp/stompjs";
/*
  API INDEX - SHRIMP AIoT WEB

  Mục tiêu file này:
  - Frontend chỉ gọi backend Spring Boot qua REST API.
  - Web chỉ gửi Authorization: Bearer <TOKEN>.
  - Không gửi X-API-Key từ web, vì X-API-Key dành cho Arduino/device.
  - Không chạy AI trực tiếp ở frontend.
  - Frontend chỉ đọc kết quả AI/rule-based từ backend qua latest-state.

  Backend chính:
  - Auth: /auth
  - Sensor readings: /readings
  - Device latest state: /devices/{deviceId}/latest-state
  - Devices: /devices
  - Relays: /devices/{deviceId}/relays
  - Commands: /commands
  - Ponds: /ponds
  - Users: /users
  - Alerts: /alerts
  - Notifications: /notifications/in-app
  - Reports: /reports
  - Chatbot: /chat/message
*/

const API_BASE_URL =
  process.env.REACT_APP_API_BASE_URL || "https://shrimp-iot-backend.onrender.com/api";

export const DEVICE_ID = "device_01";

/*
  Nếu UI hiển thị ON/OFF ngược với relay thật thì đổi true.
*/
const INVERT_RELAY_DISPLAY = false;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

/*
  Tự động gắn token cho mọi request web.
  Request nào không cần token thì truyền { skipAuth: true }.
*/
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  config.headers = config.headers || {};

  if (!config.skipAuth && token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

/*
  Backend có thể trả:
  {
    success: true,
    data: ...
  }

  Hoặc trả trực tiếp object/list.
  Hàm unwrap giúp lấy dữ liệu thống nhất.
*/
const unwrap = (res) => res?.data?.data ?? res?.data;

const getErrorMessage = (error, fallback) => {
  const data = error.response?.data;

  if (typeof data === "string") return data;

  return (
    data?.message ||
    data?.error ||
    data?.data?.message ||
    data?.data?.error ||
    fallback
  );
};

const normalizeRole = (role) => String(role || "USER").toUpperCase();

const normalizeAccessType = (accessType) =>
  String(accessType || "READ_WRITE").toUpperCase();

const toNumberOrNull = (value) => {
  if (value === "" || value === null || value === undefined) return null;

  const numberValue = Number(value);

  return Number.isNaN(numberValue) ? null : numberValue;
};

const getLocalUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
};

// ======================================================
// AUTH
// Backend thật
// ======================================================

export const registerAPI = async (userData) => {
  try {
    /*
      Backend register nhận:
      - username
      - password
      - fullName
      - phone
      - email

      Không set role ở đây.
      Role sẽ do Admin duyệt tài khoản.
    */
    const res = await api.post(
      "/auth/register",
      {
        username: userData.username,
        fullName: userData.fullName || userData.name,
        email: userData.email,
        phone: userData.phone,
        password: userData.password,
      },
      { skipAuth: true }
    );

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi đăng ký:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Đăng ký thất bại"));
  }
};

export const loginAPI = async (username, password) => {
  try {
    const res = await api.post(
      "/auth/login",
      { username, password },
      { skipAuth: true }
    );

    const data = unwrap(res);
    const user = data?.user;

    if (!data?.token || !user) {
      throw new Error("Phản hồi đăng nhập không hợp lệ từ backend.");
    }

    const role = String(user.role || "USER").toLowerCase();

    const approvalStatus = String(user.approvalStatus || "").toUpperCase();
    const backendStatus = String(user.status || "").toUpperCase();

    let status = "pending";

    if (approvalStatus === "PENDING" || backendStatus === "PENDING") {
      status = "pending";
    } else if (approvalStatus === "REJECTED" || backendStatus === "REJECTED") {
      status = "rejected";
    } else if (backendStatus === "LOCKED" || backendStatus === "INACTIVE") {
      status = "locked";
    } else if (
      user.active === true ||
      approvalStatus === "APPROVED" ||
      backendStatus === "ACTIVE" ||
      backendStatus === "APPROVED"
    ) {
      status = "approved";
    } else if (user.active === false) {
      status = "pending";
    }

    const mappedUser = {
      id: user.id,
      username: user.username,
      name: user.fullName || user.username,
      fullName: user.fullName || user.username,
      email: user.email || "",
      phone: user.phone || "",
      role: user.role,
      active: user.active,
      status,
      approvalStatus: user.approvalStatus,
    };

    localStorage.setItem("token", data.token);
    localStorage.setItem("role", role);
    localStorage.setItem("user", JSON.stringify(mappedUser));
    localStorage.setItem("userInfo", JSON.stringify(mappedUser));

    return {
      token: data.token,
      role,
      user: mappedUser,
    };
  } catch (error) {
    console.error("Lỗi đăng nhập:", error.response?.data || error);
    throw new Error(
      getErrorMessage(error, error.message || "Đăng nhập thất bại")
    );
  }
};

export const logoutAPI = async () => {
  localStorage.removeItem("token");
  localStorage.removeItem("role");
  localStorage.removeItem("user");
  localStorage.removeItem("userInfo");
  return true;
};

export const changePasswordAPI = async ({ oldPassword, newPassword }) => {
  try {
    const res = await api.post("/auth/change-password", {
      oldPassword,
      newPassword,
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi đổi mật khẩu:", error.response?.data || error);

    if (error.response?.status === 401 || error.response?.status === 403) {
      throw new Error("Token hết hạn hoặc bạn chưa đăng nhập.");
    }

    throw new Error(getErrorMessage(error, "Không đổi được mật khẩu"));
  }
};

export const changePassword = async (oldPassword, newPassword) => {
  return changePasswordAPI({ oldPassword, newPassword });
};

// ======================================================
// SENSOR DATA + AI STATUS
// Backend thật
// ======================================================

const mapSensorReading = (data) => {
  if (!data) {
    return {
      temperature: null,
      ph: null,
      salinity: null,
      dissolvedOxygen: null,
      oxygen: null,
      doValue: null,
      ecValue: null,

      status: "NO_DATA",
      ruleStatus: "NOT_RUN",
      anomalyStatus: "NOT_RUN",
      mlStatus: "NOT_RUN",
      finalStatus: "NO_DATA",

      message: "Chưa có dữ liệu cảm biến",
      aiMessage: "Chưa có dữ liệu AI",
      recommendedAction:
        "Kiểm tra kết nối thiết bị hoặc chờ Arduino gửi dữ liệu.",

      time: new Date().toLocaleTimeString(),
      fullTime: new Date().toLocaleString(),
      date: new Date().toLocaleDateString(),
    };
  }

  const rawTime =
    data.createdAt ||
    data.updatedAt ||
    data.timestamp ||
    data.measuredAt ||
    new Date();

  const createdAt = new Date(rawTime);

  const finalStatus = data.finalStatus || data.status || "NORMAL";

  return {
    id: data.id || data.latestReadingId,
    latestReadingId: data.latestReadingId,
    deviceId: data.deviceId,

    temperature:
      data.temperature === null || data.temperature === undefined
        ? null
        : Number(data.temperature),

    ph:
      data.ph === null || data.ph === undefined ? null : Number(data.ph),

    salinity:
      data.salinity === null || data.salinity === undefined
        ? null
        : Number(data.salinity),

    ecValue:
      data.ecValue === null || data.ecValue === undefined
        ? null
        : Number(data.ecValue),

    doValue:
      data.doValue === null || data.doValue === undefined
        ? null
        : Number(data.doValue),

    dissolvedOxygen:
      data.doValue === null || data.doValue === undefined
        ? null
        : Number(data.doValue),

    oxygen:
      data.doValue === null || data.doValue === undefined
        ? null
        : Number(data.doValue),

    status: finalStatus,
    message: data.message || "",

    /*
      Các field AI/backend thường có:
      - ruleStatus: kết quả kiểm tra ngưỡng QCVN
      - anomalyStatus: kết quả Isolation Forest
      - mlStatus: kết quả XGBoost
      - finalStatus: trạng thái cuối cùng sau khi backend tổng hợp
    */
    ruleStatus: data.ruleStatus || "NOT_RUN",
    anomalyStatus: data.anomalyStatus || "NOT_RUN",
    mlStatus: data.mlStatus || "NOT_RUN",
    finalStatus,
    aiMessage:
      data.aiMessage || "AI chưa khả dụng, hệ thống đang dùng rule-based.",
    recommendedAction: data.recommendedAction || "Tiếp tục giám sát định kỳ",

    updatedAt: data.updatedAt,
    createdAt: data.createdAt,

    time: createdAt.toLocaleTimeString(),
    fullTime: createdAt.toLocaleString(),
    date: createdAt.toLocaleDateString(),

    raw: data,
  };
};
export const getReadingLatest = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.get("/readings/latest", {
      params: { deviceId },
    });

    return mapSensorReading(unwrap(res));
  } catch (error) {
    console.error("Lỗi lấy /readings/latest:", error.response?.data || error);
    return mapSensorReading(null);
  }
};
export const getSensorData = async (deviceId = DEVICE_ID) => {
  try {
    /*
      API chính để dashboard lấy dữ liệu mới nhất.
      Backend trả cả sensor + ruleStatus + anomalyStatus + mlStatus + finalStatus.
    */
    const res = await api.get(`/devices/${deviceId}/latest-state`);
    return mapSensorReading(unwrap(res));
  } catch (error) {
    console.error("Lỗi lấy latest-state:", error.response?.data || error);
    return mapSensorReading(null);
  }
};

export const getDeviceLatestState = getSensorData;
export const getLatestState = getSensorData;
export const getLatestReading = getSensorData;

export const getSensorHistory = async (arg1 = 50, arg2 = DEVICE_ID) => {
  /*
    Hỗ trợ 2 cách gọi:
    - getSensorHistory(limit, deviceId)
    - getSensorHistory(deviceId, limit)
  */
  let limit = 50;
  let deviceId = DEVICE_ID;

  if (typeof arg1 === "string") {
    deviceId = arg1;
    limit = typeof arg2 === "number" ? arg2 : 50;
  } else {
    limit = arg1 || 50;
    deviceId = arg2 || DEVICE_ID;
  }

  try {
    const res = await api.get("/readings/history", {
      params: { deviceId, limit },
    });

    const data = unwrap(res);
    return Array.isArray(data) ? data.map(mapSensorReading) : [];
  } catch (error) {
    console.error("Lỗi lấy lịch sử cảm biến:", error.response?.data || error);
    return [];
  }
};

export const getSensorDataHistory = getSensorHistory;

/*
  LƯU Ý:
  Hàm này chỉ nên dùng để test từ web.
  Trong hệ thống thật, Arduino/device gửi dữ liệu qua MQTT hoặc POST /readings với X-API-Key.
  Web bình thường chỉ đọc dữ liệu, không tạo reading.
*/
export const createSensorReading = async (data, deviceId = DEVICE_ID) => {
  try {
    const payload = {
      deviceId,
      temperature: data.temperature,
      ph: data.ph,
      ecValue: data.ecValue,
      salinity: data.salinity,
      doValue: data.doValue ?? data.dissolvedOxygen ?? data.oxygen,
    };

    const res = await api.post("/readings", payload);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi tạo dữ liệu cảm biến:", error.response?.data || error);
    throw new Error(
      getErrorMessage(
        error,
        "Không tạo được dữ liệu cảm biến. API này có thể chỉ dành cho device."
      )
    );
  }
};

/*
  AI THẬT:
  Frontend không chạy model AI.
  Frontend chỉ đọc kết quả AI từ latest-state.
*/
export const getAIResult = async (data) => {
  const sensor = data || (await getSensorData());

  if (!sensor || sensor.status === "NO_DATA") {
    return {
      type: "no_data",
      alert: "Chưa có dữ liệu cảm biến",
      action: "Kiểm tra kết nối thiết bị hoặc chờ Arduino gửi dữ liệu.",
      ruleStatus: "NOT_RUN",
      anomalyStatus: "NOT_RUN",
      mlStatus: "NOT_RUN",
      finalStatus: "NO_DATA",
    };
  }

  const finalStatus = String(
    sensor.finalStatus || sensor.status || "NORMAL"
  ).toUpperCase();

  let type = "normal";

  if (finalStatus === "DANGER") {
    type = "danger";
  } else if (finalStatus === "WARNING" || finalStatus === "ANOMALY") {
    type = "warning";
  }

  return {
    type,
    alert:
      finalStatus === "NORMAL"
        ? "Môi trường ổn định"
        : `Trạng thái ao: ${finalStatus}`,

    action: sensor.recommendedAction || "Tiếp tục giám sát định kỳ",

    ruleStatus: sensor.ruleStatus || "NOT_RUN",
    anomalyStatus: sensor.anomalyStatus || "NOT_RUN",
    mlStatus: sensor.mlStatus || "NOT_RUN",
    finalStatus,
    aiMessage: sensor.aiMessage || "",
    recommendedAction:
      sensor.recommendedAction || "Tiếp tục giám sát định kỳ",

    raw: sensor.raw || sensor,
  };
};

/*
  Bỏ getAIForecast() mock bằng Math.random().
  Nếu component cũ còn gọi hàm này, trả thông báo rõ ràng để không hiểu nhầm là AI thật.
*/
export const getAIForecast = async () => {
  return {
    riskScore: null,
    riskLevel: "not_supported",
    recommendation:
      "Chức năng dự báo 24h chưa có model/backend thật. Hiện hệ thống chỉ hỗ trợ phát hiện bất thường từ dữ liệu hiện tại.",
    alert: "Dự báo 24h chưa được triển khai",
    actions: [],
  };
};

/*
  Bỏ AI logs mock.
  Nếu muốn xem lịch sử AI, nên dùng getSensorHistory()
  vì mỗi reading có thể chứa ruleStatus/anomalyStatus/mlStatus/finalStatus.
*/
export const getAILogs = async (deviceId = DEVICE_ID, limit = 20) => {
  const history = await getSensorHistory(limit, deviceId);

  return history.map((item) => ({
    ...item,
    aiStatus: item.finalStatus,
    aiMessage: item.aiMessage,
    recommendedAction: item.recommendedAction,
  }));
};

// ======================================================
// DASHBOARD
// Backend thật
// ======================================================

export const getDashboardSummary = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.get("/dashboard/summary", {
      params: { deviceId },
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi lấy dashboard summary:", error.response?.data || error);
    return null;
  }
};

// ======================================================
// DEVICE MANAGEMENT
// Backend thật
// ======================================================

export const getBackendDevices = async () => {
  try {
    const res = await api.get("/devices");
    const data = unwrap(res);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Lỗi lấy danh sách thiết bị:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không lấy được danh sách thiết bị"));
  }
};

export const getDeviceDetail = async (deviceId) => {
  try {
    if (!deviceId) throw new Error("Thiếu deviceId.");

    const res = await api.get(`/devices/${deviceId}`);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi lấy chi tiết thiết bị:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không lấy được thông tin thiết bị"));
  }
};

export const getDeviceDetails = getDeviceDetail;

export const addDevice = async (device) => {
  try {
    if (!device.pondId) throw new Error("Thiếu pondId.");
    if (!device.deviceId) throw new Error("Thiếu mã thiết bị.");
    if (!device.name) throw new Error("Thiếu tên thiết bị.");

    const payload = {
      deviceId: String(device.deviceId).trim(),
      name: String(device.name).trim(),
      latitude: toNumberOrNull(device.latitude),
      longitude: toNumberOrNull(device.longitude),
      installationPosition: device.installationPosition || "",
    };

    const res = await api.post("/devices", payload, {
      params: { pondId: device.pondId },
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi thêm thiết bị:", error.response?.data || error);
    throw new Error(
      getErrorMessage(error, error.message || "Không thêm được thiết bị")
    );
  }
};

export const createDevice = addDevice;

export const updateDevice = async (deviceId, updatedData) => {
  try {
    if (!deviceId) throw new Error("Thiếu deviceId.");

    const payload = {
      name: updatedData.name,
      latitude: toNumberOrNull(updatedData.latitude),
      longitude: toNumberOrNull(updatedData.longitude),
      installationPosition: updatedData.installationPosition || "",
    };

    const res = await api.put(`/devices/${deviceId}`, payload);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi cập nhật thiết bị:", error.response?.data || error);
    throw new Error(
      getErrorMessage(error, error.message || "Không cập nhật được thiết bị")
    );
  }
};

export const linkDeviceToPond = async (deviceId, pondId) => {
  try {
    if (!deviceId) throw new Error("Thiếu deviceId.");
    if (!pondId) throw new Error("Thiếu pondId.");

    const res = await api.post(`/devices/${deviceId}/link`, null, {
      params: { pondId },
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi gán thiết bị vào ao:", error.response?.data || error);
    throw new Error(
      getErrorMessage(error, error.message || "Không gán được thiết bị vào ao")
    );
  }
};

export const deactivateDevice = async (deviceId) => {
  try {
    if (!deviceId) throw new Error("Thiếu deviceId.");

    const res = await api.patch(`/devices/${deviceId}/deactivate`);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi vô hiệu hóa thiết bị:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không vô hiệu hóa được thiết bị"));
  }
};

export const activateDevice = async (deviceId) => {
  try {
    if (!deviceId) throw new Error("Thiếu deviceId.");

    const res = await api.patch(`/devices/${deviceId}/activate`);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi kích hoạt thiết bị:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không kích hoạt được thiết bị"));
  }
};

/*
  Backend hiện là vô hiệu hóa thiết bị, không xóa cứng.
*/
export const deleteDevice = deactivateDevice;

// ======================================================
// DEVICE CALIBRATIONS
// Backend thật
// ======================================================

export const getDeviceCalibrations = async (deviceId) => {
  try {
    if (!deviceId) throw new Error("Thiếu deviceId.");

    const res = await api.get(`/devices/${deviceId}/calibrations`);
    const data = unwrap(res);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Lỗi lấy hiệu chuẩn:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không lấy được cấu hình hiệu chuẩn"));
  }
};

export const createDeviceCalibration = async (deviceId, payload) => {
  try {
    if (!deviceId) throw new Error("Thiếu deviceId.");

    const res = await api.post(`/devices/${deviceId}/calibrations`, {
      sensorType: payload.sensorType,
      offsetValue: Number(payload.offsetValue || 0),
      slopeValue: Number(payload.slopeValue || 1),
      note: payload.note || "",
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi tạo hiệu chuẩn:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không tạo được cấu hình hiệu chuẩn"));
  }
};

export const updateDeviceCalibration = async (
  deviceId,
  calibrationId,
  payload
) => {
  try {
    if (!deviceId || !calibrationId) {
      throw new Error("Thiếu deviceId hoặc calibrationId.");
    }

    const res = await api.put(
      `/devices/${deviceId}/calibrations/${calibrationId}`,
      {
        sensorType: payload.sensorType,
        offsetValue: Number(payload.offsetValue || 0),
        slopeValue: Number(payload.slopeValue || 1),
        active: payload.active !== undefined ? Boolean(payload.active) : true,
        note: payload.note || "",
      }
    );

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi cập nhật hiệu chuẩn:", error.response?.data || error);
    throw new Error(
      getErrorMessage(error, "Không cập nhật được cấu hình hiệu chuẩn")
    );
  }
};

export const deleteDeviceCalibration = async (deviceId, calibrationId) => {
  try {
    if (!deviceId || !calibrationId) {
      throw new Error("Thiếu deviceId hoặc calibrationId.");
    }

    const res = await api.delete(
      `/devices/${deviceId}/calibrations/${calibrationId}`
    );

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi xóa hiệu chuẩn:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không xóa được cấu hình hiệu chuẩn"));
  }
};

// ======================================================
// OPERATION MODE / AUTO CONTROL / MEASUREMENT
// Backend thật
// ======================================================

export const getOperationMode = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.get(`/devices/${deviceId}/operation-mode`);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi lấy chế độ vận hành:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không lấy được chế độ vận hành"));
  }
};

export const setOperationMode = async (
  deviceId = DEVICE_ID,
  operationMode = "MANUAL"
) => {
  try {
    /*
      operationMode thường là:
      - MANUAL
      - AI_AUTO
    */
    const res = await api.patch(`/devices/${deviceId}/operation-mode`, {
      operationMode,
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi đổi chế độ vận hành:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không đổi được chế độ vận hành"));
  }
};

export const setManualMode = async (deviceId = DEVICE_ID) => {
  return setOperationMode(deviceId, "MANUAL");
};

export const setAiAutoMode = async (deviceId = DEVICE_ID) => {
  return setOperationMode(deviceId, "AI_AUTO");
};

export const updateOperationMode = setOperationMode;

export const updateMeasurementConfig = async (
  deviceId = DEVICE_ID,
  config = {}
) => {
  try {
    const payload = {
      samplePumpRelayNo: 1,
      drainSampleRelayNo: 2,
      samplePumpDurationSeconds: 10,
      drainSampleDurationSeconds: 10,
      sensorStabilizeSeconds: 5,
      ...config,
    };

    const res = await api.patch(
      `/devices/${deviceId}/measurement-config`,
      payload
    );

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi cập nhật cấu hình đo:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không cập nhật được cấu hình đo"));
  }
};

export const updateSalinityControlConfig = async (
  deviceId = DEVICE_ID,
  config = {}
) => {
  try {
    /*
      Đây là cấu hình tự động xử lý độ mặn.
      Không phải model AI trực tiếp, nhưng thường dùng trong chế độ AI_AUTO.
    */
    const payload = {
      salinityAutoEnabled: true,
      salinityHighThreshold: 35.0,
      salinityStopThreshold: 32.0,
      salinityDrainDurationSeconds: 20,
      freshwaterDurationSeconds: 25,
      mixingWaitSeconds: 120,
      maxRetryCount: 2,
      cooldownMinutes: 10,
      readingMaxAgeSeconds: 120,
      autoRemeasureEnabled: true,
      safetyLockEnabled: false,
      ...config,
    };

    const res = await api.patch(
      `/devices/${deviceId}/salinity-control-config`,
      payload
    );

    return unwrap(res);
  } catch (error) {
    console.error(
      "Lỗi cập nhật cấu hình xử lý độ mặn:",
      error.response?.data || error
    );
    throw new Error(
      getErrorMessage(error, "Không cập nhật được cấu hình xử lý độ mặn")
    );
  }
};

export const measureNow = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.post("/sampling/measurement/measure-now", {
      deviceId,
      sampleSource: "Buồng đo trung tâm",
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi đo ngay:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không chạy được chu trình đo"));
  }
};

export const startMeasurement = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.post("/sampling/measurement/start", {
      deviceId,
      sampleSource: "Buồng đo trung tâm",
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi bắt đầu chu trình đo:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không bắt đầu được chu trình đo"));
  }
};

export const getCurrentMeasurement = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.get("/sampling/measurement/current", {
      params: { deviceId },
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi lấy chu trình đo:", error.response?.data || error);
    return null;
  }
};

export const startSalinityCorrection = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.post("/sampling/salinity/start", {
      deviceId,
      reason: "Kích hoạt xử lý độ mặn từ giao diện web",
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi xử lý độ mặn:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không bắt đầu được xử lý độ mặn"));
  }
};

export const getCurrentSalinityCorrection = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.get("/sampling/salinity/current", {
      params: { deviceId },
    });

    return unwrap(res);
  } catch (error) {
    console.error(
      "Lỗi lấy trạng thái xử lý độ mặn:",
      error.response?.data || error
    );
    return null;
  }
};

// ======================================================
// RELAYS / COMMANDS
// Backend thật
// ======================================================

const RELAY_POWER_CACHE_KEY = "shrimp_iot_relay_power_cache";
const RELAY_CACHE_TTL_MS = 15000;

const getRelayCacheKey = (deviceId, relayNo) => {
  return `${deviceId || DEVICE_ID}-${Number(relayNo)}`;
};

const readRelayPowerCache = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(RELAY_POWER_CACHE_KEY) || "{}");
    const now = Date.now();
    const cleaned = {};

    Object.entries(raw).forEach(([key, value]) => {
      if (!value || typeof value !== "object") return;

      const updatedAt = Number(value.updatedAt || 0);

      if (updatedAt && now - updatedAt <= RELAY_CACHE_TTL_MS) {
        cleaned[key] = value;
      }
    });

    localStorage.setItem(RELAY_POWER_CACHE_KEY, JSON.stringify(cleaned));
    return cleaned;
  } catch {
    return {};
  }
};

const writeRelayPowerCache = (cache) => {
  localStorage.setItem(RELAY_POWER_CACHE_KEY, JSON.stringify(cache));
};

const getCachedRelayPower = (deviceId, relayNo) => {
  const cache = readRelayPowerCache();
  const key = getRelayCacheKey(deviceId, relayNo);
  const item = cache[key];

  if (!item) return undefined;

  return Boolean(item.power);
};

const setCachedRelayPower = (deviceId, relayNo, power, command = null) => {
  const cache = readRelayPowerCache();
  const key = getRelayCacheKey(deviceId, relayNo);

  const nextCache = {
    ...cache,
    [key]: {
      power: Boolean(power),
      action: power ? "ON" : "OFF",
      commandId: command?.id,
      commandStatus: command?.status || "PENDING",
      updatedAt: Date.now(),
    },
  };

  writeRelayPowerCache(nextCache);
  return nextCache[key];
};

export const getDeviceRelays = async (deviceId = DEVICE_ID) => {
  try {
    if (!deviceId) throw new Error("Thiếu deviceId.");

    const res = await api.get(`/devices/${deviceId}/relays`);
    const data = unwrap(res);

    return Array.isArray(data)
      ? data.map((relay) => ({
          ...relay,
          relayNo: Number(relay.relayNo),
          locked: Boolean(relay.locked),
          lockedBy: relay.lockedBy || "",
          lockedAt: relay.lockedAt || null,
          status: String(relay.status || "OFF").toUpperCase(),
        }))
      : [];
  } catch (error) {
    console.error("Lỗi lấy relay:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không lấy được danh sách relay"));
  }
};

export const lockRelay = async (deviceId = DEVICE_ID, relayNo = 1) => {
  try {
    const normalizedRelayNo = Number(relayNo);

    if (![1, 2, 3, 4].includes(normalizedRelayNo)) {
      throw new Error("relayNo không hợp lệ. Relay phải từ 1 đến 4.");
    }

    const res = await api.patch(
      `/devices/${deviceId}/relays/${normalizedRelayNo}/lock`
    );

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi khóa relay:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không khóa được relay"));
  }
};

export const unlockRelay = async (deviceId = DEVICE_ID, relayNo = 1) => {
  try {
    const normalizedRelayNo = Number(relayNo);

    if (![1, 2, 3, 4].includes(normalizedRelayNo)) {
      throw new Error("relayNo không hợp lệ. Relay phải từ 1 đến 4.");
    }

    const res = await api.patch(
      `/devices/${deviceId}/relays/${normalizedRelayNo}/unlock`
    );

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi mở khóa relay:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không mở khóa được relay"));
  }
};

export const lockDeviceRelay = lockRelay;
export const unlockDeviceRelay = unlockRelay;

export const sendCommand = async (
  deviceIdOrRelayNo,
  relayNoOrAction,
  maybeAction
) => {
  /*
    Hỗ trợ 2 cách gọi:
    - sendCommand(relayNo, action)
    - sendCommand(deviceId, relayNo, action)
  */
  let deviceId = DEVICE_ID;
  let relayNo = deviceIdOrRelayNo;
  let action = relayNoOrAction;

  if (maybeAction !== undefined) {
    deviceId = deviceIdOrRelayNo || DEVICE_ID;
    relayNo = relayNoOrAction;
    action = maybeAction;
  }

  const normalizedRelayNo = Number(relayNo);
  const normalizedAction = String(action || "").toUpperCase();

  if (!deviceId) throw new Error("Thiếu deviceId.");

  if (![1, 2, 3, 4].includes(normalizedRelayNo)) {
    throw new Error("relayNo không hợp lệ. Relay phải từ 1 đến 4.");
  }

  if (!["ON", "OFF"].includes(normalizedAction)) {
    throw new Error("action không hợp lệ. Chỉ nhận ON hoặc OFF.");
  }

  const payload = {
    deviceId,
    relayNo: normalizedRelayNo,
    action: normalizedAction,
  };

  try {
    const res = await api.post("/commands", payload);
    const command = unwrap(res);

    /*
      Cache tạm để UI đổi trạng thái ngay khi bấm.
      Sau đó backend/device ACK sẽ cập nhật trạng thái thật.
    */
    setCachedRelayPower(
      deviceId,
      normalizedRelayNo,
      normalizedAction === "ON",
      command
    );

    return {
      ...command,
      deviceId,
      relayNo: normalizedRelayNo,
      action: normalizedAction,
      optimisticPower: normalizedAction === "ON",
    };
  } catch (error) {
    console.error("Lỗi gửi lệnh:", error.response?.data || error);
    throw new Error(
      getErrorMessage(error, "Không gửi được lệnh điều khiển thiết bị.")
    );
  }
};

export const getCommandHistory = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.get("/commands/history", {
      params: { deviceId },
    });

    const data = unwrap(res);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Lỗi lấy lịch sử lệnh:", error.response?.data || error);
    return [];
  }
};

export const getRelayStates = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.get(`/relay-states/${deviceId}`);
    const data = unwrap(res);

    if (!Array.isArray(data)) return [];

    return data.map((item) => ({
      ...item,
      deviceId: item.deviceId || deviceId,
      relayNo: Number(item.relayNo),
      currentState: String(
        item.currentState ?? item.state ?? item.status ?? "OFF"
      ).toUpperCase(),
      power:
        String(
          item.currentState ?? item.state ?? item.status ?? "OFF"
        ).toUpperCase() === "ON",
    }));
  } catch (error) {
    console.error("Lỗi lấy trạng thái relay:", error.response?.data || error);
    return [];
  }
};

export const getRelayState = async (deviceId = DEVICE_ID, relayNo = 1) => {
  try {
    const res = await api.get(`/relay-states/${deviceId}/${relayNo}`);
    const data = unwrap(res);

    return {
      ...data,
      deviceId: data?.deviceId || deviceId,
      relayNo: Number(data?.relayNo || relayNo),
      currentState: String(
        data?.currentState ?? data?.state ?? data?.status ?? "OFF"
      ).toUpperCase(),
      power:
        String(
          data?.currentState ?? data?.state ?? data?.status ?? "OFF"
        ).toUpperCase() === "ON",
    };
  } catch (error) {
    console.error("Lỗi lấy trạng thái relay:", error.response?.data || error);
    return null;
  }
};

const relayNameByNo = (relayNo, pondName) => {
  const no = Number(relayNo);

  if (no === 1) {
    return {
      name: `Bơm lấy mẫu nước - ${pondName}`,
      type: "Bơm lấy mẫu nước",
      group: "measurement",
    };
  }

  if (no === 2) {
    return {
      name: `Bơm xả mẫu nước - ${pondName}`,
      type: "Bơm xả mẫu nước",
      group: "measurement",
    };
  }

  if (no === 3) {
    return {
      name: `Bơm xả nước ao - ${pondName}`,
      type: "Bơm xả nước ao",
      group: "treatment",
    };
  }

  if (no === 4) {
    return {
      name: `Bơm cấp nước ngọt - ${pondName}`,
      type: "Bơm cấp nước ngọt",
      group: "treatment",
    };
  }

  return null;
};

const getPondNameFromBackendDevice = (device, index) => {
  return (
    device?.pondName ||
    device?.pond?.name ||
    device?.pond?.pondName ||
    (device?.pondId ? `Ao ${device.pondId}` : "") ||
    device?.name?.match(/Ao\s*\d+/i)?.[0] ||
    `Ao ${index + 1}`
  );
};

const getConnectionOnline = (backendDevice) => {
  const connectionStatus = String(
    backendDevice.connectionStatus || ""
  ).toUpperCase();

  if (connectionStatus) return connectionStatus === "ONLINE";

  return (
    String(backendDevice.status || "").toUpperCase() === "ONLINE" ||
    String(backendDevice.status || "").toUpperCase() === "ACTIVE"
  );
};

const getRelayPower = (relay, relayState, deviceId, relayNo) => {
  const cachedPower = getCachedRelayPower(deviceId, relayNo);

  const stateFromRelayState =
    relayState?.currentState ??
    relayState?.state ??
    relayState?.status;

  if (
    stateFromRelayState !== null &&
    stateFromRelayState !== undefined &&
    stateFromRelayState !== ""
  ) {
    const backendPower = String(stateFromRelayState).toUpperCase() === "ON";

    if (cachedPower !== undefined) {
      return INVERT_RELAY_DISPLAY ? !cachedPower : cachedPower;
    }

    return INVERT_RELAY_DISPLAY ? !backendPower : backendPower;
  }

  if (cachedPower !== undefined) {
    return INVERT_RELAY_DISPLAY ? !cachedPower : cachedPower;
  }

  const relayConfigState =
    relay?.currentState ??
    relay?.state ??
    relay?.status ??
    "OFF";

  const relayPower = String(relayConfigState).toUpperCase() === "ON";

  return INVERT_RELAY_DISPLAY ? !relayPower : relayPower;
};
/*
  getDevices dùng cho giao diện điều khiển cũ.
  Hàm này biến 1 thiết bị vật lý thành:
  - 1 sensor item
  - 4 relay item
*/
export const getDevices = async () => {
  try {
    const backendDevices = await getBackendDevices();

    if (!Array.isArray(backendDevices) || backendDevices.length === 0) {
      return [];
    }

    const result = [];

    for (let index = 0; index < backendDevices.length; index += 1) {
      const backendDevice = backendDevices[index];

      const deviceId =
        backendDevice.deviceId ||
        backendDevice.device_id ||
        backendDevice.id ||
        DEVICE_ID;

      const pondId =
        backendDevice.pondId ||
        backendDevice.pond?.id ||
        backendDevice.pond?.pondId ||
        null;

      const pondName = getPondNameFromBackendDevice(backendDevice, index);
      const isOnline = getConnectionOnline(backendDevice);

      const isActive =
        String(backendDevice.status || "").toUpperCase() !== "INACTIVE";

      result.push({
        id: `${deviceId}-sensor`,
        backendDeviceId: deviceId,
        deviceId,
        name: backendDevice.name || `Bộ cảm biến - ${pondName}`,
        user: "",
        status: isOnline ? "online" : "offline",
        deviceStatus: isActive ? "ACTIVE" : "INACTIVE",
        connectionStatus: isOnline ? "ONLINE" : "OFFLINE",
        type: "Sensor",
        group: "sensor",
        pond: pondName,
        pondId,
        pondName,
        power: isActive,
        maintenance: false,
        latitude: backendDevice.latitude,
        longitude: backendDevice.longitude,
        installationPosition: backendDevice.installationPosition,
        raw: backendDevice,
      });

      let relays = [];
      let relayStates = [];

      try {
        relays = await getDeviceRelays(deviceId);
      } catch {
        relays = [];
      }

      try {
        relayStates = await getRelayStates(deviceId);
      } catch {
        relayStates = [];
      }

      const normalizedRelays =
        relays.length > 0
          ? relays
          : [1, 2, 3, 4].map((relayNo) => ({
              relayNo,
              name: relayNameByNo(relayNo, pondName)?.name,
              relayType: "PUMP",
              status: "OFF",
            }));

      normalizedRelays
        .filter((relay) => [1, 2, 3, 4].includes(Number(relay.relayNo)))
        .forEach((relay) => {
          const relayNo = Number(relay.relayNo);
          const normalizedRelay = relayNameByNo(relayNo, pondName);

          if (!normalizedRelay) return;

          const relayState = relayStates.find(
            (state) => Number(state.relayNo) === relayNo
          );

          const power = getRelayPower(relay, relayState, deviceId, relayNo);
          const cacheKey = getRelayCacheKey(deviceId, relayNo);
          const cacheItem = readRelayPowerCache()[cacheKey];

          result.push({
            id: `${deviceId}-relay-${relayNo}`,
            backendDeviceId: deviceId,
            deviceId,
            relayNo,

            name: normalizedRelay.name,
            displayName: normalizedRelay.type,
            user: "",

            status: isOnline ? "online" : "offline",
            deviceStatus: isActive ? "ACTIVE" : "INACTIVE",
            connectionStatus: isOnline ? "ONLINE" : "OFFLINE",

            type: normalizedRelay.type,
            group: normalizedRelay.group,

            pond: pondName,
            pondId,
            pondName,

            power,

            locked: Boolean(relay.locked),
            lockedBy: relay.lockedBy || "",
            lockedAt: relay.lockedAt || null,
            canControl: !Boolean(relay.locked),

            maintenance: false,

            pendingAction: cacheItem?.action,
            commandStatus: cacheItem?.commandStatus,
            optimistic: Boolean(cacheItem),

            raw: backendDevice,
            rawRelay: relay,
            relayState,
          });
        });
    }

    return result;
  } catch (error) {
    console.error("Lỗi getDevices:", error.response?.data || error);
    return [];
  }
};

export const toggleDevice = async (idOrDeviceId, relayNo, action) => {
  /*
    Hỗ trợ:
    - toggleDevice(id) cho UI cũ
    - toggleDevice(deviceId, relayNo, action) cho UI mới
  */
  if (relayNo !== undefined && action !== undefined) {
    const deviceId = idOrDeviceId || DEVICE_ID;
    const normalizedRelayNo = Number(relayNo);
    const normalizedAction = String(action).toUpperCase();

    const command = await sendCommand(
      deviceId,
      normalizedRelayNo,
      normalizedAction
    );

    return {
      ...command,
      deviceId,
      relayNo: normalizedRelayNo,
      action: normalizedAction,
      power: normalizedAction === "ON",
    };
  }

  const id = idOrDeviceId;
  const devices = await getDevices();
  const device = devices.find((d) => String(d.id) === String(id));

  if (!device) throw new Error("Không tìm thấy thiết bị");

  if (device.group === "sensor" || device.type === "Sensor") {
    throw new Error("Sensor không thể bật/tắt bằng relay");
  }

  const deviceId = device.backendDeviceId || device.deviceId || DEVICE_ID;
  const currentPower = Boolean(device.power);
  const nextAction = currentPower ? "OFF" : "ON";

  const command = await sendCommand(deviceId, device.relayNo, nextAction);

  return {
    ...device,
    power: !currentPower,
    lastCommand: command,
  };
};

export const restartDevice = async (id) => {
  /*
    Không restart phần cứng thật.
    Chỉ gửi OFF rồi ON cho relay, dùng để test UI.
  */
  const devices = await getDevices();
  const device = devices.find((d) => String(d.id) === String(id));

  if (!device) throw new Error("Không tìm thấy thiết bị");

  if (device.group === "sensor") return true;

  const deviceId = device.backendDeviceId || DEVICE_ID;

  await sendCommand(deviceId, device.relayNo, "OFF");
  await sendCommand(deviceId, device.relayNo, "ON");

  setCachedRelayPower(deviceId, device.relayNo, true);

  return true;
};

// ======================================================
// PONDS
// Backend thật
// ======================================================

export const getPonds = async () => {
  try {
    const res = await api.get("/ponds");
    const data = unwrap(res);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Lỗi lấy ao:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không lấy được danh sách ao"));
  }
};

export const addPond = async (pond) => {
  try {
    const res = await api.post("/ponds", pond);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi thêm ao:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không thêm được ao"));
  }
};

export const updatePond = async (id, pond) => {
  try {
    const res = await api.put(`/ponds/${id}`, pond);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi cập nhật ao:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không cập nhật được ao"));
  }
};

export const deletePond = async (id) => {
  try {
    const res = await api.delete(`/ponds/${id}`);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi xóa ao:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không xóa được ao"));
  }
};

export const assignPondAccess = async ({
  pondId,
  username,
  accessType = "READ_WRITE",
}) => {
  try {
    if (!pondId) throw new Error("Thiếu ID ao nuôi.");
    if (!username) throw new Error("Thiếu username.");

    const res = await api.post(`/ponds/${pondId}/access`, null, {
      params: {
        username,
        accessType: normalizeAccessType(accessType),
      },
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi gán quyền ao:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không gán được quyền truy cập ao"));
  }
};

export const getPondAccessList = async (pondId) => {
  try {
    if (!pondId) throw new Error("Thiếu ID ao nuôi.");

    const res = await api.get(`/ponds/${pondId}/access`);
    const data = unwrap(res);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Lỗi lấy quyền ao:", error.response?.data || error);
    throw new Error(
      getErrorMessage(error, "Không lấy được danh sách phân quyền ao")
    );
  }
};

export const revokePondAccess = async (pondId, userId) => {
  try {
    if (!pondId) throw new Error("Thiếu ID ao nuôi.");
    if (!userId) throw new Error("Thiếu ID người dùng.");

    const res = await api.delete(`/ponds/${pondId}/access/${userId}`);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi gỡ quyền ao:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không gỡ được quyền truy cập ao"));
  }
};

// ======================================================
// USERS
// Backend thật
// ======================================================

const mapUser = (u) => {
  const approvalStatus = String(u.approvalStatus || "").toUpperCase();
  const backendStatus = String(u.status || "").toUpperCase();

  let status = "pending";

  if (approvalStatus === "PENDING" || backendStatus === "PENDING") {
    status = "pending";
  } else if (approvalStatus === "REJECTED" || backendStatus === "REJECTED") {
    status = "rejected";
  } else if (backendStatus === "LOCKED" || backendStatus === "INACTIVE") {
    status = "locked";
  } else if (
    u.active === true ||
    approvalStatus === "APPROVED" ||
    backendStatus === "ACTIVE" ||
    backendStatus === "APPROVED"
  ) {
    status = "approved";
  } else if (u.active === false) {
    status = "pending";
  }

  return {
    id: u.id,
    username: u.username || "",
    name: u.fullName || u.username || "Chưa có tên",
    fullName: u.fullName || u.username || "Chưa có tên",
    email: u.email || "Chưa có email",
    phone: u.phone || "Chưa cập nhật",
    role: String(u.role || "USER").toLowerCase(),
    status,
    approvalStatus: u.approvalStatus,
    active: u.active,
    approvedBy: u.approvedBy,
    approvedAt: u.approvedAt,
    createdAt: u.createdAt,
    raw: u,
  };
};

export const getUsers = async () => {
  try {
    const res = await api.get("/users");
    const data = unwrap(res);
    return Array.isArray(data) ? data.map(mapUser) : [];
  } catch (error) {
    console.error("Lỗi lấy users:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không lấy được danh sách người dùng"));
  }
};

export const getPendingUsers = async () => {
  try {
    const res = await api.get("/users/pending");
    const data = unwrap(res);
    return Array.isArray(data) ? data.map(mapUser) : [];
  } catch (error) {
    console.error("Lỗi lấy user chờ duyệt:", error.response?.data || error);
    throw new Error(
      getErrorMessage(error, "Không lấy được danh sách user chờ duyệt")
    );
  }
};

export const addUser = async (user) => {
  try {
    const res = await api.post("/users", {
      username: user.username || user.email,
      fullName: user.fullName || user.name,
      email: user.email,
      phone: user.phone,
      password: user.password || "123456",
      role: normalizeRole(user.role),
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi thêm user:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không thêm được người dùng"));
  }
};

export const updateProfile = async (profileData) => {
  try {
    const res = await api.put("/users/profile", {
      fullName: profileData.fullName || profileData.name,
      email: profileData.email,
      phone: profileData.phone,
    });

    const data = unwrap(res);

    const currentUser = getLocalUser();
    const updatedUser = {
      ...currentUser,
      ...(data || {}),
      name:
        data?.fullName ||
        profileData.fullName ||
        profileData.name ||
        currentUser.name,
      fullName:
        data?.fullName ||
        profileData.fullName ||
        profileData.name ||
        currentUser.fullName,
      email: data?.email || profileData.email || currentUser.email,
      phone: data?.phone || profileData.phone || currentUser.phone,
    };

    localStorage.setItem("user", JSON.stringify(updatedUser));
    localStorage.setItem("userInfo", JSON.stringify(updatedUser));

    return updatedUser;
  } catch (error) {
    console.error("Lỗi cập nhật hồ sơ:", error.response?.data || error);
    throw new Error(
      getErrorMessage(error, "Không cập nhật được thông tin tài khoản")
    );
  }
};

export const approveUser = async (id, approveData = {}) => {
  try {
    if (!id) throw new Error("Thiếu ID người dùng.");

    const role = normalizeRole(approveData.role || approveData.user?.role);

    const accessType =
      approveData.accessType || (role === "TECHNICIAN" ? "READ_WRITE" : "OWNER");

    const pondIds =
      Array.isArray(approveData.pondIds) && approveData.pondIds.length > 0
        ? approveData.pondIds
        : approveData.pondId
        ? [approveData.pondId]
        : [];

    const payload = {
      role,
      pondIds,
      deviceIds: approveData.deviceIds || [],
      accessType: normalizeAccessType(accessType),
    };

    const res = await api.post(`/users/${id}/approve`, payload);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi duyệt user:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không duyệt được tài khoản"));
  }
};

export const rejectUser = async (id) => {
  try {
    if (!id) throw new Error("Thiếu ID người dùng.");

    const res = await api.post(`/users/${id}/reject`);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi từ chối user:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không từ chối được tài khoản"));
  }
};

export const lockUser = async (
  id,
  reason = "Người dùng không còn quản lý ao này"
) => {
  try {
    if (!id) throw new Error("Thiếu ID người dùng.");

    const res = await api.patch(`/users/${id}/deactivate`, { reason });
    const data = unwrap(res);

    if (data && typeof data === "object" && data.id) {
      return mapUser(data);
    }

    return {
      id,
      active: false,
      status: "locked",
      approvalStatus: "APPROVED",
    };
  } catch (error) {
    console.error("Lỗi khóa user:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không khóa được tài khoản"));
  }
};

export const unlockUser = async (
  id,
  reason = "Mở lại tài khoản cho người dùng"
) => {
  try {
    if (!id) throw new Error("Thiếu ID người dùng.");

    const res = await api.patch(`/users/${id}/activate`, { reason });
    const data = unwrap(res);

    if (data && typeof data === "object" && data.id) {
      return mapUser(data);
    }

    return {
      id,
      active: true,
      status: "approved",
      approvalStatus: "APPROVED",
    };
  } catch (error) {
    console.error("Lỗi mở khóa user:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không mở khóa được tài khoản"));
  }
};

export const deactivateUser = lockUser;
export const activateUser = unlockUser;

export const updateUserRole = async (id, role) => {
  try {
    if (!id) throw new Error("Thiếu ID người dùng.");

    const res = await api.put(`/users/${id}/role`, {
      role: normalizeRole(role),
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi cập nhật vai trò:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không cập nhật được vai trò"));
  }
};

export const assignPondToUser = async ({
  username,
  pondId,
  accessType = "READ_WRITE",
}) => {
  try {
    const payload = {
      username,
      pondId,
      accessType: normalizeAccessType(accessType),
    };

    const res = await api.post("/users/assign-pond", payload);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi gán ao cho user:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không gán được ao cho user"));
  }
};

export const assignTechnicianToPond = async ({ username, pondId }) => {
  try {
    const payload = { username, pondId };
    const res = await api.post("/users/assign-technician", payload);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi gán kỹ thuật viên:", error.response?.data || error);
    throw new Error(
      getErrorMessage(error, "Không gán được kỹ thuật viên vào ao")
    );
  }
};

// ======================================================
// THRESHOLD CONFIGS
// Backend thật
// Thay cho getSettings/saveSettings localStorage cũ
// ======================================================

export const getThresholdConfigs = async () => {
  try {
    const res = await api.get("/threshold-configs");
    const data = unwrap(res);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Lỗi lấy cấu hình ngưỡng:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không lấy được cấu hình ngưỡng"));
  }
};

export const getThresholdConfigByPond = async (pondId) => {
  try {
    if (!pondId) throw new Error("Thiếu pondId.");

    const res = await api.get(`/threshold-configs/${pondId}`);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi lấy ngưỡng ao:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không lấy được ngưỡng của ao"));
  }
};

export const saveThresholdConfig = async (pondId, config) => {
  try {
    if (!pondId) throw new Error("Thiếu pondId.");

    /*
      Tùy backend có thể dùng POST hoặc PUT.
      Nếu backend của bạn báo 405 ở PUT, đổi thành api.post().
    */
    const res = await api.put(`/threshold-configs/${pondId}`, config);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi lưu ngưỡng:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không lưu được cấu hình ngưỡng"));
  }
};

/*
  Alias cho component cũ.
  Nếu component cũ gọi getSettings(), mặc định lấy danh sách threshold configs.
*/
export const getSettings = getThresholdConfigs;

export const saveSettings = async (settings) => {
  /*
    Component cũ có thể chưa truyền pondId.
    Vì vậy cần settings.pondId.
  */
  const pondId = settings?.pondId;

  if (!pondId) {
    throw new Error(
      "saveSettings cần settings.pondId để lưu vào backend /threshold-configs/{pondId}."
    );
  }

  return saveThresholdConfig(pondId, settings);
};

// ======================================================
// ALERTS
// Backend thật
// ======================================================

export const getOpenAlerts = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.get("/alerts/open", {
      params: { deviceId },
    });

    const data = unwrap(res);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Lỗi lấy cảnh báo mở:", error.response?.data || error);
    return [];
  }
};

export const getAlertHistory = async (deviceId = DEVICE_ID, limit = 50) => {
  try {
    const res = await api.get("/alerts/history", {
      params: { deviceId, limit },
    });

    const data = unwrap(res);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Lỗi lấy lịch sử cảnh báo:", error.response?.data || error);
    return [];
  }
};

export const resolveAlert = async (alertId) => {
  try {
    if (!alertId) throw new Error("Thiếu alertId.");

    const res = await api.patch(`/alerts/${alertId}/resolve`);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi xử lý cảnh báo:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không xử lý được cảnh báo"));
  }
};

// ======================================================
// NOTIFICATIONS
// Backend thật
// ======================================================

export const getInAppNotifications = async (
  limit = 5,
  deviceId = DEVICE_ID,
  unreadOnly = false
) => {
  try {
    const res = await api.get("/notifications/in-app", {
      params: {
        deviceId,
        unreadOnly,
        limit,
      },
    });

    const data = unwrap(res);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Lỗi lấy thông báo:", error.response?.data || error);
    return [];
  }
};
export const getUnreadNotificationCount = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.get("/notifications/in-app/unread-count", {
      params: { deviceId },
    });

    const data = unwrap(res);

    if (typeof data === "number") return data;
    return Number(data?.count || data?.unreadCount || 0);
  } catch (error) {
    console.error("Lỗi đếm thông báo:", error.response?.data || error);
    return 0;
  }
};

export const markNotificationAsRead = async (id) => {
  try {
    if (!id) throw new Error("Thiếu notification id.");

    const res = await api.patch(`/notifications/in-app/${id}/read`);
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi đánh dấu đã đọc:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không đánh dấu được thông báo"));
  }
};

export const markAllNotificationsAsRead = async (deviceId = DEVICE_ID) => {
  try {
    const res = await api.patch("/notifications/in-app/read-all", null, {
      params: { deviceId },
    });

    return unwrap(res);
  } catch (error) {
    console.error("Lỗi đánh dấu tất cả thông báo:", error.response?.data || error);
    throw new Error(getErrorMessage(error, "Không đánh dấu tất cả thông báo"));
  }
};

// ======================================================
// REPORTS
// Backend thật
// ======================================================

export const getReportSummary = async (params = {}) => {
  try {
    const res = await api.get("/reports/summary", { params });
    return unwrap(res);
  } catch (error) {
    console.error("Lỗi lấy report summary:", error.response?.data || error);
    return null;
  }
};

/*
  Các hàm export CSV trả Blob để frontend tải file.
*/
const downloadCsv = async (url, filename, params = {}) => {
  const res = await api.get(url, {
    params,
    responseType: "blob",
  });

  const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
  const downloadUrl = window.URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = downloadUrl;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.URL.revokeObjectURL(downloadUrl);

  return true;
};

export const exportSensorReportCsv = async (params = {}) => {
  return downloadCsv("/reports/sensors.csv", "sensor-report.csv", params);
};

export const exportAlertReportCsv = async (params = {}) => {
  return downloadCsv("/reports/alerts.csv", "alert-report.csv", params);
};

export const exportCommandReportCsv = async (params = {}) => {
  return downloadCsv("/reports/commands.csv", "command-report.csv", params);
};

// ======================================================
// CHATBOT
// Backend thật
// ======================================================

export const sendChatMessage = async (message, deviceId = DEVICE_ID) => {
  try {
    const body = {
      message,
      deviceId,
    };

    const res = await api.post("/chat/message", body);

    const raw = res.data;
    const data = raw?.data || raw;

    const extractText = (value) => {
      if (value === null || value === undefined) return "";

      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        return String(value);
      }

      if (Array.isArray(value)) {
        return value.map(extractText).filter(Boolean).join("\n");
      }

      if (typeof value === "object") {
        const keys = [
          "content",
          "text",
          "message",
          "botMessage",
          "reply",
          "answer",
          "response",
          "result",
          "data",
        ];

        for (const key of keys) {
          const text = extractText(value[key]);

          if (text && text !== "[object Object]") {
            return text;
          }
        }

        return "";
      }

      return String(value);
    };

    const botText = extractText(data);

    return {
      botMessage:
        botText || "Bot đã nhận câu hỏi nhưng chưa có nội dung phản hồi.",
      raw: data,
    };
  } catch (error) {
    console.error("Lỗi chatbot:", error.response?.data || error);

    if (!error.response) {
      throw new Error(
        "Không kết nối được chatbot. Kiểm tra IP/port backend hoặc CORS."
      );
    }

    if (error.response.status === 401 || error.response.status === 403) {
      throw new Error("Bạn chưa đăng nhập hoặc token đã hết hạn.");
    }

    throw new Error(
      getErrorMessage(error, "Không gửi được tin nhắn đến chatbot.")
    );
  }
};
// ======================================================
// WEBSOCKET REALTIME
// Backend:
// - endpoint: /ws
// - topics:
//   /topic/device/{deviceId}/readings
//   /topic/device/{deviceId}/relays
//   /topic/device/{deviceId}/alerts
//   /topic/device/{deviceId}/notifications
// ======================================================

let stompClient = null;

const getWebSocketUrl = () => {
  return API_BASE_URL.replace(/\/api\/?$/, "") + "/ws";
};

export const subscribeDeviceRealtime = (
  deviceId = DEVICE_ID,
  callbacks = {}
) => {
  const {
    onReading,
    onRelays,
    onAlert,
    onNotification,
    onConnected,
    onError,
  } = callbacks;

  const client = new Client({
    webSocketFactory: () => new SockJS(getWebSocketUrl()),
    reconnectDelay: 5000,

    onConnect: () => {
      console.log("✅ WebSocket connected:", getWebSocketUrl());

      onConnected?.();

      client.subscribe(`/topic/device/${deviceId}/readings`, (message) => {
        try {
          const raw = JSON.parse(message.body);
          const mapped = mapSensorReading(raw);
          onReading?.(mapped, raw);
        } catch (error) {
          console.error("Lỗi parse readings websocket:", error);
        }
      });

      client.subscribe(`/topic/device/${deviceId}/relays`, (message) => {
        try {
          const raw = JSON.parse(message.body);
          onRelays?.(raw);
        } catch (error) {
          console.error("Lỗi parse relays websocket:", error);
        }
      });

      client.subscribe(`/topic/device/${deviceId}/alerts`, (message) => {
        try {
          const raw = JSON.parse(message.body);
          onAlert?.(raw);
        } catch (error) {
          console.error("Lỗi parse alerts websocket:", error);
        }
      });

      client.subscribe(`/topic/device/${deviceId}/notifications`, (message) => {
        try {
          const raw = JSON.parse(message.body);
          onNotification?.(raw);
        } catch (error) {
          console.error("Lỗi parse notifications websocket:", error);
        }
      });
    },

    onStompError: (frame) => {
      console.error("❌ STOMP error:", frame);
      onError?.(frame);
    },

    onWebSocketError: (error) => {
      console.error("❌ WebSocket error:", error);
      onError?.(error);
    },
  });

  client.activate();
  stompClient = client;

  return () => {
    client.deactivate();
  };
};

export const disconnectRealtime = () => {
  if (stompClient) {
    stompClient.deactivate();
    stompClient = null;
  }
};
export default api;