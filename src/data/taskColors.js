export const palette = [
  ["default", "기본", ""], ["pink", "분홍", "#ff9292"], ["amber", "호박색", "#ffc107"], ["lemon", "레몬", "#fff176"],
  ["lime", "연두", "#cefa98"], ["sky", "하늘", "#b1cdf7"], ["lavender", "라벤더", "#d5b3f3"], ["sand", "모래", "#e9caab"],
  ["charcoal", "검정", "#292929"], ["red", "빨강", "#e42124"], ["orange", "주황", "#ff6618"], ["gold", "노랑", "#e5b900"],
  ["green", "초록", "#159308"], ["blue", "파랑", "#4035ed"], ["purple", "보라", "#550986"], ["teal", "청록", "#50c5ad"],
  ["leaf", "풀색", "#68c63b"], ["gray", "회색", "#969aa4"], ["rose", "연분홍", "#fbd6e6"], ["peach", "살구", "#fae0c8"],
  ["mint", "민트", "#caeee6"], ["ice", "얼음색", "#d7e6fa"], ["sage", "세이지", "#dfd7f1"],
];
export function colorValue(value) {
  return /^#[\da-f]{6}$/i.test(value) ? value : palette.find(([key]) => key === value)?.[2];
}
