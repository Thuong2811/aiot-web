import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginAPI } from "../api";
import bg from "../assets/lg.jpg";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleLogin = async () => {
    try {
      const res = await loginAPI(username, password);

      localStorage.setItem("token", res.token);
      localStorage.setItem("role", res.role);
      localStorage.setItem("userInfo", JSON.stringify(res.user));

      if (res.role === "admin") {
        navigate("/admin/dashboard");
      } else {
        navigate("/user/dashboard");
      }

    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.overlay}></div>

      <div style={styles.box}>
        <h2 style={styles.title}>AIoT Aquaculture</h2>
        <p style={styles.subtitle}>He thong giam sat moi truong nuoi</p>

        <input
          style={styles.input}
          placeholder="Username"
          onChange={(e) => setUsername(e.target.value)}
        />

        <input
          type="password"
          style={styles.input}
          placeholder="Password"
          onChange={(e) => setPassword(e.target.value)}
        />

        <button style={styles.button} onClick={handleLogin}>
          Dang nhap
        </button>
      </div>
    </div>
  );
}
const styles = {
  container: {
    height: "100vh",
    backgroundImage: `url(${bg})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    position: "relative",
    display: "flex",
    justifyContent: "center",
    alignItems: "center"
  },

  overlay: {
    position: "absolute",
    width: "100%",
    height: "100%",
    background: "rgba(0,0,0,0.5)"
  },

  box: {
    position: "relative",
    backdropFilter: "blur(20px)",
    background: "rgba(255,255,255,0.15)",
    border: "1px solid rgba(255,255,255,0.3)",
    borderRadius: "20px",
    padding: "40px",
    width: "280px",
    textAlign: "center",
    color: "white",
    boxShadow: "0 15px 50px rgba(0,0,0,0.5)"
  },

  title: {
    marginBottom: "10px"
  },

  subtitle: {
    fontSize: "14px",
    marginBottom: "20px",
    opacity: 0.8
  },

  input: {
    width: "100%",
    padding: "12px",
    marginBottom: "15px",
    borderRadius: "8px",
    border: "none",
    outline: "none"
  },

  button: {
    padding: "10px 20px",
    background: "#00c6ff",
    border: "none",
    borderRadius: "8px",
    color: "white",
    fontWeight: "bold",
    cursor: "pointer",
    display: "block",
    margin: "0 auto"
  }
};