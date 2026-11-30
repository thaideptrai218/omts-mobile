import type { Ref } from "react";
import type { InputRef } from "zmp-ui/input";
import { Input } from "zmp-ui";
/**
 * Ô số tiền/số lượng: bàn phím số, cho gõ dấu chấm phân cách nghìn và dấu phẩy thập phân.
 * `onEnter` chạy khi bấm Enter/"Xong" trên bàn phím (phím được gắn nhãn "Xong"); ô giữ nguyên tiêu điểm để nhập tiếp. `inputRef` để màn hình đặt tiêu điểm.
 */
export function NumberInput({
  label,
  value,
  onChange,
  disabled,
  helperText,
  decimal = false,
  onEnter,
  inputRef,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  helperText?: string;
  decimal?: boolean;
  onEnter?: () => void;
  inputRef?: Ref<InputRef>;
}) {
  return (
    <Input
      ref={inputRef}
      label={label}
      size="large"
      value={value}
      inputMode={decimal ? "decimal" : "numeric"}
      enterKeyHint={onEnter ? "done" : undefined}
      onKeyDown={onEnter ? (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        onEnter();
      } : undefined}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      helperText={helperText}
    />
  );
}
