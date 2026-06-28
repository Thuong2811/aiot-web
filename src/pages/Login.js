// src/pages/Login.js

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginAPI } from "../api";
import bg from "../assets/lg.jpg";

export default function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username: "",
    password: ""
  });

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const validateForm = () => {
    if (!form.username.trim() || !form.password.trim()) {
      alert("Vui lòng nhập đầy đủ tài khoản và mật khẩu");
      return false;
    }

    return true;
  };

  const handleLogin = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);

      const res = await loginAPI(form.username.trim(), form.password.trim());

      const status = String(res.user?.status || "").toLowerCase();

      if (status === "pending") {
        alert("Tài khoản của bạn đang chờ Admin duyệt.");
        return;
      }

      if (status === "locked") {
        alert("Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Admin.");
        return;
      }

      if (status === "rejected") {
        alert("Tài khoản của bạn đã bị từ chối.");
        return;
      }

      localStorage.setItem("token", res.token);
      localStorage.setItem("role", res.role);
      localStorage.setItem("userInfo", JSON.stringify(res.user));

      if (res.role === "admin") {
        navigate("/admin/dashboard");
      } else if (res.role === "technician") {
        navigate("/technician/dashboard");
      } else {
        navigate("/user/dashboard");
      }
    } catch (err) {
      alert(err.message || "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleLogin();
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.background}></div>
      <div style={styles.overlay}></div>

      <div style={styles.card}>
        <div style={styles.logo}>🌊</div>

        <h1 style={styles.title}>
Shrimp IoT
        </h1>

        <p style={styles.subtitle}>Đăng nhập hệ thống giám sát ao nuôi</p>

        <div style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Tên đăng nhập</label>

            <input
              name="username"
              value={form.username}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder="Nhập tên đăng nhập"
              style={styles.input}
            />
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Mật khẩu</label>

            <div style={styles.passwordBox}>
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                placeholder="Nhập mật khẩu"
                style={styles.passwordInput}
              />

              <button
                type="button"
                style={styles.showButton}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? "Ẩn" : "Hiện"}
              </button>
            </div>
          </div>

          <button
            style={{
              ...styles.loginButton,
              opacity: loading ? 0.75 : 1,
              cursor: loading ? "not-allowed" : "pointer"
            }}
            onClick={handleLogin}
            disabled={loading}
          >
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </div>

        <p style={styles.registerText}>
          Chưa có tài khoản?{" "}
          <span
            style={styles.registerLink}
            onClick={() => navigate("/register")}
          >
            Đăng ký
          </span>
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    position: "relative",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    boxSizing: "border-box",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
  },

  background: {
    position: "absolute",
    inset: 0,
    backgroundImage: `url(${bg})`,
    backgroundSize: "cover",
    backgroundPosition: "center"
  },

  overlay: {
    position: "absolute",
    inset: 0,
    background:
      "linear-gradient(135deg, rgba(2,6,23,0.42), rgba(8,145,178,0.18))"
  },

  card: {
    position: "relative",
    width: "360px",
    maxWidth: "100%",
    padding: "30px 28px",
    borderRadius: "24px",
    background: "rgba(255,255,255,0.86)",
    backdropFilter: "blur(18px)",
    WebkitBackdropFilter: "blur(18px)",
    border: "1px solid rgba(255,255,255,0.72)",
    boxShadow: "0 24px 70px rgba(15,23,42,0.28)",
    color: "#0f172a",
    textAlign: "center"
  },

  logo: {
    width: "58px",
    height: "58px",
    margin: "0 auto 14px",
    borderRadius: "18px",
    background: "linear-gradient(135deg, #0891b2, #2563eb)",
    color: "white",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "28px",
    boxShadow: "0 14px 28px rgba(37,99,235,0.28)"
  },

  title: {
    margin: 0,
    fontSize: "24px",
    fontWeight: "900",
    letterSpacing: "-0.03em",
    color: "#0f172a"
  },

  subtitle: {
    margin: "8px 0 24px",
    color: "#64748b",
    fontSize: "14px",
    lineHeight: "1.5"
  },

  form: {
    display: "grid",
    gap: "15px",
    textAlign: "left"
  },

  inputGroup: {
    display: "grid",
    gap: "7px"
  },

  label: {
    fontSize: "13px",
    fontWeight: "800",
    color: "#334155"
  },

  input: {
    width: "100%",
    height: "46px",
    padding: "0 14px",
    borderRadius: "13px",
    border: "1px solid #dbe3ef",
    background: "rgba(255,255,255,0.86)",
    outline: "none",
    boxSizing: "border-box",
    color: "#0f172a",
    fontSize: "14px"
  },

  passwordBox: {
    width: "100%",
    height: "46px",
    borderRadius: "13px",
    border: "1px solid #dbe3ef",
    background: "rgba(255,255,255,0.86)",
    display: "flex",
    alignItems: "center",
    overflow: "hidden",
    boxSizing: "border-box"
  },

  passwordInput: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    border: "none",
    outline: "none",
    background: "transparent",
    padding: "0 14px",
    color: "#0f172a",
    fontSize: "14px"
  },

  showButton: {
    border: "none",
    background: "transparent",
    color: "#2563eb",
    fontWeight: "800",
    fontSize: "13px",
    padding: "0 13px",
    cursor: "pointer"
  },

  loginButton: {
    width: "100%",
    height: "48px",
    marginTop: "2px",
    border: "none",
    borderRadius: "13px",
    background: "linear-gradient(135deg, #0891b2, #2563eb)",
    color: "white",
    fontSize: "15px",
    fontWeight: "900",
    boxShadow: "0 14px 26px rgba(37,99,235,0.25)"
  },

  registerText: {
    margin: "20px 0 0",
    color: "#64748b",
    fontSize: "14px"
  },

  registerLink: {
    color: "#2563eb",
    fontWeight: "900",
    cursor: "pointer"
  }
};