/** 예시 모양의 필라멘트 색 */
export const COLORS: Record<string, string> = { vase: '#1C47CC', gear: '#2450D2', stand: '#2B58D8', box: '#4A5680', clip: '#EE8472' };
export const colorOf = (sample?: string) => COLORS[sample?.split('-')[0] ?? ''] ?? '#2450D2';
