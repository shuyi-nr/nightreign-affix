// Plain-text result summary for the "复制文本摘要" action, plus the canonical
// Chinese label for each check status. Pure & testable.

import type { CheckModeKey, CheckResult } from './types';
import { CheckStatus } from './types';
import { CHECK_MODES } from './engine';

export function statusLabel(status: CheckStatus, mode?: CheckModeKey, full = false): string {
  if (mode === 'COMPATIBILITY_ONLY') {
    if (status === CheckStatus.VALID) return '顺序与互斥检查通过';
    if (status === CheckStatus.INVALID) return '顺序与互斥检查未通过';
  }
  if (mode === 'DEEP_POSITIVE' && !full) {
    if (status === CheckStatus.VALID) return '正面预检通过';
    if (status === CheckStatus.INVALID) return '正面预检未通过';
  }
  if (status === CheckStatus.VALID && mode) return full ? '深夜遗物合法' : '遗物合法';
  switch (status) {
    case CheckStatus.VALID:
      return '合法';
    case CheckStatus.WRONG_ORDER:
      return '顺序错误';
    case CheckStatus.INVALID:
      return '非法';
    case CheckStatus.INCOMPLETE:
      return '待补全';
  }
}

/** Keep the scope of partial checks explicit, including the text copied for sharing. */
export function verdictMessage(mode: CheckModeKey, full: boolean, result: CheckResult): string {
  if (mode === 'COMPATIBILITY_ONLY' && result.status !== CheckStatus.INCOMPLETE) {
    return result.status === CheckStatus.VALID
      ? '无重复、无互斥，顺序正确。未校验出货池和负面配对。'
      : '仅检查重复、互斥与顺序。未校验出货池和负面配对。';
  }
  if (mode === 'DEEP_POSITIVE' && !full && result.status !== CheckStatus.INCOMPLETE) {
    return '仅校验正面词条。开启完整检测可核对遗物类型和负面配对。';
  }
  return result.message;
}

export function buildTextSummary(mode: CheckModeKey, names: string[], status: CheckStatus, full = false): string {
  const type = full ? '深夜完整' : CHECK_MODES[mode].title;
  const affixes = names.length > 0 ? names.join('、') : '（未选）';
  return `遗物类型：${type} | 词条：${affixes} | 判定：${statusLabel(status, mode, full)}`;
}
