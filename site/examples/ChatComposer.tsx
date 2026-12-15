import { useState } from 'react';
import { ChatComposer, Surface } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<string[]>([]);
  return (
    <div style={{ width: '100%', maxWidth: 430, display: 'grid', gap: 12 }}>
      <div
        role="log"
        aria-live="polite"
        aria-label={zh ? '本地消息' : 'Local messages'}
        style={{ display: 'grid', gap: 6 }}
      >
        {messages.map((message, index) => (
          <Surface
            tone="accent"
            radius={16}
            bordered={false}
            key={index}
            style={{
              justifySelf: 'end',
              maxWidth: '90%',
              padding: '10px 14px',
              overflowWrap: 'anywhere',
              whiteSpace: 'pre-wrap',
            }}
          >
            {message}
          </Surface>
        ))}
      </div>
      <ChatComposer
        label={zh ? '消息' : 'Message'}
        sendLabel={zh ? '发送消息' : 'Send message'}
        sendingLabel={zh ? '正在发送' : 'Sending message'}
        errorMessage={zh ? '发送失败，请重试。' : 'Message not sent. Please try again.'}
        value={draft}
        onValueChange={setDraft}
        onSend={(message) => {
          setMessages((current) => [...current, message]);
        }}
        onAttach={() =>
          setDraft(
            (current) => `${current}${current ? ' ' : ''}${zh ? '探索一个新想法' : 'Explore a new idea'}`,
          )
        }
        attachLabel={zh ? '添加示例提示词' : 'Add suggested prompt'}
        placeholder={zh ? '输入消息…' : 'Write a message…'}
      />
      <small style={{ color: 'var(--mp-muted)', lineHeight: 1.4 }}>
        {zh
          ? '消息仅保存在当前示例中。按 Enter 发送，Shift+Enter 换行。'
          : 'Messages stay in this example. Enter sends, Shift+Enter adds a line.'}
      </small>
    </div>
  );
}
