import { useEffect, useState } from "react";
import { getSettings, saveSettings } from "../../api";

export default function System() {
  const [settings, setSettings] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  const handleChange = (e) => {
    setSettings({
      ...settings,
      [e.target.name]: Number(e.target.value)
    });
  };

  const handleSave = async () => {
    await saveSettings(settings);
    setSaved(true);

    setTimeout(() => setSaved(false), 2000);
  };

  if (!settings) return <p>Dang tai...</p>;

  return (
    <div>
      <h2 style={{ marginBottom: "20px" }}>
        ⚙️ Cai dat he thong AI
      </h2>

      <div style={styles.container}>
        
        {/* TEMP */}
        <Card title="🌡️ Nhiet do">
          <Input label="Canh bao (°C)" name="tempWarning" value={settings.tempWarning} onChange={handleChange} />
          <Input label="Nguy hiem (°C)" name="tempDanger" value={settings.tempDanger} onChange={handleChange} />
        </Card>

        {/* PH */}
        <Card title="🧪 pH">
          <Input label="Toi thieu" name="phMin" value={settings.phMin} onChange={handleChange} />
          <Input label="Toi da" name="phMax" value={settings.phMax} onChange={handleChange} />
        </Card>

        {/* SALINITY */}
        <Card title="🌊 Do man">
          <Input label="Canh bao" name="salinityWarning" value={settings.salinityWarning} onChange={handleChange} />
          <Input label="Nguy hiem" name="salinityDanger" value={settings.salinityDanger} onChange={handleChange} />
        </Card>
      </div>

      {/* SAVE */}
      <button style={styles.saveBtn} onClick={handleSave}>
        💾 Luu cai dat
      </button>

      {saved && <p style={styles.success}>✅ Da luu thanh cong!</p>}
    </div>
  );
}

/* ===== COMPONENT ===== */

function Card({ title, children }) {
  return (
    <div style={styles.card}>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

function Input({ label, name, value, onChange }) {
  return (
    <>
      <label style={styles.label}>{label}</label>
      <input
        type="number"
        name={name}
        value={value}
        onChange={onChange}
        style={styles.input}
      />
    </>
  );
}

/* ===== STYLE ===== */

const styles = {
  container: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: "20px"
  },

  card: {
    background: "white",
    padding: "20px",
    borderRadius: "12px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.08)",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    transition: "0.3s"
  },

  label: {
    fontSize: "13px",
    opacity: 0.7
  },

  input: {
    padding: "8px",
    borderRadius: "6px",
    border: "1px solid #ccc"
  },

  saveBtn: {
    marginTop: "20px",
    padding: "12px",
    background: "#22c55e",
    color: "white",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "16px"
  },

  success: {
    marginTop: "10px",
    color: "#22c55e",
    fontWeight: "bold"
  }
};