import { useState } from 'react';
import { AdaptiveValidation } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const status = !touched || !email ? 'idle' : valid ? 'valid' : 'invalid';
  return (
    <AdaptiveValidation
      label={zh ? '团队成员邮箱' : 'Team member email'}
      name="email"
      type="email"
      autoComplete="email"
      value={email}
      onValueChange={setEmail}
      onBlur={() => setTouched(true)}
      placeholder="alex@example.com"
      status={status}
      statusLabel={
        status === 'valid'
          ? zh
            ? '格式正确'
            : 'Valid format'
          : status === 'invalid'
            ? zh
              ? '格式有误'
              : 'Check format'
            : ''
      }
      message={
        status === 'valid'
          ? zh
            ? '格式正确，未验证邮箱是否存在。'
            : 'Format looks right. The address has not been verified.'
          : status === 'invalid'
            ? zh
              ? '请输入完整的邮箱地址。'
              : 'Enter a complete email address.'
            : zh
              ? '离开输入框后检查格式。'
              : 'Format is checked when you leave the field.'
      }
    />
  );
}
