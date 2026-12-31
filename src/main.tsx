import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import AdminDashboard from "./AdminDashboard";
import AccountPage from "./AccountPage";
const route = window.location.pathname.replace(/\/$/, "");
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {route === "/admin" ? (
      <AdminDashboard />
    ) : route === "/account" || route === "/profile" ? (
      <AccountPage />
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
