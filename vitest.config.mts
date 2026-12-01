import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Chỉ chạy kiểm thử logic thuần (hàng đợi lưu lồng, ghép lồng theo số); không nạp plugin Zalo hay React.
export default defineConfig({
  resolve: { alias: [{ find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) }] },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
