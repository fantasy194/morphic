import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dot } from './dot.mjs';

const actions = new Map(
  Object.entries({
    verify_checkout: '验证当前工作区',
    investigate_verification: '检查最近一次本地验证的日志',
    inspect_checkout_and_verification: '核实 Git 工作区和验证凭据',
    review_architecture_findings: '复核组件依赖与设计规范',
    check_source_and_dev_dependencies: '检查源码和开发依赖',
    reproduce_built_site_finding: '在相同场景复测构建',
    rebuild_site: '运行 npm run build 后重新巡检',
    check_build_and_browser: '检查站点构建与 Chromium',
    inspect_probe_history: '核查损坏或缺失的巡检记录',
    reproduce_and_record_baseline: '复现并记录基线',
    investigate_baseline: '核实复现条件',
    prepare_scoped_candidate: '列出改动范围和验收条件',
    record_validation: '验证本次修改并记录结果',
    review_rejected_candidate: '核对评审意见',
    request_human_review: '提交人工评审',
    review_staged_snapshot: '核对暂存内容与已验证工作区的差异',
    refresh_validation: '按当前版本重新验证',
    observe_and_record_recurrence_or_rollback: '跟踪复发与回退记录',
  }),
);
const id = (value) => (typeof value === 'string' && /^[a-z0-9_:/.-]+$/i.test(value) ? value : 'unknown');
const code = (value) => '`' + id(value) + '`';
const time = (value) => (Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : '未知');
const link = (url) =>
  typeof url === 'string' &&
  /^https:\/\/github\.com\/fantasy194\/morphic\/(?:issues|actions\/runs)\/[1-9][0-9]*$/.test(url)
    ? ' [查看来源](' + url + ')'
    : '';

// Render only Dot's typed summary. Never interpolate issue text, stack traces,
// local source, free-form evidence, credentials or arbitrary URLs into Markdown.
export function brief(result) {
  if (result.status === 'error') return '# Morphic 维护摘要\n\n发现失败 ' + code(result.error.code) + '\n';
  const { github, local, queue } = result.data;
  const { checkout, verification, architecture, history } = local;
  const latest = history.lastBuild;
  const lines = [
    '# Morphic 维护摘要',
    '',
    time(result.generatedAt) + ' · ' + (result.status === 'ok' ? '已完成发现' : '部分证据不可用'),
    '',
    '## 待办',
    '',
    ...queue.map(
      (item) =>
        '- ' +
        ({ high: '优先', medium: '常规', low: '跟进' }[item.priority] ?? '待确认') +
        ' · ' +
        code(item.id) +
        ' · ' +
        (actions.get(item.nextAction) ?? '核对记录') +
        link(item.url),
    ),
    ...(queue.length ? [] : ['当前可用的证据没有产生待办。未检查的范围仍需单独确认。']),
    '',
    '## 证据范围',
    '',
    '- GitHub main ' +
      code(github.mainHead) +
      ' · CI ' +
      code(github.available ? github.ciStatus : 'unknown') +
      ' · ' +
      code(github.mode) +
      ' · 采集于 ' +
      time(github.observedAt),
    '- 本地 HEAD ' +
      code(checkout?.head) +
      ' · 待提交文件 ' +
      (checkout?.changedFiles ?? '未知') +
      ' · 验证 ' +
      code(verification.status),
  ];
  if (github.errorCode)
    lines.push(
      '- GitHub ' +
        code(github.errorCode) +
        (github.retryAt ? ' · 建议重试时间 ' + time(github.retryAt) : ''),
    );
  if (verification.verificationId) {
    lines.push('- 验证记录 ' + code(verification.verificationId) + ' · ' + code(verification.profile));
    for (const step of verification.steps)
      lines.push('  - ' + code(step.name) + ' · 退出码 ' + Number(step.exitCode));
  }
  if (architecture.stats)
    lines.push(
      '- 源码检查覆盖 ' +
        architecture.stats.families +
        ' 个组件入口、' +
        architecture.stats.examples +
        ' 个示例，发现 ' +
        architecture.findings.length +
        ' 个问题',
    );
  if (local.probe?.errorCode) lines.push('- 本次巡检未完成 · ' + code(local.probe.errorCode));
  if (local.probe?.build?.sourceSha256)
    lines.push('- 本次巡检的构建输入 ' + code(local.probe.build.sourceSha256));
  if (latest)
    lines.push(
      '- 最近巡检构建 ' + code(latest.sha256) + ' · ' + time(latest.observedAt),
      '- 该构建已检查 ' +
        latest.components +
        ' 个入口，共 ' +
        latest.checks +
        ' 项检查，其中 ' +
        latest.failed +
        ' 项失败',
    );
  if (history.pending) {
    lines.push(
      '- 跨构建待复测 ' +
        history.pending.length +
        ' 项，恢复 ' +
        history.resolutions +
        ' 次，复发 ' +
        history.recurrences +
        ' 次，损坏记录 ' +
        history.invalid +
        ' 份',
    );
    for (const item of history.pending)
      lines.push(
        '  - ' +
          code(item.component) +
          ' · ' +
          code(item.code) +
          ' · ' +
          code(item.scenario) +
          ' · 观察 ' +
          item.observations +
          ' 次 · ' +
          code(item.report),
      );
  }
  lines.push(
    '',
    '## 下一轮',
    '',
    '今天轮到 ' +
      code(local.rotation.component) +
      '。本地构建和工作区可能处在不同版本。复测前请核对构建指纹。提案、合入和发布分别需要人工决定。',
    '',
  );
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await dot(process.argv.slice(2));
  process.stdout.write(brief(result));
  if (result.status === 'error') process.exitCode = 1;
  if (result.status === 'degraded') process.exitCode = 2;
}
