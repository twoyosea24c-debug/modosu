export type AdviceResult = {
  stateName: string;
  adviceText: string;
  recommendedActions: string[];
  recommendedAction: string;
  scoreChange: number;
};

export function buildAdvice(beforeScore: number, afterScore: number): AdviceResult {
  const scoreChange = beforeScore - afterScore;
  let stateName = "";
  let adviceText = "";
  let recommendedActions: string[] = [];

  if (scoreChange >= 3) {
    stateName = "かなり戻れています";
    adviceText = "完全に消えていなくても、最初より距離が取れています。\n必要なら、冷静な言葉に整えてから伝えましょう。";
    recommendedActions = ["金庫にしまう", "手放す", "少し置く"];
  } else if (scoreChange >= 1) {
    stateName = "少し戻れています";
    adviceText = "まだ気持ちは残っていますが、最初より落ち着いています。\n今すぐ送らず、少し時間を置いても大丈夫です。";
    recommendedActions = ["24時間封印する", "もう1分、心を落ち着かせる", "金庫にしまう"];
  } else if (scoreChange === 0) {
    stateName = "まだ残っています";
    adviceText = "数字は変わっていません。\nでも、今すぐ行動しなかったこと自体が一つの成功です。\nまだ返事や決断をしなくて大丈夫です。";
    recommendedActions = ["7日間封印する", "もう一度、心を落ち着かせる", "今日は決めない"];
  } else {
    stateName = "波が強くなっています";
    adviceText = "気持ちの強さが上がっています。\n今は送る・決める・投稿するには少し危ない状態かもしれません。\nまずは封印して、画面から少し離れても大丈夫です。";
    recommendedActions = ["24時間封印する", "3分、心を落ち着かせる", "今日は送らない"];
  }

  if (afterScore >= 8) {
    adviceText += "\n\nまだ感情の波が強い状態です。\n今すぐ行動するより、24時間封印する選択が自分を守るかもしれません。";
  }

  return {
    stateName,
    adviceText,
    recommendedActions,
    recommendedAction: recommendedActions.join(" / "),
    scoreChange
  };
}
