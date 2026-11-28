"use client";

import { useAuthStore } from "@/stores/authStore";
import { AuthData } from "@/types/authData";
import axios from "axios";
import axiosRetry from "axios-retry";
import { redirect } from "next/navigation";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_Base_Url,
  withCredentials: true,
  timeout: 10000, // 10 second timeout
});

// Configure retry logic
axiosRetry(api, {
  retries: 3,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    // Retry on network errors and 5xx status codes, but not 4xx
    return (
      axiosRetry.isNetworkOrIdempotentRequestError(error) ||
      (error.response?.status ?? 0) >= 500
    );
  },
});

// Request interceptor - add auth token
api.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const authData = useAuthStore.getState().authDataValue as AuthData | null;
      const token = authData?.token;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear auth and redirect to login
      useAuthStore.getState().clearAuth();
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
    }
    
    // Log error for debugging
    if (process.env.NODE_ENV === "development") {
      console.error("[API Error]", {
        status: error.response?.status,
        message: error.message,
        url: error.config?.url,
      });
    }

    return Promise.reject(error);
  }
);

export default api;
