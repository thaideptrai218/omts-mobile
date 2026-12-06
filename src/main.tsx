// ZaUI stylesheet
import "zmp-ui/zaui.css";
// Tailwind stylesheet
import "@/assets/styles/tailwind.scss";
// Your stylesheet
import "@/assets/styles/app.scss";

// React core
import React from "react";
import { createRoot } from "react-dom/client";

// Mount the app
import App from "@/App.tsx";
import { startConnectivityWatch } from "@/services/connectivityService";
import { restoreSession } from "@/features/auth/services/sessionService";
import { applyAppView } from "@/services/zaloService";
import { homeOnLaunch } from "@/utils/launchPath";

// Expose app configuration
import appConfig from "../app-config.json";

if (!window.APP_CONFIG) {
  window.APP_CONFIG = appConfig as unknown as Window["APP_CONFIG"];
}

// Mở từ link nào cũng bắt đầu ở màn chính (xem homeOnLaunch); đổi địa chỉ trước khi router đọc nó, nên màn trong link không vẽ.
const home = homeOnLaunch(window.location);
if (home) window.history.replaceState(window.history.state, "", home);

// Phiên đã lưu được đọc trước khi render để màn đầu tiên đã đúng trạng thái đăng nhập, không nháy.
restoreSession();
startConnectivityWatch();
// Để Zalo báo chiều cao thật của thanh trạng thái Android cho đầu trang tự vẽ (xem applyAppView).
applyAppView();

const root = createRoot(document.getElementById("app")!);
root.render(React.createElement(App));
