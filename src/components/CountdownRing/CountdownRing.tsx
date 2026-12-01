import type { ReactNode } from "react";

/**
 * Vòng đếm ngược quanh nội dung (mã QR): vòng cạn dần từ đầy (`fraction` 1) về rỗng (0). Chỉ là hình; con số còn lại do màn ghi thành chữ
 * để người dùng không phải đoán theo màu hay nét vẽ. `warn` đổi sang màu cảnh báo khi sắp hết.
 */
export function CountdownRing({ fraction, warn = false, children }: { fraction: number; warn?: boolean; children: ReactNode }) {
  const left = Math.min(1, Math.max(0, fraction));
  return (
    <div className="countdown-ring">
      <svg className="countdown-ring__svg" viewBox="0 0 100 100" aria-hidden focusable="false">
        <circle className="countdown-ring__track" cx="50" cy="50" r="46" pathLength={100} />
        <circle
          className={warn ? "countdown-ring__bar countdown-ring__bar--warn" : "countdown-ring__bar"}
          cx="50"
          cy="50"
          r="46"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - left * 100}
        />
      </svg>
      <div className="countdown-ring__body">{children}</div>
    </div>
  );
}
