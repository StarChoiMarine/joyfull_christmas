"use client";

import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, useId, useState } from "react";

type PasswordFieldProps = Omit<ComponentProps<"input">, "id" | "type"> & { label: string };

export default function PasswordField({ label, ...inputProps }: PasswordFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const action = visible ? `${label} 숨기기` : `${label} 보기`;

  return (
    <div className="password-field">
      <label htmlFor={id}>{label}</label>
      <div className="password-input">
        <input id={id} {...inputProps} type={visible ? "text" : "password"} />
        <button type="button" aria-label={action} title={action} onClick={() => setVisible((current) => !current)}>
          {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
