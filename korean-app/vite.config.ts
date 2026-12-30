import { defineConfig } from "vite";
export default defineConfig({
  base: "/korean/",
  build: { outDir: "../learning-service/static/korean", emptyOutDir: true },
});
