'use client';
import { useFormStatus } from 'react-dom';
export default function Submit({ children, className = 'btn ink', confirm, ...rest }: { children: React.ReactNode; className?: string; confirm?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} className={className} disabled={pending || rest.disabled}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) { e.preventDefault(); return; }
        // 여러 버튼이 있는 폼에서 누른 버튼의 name/value가 항상 전달되도록 숨은 입력에 복사
        const f = e.currentTarget.form;
        if (f && rest.name) {
          let h = f.querySelector<HTMLInputElement>(`input[data-submitter="${rest.name}"]`);
          if (!h) { h = document.createElement('input'); h.type = 'hidden'; h.name = rest.name; h.dataset.submitter = rest.name; f.appendChild(h); }
          h.value = String(rest.value ?? '');
        }
      }}>
      {pending ? '처리 중…' : children}
    </button>
  );
}
