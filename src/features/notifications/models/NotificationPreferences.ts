/**
 * Tùy chọn thông báo (ACS-07) theo backend: mỗi loại thông báo luôn có trong app; người dùng chỉ chọn có gửi thêm qua Zalo
 * (push) hay không. Loại bắt buộc thì luôn gửi, không tắt được. Kênh gửi là Zalo ZNS/OA (chốt 06/12/2026, OMTS-215): backend
 * tự gửi qua Zalo, app không xin quyền hay đăng ký thiết bị.
 */
export type NotificationTypePreference = {
  type: string;
  /** Tên tiếng Anh của backend; app hiện tên tiếng Việt theo `KINDS`. */
  name: string;
  mandatory: boolean;
  push: boolean;
};

export type NotificationPreferences = {
  types: NotificationTypePreference[];
};

/** Một thay đổi: loại không gửi lên thì giữ lựa chọn cũ. */
export type NotificationPushChange = {
  type: string;
  push: boolean;
};

export type NotificationPreferencesSaved = NotificationPreferences & {
  message: string;
  messageCode: string;
};
