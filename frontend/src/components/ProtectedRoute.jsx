
import { useEffect, useState } from "react";
import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { authStorage } from "../api.js";

/* =========================================
   BILLBUDDY — PROTECTED ROUTE
========================================= */

export default function ProtectedRoute({
  children,
}) {
  const location = useLocation();

  const [isAuthenticated, setIsAuthenticated] =
    useState(() => authStorage.isAuthenticated());

  /* =========================================
     MONITOR AUTHENTICATION STATUS
  ========================================= */

  useEffect(() => {
    function handleUnauthorized() {
      authStorage.clearSession();
      setIsAuthenticated(false);
    }

    function handleStorageChange() {
      setIsAuthenticated(
        authStorage.isAuthenticated()
      );
    }

    window.addEventListener(
      "billbuddy:unauthorized",
      handleUnauthorized
    );

    window.addEventListener(
      "storage",
      handleStorageChange
    );

    handleStorageChange();

    return () => {
      window.removeEventListener(
        "billbuddy:unauthorized",
        handleUnauthorized
      );

      window.removeEventListener(
        "storage",
        handleStorageChange
      );
    };
  }, []);

  /* =========================================
     REDIRECT UNAUTHENTICATED USERS
  ========================================= */

  if (
    !isAuthenticated ||
    !authStorage.isAuthenticated()
  ) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
        }}
      />
    );
  }

  /* =========================================
     RENDER PROTECTED CONTENT
  ========================================= */

  return children ?? <Outlet />;
}
