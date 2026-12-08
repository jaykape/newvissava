import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // When the FastAPI backend runs, requests to /api go to it.
  server: { proxy: { "/api": "http://localhost:8000" } },
});
