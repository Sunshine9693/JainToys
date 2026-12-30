import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import AdminDashboard from "./AdminDashboard";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {window.location.pathname.replace(/\/$/, "") === "/admin" ? (
      <AdminDashboard />
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
