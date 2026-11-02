"use client";

import { Eye, EyeOff } from "lucide-react";
import { useRef, useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

/**
 * Password field with a 显示/隐藏 toggle. The eye button sits inside a fixed-size wrapper and the
 * input always reserves its right padding, so toggling never changes layout. The button keeps focus
 * on the input (no blur → the mobile keyboard does not close/reopen and the viewport does not jump).
 */
export function PasswordInput(props: Props) {
  const [shown, setShown] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <span className="pw-field">
      <input {...props} ref={ref} type={shown ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button
        type="button"
        className="pw-toggle"
        aria-label={shown ? "隐藏密码" : "显示密码"}
        aria-pressed={shown}
        data-testid="password-toggle"
        onPointerDown={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          const el = ref.current;
          const pos = el ? [el.selectionStart, el.selectionEnd] : null;
          setShown((v) => !v);
          requestAnimationFrame(() => {
            if (!el) return;
            if (document.activeElement === el && pos && pos[0] !== null) el.setSelectionRange(pos[0], pos[1]);
          });
        }}
      >
        {shown ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
      </button>
    </span>
  );
}
