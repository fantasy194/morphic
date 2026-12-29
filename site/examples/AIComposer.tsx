import { useState } from 'react';
import { Composer } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [draft, setDraft] = useState('');
  const [captured, setCaptured] = useState(false);
  const suggestions = zh
    ? [
        { id: 'blockers', label: '汇总阻塞项', text: '汇总当前迭代中的阻塞项' },
        { id: 'summary', label: '起草迭代总结', text: '起草本次迭代的项目总结' },
      ]
    : [
        { id: 'blockers', label: 'Summarize blockers', text: 'Summarize blockers in the current iteration' },
        { id: 'summary', label: 'Draft a summary', text: 'Draft a summary of this iteration' },
      ];
  return (
    <div className="mp:w-full mp:max-w-107.5">
      <Composer
        label={zh ? '项目提示词' : 'Project prompt'}
        placeholder={zh ? '想了解项目的什么情况？' : 'What would you like to know about the project?'}
        value={draft}
        onValueChange={setDraft}
        onInput={() => setCaptured(false)}
        suggestions={suggestions}
        appendSeparator={'\n'}
        suggestionsLabel={zh ? '推荐提示词' : 'Suggested prompts'}
        insertedMessage={zh ? '已插入提示词。' : 'Suggestion inserted.'}
        rejectedMessage={zh ? '未能插入提示词。' : 'Suggestion was not inserted.'}
        onSuggestionInsert={() => setCaptured(false)}
        onAttach={() => {
          setCaptured(false);
          setDraft(
            (current) =>
              current +
              (current ? '\n' : '') +
              (zh ? '任务：计划、构建、评审' : 'Tasks: Plan, Build, Review'),
          );
        }}
        attachLabel={zh ? '添加示例任务' : 'Add sample tasks'}
        sendLabel={zh ? '保存到本地示例' : 'Save to local example'}
        onSend={() => {
          setCaptured(true);
          return true;
        }}
      />
      <p
        role="status"
        className="mp:mt-2.5 mp:mr-0.5 mp:mb-0 mp:ml-0.5 mp:text-label mp:text-muted-foreground"
      >
        {captured
          ? zh
            ? '已记录在本地示例中。'
            : 'Saved in this local example.'
          : zh
            ? '选择提示词或输入内容，示例不会发送请求。'
            : 'Choose a suggestion or write a prompt. This example sends no requests.'}
      </p>
    </div>
  );
}
