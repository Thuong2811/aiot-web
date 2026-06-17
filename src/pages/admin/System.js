// src/pages/admin/System.js

import { useEffect, useMemo, useState } from "react";
import {
  getPonds,
  getThresholdConfigByPond,
  saveThresholdConfig,
} from "../../api";

const DEFAULT_CONFIG = {
  temperatureMin: 18,
  temperatureMax: 33,

  phMin: 7,
  phMax: 9,

  salinityMin: 5,
  salinityMax: 35,

  doMin: 3.5,

  note: "",
};

export default function System() {
  const [ponds, setPonds] = useState([]);
  const [selectedPondId, setSelectedPondId] = useState("");
  const [settings, setSettings] = useState(DEFAULT_CONFIG);

  const [loading, setLoading] = useState(true);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const selectedPond = useMemo(() => {
    return ponds.find((pond) => String(pond.id) === String(selectedPondId));
  }, [ponds, selectedPondId]);

  useEffect(() => {
    loadPonds();
  }, []);

  useEffect(() => {
    if (selectedPondId) {
      loadThresholdConfig(selectedPondId);
    }
  }, [selectedPondId]);

  const loadPonds = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getPonds();
      const list = Array.isArray(data) ? data : [];

      setPonds(list);

      if (list.length > 0) {
        setSelectedPondId(list[0].id);
      } else {
        setSettings(DEFAULT_CONFIG);
      }
    } catch (err) {
      console.error("Lỗi tải danh sách ao:", err);
      setError(err.message || "Không tải được danh sách ao nuôi.");
    } finally {
      setLoading(false);
    }
  };

  const loadThresholdConfig = async (pondId) => {
    try {
      setLoadingConfig(true);
      setError("");

      const config = await getThresholdConfigByPond(pondId);

      setSettings(mapConfigFromBackend(config));
    } catch (err) {
      console.warn("Chưa có cấu hình ngưỡng cho ao, dùng mặc định:", err);
      setSettings(DEFAULT_CONFIG);
    } finally {
      setLoadingConfig(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setSettings((prev) => ({
      ...prev,
      [name]: value === "" ? "" : Number(value),
    }));
  };

  const handleTextChange = (e) => {
    const { name, value } = e.target;

    setSettings((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSave = async () => {
    if (!selectedPondId) {
      setError("Vui lòng chọn ao nuôi trước khi lưu cấu hình.");
      return;
    }

    try {
      setSaving(true);
      setSaved(false);
      setError("");

      const payload = mapConfigToBackend(settings);

      await saveThresholdConfig(selectedPondId, payload);

      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      console.error("Lỗi lưu cấu hình ngưỡng:", err);
      setError(err.message || "Không lưu được cấu hình ngưỡng.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p style={styles.loading}>Đang tải cấu hình hệ thống...</p>;
  }

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <div>
          <span style={styles.kicker}>Cấu hình hệ thống</span>

          <h2 style={styles.title}>Cài đặt ngưỡng môi trường</h2>

          <p style={styles.subtitle}>
            Thiết lập ngưỡng an toàn cho từng ao nuôi. Các ngưỡng này được hệ
            thống dùng để đánh giá chất lượng nước và tạo cảnh báo.
          </p>
        </div>

        <div style={styles.heroRight}>
          <label style={styles.selectLabel}>Ao nuôi</label>

          <select
            value={selectedPondId}
            onChange={(e) => setSelectedPondId(e.target.value)}
            style={styles.select}
          >
            {ponds.length === 0 ? (
              <option value="">Chưa có ao</option>
            ) : (
              ponds.map((pond) => (
                <option key={pond.id} value={pond.id}>
                  {pond.name || pond.pondName || `Ao ${pond.id}`}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {error && <div style={styles.errorBox}>{error}</div>}

      {saved && <div style={styles.successBox}>Đã lưu cấu hình thành công.</div>}

      <div style={styles.infoGrid}>
        <InfoCard
          label="Ao đang cấu hình"
          value={
            selectedPond?.name ||
            selectedPond?.pondName ||
            (selectedPondId ? `Ao ${selectedPondId}` : "--")
          }
        />

        <InfoCard label="Trạng thái" value={loadingConfig ? "Đang tải" : "Sẵn sàng"} />

        <InfoCard label="Đơn vị độ mặn" value="‰" />
      </div>

      <div style={styles.container}>
        <Card
          title="🌡️ Nhiệt độ"
          desc="Khoảng nhiệt độ phù hợp cho môi trường ao nuôi."
        >
          <Input
            label="Tối thiểu (°C)"
            name="temperatureMin"
            value={settings.temperatureMin}
            onChange={handleChange}
          />

          <Input
            label="Tối đa (°C)"
            name="temperatureMax"
            value={settings.temperatureMax}
            onChange={handleChange}
          />
        </Card>

        <Card title="🧪 pH" desc="Khoảng pH an toàn của nước ao.">
          <Input
            label="Tối thiểu"
            name="phMin"
            value={settings.phMin}
            onChange={handleChange}
          />

          <Input
            label="Tối đa"
            name="phMax"
            value={settings.phMax}
            onChange={handleChange}
          />
        </Card>

        <Card title="🌊 Độ mặn" desc="Khoảng độ mặn phù hợp của ao.">
          <Input
            label="Tối thiểu (‰)"
            name="salinityMin"
            value={settings.salinityMin}
            onChange={handleChange}
          />

          <Input
            label="Tối đa (‰)"
            name="salinityMax"
            value={settings.salinityMax}
            onChange={handleChange}
          />
        </Card>

        <Card title="💨 Oxy hòa tan" desc="Ngưỡng DO tối thiểu trong nước.">
          <Input
            label="DO tối thiểu (mg/L)"
            name="doMin"
            value={settings.doMin}
            onChange={handleChange}
          />

          <div style={styles.hintBox}>
            Nếu DO thấp hơn ngưỡng này, hệ thống có thể đánh giá mức cảnh báo
            hoặc nguy hiểm tùy cấu hình xử lý.
          </div>
        </Card>
      </div>

      <div style={styles.noteBox}>
        <label style={styles.label}>Ghi chú cấu hình</label>

        <textarea
          name="note"
          value={settings.note || ""}
          onChange={handleTextChange}
          placeholder="Ví dụ: Ngưỡng áp dụng cho ao tôm giai đoạn nuôi thương phẩm..."
          style={styles.textarea}
        />
      </div>

      <div style={styles.footer}>
        <button
          style={{
            ...styles.saveBtn,
            opacity: saving || !selectedPondId ? 0.7 : 1,
            cursor: saving || !selectedPondId ? "not-allowed" : "pointer",
          }}
          onClick={handleSave}
          disabled={saving || !selectedPondId}
        >
          {saving ? "Đang lưu..." : "Lưu cấu hình"}
        </button>

        <button
          type="button"
          style={styles.resetBtn}
          onClick={() => setSettings(DEFAULT_CONFIG)}
        >
          Khôi phục mặc định
        </button>
      </div>
    </div>
  );
}

function Card({ title, desc, children }) {
  return (
    <div style={styles.card}>
      <div>
        <h3 style={styles.cardTitle}>{title}</h3>
        <p style={styles.cardDesc}>{desc}</p>
      </div>

      <div style={styles.inputGroup}>{children}</div>
    </div>
  );
}

function Input({ label, name, value, onChange }) {
  return (
    <div>
      <label style={styles.label}>{label}</label>

      <input
        type="number"
        step="0.1"
        name={name}
        value={value ?? ""}
        onChange={onChange}
        style={styles.input}
      />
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

function mapConfigFromBackend(config) {
  if (!config) return DEFAULT_CONFIG;

  return {
    temperatureMin:
      config.temperatureMin ??
      config.tempMin ??
      config.minTemperature ??
      DEFAULT_CONFIG.temperatureMin,

    temperatureMax:
      config.temperatureMax ??
      config.tempMax ??
      config.maxTemperature ??
      DEFAULT_CONFIG.temperatureMax,

    phMin: config.phMin ?? config.pHMin ?? DEFAULT_CONFIG.phMin,

    phMax: config.phMax ?? config.pHMax ?? DEFAULT_CONFIG.phMax,

    salinityMin:
      config.salinityMin ??
      config.minSalinity ??
      DEFAULT_CONFIG.salinityMin,

    salinityMax:
      config.salinityMax ??
      config.maxSalinity ??
      config.salinityDanger ??
      DEFAULT_CONFIG.salinityMax,

    doMin:
      config.doMin ??
      config.dissolvedOxygenMin ??
      config.oxygenMin ??
      config.oxygenDanger ??
      DEFAULT_CONFIG.doMin,

    note: config.note || "",
  };
}

function mapConfigToBackend(settings) {
  return {
    temperatureMin: Number(settings.temperatureMin),
    temperatureMax: Number(settings.temperatureMax),

    phMin: Number(settings.phMin),
    phMax: Number(settings.phMax),

    salinityMin: Number(settings.salinityMin),
    salinityMax: Number(settings.salinityMax),

    doMin: Number(settings.doMin),

    note: settings.note || "",
  };
}

const styles = {
  page: {
    color: "#0f172a",
    paddingBottom: "32px",
  },

  loading: {
    color: "#64748b",
    fontWeight: "700",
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

  heroRight: {
    display: "grid",
    gap: "8px",
    minWidth: "230px",
  },

  selectLabel: {
    color: "rgba(255,255,255,0.82)",
    fontSize: "13px",
    fontWeight: "800",
  },

  select: {
    padding: "11px 13px",
    borderRadius: "12px",
    border: "1px solid rgba(255,255,255,0.25)",
    outline: "none",
    background: "white",
    color: "#0f172a",
    fontWeight: "800",
  },

  errorBox: {
    marginTop: "16px",
    padding: "13px 15px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    borderRadius: "14px",
    fontWeight: "700",
  },

  successBox: {
    marginTop: "16px",
    padding: "13px 15px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#15803d",
    borderRadius: "14px",
    fontWeight: "800",
  },

  infoGrid: {
    marginTop: "18px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "14px",
  },

  infoCard: {
    background: "white",
    border: "1px solid #e2e8f0",
    borderRadius: "18px",
    padding: "16px",
    display: "grid",
    gap: "6px",
    color: "#64748b",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
  },

  container: {
    marginTop: "18px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: "16px",
  },

  card: {
    background: "white",
    padding: "20px",
    borderRadius: "20px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
    display: "grid",
    gap: "16px",
  },

  cardTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: "900",
  },

  cardDesc: {
    margin: "7px 0 0",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: "1.5",
  },

  inputGroup: {
    display: "grid",
    gap: "12px",
  },

  label: {
    display: "block",
    marginBottom: "6px",
    fontSize: "13px",
    color: "#334155",
    fontWeight: "800",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    borderRadius: "12px",
    border: "1px solid #cbd5e1",
    fontSize: "14px",
    outline: "none",
    fontWeight: "700",
    color: "#0f172a",
  },

  hintBox: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "12px",
    color: "#64748b",
    fontSize: "13px",
    lineHeight: "1.5",
  },

  noteBox: {
    marginTop: "18px",
    background: "white",
    padding: "20px",
    borderRadius: "20px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 22px rgba(15,23,42,0.045)",
  },

  textarea: {
    width: "100%",
    minHeight: "90px",
    boxSizing: "border-box",
    padding: "12px",
    borderRadius: "12px",
    border: "1px solid #cbd5e1",
    outline: "none",
    resize: "vertical",
    fontFamily: "inherit",
    color: "#0f172a",
  },

  footer: {
    marginTop: "20px",
    display: "flex",
    gap: "12px",
    flexWrap: "wrap",
  },

  saveBtn: {
    padding: "12px 18px",
    background: "#16a34a",
    color: "white",
    border: "none",
    borderRadius: "12px",
    cursor: "pointer",
    fontSize: "15px",
    fontWeight: "900",
  },

  resetBtn: {
    padding: "12px 18px",
    background: "#f1f5f9",
    color: "#334155",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    cursor: "pointer",
    fontSize: "15px",
    fontWeight: "900",
  },
};